/**
 * @file Core types, candidate whitelist (A-016), and resource limits (A-013)
 * for T-30 SQL Formatter (FEAT-T-30).
 *
 * Pure in-memory local execution; never connects to any database, never executes
 * SQL, never logs user content, and never persists data.
 */

export type SqlDialect =
  | "ansi"
  | "mysql"
  | "postgresql"
  | "sqlite"
  | "sqlserver"
  | "oracle";

export type SqlIndent = "2spaces" | "4spaces" | "tab";

export type SqlKeywordCase = "uppercase" | "lowercase" | "preserve";

export type SqlCommaPosition = "after" | "before";

export type SqlLinesBetweenQueries = 0 | 1 | 2;

export type SqlOperation = "format" | "minify" | "validate";

export interface SqlPosition {
  line: number;
  column: number;
}

export type SqlTokenType =
  | "keyword"
  | "identifier"
  | "quoted_identifier"
  | "string"
  | "number"
  | "comment_line"
  | "comment_block"
  | "operator"
  | "punctuation"
  | "placeholder"
  | "whitespace";

export interface SqlToken {
  type: SqlTokenType;
  value: string;
  /** Uppercase value cached for keywords, empty otherwise */
  upper?: string;
  /** UTF-16 start offset in source */
  start: number;
  /** UTF-16 exclusive end offset in source */
  end: number;
  /** 1-based line number (CRLF/LF/CR = 1 break) */
  line: number;
  /** 1-based Unicode code-point column (BOM = col 1) */
  column: number;
}

export interface SqlToolLimits {
  /** Candidate A-013 max UTF-8 input size in bytes (5 MiB). */
  maxInputBytes: number;
  /** Candidate A-013 max parenthesis nesting depth. */
  maxParenDepth: number;
  /** Candidate A-013 max token count per invocation. */
  maxTokens: number;
  /** Threshold in bytes above which browser UI offloads to Web Worker. */
  workerThresholdBytes: number;
  /** Threshold in bytes above which output syntax highlighting degrades to plain text. */
  highlightThresholdBytes: number;
  /** Threshold in lines above which output syntax highlighting degrades to plain text. */
  highlightThresholdLines: number;
}

export const SQL_TOOL_LIMITS: Readonly<SqlToolLimits> = Object.freeze({
  maxInputBytes: 5 * 1024 * 1024,
  maxParenDepth: 128,
  maxTokens: 500_000,
  workerThresholdBytes: 256 * 1024,
  highlightThresholdBytes: 256 * 1024,
  highlightThresholdLines: 10_000,
});

export interface SqlCandidateWhitelist {
  readonly freezeStatus: "candidate-unfrozen";
  readonly dialects: readonly SqlDialect[];
  readonly defaultDialect: SqlDialect;
  readonly indentOptions: readonly SqlIndent[];
  readonly defaultIndent: SqlIndent;
  readonly keywordCaseOptions: readonly SqlKeywordCase[];
  readonly defaultKeywordCase: SqlKeywordCase;
  readonly commaPositionOptions: readonly SqlCommaPosition[];
  readonly defaultCommaPosition: SqlCommaPosition;
  readonly linesBetweenQueriesOptions: readonly SqlLinesBetweenQueries[];
  readonly defaultLinesBetweenQueries: SqlLinesBetweenQueries;
  readonly defaultStripCommentsOnMinify: boolean;
  readonly lineEnding: "LF";
  readonly executeSql: false;
}

/**
 * Explicit B-class candidate whitelist (Q-03 / A-016) pending formal freeze.
 * Displayed in tool guide and verified in unit tests.
 */
export const SQL_CANDIDATE_WHITELIST: SqlCandidateWhitelist = Object.freeze({
  freezeStatus: "candidate-unfrozen",
  dialects: Object.freeze([
    "ansi",
    "mysql",
    "postgresql",
    "sqlite",
    "sqlserver",
    "oracle",
  ] as const),
  defaultDialect: "ansi",
  indentOptions: Object.freeze(["2spaces", "4spaces", "tab"] as const),
  defaultIndent: "2spaces",
  keywordCaseOptions: Object.freeze([
    "uppercase",
    "lowercase",
    "preserve",
  ] as const),
  defaultKeywordCase: "uppercase",
  commaPositionOptions: Object.freeze(["after", "before"] as const),
  defaultCommaPosition: "after",
  linesBetweenQueriesOptions: Object.freeze([0, 1, 2] as const),
  defaultLinesBetweenQueries: 1,
  defaultStripCommentsOnMinify: false,
  lineEnding: "LF",
  executeSql: false,
});

export interface SqlCapabilities {
  textEncoder: boolean;
  engineAvailable: boolean;
}

export interface SqlProcessOptions {
  operation: SqlOperation;
  dialect?: SqlDialect;
  indent?: SqlIndent;
  keywordCase?: SqlKeywordCase;
  commaPosition?: SqlCommaPosition;
  linesBetweenQueries?: SqlLinesBetweenQueries;
  stripCommentsOnMinify?: boolean;
  limits?: Partial<SqlToolLimits>;
  capabilitiesOverride?: Partial<SqlCapabilities>;
}

export type SqlErrorCategory =
  | "empty"
  | "syntax"
  | "limit"
  | "capability"
  | "runtime";

export type SqlErrorCode =
  | "EMPTY_INPUT"
  | "INPUT_TOO_LARGE"
  | "INVALID_RAW_SURROGATE"
  | "INVALID_OPTION"
  | "CAPABILITY_UNAVAILABLE"
  | "UNTERMINATED_STRING"
  | "UNTERMINATED_IDENTIFIER"
  | "UNTERMINATED_DOLLAR_STRING"
  | "UNTERMINATED_BLOCK_COMMENT"
  | "UNMATCHED_CLOSE_PAREN"
  | "UNCLOSED_OPEN_PAREN"
  | "MAX_DEPTH_EXCEEDED"
  | "MAX_TOKENS_EXCEEDED"
  | "RUNTIME_ERROR";

/**
 * Structured error payload; strictly never carries raw user SQL snippets.
 */
export interface SqlError {
  code: SqlErrorCode;
  category: SqlErrorCategory;
  position?: SqlPosition;
  actualBytes?: number;
  maxBytes?: number;
  maxDepth?: number;
  maxTokens?: number;
}

export interface SqlStats {
  statementCount: number;
  tokenCount: number;
  commentCount: number;
  maxParenDepth: number;
  durationMs: number;
}

export interface SqlProcessSuccess {
  ok: true;
  operation: SqlOperation;
  dialect: SqlDialect;
  bomIgnored: boolean;
  inputBytes: number;
  outputBytes?: number;
  output?: string;
  stats: SqlStats;
}

export interface SqlProcessFailure {
  ok: false;
  operation: SqlOperation;
  dialect: SqlDialect;
  bomIgnored: boolean;
  inputBytes?: number;
  error: SqlError;
}

export type SqlProcessResult = SqlProcessSuccess | SqlProcessFailure;
