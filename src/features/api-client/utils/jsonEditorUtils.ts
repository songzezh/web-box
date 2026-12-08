/**
 * @file Pure-logic utilities for the lightweight JSON Body Editor:
 * - {{var}}-compatible JSON validation with accurate 1-based line & column error reporting
 * - Variable-preserving Beautify (2-space) & Minify
 * - Escaped JSON string detection & one-click unescape/format
 * - Syntax highlight tokenizer supporting JSON tokens + {{var}} placeholders
 * - IDE editing helpers (Tab/Shift+Tab indent, auto-close brackets/quotes, smart Enter)
 * - Auto Content-Type: application/json header sync helper
 *
 * 轻量 JSON 编辑器纯逻辑工具：兼容 {{var}} 的行列定位校验、美化/压缩、转义 JSON 还原、
 * 语法高亮分词、智能缩进/补全及 Content-Type 请求头自动联动。
 */
import type { KeyValueRow } from "../types.ts";
import { createEmptyKeyValueRow } from "./id.ts";
import { VARIABLE_TOKEN_REGEX, type VariableScope } from "./variables.ts";

export interface JsonDiagnostic {
  valid: boolean;
  error?: string;
  line?: number;
  column?: number;
  variableCount: number;
}

export interface JsonTransformResult {
  ok: boolean;
  text: string;
  error?: string;
}

export interface EscapedJsonDetection {
  isEscapedJson: boolean;
  unescapedFormatted?: string;
}

export type JsonHighlightTokenKind =
  | "key"
  | "string"
  | "number"
  | "boolean"
  | "null"
  | "punct"
  | "var"
  | "var-unresolved"
  | "plain";

export interface JsonHighlightToken {
  kind: JsonHighlightTokenKind;
  text: string;
}

export interface EditorTextEdit {
  text: string;
  selectionStart: number;
  selectionEnd: number;
}

/**
 * Count all {{var}} placeholders present in text (both quoted and unquoted).
 */
export function countTemplateVariables(text: string): number {
  if (!text || !text.includes("{{")) return 0;
  const regex = new RegExp(VARIABLE_TOKEN_REGEX.source, "g");
  let count = 0;
  while (regex.exec(text) !== null) {
    count += 1;
  }
  return count;
}

/**
 * Compute 1-based line and column from a 0-based character index.
 */
export function offsetToLineColumn(
  text: string,
  offset: number,
): { line: number; column: number } {
  const clamped = Math.max(0, Math.min(offset, text.length));
  let line = 1;
  let lastLineStart = 0;
  for (let i = 0; i < clamped; i += 1) {
    if (text[i] === "\n") {
      line += 1;
      lastLineStart = i + 1;
    }
  }
  return { line, column: clamped - lastLineStart + 1 };
}

/**
 * Replace unquoted {{var}} tokens outside JSON string literals with same-length
 * valid JSON numeric literals (space-padded `0`) so JSON.parse validates structure
 * while keeping every character offset, line, and column 1:1 identical to the original.
 */
function sanitizeBareVariablesPreservingOffsets(text: string): string {
  if (!text.includes("{{")) return text;

  let out = "";
  let i = 0;
  let inString = false;

  while (i < text.length) {
    const ch = text[i];

    if (inString) {
      out += ch;
      if (ch === "\\" && i + 1 < text.length) {
        out += text[i + 1];
        i += 2;
        continue;
      }
      if (ch === '"') {
        inString = false;
      }
      i += 1;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      i += 1;
      continue;
    }

    if (ch === "{" && text[i + 1] === "{") {
      const closeIdx = text.indexOf("}}", i + 2);
      if (closeIdx !== -1) {
        const rawToken = text.slice(i, closeIdx + 2);
        if (
          !rawToken.includes("\n") &&
          /^\{\{\s*[^{}\s][^{}]*?\s*\}\}$/.test(rawToken)
        ) {
          // Same-length valid JSON number token (leading spaces + '0')
          out += `${" ".repeat(rawToken.length - 1)}0`;
          i = closeIdx + 2;
          continue;
        }
      }
    }

    out += ch;
    i += 1;
  }

  return out;
}

