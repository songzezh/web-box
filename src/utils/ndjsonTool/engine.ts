/**
 * @file Pure-function, lossless NDJSON <-> JSON Array & NDJSON Normalization engine
 * for T-32 (FEAT-T-32).
 *
 * Guarantees:
 * - Zero UI dependencies, zero network calls, zero browser storage, zero logging.
 * - Zero `eval` / `new Function`; zero reliance on native `JSON.parse` / `JSON.stringify`.
 * - Reuses T-02 (`src/utils/jsonTool/`) RFC 8259 iterative parser, lossless AST serializer,
 *   and 1-based Unicode code-point position semantics (`CRLF` / `LF` / `CR` = 1 break,
 *   `\t` = 1 col, leading `U+FEFF` BOM = line 1 col 1).
 * - Strict line splitting on `\r\n`, `\n`, `\r` ONLY (never splits on U+2028 / U+2029 / U+0085).
 * - Preserves large integers (> Number.MAX_SAFE_INTEGER), `-0`, decimal notation (`1.0`),
 *   raw escape sequences, object key order, and duplicate keys without silent loss.
 * - All-or-nothing semantics: never emits partial/corrupted JSON array on NDJSON line errors.
 * - Sanitized error payloads: never embeds raw user input text.
 */
import {
  BOM_CODE_UNIT,
  formatJsonAst,
  minifyJsonAst,
  parseJsonRfc8259,
  type DuplicateKeyWarning,
  type JsonAstNode,
  type JsonPosition,
  type UnpairedSurrogateWarning,
} from "../jsonTool/index.ts";
import {
  NDJSON_CANDIDATE_WHITELIST,
  NDJSON_TOOL_LIMITS,
  type NdjsonBlankLinePolicy,
  type NdjsonError,
  type NdjsonJsonIndent,
  type NdjsonLineError,
  type NdjsonOperation,
  type NdjsonProcessOptions,
  type NdjsonProcessResult,
  type NdjsonTopLevelKind,
  type NdjsonTopLevelTypeCounts,
  type NdjsonWarningsSummary,
} from "./types.ts";

const VALID_OPERATIONS = new Set<NdjsonOperation>(
  NDJSON_CANDIDATE_WHITELIST.operations,
);
const VALID_INDENTS = new Set<NdjsonJsonIndent>(
  NDJSON_CANDIDATE_WHITELIST.jsonIndents,
);
const VALID_BLANK_POLICIES = new Set<NdjsonBlankLinePolicy>(
  NDJSON_CANDIDATE_WHITELIST.blankLinePolicies,
);

function isHighSurrogate(cu: number): boolean {
  return cu >= 0xd800 && cu <= 0xdbff;
}

function isLowSurrogate(cu: number): boolean {
  return cu >= 0xdc00 && cu <= 0xdfff;
}

function nowMs(): number {
  if (
    typeof performance !== "undefined" &&
    typeof performance.now === "function"
  ) {
    return performance.now();
  }
  return Date.now();
}

/**
 * Single-pass O(n) text statistics aligned with T-02 line-break & UTF-8 byte rules
 * (`CRLF` / `LF` / `CR` each count as 1 line break).
 */
export function measureNdjsonTextStats(text: string): {
  lines: number;
  bytes: number;
  codePoints: number;
} {
  const len = text.length;
  if (len === 0) return { lines: 0, bytes: 0, codePoints: 0 };

  let lines = 1;
  let bytes = 0;
  let codePoints = 0;

  for (let i = 0; i < len; ) {
    const cu = text.charCodeAt(i);
    if (cu === 0x0d) {
      if (i + 1 < len && text.charCodeAt(i + 1) === 0x0a) {
        bytes += 2;
        i += 2;
      } else {
        bytes += 1;
        i += 1;
      }
      lines += 1;
      codePoints += 1;
    } else if (cu === 0x0a) {
      bytes += 1;
      i += 1;
      lines += 1;
      codePoints += 1;
    } else if (
      isHighSurrogate(cu) &&
      i + 1 < len &&
      isLowSurrogate(text.charCodeAt(i + 1))
    ) {
      bytes += 4;
      i += 2;
      codePoints += 1;
    } else {
      if (cu <= 0x7f) {
        bytes += 1;
      } else if (cu <= 0x7ff) {
        bytes += 2;
      } else {
        bytes += 3;
      }
      i += 1;
      codePoints += 1;
    }
  }

  return { lines, bytes, codePoints };
}

