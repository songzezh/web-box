/**
 * @file Pure React-safe SQL syntax tokenizer for output highlighting (T-30).
 * Never injects raw HTML strings, never uses dynamic code evaluation, and has
 * zero external dependencies. Returns flat token slices for `<span>` elements.
 */
import { lexSql } from "./lexer.ts";
import {
  SQL_TOOL_LIMITS,
  type SqlDialect,
  type SqlTokenType,
} from "./types.ts";

export type HighlightKind =
  | "keyword"
  | "string"
  | "number"
  | "comment"
  | "identifier"
  | "placeholder"
  | "operator"
  | "plain";

export interface SqlHighlightSegment {
  kind: HighlightKind;
  text: string;
}

function mapTokenTypeToHighlight(type: SqlTokenType): HighlightKind {
  switch (type) {
    case "keyword":
      return "keyword";
    case "string":
      return "string";
    case "number":
      return "number";
    case "comment_line":
    case "comment_block":
      return "comment";
    case "quoted_identifier":
      return "identifier";
    case "placeholder":
      return "placeholder";
    case "operator":
      return "operator";
    default:
      return "plain";
  }
}

/**
 * Determine whether output text should degrade to plain text rendering to avoid
 * DOM sluggishness on large SQL payloads.
 */
export function shouldDegradeHighlight(
  text: string,
  byteLength: number,
): boolean {
  if (byteLength > SQL_TOOL_LIMITS.highlightThresholdBytes) {
    return true;
  }
  let lines = 1;
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) === 0x0a) {
      lines += 1;
      if (lines > SQL_TOOL_LIMITS.highlightThresholdLines) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Tokenize formatted/minified SQL for safe React `<span>` highlighting.
 * Adjacent plain segments are coalesced to keep React node counts minimal.
 */
export function tokenizeSqlForHighlight(
  sql: string,
  dialect: SqlDialect,
): SqlHighlightSegment[] {
  if (!sql) return [];
  const lexed = lexSql(sql, dialect, SQL_TOOL_LIMITS);
  if (!lexed.ok) {
    return [{ kind: "plain", text: sql }];
  }

  const segments: SqlHighlightSegment[] = [];
  for (const tok of lexed.tokens) {
    const kind = mapTokenTypeToHighlight(tok.type);
    const prev = segments[segments.length - 1];
    if (prev && prev.kind === kind) {
      prev.text += tok.value;
    } else {
      segments.push({ kind, text: tok.value });
    }
  }
  return segments;
}