/**
 * Extract line/column from native JSON.parse SyntaxError messages across V8/Node, Firefox, and Safari.
 */
function parseJsonErrorLocation(
  message: string,
  text: string,
): { line?: number; column?: number; cleanMessage: string } {
  // Pattern 1: "... (line 3 column 5)" (Node 20+ / modern V8)
  const lineColMatch = /\bline\s+(\d+)\s+column\s+(\d+)/i.exec(message);
  if (lineColMatch) {
    return {
      line: Number(lineColMatch[1]),
      column: Number(lineColMatch[2]),
      cleanMessage: message
        .replace(/\s+at position \d+(?:\s*\(line \d+ column \d+\))?/i, "")
        .trim(),
    };
  }

  // Pattern 2: "... at position 42" (older V8 / Chromium)
  const posMatch = /\bat position\s+(\d+)/i.exec(message);
  if (posMatch) {
    const pos = Number(posMatch[1]);
    const loc = offsetToLineColumn(text, pos);
    return {
      line: loc.line,
      column: loc.column,
      cleanMessage: message.replace(/\s+at position \d+/i, "").trim(),
    };
  }

  // Fallback: locate unterminated string or trailing line when engine omits position (e.g. Safari)
  let inString = false;
  let stringStart = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inString) {
      if (ch === "\\") {
        i += 1;
        continue;
      }
      if (ch === "\n") {
        const loc = offsetToLineColumn(text, i);
        return { line: loc.line, column: loc.column, cleanMessage: message };
      }
      if (ch === '"') {
        inString = false;
      }
    } else if (ch === '"') {
      inString = true;
      stringStart = i;
    }
  }
  if (inString) {
    const loc = offsetToLineColumn(text, stringStart);
    return { line: loc.line, column: loc.column, cleanMessage: message };
  }

  const lines = text.split("\n");
  return {
    line: lines.length,
    column: Math.max(1, (lines[lines.length - 1] ?? "").length),
    cleanMessage: message,
  };
}

/**
 * Validate JSON with support for bare {{var}} placeholders and precise line/column error reporting.
 */
export function validateJsonWithVariables(text: string): JsonDiagnostic {
  const variableCount = countTemplateVariables(text);
  if (!text.trim()) {
    return { valid: true, variableCount };
  }

  const sanitized = sanitizeBareVariablesPreservingOffsets(text);
  try {
    JSON.parse(sanitized);
    return { valid: true, variableCount };
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Invalid JSON";
    const loc = parseJsonErrorLocation(rawMsg, sanitized);
    return {
      valid: false,
      error: loc.cleanMessage || rawMsg,
      line: loc.line,
      column: loc.column,
      variableCount,
    };
  }
}

/**
 * Replace bare {{var}} tokens outside strings with unique sentinel strings so
 * JSON.parse + JSON.stringify can beautify or minify without losing {{var}} tokens.
 */
function maskBareVariablesForTransform(text: string): {
  masked: string;
  placeholders: Array<{ sentinel: string; original: string }>;
} {
  const placeholders: Array<{ sentinel: string; original: string }> = [];
  if (!text.includes("{{")) {
    return { masked: text, placeholders };
  }

  let out = "";
  let i = 0;
  let inString = false;

  while (i < text.length) {
    const ch = text[i];
    if (inString) {
      out += ch;
      if (ch === "\\" && i + 1 < text.length) {
        out += text[i + 1];
        i += 2;
        continue;
      }
      if (ch === '"') inString = false;
      i += 1;
      continue;
    }

    if (ch === '"') {
      inString = true;
      out += ch;
      i += 1;
      continue;
    }

    if (ch === "{" && text[i + 1] === "{") {
      const closeIdx = text.indexOf("}}", i + 2);
      if (closeIdx !== -1) {
        const rawToken = text.slice(i, closeIdx + 2);
        if (
          !rawToken.includes("\n") &&
          /^\{\{\s*[^{}\s][^{}]*?\s*\}\}$/.test(rawToken)
        ) {
          const sentinel = `__AC_BARE_VAR_${placeholders.length}__`;
          placeholders.push({ sentinel, original: rawToken });
          out += `"${sentinel}"`;
          i = closeIdx + 2;
          continue;
        }
      }
    }

    out += ch;
    i += 1;
  }

  return { masked: out, placeholders };
}