/**
 * Measure exact UTF-8 byte length of a valid output string in O(n) with O(1) memory.
 */
function measureUtf8Bytes(text: string): number {
  const len = text.length;
  let bytes = 0;
  for (let i = 0; i < len; ) {
    const cu = text.charCodeAt(i);
    if (
      isHighSurrogate(cu) &&
      i + 1 < len &&
      isLowSurrogate(text.charCodeAt(i + 1))
    ) {
      bytes += 4;
      i += 2;
    } else if (cu <= 0x7f) {
      bytes += 1;
      i += 1;
    } else if (cu <= 0x7ff) {
      bytes += 2;
      i += 1;
    } else {
      bytes += 3;
      i += 1;
    }
  }
  return bytes;
}

interface PrecheckSuccess {
  ok: true;
  hasLeadingBom: boolean;
  utf8Bytes: number;
}

interface PrecheckFailure {
  ok: false;
  hasLeadingBom: boolean;
  error: NdjsonError;
}

/**
 * Single-pass O(n) input precheck:
 * - Fast-path rejects `source.length > maxInputBytes` WITHOUT misrepresenting
 *   UTF-16 code-unit length as exact `actualBytes` (sets `minBytes` instead).
 * - Rejects empty input (`EMPTY_INPUT`).
 * - Rejects raw unpaired UTF-16 surrogates with exact 1-based global `{ line, column }`.
 * - Detects leading `U+FEFF` BOM at index 0.
 * - Computes exact UTF-8 byte length when within limit.
 */
function precheckNdjsonInput(
  source: string,
  maxInputBytes: number,
): PrecheckSuccess | PrecheckFailure {
  const len = source.length;
  const hasLeadingBom = len > 0 && source.charCodeAt(0) === BOM_CODE_UNIT;

  if (len === 0) {
    return {
      ok: false,
      hasLeadingBom: false,
      error: { code: "EMPTY_INPUT" },
    };
  }

  // Every UTF-16 code unit encodes to >= 1 UTF-8 byte (surrogate pair: 2 -> 4 bytes).
  if (len > maxInputBytes) {
    return {
      ok: false,
      hasLeadingBom,
      error: {
        code: "INPUT_TOO_LARGE",
        minBytes: len,
        maxBytes: maxInputBytes,
      },
    };
  }

  let utf8Bytes = 0;
  let line = 1;
  let column = 1;

  for (let i = 0; i < len; ) {
    const cu = source.charCodeAt(i);

    if (isHighSurrogate(cu)) {
      if (i + 1 < len && isLowSurrogate(source.charCodeAt(i + 1))) {
        utf8Bytes += 4;
        if (utf8Bytes > maxInputBytes) {
          return {
            ok: false,
            hasLeadingBom,
            error: {
              code: "INPUT_TOO_LARGE",
              minBytes: utf8Bytes,
              maxBytes: maxInputBytes,
            },
          };
        }
        i += 2;
        column += 1;
        continue;
      }
      return {
        ok: false,
        hasLeadingBom,
        error: {
          code: "INVALID_RAW_SURROGATE",
          position: { line, column },
        },
      };
    }

    if (isLowSurrogate(cu)) {
      return {
        ok: false,
        hasLeadingBom,
        error: {
          code: "INVALID_RAW_SURROGATE",
          position: { line, column },
        },
      };
    }

    if (cu <= 0x7f) {
      utf8Bytes += 1;
    } else if (cu <= 0x7ff) {
      utf8Bytes += 2;
    } else {
      utf8Bytes += 3;
    }

    if (utf8Bytes > maxInputBytes) {
      return {
        ok: false,
        hasLeadingBom,
        error: {
          code: "INPUT_TOO_LARGE",
          minBytes: utf8Bytes,
          maxBytes: maxInputBytes,
        },
      };
    }

    if (cu === 0x0d) {
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        utf8Bytes += 1;
        if (utf8Bytes > maxInputBytes) {
          return {
            ok: false,
            hasLeadingBom,
            error: {
              code: "INPUT_TOO_LARGE",
              minBytes: utf8Bytes,
              maxBytes: maxInputBytes,
            },
          };
        }
        i += 2;
      } else {
        i += 1;
      }
      line += 1;
      column = 1;
    } else if (cu === 0x0a) {
      i += 1;
      line += 1;
      column = 1;
    } else {
      i += 1;
      column += 1;
    }
  }

  return { ok: true, hasLeadingBom, utf8Bytes };
}

