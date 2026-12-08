/**
 * @file Iterative lossless JSON formatter and minifier operating on JsonAstNode.
 *
 * Guarantees:
 * - Zero reliance on JSON.stringify().
 * - Iterative explicit stack (never triggers JS call-stack overflow on deep nesting).
 * - Preserves raw numeric literals, raw string & key literals (with original escapes),
 *   and exact object member order including duplicate keys.
 * - Formatter: 2 or 4 space indent, LF newlines, no trailing newline, empty `{}`/`[]`
 *   on a single line, `": "` between key and value, `",\n"` between entries.
 * - Minifier: zero unnecessary whitespace, preserves all raw literals and order.
 *
 * 自研迭代式无损 JSON 格式化器与压缩器。
 */
import type { JsonAstNode, JsonIndent } from "./types.ts";

type SerializeTask =
  | { kind: "node"; node: JsonAstNode; depth: number }
  | { kind: "text"; value: string };

/**
 * Format a parsed JSON AST using 2 or 4 spaces per indent level and LF line endings.
 * Ends right after the top-level value with no trailing newline and no BOM.
 */
export function formatJsonAst(root: JsonAstNode, indentSpaces: JsonIndent): string {
  const parts: string[] = [];
  const indentCache: string[] = [""];

  const getIndent = (depth: number): string => {
    while (indentCache.length <= depth) {
      indentCache.push(" ".repeat(indentSpaces * indentCache.length));
    }
    return indentCache[depth];
  };

  const stack: SerializeTask[] = [{ kind: "node", node: root, depth: 0 }];

  while (stack.length > 0) {
    const task = stack.pop()!;
    if (task.kind === "text") {
      parts.push(task.value);
      continue;
    }

    const { node, depth } = task;
    if (
      node.type === "string" ||
      node.type === "number" ||
      node.type === "literal"
    ) {
      parts.push(node.raw);
      continue;
    }

    if (node.type === "object") {
      const { members } = node;
      if (members.length === 0) {
        parts.push("{}");
        continue;
      }
      parts.push("{\n");
      const childDepth = depth + 1;
      const childIndent = getIndent(childDepth);
      const closingIndent = getIndent(depth);

      // Push tasks in reverse order so they pop in forward order.
      stack.push({ kind: "text", value: `\n${closingIndent}}` });
      for (let i = members.length - 1; i >= 0; i -= 1) {
        const member = members[i];
        if (i < members.length - 1) {
          stack.push({ kind: "text", value: ",\n" });
        }
        stack.push({ kind: "node", node: member.value, depth: childDepth });
        stack.push({
          kind: "text",
          value: `${childIndent}${member.rawKey}: `,
        });
      }
      continue;
    }

    // Array node
    const { elements } = node;
    if (elements.length === 0) {
      parts.push("[]");
      continue;
    }
    parts.push("[\n");
    const childDepth = depth + 1;
    const childIndent = getIndent(childDepth);
    const closingIndent = getIndent(depth);

    stack.push({ kind: "text", value: `\n${closingIndent}]` });
    for (let i = elements.length - 1; i >= 0; i -= 1) {
      if (i < elements.length - 1) {
        stack.push({ kind: "text", value: ",\n" });
      }
      stack.push({ kind: "node", node: elements[i], depth: childDepth });
      stack.push({ kind: "text", value: childIndent });
    }
  }

  return parts.join("");
}

/**
 * Minify a parsed JSON AST by removing all non-essential structural whitespace
 * while preserving raw string/key/number literals and exact member order.
 */
export function minifyJsonAst(root: JsonAstNode): string {
  const parts: string[] = [];
  const stack: SerializeTask[] = [{ kind: "node", node: root, depth: 0 }];

  while (stack.length > 0) {
    const task = stack.pop()!;
    if (task.kind === "text") {
      parts.push(task.value);
      continue;
    }

    const { node } = task;
    if (
      node.type === "string" ||
      node.type === "number" ||
      node.type === "literal"
    ) {
      parts.push(node.raw);
      continue;
    }

    if (node.type === "object") {
      const { members } = node;
      if (members.length === 0) {
        parts.push("{}");
        continue;
      }
      parts.push("{");
      stack.push({ kind: "text", value: "}" });
      for (let i = members.length - 1; i >= 0; i -= 1) {
        const member = members[i];
        if (i < members.length - 1) {
          stack.push({ kind: "text", value: "," });
        }
        stack.push({ kind: "node", node: member.value, depth: 0 });
        stack.push({ kind: "text", value: `${member.rawKey}:` });
      }
      continue;
    }

    // Array node
    const { elements } = node;
    if (elements.length === 0) {
      parts.push("[]");
      continue;
    }
    parts.push("[");
    stack.push({ kind: "text", value: "]" });
    for (let i = elements.length - 1; i >= 0; i -= 1) {
      if (i < elements.length - 1) {
        stack.push({ kind: "text", value: "," });
      }
      stack.push({ kind: "node", node: elements[i], depth: 0 });
    }
  }

  return parts.join("");
}