function restoreBareVariables(
  transformed: string,
  placeholders: Array<{ sentinel: string; original: string }>,
): string {
  let result = transformed;
  for (const item of placeholders) {
    result = result.split(`"${item.sentinel}"`).join(item.original);
  }
  return result;
}

/**
 * Beautify JSON with 2-space indentation while preserving bare {{var}} placeholders.
 */
export function formatJsonWithVariables(text: string): JsonTransformResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: true, text: "" };

  const { masked, placeholders } = maskBareVariablesForTransform(trimmed);
  try {
    const parsed: unknown = JSON.parse(masked);
    const formatted = JSON.stringify(parsed, null, 2);
    return {
      ok: true,
      text: restoreBareVariables(formatted, placeholders),
    };
  } catch (err) {
    return {
      ok: false,
      text,
      error: err instanceof Error ? err.message : "Invalid JSON",
    };
  }
}

/**
 * Minify JSON to compact single-line form while preserving bare {{var}} placeholders.
 */
export function minifyJsonWithVariables(text: string): JsonTransformResult {
  const trimmed = text.trim();
  if (!trimmed) return { ok: true, text: "" };

  const { masked, placeholders } = maskBareVariablesForTransform(trimmed);
  try {
    const parsed: unknown = JSON.parse(masked);
    const minified = JSON.stringify(parsed);
    return {
      ok: true,
      text: restoreBareVariables(minified, placeholders),
    };
  } catch (err) {
    return {
      ok: false,
      text,
      error: err instanceof Error ? err.message : "Invalid JSON",
    };
  }
}

/**
 * Detect whether the given text is a JSON-escaped string representation of a JSON
 * object or array, such as `"{\"code\":200,\"msg\":\"ok\"}"` or `{\"code\":200}`.
 */
export function detectEscapedJson(text: string): EscapedJsonDetection {
  const trimmed = text.trim();
  if (trimmed.length < 4) return { isEscapedJson: false };

  // Case 1: Double-quoted escaped JSON string literal ("{\"a\":1}")
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      const inner: unknown = JSON.parse(trimmed);
      if (typeof inner === "string") {
        const innerTrimmed = inner.trim();
        if (
          (innerTrimmed.startsWith("{") && innerTrimmed.endsWith("}")) ||
          (innerTrimmed.startsWith("[") && innerTrimmed.endsWith("]"))
        ) {
          const formatted = formatJsonWithVariables(innerTrimmed);
          if (formatted.ok) {
            return {
              isEscapedJson: true,
              unescapedFormatted: formatted.text,
            };
          }
        }
      }
    } catch {
      // Not a valid quoted JSON string
    }
  }

  // Case 2: Unquoted escaped JSON snippet from logs ({\"code\":200,\"msg\":\"ok\"})
  if (
    (trimmed.startsWith('{\\"') && trimmed.endsWith("}")) ||
    (trimmed.startsWith('[\\"') && trimmed.endsWith("]"))
  ) {
    try {
      const unescaped: unknown = JSON.parse(`"${trimmed}"`);
      if (typeof unescaped === "string") {
        const formatted = formatJsonWithVariables(unescaped.trim());
        if (formatted.ok) {
          return {
            isEscapedJson: true,
            unescapedFormatted: formatted.text,
          };
        }
      }
    } catch {
      // Ignore malformed snippet
    }
  }

  return { isEscapedJson: false };
}

/**
 * Decide whether pasting into an empty editor should auto-beautify compact single-line JSON.
 * Returns the formatted text when applicable, or null to keep original pasted text.
 */