/**
 * Check if `source` contains only RFC 8259 whitespace (` `, `\t`, `\r`, `\n`)
 * after optionally skipping the single leading `U+FEFF` BOM at index 0.
 */
function isJsonWhitespaceOnly(source: string, hasLeadingBom: boolean): boolean {
  let i = hasLeadingBom ? 1 : 0;
  const len = source.length;
  while (i < len) {
    const cu = source.charCodeAt(i);
    if (cu !== 0x20 && cu !== 0x09 && cu !== 0x0a && cu !== 0x0d) {
      return false;
    }
    i += 1;
  }
  return true;
}

/**
 * Check if a single NDJSON line (containing no `\r`/`\n`) is blank:
 * only ASCII space (`0x20`) or tab (`0x09`), ignoring leading BOM on line 1 only.
 * Non-leading `U+FEFF` or other Unicode whitespace is NOT considered blank so it
 * will be strictly diagnosed by the RFC 8259 parser.
 */
function isBlankNdjsonLine(
  lineText: string,
  ignoreLeadingBom: boolean,
): boolean {
  let i = ignoreLeadingBom && lineText.charCodeAt(0) === BOM_CODE_UNIT ? 1 : 0;
  const len = lineText.length;
  while (i < len) {
    const cu = lineText.charCodeAt(i);
    if (cu !== 0x20 && cu !== 0x09) {
      return false;
    }
    i += 1;
  }
  return true;
}

/**
 * Find the 1-based global position of the first non-whitespace token in `source`
 * (used for `TOP_LEVEL_NOT_ARRAY` click-to-jump navigation).
 */
function findFirstTokenPosition(
  source: string,
  hasLeadingBom: boolean,
): JsonPosition {
  const len = source.length;
  let i = 0;
  let line = 1;
  let column = 1;

  if (hasLeadingBom && len > 0 && source.charCodeAt(0) === BOM_CODE_UNIT) {
    i = 1;
    column = 2;
  }

  while (i < len) {
    const cu = source.charCodeAt(i);
    if (cu === 0x20 || cu === 0x09) {
      i += 1;
      column += 1;
    } else if (cu === 0x0d) {
      if (i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        i += 2;
      } else {
        i += 1;
      }
      line += 1;
      column = 1;
    } else if (cu === 0x0a) {
      i += 1;
      line += 1;
      column = 1;
    } else {
      return { line, column };
    }
  }

  return { line, column };
}

/**
 * Iterative container nesting depth check on a parsed `JsonAstNode`.
 * Returns `true` if container nesting depth stays within `maxDepth`.
 */
