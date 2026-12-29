/**
 * @file Pure local static ReDoS (catastrophic backtracking) heuristic detector.
 *
 * Scans a regex pattern in O(n) without executing it, flagging common
 * exponential/polynomial backtracking structures:
 * 1. Nested unbounded quantifiers: e.g. `(a+)+`, `(\w*)*`, `(.+){2,}`, `([a-z]+)+`
 * 2. Overlapping alternation inside a quantified group: e.g. `(a|a)+`, `(\d|\w)+`, `(ab|a)+`
 * 3. Adjacent unbounded wildcards/same tokens: e.g. `.*.*`, `\w+\w+`
 *
 * Designed to minimize false positives on everyday safe patterns (email, URL,
 * SemVer, IPv4, ISO-8601 date, log parsers). Execution still runs inside an
 * isolated Web Worker with hard timeout termination.
 */
import type { RedosRiskWarning } from "./types.ts";

interface GroupFrame {
  start: number;
  hasInnerUnboundedQuantifier: boolean;
  innerQuantifiedAtoms: string[];
  branches: string[];
  currentBranchStart: number;
}

function readQuantifierAt(
  pattern: string,
  index: number,
): { end: number; unbounded: boolean; repeatsMoreThanOnce: boolean } | null {
  if (index >= pattern.length) return null;
  const ch = pattern[index];
  if (ch === "+" || ch === "*") {
    let end = index + 1;
    if (end < pattern.length && pattern[end] === "?") end++;
    return { end, unbounded: true, repeatsMoreThanOnce: true };
  }
  if (ch === "?") {
    let end = index + 1;
    if (end < pattern.length && pattern[end] === "?") end++;
    return { end, unbounded: false, repeatsMoreThanOnce: false };
  }
  if (ch === "{") {
    const rest = pattern.slice(index);
    const m = /^\{(\d+)(?:,(\d*))?\}/.exec(rest);
    if (!m) return null;
    const min = Number(m[1]);
    const hasComma = m[0].includes(",");
    const maxStr = m[2];
    const unbounded = hasComma && maxStr === "";
    const max = unbounded ? Infinity : hasComma ? Number(maxStr) : min;
    let end = index + m[0].length;
    if (end < pattern.length && pattern[end] === "?") end++;
    return {
      end,
      unbounded,
      repeatsMoreThanOnce: unbounded || max > 1,
    };
  }
  return null;
}

function isSafeDelimitedGroup(branches: string[]): boolean {
  if (branches.length !== 1) return false;
  const body = branches[0];
  // Safe delimited pattern like `\.[0-9A-Za-z-]+` or `,[a-z]+`:
  // starts with an explicit non-wildcard delimiter (escaped punctuation or literal separator)
  // followed by a single character class that does not contain that delimiter.
  const m = /^(?:\\([.,:;/\-_])|([,:;/\-_]))(\[[^\]]+\])(?:\+|\{\d+,\d*\})\??$/.exec(
    body,
  );
  if (!m) return false;
  const delim = m[1] ?? m[2];
  const charClass = m[3];
  return !charClass.includes(delim);
}

function normalizeBranchSignature(branch: string): string {
  return branch.trim();
}

function branchesOverlapHeuristically(branches: string[]): boolean {
  if (branches.length < 2) return false;
  const cleaned = branches.map(normalizeBranchSignature);

  // 1. Exact duplicate branch, e.g. (a|a)+
  const seen = new Set<string>();
  for (const b of cleaned) {
    if (b.length === 0) return true; // empty alternative inside quantified group
    if (seen.has(b)) return true;
    seen.add(b);
  }

  // 2. Known overlapping shorthand pairs or wildcard overlap
  const hasDot = cleaned.some((b) => b === ".");
  if (hasDot) return true;

  const hasWord = cleaned.some((b) => b === "\\w" || b === "\\w+");
  const hasDigit = cleaned.some((b) => b === "\\d" || b === "\\d+");
  if (hasWord && hasDigit) return true;

  // 3. One simple literal/token branch is a strict prefix of another, e.g. (a|ab)+ or (ab|a)+
  const simpleLiteralRe = /^[A-Za-z0-9_]+$/;
  const simpleLiterals = cleaned.filter((b) => simpleLiteralRe.test(b));
  for (let i = 0; i < simpleLiterals.length; i++) {
    for (let j = i + 1; j < simpleLiterals.length; j++) {
      const a = simpleLiterals[i];
      const b = simpleLiterals[j];
      if (a.startsWith(b) || b.startsWith(a)) {
        return true;
      }
    }
  }

  return false;
}

