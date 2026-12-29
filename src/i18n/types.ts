/**
 * @file Compile-time i18next augmentation derived from the bundled English resource shape.
 *
 * 根据内置英文资源结构扩展 i18next 编译期类型。
 */
import "i18next";
import type { resources } from "./index";
/**
 * Augment i18next types with English namespace/key shapes; this declaration emits no
 * runtime code.
 *
 * 扩展 i18next 的 TypeScript 类型，以英文资源约束 namespace 和翻译键；不产生运行时代码。
 */
declare module "i18next" {
  interface CustomTypeOptions {
    defaultNS: "common";
    resources: typeof resources.en & {
      promptSkill: typeof import("../features/prompt-skill/i18n").en;
      designMd: typeof import("../features/design-md/i18n").en;
      colorPalette: typeof import("../features/color-palette/i18n").en;
      apiClient: typeof import("../features/api-client/i18n").en;
      jsonFormatter: typeof import("../features/json-formatter/i18n").en;
      csvJsonTool: typeof import("../features/csv-json/i18n").en;
      yamlJson: typeof import("../features/yaml-json/i18n").en;
      xmlFormatter: typeof import("../features/xml-formatter/i18n").en;
      jsonSchemaValidator: typeof import("../features/json-schema-validator/i18n").en;
      jsonPathQuery: typeof import("../features/jsonpath-query/i18n").en;
      sqlFormatter: typeof import("../features/sql-formatter/i18n").en;
      htmlFormatter: typeof import("../features/html-formatter/i18n").en;
      ndjsonConverter: typeof import("../features/ndjson-converter/i18n").en;
      textStatisticsTool: typeof import("../features/text-statistics/i18n").en;
      markdownPreview: typeof import("../features/markdown-preview/i18n").en;
      markdownTableToc: typeof import("../features/markdown-table-toc/i18n").en;
      lineDedupeSortTool: typeof import("../features/line-dedupe-sort/i18n").en;
      whitespaceCleaner: typeof import("../features/whitespace-cleaner/i18n").en;
      namingConverterTool: typeof import("../features/naming-converter/i18n").en;
      findReplaceTool: typeof import("../features/find-replace/i18n").en;
      base64Tool: typeof import("../features/base64/i18n").en;
      urlCodecTool: typeof import("../features/url-codec/i18n").en;
      baseConverter: typeof import("../features/base-converter/i18n").en;
      unicodeEscapeTool: typeof import("../features/unicode-escape/i18n").en;
      hashTool: typeof import("../features/hash-calculator/i18n").en;
      uuidGenerator: typeof import("../features/uuid-generator/i18n").en;
      passwordGenerator: typeof import("../features/password-generator/i18n").en;
      passphraseGenerator: typeof import("../features/passphrase-generator/i18n").en;
      passwordStrength: typeof import("../features/password-strength/i18n").en;
      randomString: typeof import("../features/random-string/i18n").en;
      randomData: typeof import("../features/random-data/i18n").en;
      loremIpsum: typeof import("../features/lorem-ipsum/i18n").en;
      userAgentParser: typeof import("../features/user-agent-parser/i18n").en;
      frontendSpecs: typeof import("../features/frontend-specs/i18n").en;
      typography: typeof import("../features/typography/i18n").en;
      fontStudio: typeof import("../features/font-studio/i18n").en;
      qrCode: typeof import("../features/qr-code/i18n").en;
    };
    keySeparator: false;
  }
}