function isWithinNestingDepth(root: JsonAstNode, maxDepth: number): boolean {
  const stack: Array<{ node: JsonAstNode; depth: number }> = [
    { node: root, depth: 0 },
  ];

  while (stack.length > 0) {
    const { node, depth } = stack.pop()!;
    if (node.type === "object") {
      const nextDepth = depth + 1;
      if (nextDepth > maxDepth) return false;
      const { members } = node;
      for (let i = 0; i < members.length; i += 1) {
        const val = members[i].value;
        if (val.type === "object" || val.type === "array") {
          stack.push({ node: val, depth: nextDepth });
        }
      }
    } else if (node.type === "array") {
      const nextDepth = depth + 1;
      if (nextDepth > maxDepth) return false;
      const { elements } = node;
      for (let i = 0; i < elements.length; i += 1) {
        const el = elements[i];
        if (el.type === "object" || el.type === "array") {
          stack.push({ node: el, depth: nextDepth });
        }
      }
    }
  }

  return true;
}

function getAstTopLevelKind(node: JsonAstNode): NdjsonTopLevelKind {
  if (node.type === "object") return "object";
  if (node.type === "array") return "array";
  if (node.type === "string") return "string";
  if (node.type === "number") return "number";
  return node.raw === "null" ? "null" : "boolean";
}

function createEmptyTypeCounts(): NdjsonTopLevelTypeCounts {
  return {
    object: 0,
    array: 0,
    string: 0,
    number: 0,
    boolean: 0,
    null: 0,
  };
}

interface RawLineSlice {
  /** 1-based global line number. */
  lineNumber: number;
  text: string;
}

/**
 * Strictly split input on `\r\n`, `\n`, `\r` ONLY.
 * - Never splits on U+2028, U+2029, or U+0085.
 * - Properly handles a single trailing line terminator at EOF without fabricating
 *   an extra blank line.
 */
function splitStrictLines(source: string): RawLineSlice[] {
  const slices: RawLineSlice[] = [];
  const len = source.length;
  let lineStart = 0;
  let lineNumber = 1;
  let i = 0;

  while (i < len) {
    const cu = source.charCodeAt(i);
    if (cu === 0x0d || cu === 0x0a) {
      slices.push({
        lineNumber,
        text: source.slice(lineStart, i),
      });
      if (cu === 0x0d && i + 1 < len && source.charCodeAt(i + 1) === 0x0a) {
        i += 2;
      } else {
        i += 1;
      }
      lineStart = i;
      lineNumber += 1;
    } else {
      i += 1;
    }
  }

  // Only emit the trailing segment if input did not end right after a line break.
  if (lineStart < len) {
    slices.push({
      lineNumber,
      text: source.slice(lineStart, len),
    });
  }

  return slices;
}

