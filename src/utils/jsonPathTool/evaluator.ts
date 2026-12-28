/**
 * @file CSP-safe AST evaluator for JSONPath queries.
 *
 * Security & resource guarantees:
 * - Zero `eval`, zero `new Function`, zero dynamic code execution.
 * - Own-property-only lookup (`Object.prototype.hasOwnProperty.call`) with hard blocking of
 *   `__proto__`, `constructor`, and `prototype`.
 * - Iterative descendant traversal (no call-stack overflow on deep JSON).
 * - Strict evaluation step budget (`maxEvalSteps`) to defeat `..*..*` exponential blowups.
 * - Result count cap (`maxMatchResults`) with immediate stop and `truncated: true`.
 * - ReDoS pattern complexity guard and length cap for `match()` / `search()`.
 *
 * 严格无 eval 的 JSONPath AST 安全求值器（原型链硬屏蔽、步数预算、结果数截断、ReDoS 防护）。
 */
import type { JsonPosition } from "../jsonTool/types.ts";
import { joinNormalizedPath } from "./normalizedPath.ts";
import type {
  FilterExpr,
  FilterFunctionCall,
  FilterValueExpr,
  JsonPathError,
  JsonPathErrorCode,
  JsonPathMatch,
  JsonPathQueryAst,
  JsonPathSegment,
  JsonPathSelector,
} from "./types.ts";

/** Prototype-chain keys hard-blocked from any member read or traversal. */
const FORBIDDEN_KEYS = new Set<string>([
  "__proto__",
  "constructor",
  "prototype",
]);

/** Sentinel representing RFC 9535 `Nothing` (missing value / non-singular query). */
const NOTHING = Symbol("JSONPATH_NOTHING");

type EvalValue = unknown | typeof NOTHING;

interface NodeItem {
  value: unknown;
  path: string;
}

export interface EvaluateLimits {
  maxEvalSteps: number;
  maxMatchResults: number;
  maxRegexPatternLength: number;
}

export interface EvaluateSuccess {
  ok: true;
  matches: JsonPathMatch[];
  truncated: boolean;
  stepsUsed: number;
}

export interface EvaluateFailure {
  ok: false;
  error: JsonPathError;
}

export type EvaluateResult = EvaluateSuccess | EvaluateFailure;

class EvalAbort extends Error {
  readonly error: JsonPathError;
  constructor(
    code: JsonPathErrorCode,
    extra?: Partial<Pick<JsonPathError, "expressionColumn" | "maxSteps">>,
  ) {
    super(code);
    this.error = {
      stage: "evaluation",
      code,
      ...extra,
    };
  }
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function getSafeOwnProperty(
  obj: Record<string, unknown>,
  key: string,
): { found: boolean; value: unknown } {
  if (FORBIDDEN_KEYS.has(key)) {
    return { found: false, value: undefined };
  }
  if (!Object.prototype.hasOwnProperty.call(obj, key)) {
    return { found: false, value: undefined };
  }
  return { found: true, value: obj[key] };
}

function getSafeOwnKeys(obj: Record<string, unknown>): string[] {
  const rawKeys = Object.keys(obj);
  const safe: string[] = [];
  for (let i = 0; i < rawKeys.length; i += 1) {
    const k = rawKeys[i];
    if (!FORBIDDEN_KEYS.has(k)) {
      safe.push(k);
    }
  }
  return safe;
}

/**
 * Heuristic ReDoS guard: rejects nested quantifiers (e.g. `(a+)+`, `(.*a){2,}`),
 * adjacent quantifiers, and backreferences.
 */
function isPotentiallyUnsafeRegex(pattern: string): boolean {
  // Backreferences (\1..\9) can trigger exponential backtracking
  if (/\\[1-9]/.test(pattern)) return true;

  // Track group stack to detect quantified groups containing quantifiers or alternation
  const stack: Array<{ hasQuantifier: boolean; hasAlternation: boolean }> = [];
  let inCharClass = false;
  let escaped = false;

  for (let i = 0; i < pattern.length; i += 1) {
    const ch = pattern[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === "\\") {
      escaped = true;
      continue;
    }
    if (inCharClass) {
      if (ch === "]") inCharClass = false;
      continue;
    }
    if (ch === "[") {
      inCharClass = true;
      continue;
    }
    if (ch === "(") {
      stack.push({ hasQuantifier: false, hasAlternation: false });
      continue;
    }
    if (ch === "|") {
      if (stack.length > 0) {
        stack[stack.length - 1].hasAlternation = true;
      }
      continue;
    }
    if (ch === ")") {
      const group = stack.pop();
      if (!group) continue;
      // Check if this closing paren is immediately quantified by +, *, or {m,n}
      const next = pattern[i + 1];
      const isQuantified = next === "+" || next === "*" || next === "{";
      if (isQuantified && (group.hasQuantifier || group.hasAlternation)) {
        return true;
      }
      if (isQuantified && stack.length > 0) {
        stack[stack.length - 1].hasQuantifier = true;
      }
      continue;
    }
    if (ch === "+" || ch === "*" || ch === "{") {
      if (stack.length > 0) {
        stack[stack.length - 1].hasQuantifier = true;
      }
    }
  }

  return false;
}

function deepEqual(a: EvalValue, b: EvalValue): boolean {
  if (a === NOTHING && b === NOTHING) return true;
  if (a === NOTHING || b === NOTHING) return false;
  if (a === b) return true;
  if (typeof a === "number" && typeof b === "number") {
    return a === b;
  }
  if (typeof a !== typeof b || a === null || b === null) {
    return false;
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) {
      if (!deepEqual(a[i], b[i])) return false;
    }
    return true;
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const keysA = getSafeOwnKeys(a);
    const keysB = getSafeOwnKeys(b);
    if (keysA.length !== keysB.length) return false;
    for (let i = 0; i < keysA.length; i += 1) {
      const k = keysA[i];
      if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
      if (!deepEqual(a[k], b[k])) return false;
    }
    return true;
  }
  return false;
}

