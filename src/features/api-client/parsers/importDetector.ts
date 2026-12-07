/**
 * @file Backward-compatible re-export of the unified request importer & detector.
 *
 * 统一导入识别与分发模块兼容导出。
 */
export {
  detectImportFormat,
  detectImportKind,
  parseImportedText,
  type DetectedImportInfo,
  type DetectedImportKind,
  type ImportParseOutcome,
} from "./requestImporter.ts";