function runNdjsonLineMode(
  source: string,
  operation: "ndjson-to-json" | "normalize-ndjson",
  indent: NdjsonJsonIndent,
  blankLinePolicy: NdjsonBlankLinePolicy,
  trailingNewline: boolean,
  hasLeadingBom: boolean,
  inputBytes: number,
  maxRecords: number,
  maxNestingDepth: number,
  maxDiagnostics: number,
  startedAt: number,
): NdjsonProcessResult {
  if (isJsonWhitespaceOnly(source, hasLeadingBom)) {
    return {
      ok: false,
      operation,
      hasLeadingBom,
      inputBytes,
      durationMs: Math.max(0, nowMs() - startedAt),
      error: { code: "NO_RECORDS" },
    };
  }

  const lines = splitStrictLines(source);
  const astNodes: JsonAstNode[] = [];
  const typeCounts = createEmptyTypeCounts();

  const lineErrors: NdjsonLineError[] = [];
  let totalLineErrors = 0;
  let lineErrorsTruncated = false;

  const duplicateKeys: DuplicateKeyWarning[] = [];
  let totalDuplicateKeys = 0;
  let duplicateKeysTruncated = false;

  const unpairedSurrogates: UnpairedSurrogateWarning[] = [];
  let totalUnpairedSurrogates = 0;
  let unpairedSurrogatesTruncated = false;

  let recordCount = 0;
  let ignoredEmptyLines = 0;

  const recordLineError = (err: NdjsonLineError): void => {
    totalLineErrors += 1;
    if (lineErrors.length < maxDiagnostics) {
      lineErrors.push(err);
    } else {
      lineErrorsTruncated = true;
    }
  };

  for (let idx = 0; idx < lines.length; idx += 1) {
    const { lineNumber, text } = lines[idx];
    const isFirstLine = lineNumber === 1;
    const lineHasLeadingBom = isFirstLine && hasLeadingBom;

    if (isBlankNdjsonLine(text, lineHasLeadingBom)) {
      if (blankLinePolicy === "ignore") {
        ignoredEmptyLines += 1;
      } else {
        recordLineError({
          kind: "blank-line",
          line: lineNumber,
          column: lineHasLeadingBom ? 2 : 1,
        });
      }
      continue;
    }

    recordCount += 1;
    if (recordCount > maxRecords) {
      return {
        ok: false,
        operation,
        hasLeadingBom,
        inputBytes,
        durationMs: Math.max(0, nowMs() - startedAt),
        error: {
          code: "TOO_MANY_RECORDS",
          position: { line: lineNumber, column: lineHasLeadingBom ? 2 : 1 },
          actualRecords: recordCount,
          maxRecords,
        },
      };
    }

    const remainingDupBudget = Math.max(
      0,
      maxDiagnostics - duplicateKeys.length,
    );
    const remainingSurrogateBudget = Math.max(
      0,
      maxDiagnostics - unpairedSurrogates.length,
    );

    const parsed = parseJsonRfc8259(text, {
      buildAst: totalLineErrors === 0,
      hasLeadingBom: lineHasLeadingBom,
      maxDisplayedDuplicateKeyWarnings: remainingDupBudget,
      maxDisplayedSurrogateWarnings: remainingSurrogateBudget,
    });

    if (!parsed.ok) {
      recordLineError({
        kind: "syntax",
        line: lineNumber,
        column: parsed.error.position?.column ?? (lineHasLeadingBom ? 2 : 1),
        jsonErrorCode: parsed.error.code,
      });
      continue;
    }

    // Aggregate warnings with global 1-based line numbers
    if (parsed.warnings.totalDuplicateKeys > 0) {
      totalDuplicateKeys += parsed.warnings.totalDuplicateKeys;
      for (let w = 0; w < parsed.warnings.duplicateKeys.length; w += 1) {
        const item = parsed.warnings.duplicateKeys[w];
        if (duplicateKeys.length < maxDiagnostics) {
          duplicateKeys.push({
            kind: "duplicate-key",
            firstPosition: {
              line: lineNumber,
              column: item.firstPosition.column,
            },
            duplicatePosition: {
              line: lineNumber,
              column: item.duplicatePosition.column,
            },
            occurrence: item.occurrence,
          });
        } else {
          duplicateKeysTruncated = true;
        }
      }
      if (
        parsed.warnings.duplicateKeysTruncated ||
        totalDuplicateKeys > duplicateKeys.length
      ) {
        duplicateKeysTruncated = true;
      }
    }

    if (parsed.warnings.totalUnpairedSurrogates > 0) {
      totalUnpairedSurrogates += parsed.warnings.totalUnpairedSurrogates;
      for (let w = 0; w < parsed.warnings.unpairedSurrogates.length; w += 1) {
        const item = parsed.warnings.unpairedSurrogates[w];
        if (unpairedSurrogates.length < maxDiagnostics) {
          unpairedSurrogates.push({
            kind: "unpaired-surrogate-escape",
            position: {
              line: lineNumber,
              column: item.position.column,
            },
          });
        } else {
          unpairedSurrogatesTruncated = true;
        }
      }
      if (
        parsed.warnings.unpairedSurrogatesTruncated ||
        totalUnpairedSurrogates > unpairedSurrogates.length
      ) {
        unpairedSurrogatesTruncated = true;
      }
    }

    if (parsed.ast) {
      if (!isWithinNestingDepth(parsed.ast, maxNestingDepth)) {
        recordLineError({
          kind: "nesting-depth",
          line: lineNumber,
          column: lineHasLeadingBom ? 2 : 1,
          maxDepth: maxNestingDepth,
        });
        continue;
      }
      if (totalLineErrors === 0) {
        astNodes.push(parsed.ast);
        typeCounts[getAstTopLevelKind(parsed.ast)] += 1;
      }
    }
  }

  // All-or-nothing: any line error prevents partial output.
  if (totalLineErrors > 0) {
    const first = lineErrors[0];
    return {
      ok: false,
      operation,
      hasLeadingBom,
      inputBytes,
      durationMs: Math.max(0, nowMs() - startedAt),
      error: {
        code: "NDJSON_LINE_ERRORS",
        position: first
          ? { line: first.line, column: first.column }
          : undefined,
        lineErrors,
        totalLineErrors,
        lineErrorsTruncated,
      },
    };
  }

  if (recordCount === 0) {
    return {
      ok: false,
      operation,
      hasLeadingBom,
      inputBytes,
      durationMs: Math.max(0, nowMs() - startedAt),
      error: { code: "NO_RECORDS" },
    };
  }

  let output: string;
  if (operation === "ndjson-to-json") {
    const arrayAst: JsonAstNode = { type: "array", elements: astNodes };
    output =
      indent === "minify"
        ? minifyJsonAst(arrayAst)
        : formatJsonAst(arrayAst, indent);
  } else {
    const serializedLines = astNodes.map((node) => minifyJsonAst(node));
    output =
      serializedLines.join("\n") +
      (trailingNewline && serializedLines.length > 0 ? "\n" : "");
  }

  const warnings: NdjsonWarningsSummary = {
    duplicateKeys,
    totalDuplicateKeys,
    duplicateKeysTruncated,
    unpairedSurrogates,
    totalUnpairedSurrogates,
    unpairedSurrogatesTruncated,
  };

  return {
    ok: true,
    operation,
    output,
    recordCount,
    ignoredEmptyLines,
    indent,
    blankLinePolicy,
    trailingNewline,
    inputBytes,
    outputBytes: measureUtf8Bytes(output),
    durationMs: Math.max(0, nowMs() - startedAt),
    topLevelTypeCounts: typeCounts,
    hasLeadingBom,
    warnings,
    warningsTruncated: duplicateKeysTruncated || unpairedSurrogatesTruncated,
  };
}