export function getAutoBeautifiedPaste(
  currentText: string,
  pastedText: string,
): string | null {
  if (currentText.trim().length > 0) return null;
  const trimmed = pastedText.trim();
  if (!trimmed || trimmed.includes("\n")) return null;
  if (
    !(
      (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
      (trimmed.startsWith("[") && trimmed.endsWith("]"))
    )
  ) {
    return null;
  }
  const formatted = formatJsonWithVariables(trimmed);
  if (!formatted.ok || formatted.text === trimmed) return null;
  return formatted.text;
}

/**
 * Compute UTF-8 byte length of a string.
 */
export function getUtf8ByteLength(text: string): number {
  if (!text) return 0;
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(text).length;
  }
  return text.length;
}

/* ==================== Syntax Highlighting Tokenizer ==================== */

function pushStringWithVariables(
  tokens: JsonHighlightToken[],
  raw: string,
  baseKind: "key" | "string",
  scope?: VariableScope,
): void {
  if (!raw.includes("{{")) {
    tokens.push({ kind: baseKind, text: raw });
    return;
  }
  const regex = new RegExp(VARIABLE_TOKEN_REGEX.source, "g");
  let lastIdx = 0;
  let match: RegExpExecArray | null = regex.exec(raw);
  while (match !== null) {
    if (match.index > lastIdx) {
      tokens.push({ kind: baseKind, text: raw.slice(lastIdx, match.index) });
    }
    const varName = match[1].trim();
    const isResolved = scope ? scope.map.has(varName) : true;
    tokens.push({
      kind: isResolved ? "var" : "var-unresolved",
      text: match[0],
    });
    lastIdx = match.index + match[0].length;
    match = regex.exec(raw);
  }
  if (lastIdx < raw.length) {
    tokens.push({ kind: baseKind, text: raw.slice(lastIdx) });
  }
}

/**
 * Tokenize JSON (with {{var}} placeholders) into character-exact highlight spans.
 * Concatenating all token.text values ALWAYS equals the original input verbatim.
 */
export function tokenizeJsonForHighlight(
  text: string,
  scope?: VariableScope,
): JsonHighlightToken[] {
  if (!text) return [];
  const tokens: JsonHighlightToken[] = [];
  let i = 0;

  while (i < text.length) {
    const ch = text[i];

    // Whitespace
    if (/\s/.test(ch)) {
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) j += 1;
      tokens.push({ kind: "plain", text: text.slice(i, j) });
      i = j;
      continue;
    }

    // Bare {{var}} template token
    if (ch === "{" && text[i + 1] === "{") {
      const closeIdx = text.indexOf("}}", i + 2);
      if (closeIdx !== -1) {
        const rawVar = text.slice(i, closeIdx + 2);
        if (
          !rawVar.includes("\n") &&
          /^\{\{\s*[^{}\s][^{}]*?\s*\}\}$/.test(rawVar)
        ) {
          const varName = rawVar.slice(2, -2).trim();
          const isResolved = scope ? scope.map.has(varName) : true;
          tokens.push({
            kind: isResolved ? "var" : "var-unresolved",
            text: rawVar,
          });
          i = closeIdx + 2;
          continue;
        }
      }
    }

    // String or object Key
    if (ch === '"') {
      let j = i + 1;
      while (j < text.length) {
        if (text[j] === "\\" && j + 1 < text.length) {
          j += 2;
          continue;
        }
        if (text[j] === '"') {
          j += 1;
          break;
        }
        if (text[j] === "\n") {
          break;
        }
        j += 1;
      }
      const rawStr = text.slice(i, j);
      // Look ahead past whitespace for ':' to classify as object key
      let k = j;
      while (k < text.length && (text[k] === " " || text[k] === "\t")) k += 1;
      const isKey = text[k] === ":";
      pushStringWithVariables(tokens, rawStr, isKey ? "key" : "string", scope);
      i = j;
      continue;
    }

    // Punctuation & brackets
    if (
      ch === "{" ||
      ch === "}" ||
      ch === "[" ||
      ch === "]" ||
      ch === ":" ||
      ch === ","
    ) {
      tokens.push({ kind: "punct", text: ch });
      i += 1;
      continue;
    }

    // Number literal
    if (ch === "-" || (ch >= "0" && ch <= "9")) {
      const numMatch = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(
        text.slice(i),
      );
      if (numMatch) {
        tokens.push({ kind: "number", text: numMatch[0] });
        i += numMatch[0].length;
        continue;
      }
    }

    // Boolean / null keywords
    if (text.startsWith("true", i) && !/[A-Za-z0-9_]/.test(text[i + 4] ?? "")) {
      tokens.push({ kind: "boolean", text: "true" });
      i += 4;
      continue;
    }
    if (
      text.startsWith("false", i) &&
      !/[A-Za-z0-9_]/.test(text[i + 5] ?? "")
    ) {
      tokens.push({ kind: "boolean", text: "false" });
      i += 5;
      continue;
    }
    if (text.startsWith("null", i) && !/[A-Za-z0-9_]/.test(text[i + 4] ?? "")) {
      tokens.push({ kind: "null", text: "null" });
      i += 4;
      continue;
    }

    // Fallback plain character
    tokens.push({ kind: "plain", text: ch });
    i += 1;
  }

  return tokens;
}

