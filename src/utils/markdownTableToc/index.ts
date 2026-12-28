/**
 * @file Public barrel export for T-24 Markdown Table / TOC Generator engine.
 */
export {
  MAX_MARKDOWN_TABLE_TOC_BYTES,
  MAX_TABLE_COLS,
  MAX_TABLE_ROWS,
  MARKDOWN_TABLE_TOC_LIMITS,
  countPhysicalLines,
  findUnpairedSurrogateIndex,
  getUtf8ByteLength,
  validateTextInput,
  type DelimitedParseOptions,
  type DelimiterOption,
  type HeadingLevel,
  type MarkdownTableParseOptions,
  type MarkdownTableTocError,
  type MarkdownTableTocErrorCode,
  type TableAlignment,
  type TableFormatMode,
  type TableGenerateOptions,
  type TableModel,
  type TableParseFailure,
  type TableParseOutcome,
  type TableParseSuccess,
  type TocGenerateFailure,
  type TocGenerateOptions,
  type TocGenerateOutcome,
  type TocGenerateSuccess,
  type TocHeading,
  type TocIndentSize,
  type TocListStyle,
} from "./types.ts";

export {
  createEmptyTableModel,
  escapeTableCell,
  generateMarkdownTable,
  getDisplayWidth,
  isFullWidthCodePoint,
  normalizeTableModel,
  parseDelimitedText,
  parseMarkdownTable,
  transposeTableModel,
  unescapeTableCell,
} from "./tableGenerator.ts";

export {
  cleanHeadingDisplayText,
  createGithubSlugger,
  extractHeadings,
  generateMarkdownToc,
  insertTocIntoMarkdown,
} from "./tocGenerator.ts";