function runJsonToNdjsonMode(
  source: string,
  indent: NdjsonJsonIndent,
  blankLinePolicy: NdjsonBlankLinePolicy,
  trailingNewline: boolean,
  hasLeadingBom: boolean,
  inputBytes: number,
  maxRecords: number,
  maxNestingDepth: number,
  maxDiagnostics: number,
  startedAt: number,
): NdjsonProcessResult {
  const operation: NdjsonOperation = "json-to-ndjson";

  if (isJsonWhitespaceOnly(source, hasLeadingBom)) {
    return {
      ok: false,
      operation,
      hasLeadingBom,
      inputBytes,
      durationMs: Math.max(0, nowMs() - startedAt),
      error: { code: "NO_RECORDS" },
    };
  }

  const parsed = parseJsonRfc8259(source, {
    buildAst: true,
    hasLeadingBom,
    maxDisplayedDuplicateKeyWarnings: maxDiagnostics,
    maxDisplayedSurrogateWarnings: maxDiagnostics,
  });

  if (!parsed.ok || !parsed.ast) {
    return {
      ok: false,
      operation,
      hasLeadingBom,
      inputBytes,
      durationMs: Math.max(0, nowMs() - startedAt),
      error: {
        code: "JSON_SYNTAX_ERROR",
        position: parsed.ok ? undefined : parsed.error.position,
        jsonErrorCode: parsed.ok ? "UNEXPECTED_TOKEN" : parsed.error.code,
      },
    };
  }

  if (!isWithinNestingDepth(parsed.ast, maxNestingDepth)) {
    return {
      ok: false,
      operation,
      hasLeadingBom,
      inputBytes,
      durationMs: Math.max(0, nowMs() - startedAt),
      error: {
        code: "MAX_NESTING_DEPTH_EXCEEDED",
        position: findFirstTokenPosition(source, hasLeadingBom),
        maxDepth: maxNestingDepth,
      },
    };
  }

  if (parsed.ast.type !== "array") {
    const actualTopLevelType = getAstTopLevelKind(parsed.ast) as Exclude<
      NdjsonTopLevelKind,
      "array"
    >;
    return {
      ok: false,
      operation,
      hasLeadingBom,
      inputBytes,
      durationMs: Math.max(0, nowMs() - startedAt),
      error: {
        code: "TOP_LEVEL_NOT_ARRAY",
        position: findFirstTokenPosition(source, hasLeadingBom),
        actualTopLevelType,
      },
    };
  }

  const elements = parsed.ast.elements;
  if (elements.length > maxRecords) {
    return {
      ok: false,
      operation,
      hasLeadingBom,
      inputBytes,
      durationMs: Math.max(0, nowMs() - startedAt),
      error: {
        code: "TOO_MANY_RECORDS",
        position: findFirstTokenPosition(source, hasLeadingBom),
        actualRecords: elements.length,
        maxRecords,
      },
    };
  }

  const typeCounts = createEmptyTypeCounts();
  const serializedLines: string[] = [];
  for (let i = 0; i < elements.length; i += 1) {
    const el = elements[i];
    typeCounts[getAstTopLevelKind(el)] += 1;
    serializedLines.push(minifyJsonAst(el));
  }

  const output =
    serializedLines.length === 0
      ? ""
      : serializedLines.join("\n") + (trailingNewline ? "\n" : "");

  const warnings: NdjsonWarningsSummary = {
    duplicateKeys: parsed.warnings.duplicateKeys,
    totalDuplicateKeys: parsed.warnings.totalDuplicateKeys,
    duplicateKeysTruncated: parsed.warnings.duplicateKeysTruncated,
    unpairedSurrogates: parsed.warnings.unpairedSurrogates,
    totalUnpairedSurrogates: parsed.warnings.totalUnpairedSurrogates,
    unpairedSurrogatesTruncated: parsed.warnings.unpairedSurrogatesTruncated,
  };

  return {
    ok: true,
    operation,
    output,
    recordCount: elements.length,
    ignoredEmptyLines: 0,
    indent,
    blankLinePolicy,
    trailingNewline,
    inputBytes,
    outputBytes: measureUtf8Bytes(output),
    durationMs: Math.max(0, nowMs() - startedAt),
    topLevelTypeCounts: typeCounts,
    hasLeadingBom,
    warnings,
    warningsTruncated:
      warnings.duplicateKeysTruncated || warnings.unpairedSurrogatesTruncated,
  };
}