/* ==================== IDE Editing Transformations ==================== */

const INDENT_UNIT = "  ";

/**
 * Apply Tab (indent by 2 spaces) or Shift+Tab (outdent up to 2 spaces) across single cursor or multiline selection.
 */
export function applyTabIndent(
  text: string,
  selStart: number,
  selEnd: number,
  isShift: boolean,
): EditorTextEdit {
  if (!isShift && selStart === selEnd) {
    const next = text.slice(0, selStart) + INDENT_UNIT + text.slice(selEnd);
    return {
      text: next,
      selectionStart: selStart + INDENT_UNIT.length,
      selectionEnd: selStart + INDENT_UNIT.length,
    };
  }

  const lineStart = text.lastIndexOf("\n", selStart - 1) + 1;
  const endLineBreak = text.indexOf("\n", selEnd);
  const lineEnd = endLineBreak === -1 ? text.length : endLineBreak;
  const block = text.slice(lineStart, lineEnd);
  const lines = block.split("\n");

  let firstLineDelta = 0;
  let totalDelta = 0;

  const updatedLines = lines.map((line, idx) => {
    if (!isShift) {
      if (idx === 0) firstLineDelta = INDENT_UNIT.length;
      totalDelta += INDENT_UNIT.length;
      return INDENT_UNIT + line;
    }

    let removed = 0;
    if (line.startsWith(INDENT_UNIT)) removed = 2;
    else if (line.startsWith(" ") || line.startsWith("\t")) removed = 1;

    if (idx === 0) firstLineDelta = -removed;
    totalDelta -= removed;
    return line.slice(removed);
  });

  const nextText =
    text.slice(0, lineStart) + updatedLines.join("\n") + text.slice(lineEnd);

  const nextStart = Math.max(lineStart, selStart + firstLineDelta);
  const nextEnd = Math.max(nextStart, selEnd + totalDelta);

  return {
    text: nextText,
    selectionStart: nextStart,
    selectionEnd: nextEnd,
  };
}

const CLOSE_PAIR_MAP: Record<string, string> = {
  "{": "}",
  "[": "]",
  '"': '"',
};

/**
 * Apply auto-closing for `{`, `[`, `"`, skip-over for closing `}`, `]`, `"`,
 * or paired deletion on Backspace. Returns null if default browser handling should run.
 */
