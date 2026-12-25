/**
 * @file Barrel exports for Design.md Generator pure domain engine.
 *
 * Design.md 生成工具纯函数引擎统一导出入口。
 */
export {
  evaluateSpecContrast,
  resolveOnColorInk,
} from "./contrast.ts";
export {
  designSystemSpecToCssVariables,
  designSystemSpecToDesignSpec,
  designSystemSpecToPreviewColors,
  designSystemSpecToScopedStyle,
  designSystemSpecToUniversalTokens,
  getColorRoleHex,
} from "./tokens.ts";
export {
  serializeCopyForAi,
  serializeDesignSpecToJson,
  serializeDesignSpecToMarkdown,
} from "./serializer.ts";
export {
  isJapaneseMarkdown,
  legacyRecordToDesignSystemSpec,
  parseDesignSpecJsonImport,
  parseMarkdownToDesignSpec,
  translateJapaneseDesignTermsToEnglish,
  validateDesignSystemSpec,
} from "./parser.ts";
export {
  applyPaletteColorsToSpec,
  deriveHoverColor,
  mergeFrontendSpecIntoDesignSpec,
} from "./colorImport.ts";
export {
  getDesignMdSessionSnapshot,
  resetDesignMdSessionStore,
  updateDesignMdSession,
  useDesignMdSession,
  type DesignMdSessionState,
} from "./sessionStore.ts";