/**
 * Execute an NDJSON conversion or normalization task strictly in local memory.
 */
export function processNdjson(
  source: string,
  options: NdjsonProcessOptions,
): NdjsonProcessResult {
  const startedAt = nowMs();
  const rawOperation = options?.operation;
  const safeOperation: NdjsonOperation = VALID_OPERATIONS.has(rawOperation)
    ? rawOperation
    : NDJSON_CANDIDATE_WHITELIST.defaultOperation;

  if (typeof source !== "string" || !VALID_OPERATIONS.has(rawOperation)) {
    return {
      ok: false,
      operation: safeOperation,
      hasLeadingBom: false,
      durationMs: Math.max(0, nowMs() - startedAt),
      error: { code: "INVALID_OPTIONS" },
    };
  }

  const indent: NdjsonJsonIndent =
    options.indent === undefined
      ? NDJSON_CANDIDATE_WHITELIST.defaultJsonIndent
      : options.indent;
  const blankLinePolicy: NdjsonBlankLinePolicy =
    options.blankLinePolicy === undefined
      ? NDJSON_CANDIDATE_WHITELIST.defaultBlankLinePolicy
      : options.blankLinePolicy;
  const trailingNewline =
    options.trailingNewline === undefined
      ? NDJSON_CANDIDATE_WHITELIST.defaultTrailingNewline
      : options.trailingNewline;

  const maxInputBytes =
    options.maxInputBytes ?? NDJSON_TOOL_LIMITS.maxInputBytes;
  const maxRecords = options.maxRecords ?? NDJSON_TOOL_LIMITS.maxRecords;
  const maxNestingDepth =
    options.maxNestingDepth ?? NDJSON_TOOL_LIMITS.maxNestingDepth;
  const maxDiagnostics =
    options.maxDiagnostics ?? NDJSON_TOOL_LIMITS.maxDiagnostics;

  if (
    !VALID_INDENTS.has(indent) ||
    !VALID_BLANK_POLICIES.has(blankLinePolicy) ||
    typeof trailingNewline !== "boolean" ||
    !Number.isFinite(maxInputBytes) ||
    maxInputBytes <= 0 ||
    !Number.isInteger(maxRecords) ||
    maxRecords <= 0 ||
    !Number.isInteger(maxNestingDepth) ||
    maxNestingDepth <= 0 ||
    !Number.isInteger(maxDiagnostics) ||
    maxDiagnostics < 0
  ) {
    return {
      ok: false,
      operation: rawOperation,
      hasLeadingBom: false,
      durationMs: Math.max(0, nowMs() - startedAt),
      error: { code: "INVALID_OPTIONS" },
    };
  }

  let hasLeadingBom = false;
  try {
    const precheck = precheckNdjsonInput(source, maxInputBytes);
    hasLeadingBom = precheck.hasLeadingBom;
    if (!precheck.ok) {
      return {
        ok: false,
        operation: rawOperation,
        hasLeadingBom,
        durationMs: Math.max(0, nowMs() - startedAt),
        error: precheck.error,
      };
    }

    if (rawOperation === "json-to-ndjson") {
      return runJsonToNdjsonMode(
        source,
        indent,
        blankLinePolicy,
        trailingNewline,
        hasLeadingBom,
        precheck.utf8Bytes,
        maxRecords,
        maxNestingDepth,
        maxDiagnostics,
        startedAt,
      );
    }

    return runNdjsonLineMode(
      source,
      rawOperation,
      indent,
      blankLinePolicy,
      trailingNewline,
      hasLeadingBom,
      precheck.utf8Bytes,
      maxRecords,
      maxNestingDepth,
      maxDiagnostics,
      startedAt,
    );
  } catch {
    return {
      ok: false,
      operation: rawOperation,
      hasLeadingBom,
      durationMs: Math.max(0, nowMs() - startedAt),
      error: { code: "RESOURCE_EXHAUSTED" },
    };
  }
}

export function ndjsonToJson(
  source: string,
  options?: Omit<NdjsonProcessOptions, "operation">,
): NdjsonProcessResult {
  return processNdjson(source, { ...options, operation: "ndjson-to-json" });
}

export function jsonToNdjson(
  source: string,
  options?: Omit<NdjsonProcessOptions, "operation">,
): NdjsonProcessResult {
  return processNdjson(source, { ...options, operation: "json-to-ndjson" });
}

export function normalizeNdjson(
  source: string,
  options?: Omit<NdjsonProcessOptions, "operation">,
): NdjsonProcessResult {
  return processNdjson(source, { ...options, operation: "normalize-ndjson" });
}
