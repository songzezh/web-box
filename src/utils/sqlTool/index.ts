/**
 * @file Public entrypoint for T-30 SQL Formatter / Minifier / Validator (FEAT-T-30).
 * Pure local browser memory execution; never connects to databases, never executes
 * SQL, never logs user input/output, and never persists data.
 */
import {
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
} from "../jsonTool/position.ts";
import { checkSqlCapabilities } from "./capabilities.ts";
import { formatSqlTokens, minifySqlTokens } from "./formatter.ts";
import {
  shouldDegradeHighlight,
  tokenizeSqlForHighlight,
  type HighlightKind,
  type SqlHighlightSegment,
} from "./highlighter.ts";
import { lexSql } from "./lexer.ts";
import {
  SQL_CANDIDATE_WHITELIST,
  SQL_TOOL_LIMITS,
  type SqlCapabilities,
  type SqlCommaPosition,
  type SqlDialect,
  type SqlError,
  type SqlErrorCategory,
  type SqlErrorCode,
  type SqlIndent,
  type SqlKeywordCase,
  type SqlLinesBetweenQueries,
  type SqlOperation,
  type SqlPosition,
  type SqlProcessFailure,
  type SqlProcessOptions,
  type SqlProcessResult,
  type SqlProcessSuccess,
  type SqlStats,
  type SqlToken,
  type SqlTokenType,
  type SqlToolLimits,
} from "./types.ts";

export {
  SQL_CANDIDATE_WHITELIST,
  SQL_TOOL_LIMITS,
  checkSqlCapabilities,
  formatSqlTokens,
  getCodePointSelectionEnd,
  lexSql,
  minifySqlTokens,
  positionToUtf16Offset,
  shouldDegradeHighlight,
  tokenizeSqlForHighlight,
  utf16OffsetToPosition,
};

export type {
  HighlightKind,
  SqlCapabilities,
  SqlCommaPosition,
  SqlDialect,
  SqlError,
  SqlErrorCategory,
  SqlErrorCode,
  SqlHighlightSegment,
  SqlIndent,
  SqlKeywordCase,
  SqlLinesBetweenQueries,
  SqlOperation,
  SqlPosition,
  SqlProcessFailure,
  SqlProcessOptions,
  SqlProcessResult,
  SqlProcessSuccess,
  SqlStats,
  SqlToken,
  SqlTokenType,
  SqlToolLimits,
};

function nowMs(): number {
  if (
    typeof performance !== "undefined" &&
    typeof performance.now === "function"
  ) {
    return performance.now();
  }
  return Date.now();
}

function measureUtf8Bytes(text: string): number {
  return new TextEncoder().encode(text).byteLength;
}

/**
 * Validate options against explicit candidate whitelist, check local capabilities,
 * lex/validate SQL, and run format / minify / validate cleanly.
 */
export function processSql(
  source: string,
  options: SqlProcessOptions,
): SqlProcessResult {
  const startedAt = nowMs();
  const operation = options.operation;
  const dialect = options.dialect ?? SQL_CANDIDATE_WHITELIST.defaultDialect;
  const indent = options.indent ?? SQL_CANDIDATE_WHITELIST.defaultIndent;
  const keywordCase =
    options.keywordCase ?? SQL_CANDIDATE_WHITELIST.defaultKeywordCase;
  const commaPosition =
    options.commaPosition ?? SQL_CANDIDATE_WHITELIST.defaultCommaPosition;
  const linesBetweenQueries =
    options.linesBetweenQueries ??
    SQL_CANDIDATE_WHITELIST.defaultLinesBetweenQueries;
  const stripCommentsOnMinify =
    options.stripCommentsOnMinify ??
    SQL_CANDIDATE_WHITELIST.defaultStripCommentsOnMinify;

  // 1. Validate options against explicit whitelist
  if (
    !SQL_CANDIDATE_WHITELIST.dialects.includes(dialect) ||
    !SQL_CANDIDATE_WHITELIST.indentOptions.includes(indent) ||
    !SQL_CANDIDATE_WHITELIST.keywordCaseOptions.includes(keywordCase) ||
    !SQL_CANDIDATE_WHITELIST.commaPositionOptions.includes(commaPosition) ||
    !SQL_CANDIDATE_WHITELIST.linesBetweenQueriesOptions.includes(
      linesBetweenQueries,
    )
  ) {
    return {
      ok: false,
      operation,
      dialect: SQL_CANDIDATE_WHITELIST.dialects.includes(dialect)
        ? dialect
        : SQL_CANDIDATE_WHITELIST.defaultDialect,
      bomIgnored: false,
      error: {
        code: "INVALID_OPTION",
        category: "syntax",
      },
    };
  }

  // 2. Check local capabilities before processing
  const cap = checkSqlCapabilities(options.capabilitiesOverride);
  if (!cap.available) {
    return {
      ok: false,
      operation,
      dialect,
      bomIgnored: false,
      error: {
        code: "CAPABILITY_UNAVAILABLE",
        category: "capability",
      },
    };
  }

  const limits: SqlToolLimits = {
    ...SQL_TOOL_LIMITS,
    ...options.limits,
  };

  // 3. Lex, validate, and transform inside guarded runtime catch
  try {
    const lexed = lexSql(source, dialect, limits);
    if (!lexed.ok) {
      return {
        ok: false,
        operation,
        dialect,
        bomIgnored: lexed.bomIgnored,
        inputBytes: lexed.inputBytes,
        error: lexed.error,
      };
    }

    const durationMs = Math.max(0, Number((nowMs() - startedAt).toFixed(2)));
    const stats: SqlStats = {
      statementCount: lexed.statementCount,
      tokenCount: lexed.tokens.length,
      commentCount: lexed.commentCount,
      maxParenDepth: lexed.maxParenDepth,
      durationMs,
    };

    if (operation === "validate") {
      return {
        ok: true,
        operation,
        dialect,
        bomIgnored: lexed.bomIgnored,
        inputBytes: lexed.inputBytes,
        stats,
      };
    }

    const output =
      operation === "format"
        ? formatSqlTokens(lexed.tokens, {
            indent,
            keywordCase,
            commaPosition,
            linesBetweenQueries,
          })
        : minifySqlTokens(lexed.tokens, {
            stripCommentsOnMinify,
          });

    const finalDurationMs = Math.max(
      0,
      Number((nowMs() - startedAt).toFixed(2)),
    );

    return {
      ok: true,
      operation,
      dialect,
      bomIgnored: lexed.bomIgnored,
      inputBytes: lexed.inputBytes,
      outputBytes: measureUtf8Bytes(output),
      output,
      stats: {
        ...stats,
        durationMs: finalDurationMs,
      },
    };
  } catch {
    return {
      ok: false,
      operation,
      dialect,
      bomIgnored: false,
      error: {
        code: "RUNTIME_ERROR",
        category: "runtime",
      },
    };
  }
}