export function detectRedosRisk(pattern: string): RedosRiskWarning[] {
  if (!pattern || pattern.length < 4) return [];

  const warnings: RedosRiskWarning[] = [];
  const seenKeys = new Set<string>();
  const addWarning = (w: RedosRiskWarning) => {
    const key = `${w.code}:${w.start}:${w.end}`;
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      warnings.push(w);
    }
  };

  const stack: GroupFrame[] = [];
  let inCharClass = false;
  let prevAtomText = "";
  let prevAtomUnbounded = false;
  let prevAtomStart = -1;

  for (let i = 0; i < pattern.length; ) {
    const ch = pattern[i];

    // Escaped sequence
    if (ch === "\\" && i + 1 < pattern.length) {
      let atomEnd = i + 2;
      if (pattern[i + 1] === "p" || pattern[i + 1] === "P") {
        const closeBrace = pattern.indexOf("}", i + 2);
        if (pattern[i + 2] === "{" && closeBrace !== -1) {
          atomEnd = closeBrace + 1;
        }
      }
      if (!inCharClass) {
        const atomText = pattern.slice(i, atomEnd);
        const q = readQuantifierAt(pattern, atomEnd);
        if (q) {
          if (q.unbounded && stack.length > 0) {
            stack[stack.length - 1].hasInnerUnboundedQuantifier = true;
          }
          if (
            q.unbounded &&
            prevAtomUnbounded &&
            prevAtomText === atomText &&
            prevAtomStart >= 0
          ) {
            addWarning({
              code: "ADJACENT_UNBOUNDED_QUANTIFIER",
              start: prevAtomStart,
              end: q.end,
            });
          }
          prevAtomText = atomText;
          prevAtomUnbounded = q.unbounded;
          prevAtomStart = i;
          i = q.end;
          continue;
        }
        prevAtomText = atomText;
        prevAtomUnbounded = false;
        prevAtomStart = i;
      }
      i = atomEnd;
      continue;
    }

    if (ch === "[" && !inCharClass) {
      inCharClass = true;
      const classStart = i;
      i++;
      if (i < pattern.length && pattern[i] === "^") i++;
      if (i < pattern.length && pattern[i] === "]") i++;
      while (i < pattern.length) {
        if (pattern[i] === "\\" && i + 1 < pattern.length) {
          i += 2;
          continue;
        }
        if (pattern[i] === "]") {
          inCharClass = false;
          i++;
          break;
        }
        i++;
      }
      const atomText = pattern.slice(classStart, i);
      const q = readQuantifierAt(pattern, i);
      if (q) {
        if (q.unbounded && stack.length > 0) {
          stack[stack.length - 1].hasInnerUnboundedQuantifier = true;
        }
        if (
          q.unbounded &&
          prevAtomUnbounded &&
          prevAtomText === atomText &&
          prevAtomStart >= 0
        ) {
          addWarning({
            code: "ADJACENT_UNBOUNDED_QUANTIFIER",
            start: prevAtomStart,
            end: q.end,
          });
        }
        prevAtomText = atomText;
        prevAtomUnbounded = q.unbounded;
        prevAtomStart = classStart;
        i = q.end;
      } else {
        prevAtomText = atomText;
        prevAtomUnbounded = false;
        prevAtomStart = classStart;
      }
      continue;
    }

    if (inCharClass) {
      if (ch === "]") inCharClass = false;
      i++;
      continue;
    }

    if (ch === "(") {
      let contentStart = i + 1;
      if (pattern[contentStart] === "?") {
        if (
          pattern.startsWith("?:", contentStart) ||
          pattern.startsWith("?=", contentStart) ||
          pattern.startsWith("?!", contentStart)
        ) {
          contentStart += 2;
        } else if (
          pattern.startsWith("?<=", contentStart) ||
          pattern.startsWith("?<!", contentStart)
        ) {
          contentStart += 3;
        } else if (pattern.startsWith("?<", contentStart)) {
          const closeAngle = pattern.indexOf(">", contentStart + 2);
          if (closeAngle !== -1) contentStart = closeAngle + 1;
        }
      }
      stack.push({
        start: i,
        hasInnerUnboundedQuantifier: false,
        innerQuantifiedAtoms: [],
        branches: [],
        currentBranchStart: contentStart,
      });
      prevAtomText = "";
      prevAtomUnbounded = false;
      prevAtomStart = -1;
      i = contentStart;
      continue;
    }

    if (ch === "|" && stack.length > 0) {
      const top = stack[stack.length - 1];
      top.branches.push(pattern.slice(top.currentBranchStart, i));
      top.currentBranchStart = i + 1;
      prevAtomText = "";
      prevAtomUnbounded = false;
      prevAtomStart = -1;
      i++;
      continue;
    }

    if (ch === ")" && stack.length > 0) {
      const frame = stack.pop()!;
      frame.branches.push(pattern.slice(frame.currentBranchStart, i));
      const groupEnd = i + 1;
      const q = readQuantifierAt(pattern, groupEnd);

      if (q && q.repeatsMoreThanOnce) {
        if (
          frame.hasInnerUnboundedQuantifier &&
          !isSafeDelimitedGroup(frame.branches)
        ) {
          addWarning({
            code: "NESTED_QUANTIFIER",
            start: frame.start,
            end: q.end,
          });
        }
        if (
          q.unbounded &&
          frame.branches.length >= 2 &&
          branchesOverlapHeuristically(frame.branches)
        ) {
          addWarning({
            code: "OVERLAPPING_ALTERNATION",
            start: frame.start,
            end: q.end,
          });
        }
      }

      // Propagate inner unbounded quantifier upward to enclosing group
      if (
        stack.length > 0 &&
        (frame.hasInnerUnboundedQuantifier || Boolean(q?.unbounded))
      ) {
        stack[stack.length - 1].hasInnerUnboundedQuantifier = true;
      }

      prevAtomText = pattern.slice(frame.start, groupEnd);
      prevAtomUnbounded = Boolean(q?.unbounded);
      prevAtomStart = frame.start;
      i = q ? q.end : groupEnd;
      continue;
    }

    // Ordinary single-char atom (including `.`)
    const atomText = ch;
    const q = readQuantifierAt(pattern, i + 1);
    if (q) {
      if (q.unbounded && stack.length > 0) {
        stack[stack.length - 1].hasInnerUnboundedQuantifier = true;
      }
      if (
        q.unbounded &&
        prevAtomUnbounded &&
        prevAtomText === atomText &&
        prevAtomStart >= 0
      ) {
        addWarning({
          code: "ADJACENT_UNBOUNDED_QUANTIFIER",
          start: prevAtomStart,
          end: q.end,
        });
      }
      prevAtomText = atomText;
      prevAtomUnbounded = q.unbounded;
      prevAtomStart = i;
      i = q.end;
      continue;
    }

    prevAtomText = atomText;
    prevAtomUnbounded = false;
    prevAtomStart = i;
    i++;
  }

  return warnings;
}