export function applyAutoPairKey(
  text: string,
  selStart: number,
  selEnd: number,
  key: string,
): EditorTextEdit | null {
  if (key === "Backspace" && selStart === selEnd && selStart > 0) {
    const prev = text[selStart - 1];
    const next = text[selStart];
    if (CLOSE_PAIR_MAP[prev] === next) {
      return {
        text: text.slice(0, selStart - 1) + text.slice(selStart + 1),
        selectionStart: selStart - 1,
        selectionEnd: selStart - 1,
      };
    }
    return null;
  }

  // Skip over matching closing delimiter when cursor is right before it
  if (
    selStart === selEnd &&
    (key === "}" || key === "]" || key === '"') &&
    text[selStart] === key
  ) {
    // For `"`, skip only if not preceded by an odd number of backslashes
    if (key === '"') {
      let bs = 0;
      let idx = selStart - 1;
      while (idx >= 0 && text[idx] === "\\") {
        bs += 1;
        idx -= 1;
      }
      if (bs % 2 === 1) return null;
    }
    return {
      text,
      selectionStart: selStart + 1,
      selectionEnd: selStart + 1,
    };
  }

  const closing = CLOSE_PAIR_MAP[key];
  if (!closing) return null;

  // Do not auto-close `"` if typing inside an escaped sequence (`\"`) or immediately before a word char
  if (key === '"' && selStart === selEnd) {
    let bs = 0;
    let idx = selStart - 1;
    while (idx >= 0 && text[idx] === "\\") {
      bs += 1;
      idx -= 1;
    }
    if (bs % 2 === 1) return null;
    const after = text[selStart] ?? "";
    if (/[A-Za-z0-9_]/.test(after)) return null;
  }

  // Wrap selection or insert empty pair with cursor centered
  const selected = text.slice(selStart, selEnd);
  const inserted = `${key}${selected}${closing}`;
  const nextText = text.slice(0, selStart) + inserted + text.slice(selEnd);
  return {
    text: nextText,
    selectionStart: selStart + 1,
    selectionEnd: selStart + 1 + selected.length,
  };
}

/**
 * Apply smart Enter inside JSON:
 * - Between `{` & `}` or `[` & `]`: expands into a properly indented 3-line block.
 * - After opening `{` or `[`: adds one extra indent level.
 * - Otherwise: inherits current line's leading whitespace.
 */
export function applySmartEnter(
  text: string,
  selStart: number,
  selEnd: number,
): EditorTextEdit {
  const lineStart = text.lastIndexOf("\n", selStart - 1) + 1;
  const currentLineBefore = text.slice(lineStart, selStart);
  const indentMatch = /^[ \t]*/.exec(currentLineBefore);
  const baseIndent = indentMatch ? indentMatch[0] : "";

  const prevNonSpace = text.slice(0, selStart).trimEnd().slice(-1);
  const nextNonSpace = text.slice(selEnd).trimStart().slice(0, 1);

  const isBetweenBraces =
    (prevNonSpace === "{" && nextNonSpace === "}") ||
    (prevNonSpace === "[" && nextNonSpace === "]");

  if (isBetweenBraces) {
    const innerIndent = baseIndent + INDENT_UNIT;
    const insertion = `\n${innerIndent}\n${baseIndent}`;
    const nextText = text.slice(0, selStart) + insertion + text.slice(selEnd);
    const cursorPos = selStart + 1 + innerIndent.length;
    return {
      text: nextText,
      selectionStart: cursorPos,
      selectionEnd: cursorPos,
    };
  }

  const nextIndent =
    prevNonSpace === "{" || prevNonSpace === "["
      ? baseIndent + INDENT_UNIT
      : baseIndent;
  const insertion = `\n${nextIndent}`;
  const nextText = text.slice(0, selStart) + insertion + text.slice(selEnd);
  const cursorPos = selStart + insertion.length;
  return {
    text: nextText,
    selectionStart: cursorPos,
    selectionEnd: cursorPos,
  };
}

/* ==================== Header Content-Type Auto-Sync ==================== */

/**
 * Ensure `Content-Type: application/json` exists when switching Body mode to JSON.
 * Does NOT overwrite an existing enabled Content-Type header that already mentions `json`
 * (e.g. `application/json; charset=utf-8` or `application/vnd.api+json`).
 */
export function ensureJsonContentTypeHeader(
  headers: KeyValueRow[],
): KeyValueRow[] {
  const existingIdx = headers.findIndex(
    (h) => h.key.trim().toLowerCase() === "content-type",
  );

  if (existingIdx !== -1) {
    const existing = headers[existingIdx];
    if (existing.enabled && existing.value.toLowerCase().includes("json")) {
      return headers;
    }
    return headers.map((h, idx) =>
      idx === existingIdx
        ? {
            ...h,
            enabled: true,
            value: h.value.toLowerCase().includes("json")
              ? h.value
              : "application/json",
          }
        : h,
    );
  }

  return [
    ...headers,
    createEmptyKeyValueRow({
      key: "Content-Type",
      value: "application/json",
      enabled: true,
    }),
  ];
}