function compareLessThan(a: EvalValue, b: EvalValue): boolean {
  if (typeof a === "number" && typeof b === "number") {
    return a < b;
  }
  if (typeof a === "string" && typeof b === "string") {
    return a < b;
  }
  return false;
}

/**
 * Evaluate a parsed JSONPath AST against a parsed JSON root value.
 */
export function evaluateJsonPath(
  ast: JsonPathQueryAst,
  rootValue: unknown,
  locations: Map<string, JsonPosition>,
  limits: EvaluateLimits,
): EvaluateResult {
  let stepsUsed = 0;
  let truncated = false;
  const regexCache = new Map<string, RegExp>();

  const tick = (): void => {
    stepsUsed += 1;
    if (stepsUsed > limits.maxEvalSteps) {
      throw new EvalAbort("EVAL_STEP_LIMIT_EXCEEDED", {
        maxSteps: limits.maxEvalSteps,
      });
    }
  };

  const getCompiledRegex = (
    pattern: string,
    fullMatch: boolean,
    column: number,
  ): RegExp => {
    const cacheKey = `${fullMatch ? "M" : "S"}:${pattern}`;
    const cached = regexCache.get(cacheKey);
    if (cached) return cached;

    if (
      pattern.length > limits.maxRegexPatternLength ||
      isPotentiallyUnsafeRegex(pattern)
    ) {
      throw new EvalAbort("UNSAFE_REGEX_PATTERN", {
        expressionColumn: column,
      });
    }

    try {
      const compiled = new RegExp(
        fullMatch ? `^(?:${pattern})$` : pattern,
        "u",
      );
      regexCache.set(cacheKey, compiled);
      return compiled;
    } catch {
      throw new EvalAbort("INVALID_REGEX_PATTERN", {
        expressionColumn: column,
      });
    }
  };

  const evalSelectorOnNode = (
    node: NodeItem,
    selector: JsonPathSelector,
    out: NodeItem[],
    cap?: number,
  ): void => {
    if (cap !== undefined && out.length >= cap) {
      truncated = true;
      return;
    }
    tick();

    const val = node.value;

    switch (selector.kind) {
      case "name": {
        if (isPlainObject(val)) {
          const prop = getSafeOwnProperty(val, selector.name);
          if (prop.found) {
            if (cap !== undefined && out.length >= cap) {
              truncated = true;
              return;
            }
            out.push({
              value: prop.value,
              path: joinNormalizedPath(node.path, selector.name),
            });
          }
        }
        return;
      }

      case "wildcard": {
        if (Array.isArray(val)) {
          for (let i = 0; i < val.length; i += 1) {
            tick();
            if (cap !== undefined && out.length >= cap) {
              truncated = true;
              return;
            }
            out.push({
              value: val[i],
              path: joinNormalizedPath(node.path, i),
            });
          }
        } else if (isPlainObject(val)) {
          const keys = getSafeOwnKeys(val);
          for (let i = 0; i < keys.length; i += 1) {
            tick();
            if (cap !== undefined && out.length >= cap) {
              truncated = true;
              return;
            }
            const k = keys[i];
            out.push({
              value: val[k],
              path: joinNormalizedPath(node.path, k),
            });
          }
        }
        return;
      }

      case "index": {
        if (!Array.isArray(val)) return;
        const idx =
          selector.index < 0 ? val.length + selector.index : selector.index;
        if (idx >= 0 && idx < val.length) {
          if (cap !== undefined && out.length >= cap) {
            truncated = true;
            return;
          }
          out.push({
            value: val[idx],
            path: joinNormalizedPath(node.path, idx),
          });
        }
        return;
      }

      case "slice": {
        if (!Array.isArray(val)) return;
        const len = val.length;
        const step = selector.step ?? 1;
        if (step === 0) return;

        const normalize = (n: number): number => (n >= 0 ? n : len + n);

        if (step > 0) {
          const nStart = normalize(selector.start ?? 0);
          const nEnd = normalize(selector.end ?? len);
          const lower = Math.min(Math.max(nStart, 0), len);
          const upper = Math.min(Math.max(nEnd, 0), len);
          for (let i = lower; i < upper; i += step) {
            tick();
            if (cap !== undefined && out.length >= cap) {
              truncated = true;
              return;
            }
            out.push({
              value: val[i],
              path: joinNormalizedPath(node.path, i),
            });
          }
        } else {
          const nStart = normalize(selector.start ?? len - 1);
          const nEnd = normalize(selector.end ?? -len - 1);
          const upper = Math.min(Math.max(nStart, -1), len - 1);
          const lower = Math.min(Math.max(nEnd, -1), len - 1);
          for (let i = upper; i > lower; i += step) {
            tick();
            if (cap !== undefined && out.length >= cap) {
              truncated = true;
              return;
            }
            out.push({
              value: val[i],
              path: joinNormalizedPath(node.path, i),
            });
          }
        }
        return;
      }

      case "filter": {
        if (Array.isArray(val)) {
          for (let i = 0; i < val.length; i += 1) {
            tick();
            if (cap !== undefined && out.length >= cap) {
              truncated = true;
              return;
            }
            const child: NodeItem = {
              value: val[i],
              path: joinNormalizedPath(node.path, i),
            };
            if (evalFilterExpr(selector.expr, child)) {
              out.push(child);
            }
          }
        } else if (isPlainObject(val)) {
          const keys = getSafeOwnKeys(val);
          for (let i = 0; i < keys.length; i += 1) {
            tick();
            if (cap !== undefined && out.length >= cap) {
              truncated = true;
              return;
            }
            const k = keys[i];
            const child: NodeItem = {
              value: val[k],
              path: joinNormalizedPath(node.path, k),
            };
            if (evalFilterExpr(selector.expr, child)) {
              out.push(child);
            }
          }
        }
        return;
      }
    }
  };

  const applySegment = (
    inputNodes: NodeItem[],
    segment: JsonPathSegment,
    cap?: number,
  ): NodeItem[] => {
    const out: NodeItem[] = [];

    for (let n = 0; n < inputNodes.length; n += 1) {
      if (cap !== undefined && out.length >= cap) {
        truncated = true;
        break;
      }
      const node = inputNodes[n];

      if (segment.kind === "child") {
        for (let s = 0; s < segment.selectors.length; s += 1) {
          evalSelectorOnNode(node, segment.selectors[s], out, cap);
          if (cap !== undefined && out.length >= cap) {
            truncated = true;
            break;
          }
        }
      } else {
        // Iterative pre-order DFS traversal for descendant (`..`)
        const stack: NodeItem[] = [node];
        while (stack.length > 0) {
          if (cap !== undefined && out.length >= cap) {
            truncated = true;
            break;
          }
          const current = stack.pop()!;
          tick();

          for (let s = 0; s < segment.selectors.length; s += 1) {
            evalSelectorOnNode(current, segment.selectors[s], out, cap);
            if (cap !== undefined && out.length >= cap) {
              truncated = true;
              break;
            }
          }
          if (cap !== undefined && out.length >= cap) {
            truncated = true;
            break;
          }

          const cv = current.value;
          if (Array.isArray(cv)) {
            for (let i = cv.length - 1; i >= 0; i -= 1) {
              stack.push({
                value: cv[i],
                path: joinNormalizedPath(current.path, i),
              });
            }
          } else if (isPlainObject(cv)) {
            const keys = getSafeOwnKeys(cv);
            for (let i = keys.length - 1; i >= 0; i -= 1) {
              const k = keys[i];
              stack.push({
                value: cv[k],
                path: joinNormalizedPath(current.path, k),
              });
            }
          }
        }
      }
    }

    return out;
  };

  const runQuery = (
    query: JsonPathQueryAst,
    currentNode: NodeItem,
    isTopLevel: boolean,
  ): NodeItem[] => {
    let nodes: NodeItem[] = [
      query.root === "$" ? { value: rootValue, path: "$" } : currentNode,
    ];

    const segCount = query.segments.length;
    for (let i = 0; i < segCount; i += 1) {
      const cap =
        isTopLevel && i === segCount - 1 ? limits.maxMatchResults : undefined;
      nodes = applySegment(nodes, query.segments[i], cap);
      if (nodes.length === 0) break;
    }

    return nodes;
  };

  const evalFilterExpr = (expr: FilterExpr, currentNode: NodeItem): boolean => {
    tick();
    switch (expr.kind) {
      case "or":
        return (
          evalFilterExpr(expr.left, currentNode) ||
          evalFilterExpr(expr.right, currentNode)
        );
      case "and":
        return (
          evalFilterExpr(expr.left, currentNode) &&
          evalFilterExpr(expr.right, currentNode)
        );
      case "not":
        return !evalFilterExpr(expr.operand, currentNode);
      case "test-query": {
        const matched = runQuery(expr.query, currentNode, false);
        return matched.length > 0;
      }
      case "test-function": {
        const res = evalFunctionCall(expr.fn, currentNode);
        return res === true;
      }
      case "comparison": {
        const leftVal = evalFilterValue(expr.left, currentNode);
        const rightVal = evalFilterValue(expr.right, currentNode);
        switch (expr.op) {
          case "==":
            return deepEqual(leftVal, rightVal);
          case "!=":
            return !deepEqual(leftVal, rightVal);
          case "<":
            return compareLessThan(leftVal, rightVal);
          case "<=":
            return (
              compareLessThan(leftVal, rightVal) || deepEqual(leftVal, rightVal)
            );
          case ">":
            return compareLessThan(rightVal, leftVal);
          case ">=":
            return (
              compareLessThan(rightVal, leftVal) || deepEqual(leftVal, rightVal)
            );
        }
      }
    }
  };

  const evalFilterValue = (
    expr: FilterValueExpr,
    currentNode: NodeItem,
  ): EvalValue => {
    tick();
    switch (expr.kind) {
      case "literal":
        return expr.value;
      case "query": {
        const matched = runQuery(expr.query, currentNode, false);
        return matched.length === 1 ? matched[0].value : NOTHING;
      }
      case "function":
        return evalFunctionCall(expr.fn, currentNode);
    }
  };

  const evalFunctionCall = (
    fn: FilterFunctionCall,
    currentNode: NodeItem,
  ): EvalValue => {
    tick();
    switch (fn.name) {
      case "length": {
        const argVal = evalFilterValue(fn.args[0], currentNode);
        if (typeof argVal === "string") {
          // RFC 9535: number of Unicode scalar values
          return Array.from(argVal).length;
        }
        if (Array.isArray(argVal)) {
          return argVal.length;
        }
        if (isPlainObject(argVal)) {
          return getSafeOwnKeys(argVal).length;
        }
        return NOTHING;
      }

      case "count": {
        const arg = fn.args[0];
        if (arg.kind !== "query") return NOTHING;
        const matched = runQuery(arg.query, currentNode, false);
        return matched.length;
      }

      case "match":
      case "search": {
        const strVal = evalFilterValue(fn.args[0], currentNode);
        const patVal = evalFilterValue(fn.args[1], currentNode);
        if (typeof strVal !== "string" || typeof patVal !== "string") {
          return false;
        }
        const regex = getCompiledRegex(patVal, fn.name === "match", fn.column);
        return regex.test(strVal);
      }
    }
  };

  try {
    const rawMatches = runQuery(ast, { value: rootValue, path: "$" }, true);
    const matches: JsonPathMatch[] = rawMatches.map((item) => ({
      path: item.path,
      value: item.value,
      location: locations.get(item.path),
    }));

    return {
      ok: true,
      matches,
      truncated,
      stepsUsed,
    };
  } catch (err) {
    if (err instanceof EvalAbort) {
      return { ok: false, error: err.error };
    }
    return {
      ok: false,
      error: {
        stage: "evaluation",
        code: "EVAL_STEP_LIMIT_EXCEEDED",
        maxSteps: limits.maxEvalSteps,
      },
    };
  }
}
