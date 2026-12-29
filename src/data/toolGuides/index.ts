/**
 * @file Single Source of Truth registry for all structured tool usage guides.
 * Consumed jointly by the in-tool "?" quick-help modal and the global Help Center page.
 *
 * 工具使用指南单一数据源注册中心：由工具内 "?" 快捷帮助弹窗与全局帮助中心页面共同消费。
 */
import { getToolById, tools } from "../../registry";
import type { LocalizedToolGuide, ToolGuide } from "./types";
import { apiClientGuide } from "./guides/apiClient";
import { regexTesterGuide } from "./guides/regexTester";
import { loremIpsumGuide } from "./guides/loremIpsum";
import { userAgentParserGuide } from "./guides/userAgentParser";
import { frontendSpecsGuide } from "./guides/frontendSpecs";
import { colorPaletteGuide } from "./guides/colorPalette";
import { commandCheatsheetGuide } from "./guides/commandCheatsheet";
import { designMdGuide } from "./guides/designMd";
import { gradientStudioGuide } from "./guides/gradientStudio";
import { typographyGuide } from "./guides/typography";
import { fontStudioGuide } from "./guides/fontStudio";
import { designSystemsGuide } from "./guides/designSystems";
import { qrCodeGuide } from "./guides/qrCode";
import { textStatisticsGuide } from "./guides/textStatistics";
import { markdownPreviewGuide } from "./guides/markdownPreview";
import { textDiffGuide } from "./guides/textDiff";
import { lineDedupeSortGuide } from "./guides/lineDedupeSort";
import { whitespaceCleanerGuide } from "./guides/whitespaceCleaner";
import { namingConverterGuide } from "./guides/namingConverter";
import { markdownTableTocGuide } from "./guides/markdownTableToc";
import { findReplaceGuide } from "./guides/findReplace";
import { jsonFormatterGuide } from "./guides/jsonFormatter";
import { csvJsonGuide } from "./guides/csvJson";
import { yamlJsonGuide } from "./guides/yamlJson";
import { xmlFormatterGuide } from "./guides/xmlFormatter";
import { jsonSchemaValidatorGuide } from "./guides/jsonSchemaValidator";
import { jsonPathQueryGuide } from "./guides/jsonPathQuery";
import { sqlFormatterGuide } from "./guides/sqlFormatter";
import { htmlFormatterGuide } from "./guides/htmlFormatter";
import { ndjsonConverterGuide } from "./guides/ndjsonConverter";
import { base64Guide } from "./guides/base64";
import { urlCodecGuide } from "./guides/urlCodec";
import { baseConverterGuide } from "./guides/baseConverter";
import { unicodeEscapeGuide } from "./guides/unicodeEscape";
import { htmlEntityGuide } from "./guides/htmlEntity";
import { base32Base58Guide } from "./guides/base32Base58";
import { hashCalculatorGuide } from "./guides/hashCalculator";
import { uuidGeneratorGuide } from "./guides/uuidGenerator";
import { passwordGeneratorGuide } from "./guides/passwordGenerator";
import { randomDataGuide } from "./guides/randomData";
import { hmacCalculatorGuide } from "./guides/hmacCalculator";
import { fileChecksumGuide } from "./guides/fileChecksum";
import { passphraseGeneratorGuide } from "./guides/passphraseGenerator";
import { passwordStrengthGuide } from "./guides/passwordStrength";
import { hashCompareGuide } from "./guides/hashCompare";
import { randomStringGuide } from "./guides/randomString";
import { keyboardShortcutsGuide } from "./guides/keyboardShortcuts";
import { worldClockGuide } from "./guides/worldClock";
import { unixTimestampGuide } from "./guides/unixTimestamp";
import { cronParserGuide } from "./guides/cronParser";
import { dateDiffGuide } from "./guides/dateDiff";
import { iso8601ParserGuide } from "./guides/iso8601Parser";
import { dateFormatterGuide } from "./guides/dateFormatter";
import {
  designPromptSkillGuide,
  developmentPromptSkillGuide,
} from "./guides/promptSkill";
import { resourcesGuide } from "./guides/resources";

export type {
  LocalizedToolGuide,
  ToolGuide,
  ToolGuideFaq,
  ToolGuideFeature,
  ToolGuideShortcut,
} from "./types";

/**
 * Ordered list of all bilingual tool guides covering every implemented ("available") tool.
 */
export const toolGuideEntries: readonly LocalizedToolGuide[] = [
  textStatisticsGuide,
  markdownPreviewGuide,
  textDiffGuide,
  lineDedupeSortGuide,
  whitespaceCleanerGuide,
  namingConverterGuide,
  markdownTableTocGuide,
  findReplaceGuide,
  jsonFormatterGuide,
  csvJsonGuide,
  yamlJsonGuide,
  xmlFormatterGuide,
  jsonSchemaValidatorGuide,
  jsonPathQueryGuide,
  sqlFormatterGuide,
  htmlFormatterGuide,
  ndjsonConverterGuide,
  base64Guide,
  urlCodecGuide,
  baseConverterGuide,
  unicodeEscapeGuide,
  htmlEntityGuide,
  base32Base58Guide,
  hashCalculatorGuide,
  uuidGeneratorGuide,
  passwordGeneratorGuide,
  randomDataGuide,
  hmacCalculatorGuide,
  fileChecksumGuide,
  passphraseGeneratorGuide,
  passwordStrengthGuide,
  hashCompareGuide,
  randomStringGuide,
  worldClockGuide,
  unixTimestampGuide,
  cronParserGuide,
  dateDiffGuide,
  iso8601ParserGuide,
  dateFormatterGuide,
  keyboardShortcutsGuide,
  commandCheatsheetGuide,
  regexTesterGuide,
  loremIpsumGuide,
  userAgentParserGuide,
  developmentPromptSkillGuide,
  apiClientGuide,
  frontendSpecsGuide,
  designPromptSkillGuide,
  designMdGuide,
  colorPaletteGuide,
  gradientStudioGuide,
  typographyGuide,
  fontStudioGuide,
  designSystemsGuide,
  qrCodeGuide,
  resourcesGuide,
];

const STANDALONE_GUIDE_IDS = new Set<string>(["resources"]);

const guideEntryById = new Map<string, LocalizedToolGuide>(
  toolGuideEntries.map((entry) => [entry.en.toolId, entry]),
);

/**
 * Validate at module load that every implemented ("available") tool in src/registry/index.ts
 * has a matching bilingual guide and consistent metadata.
 */
export function validateToolGuides(): void {
  const seen = new Set<string>();
  for (const entry of toolGuideEntries) {
    const enId = entry.en.toolId;
    const zhId = entry["zh-CN"].toolId;
    if (enId !== zhId) {
      throw new Error(
        `Mismatched guide toolId between locales: ${enId} vs ${zhId}`,
      );
    }
    if (seen.has(enId)) {
      throw new Error(`Duplicate tool guide ID: ${enId}`);
    }
    seen.add(enId);

    if (STANDALONE_GUIDE_IDS.has(enId)) {
      if (entry.en.module !== enId || entry["zh-CN"].module !== enId) {
        throw new Error(`Standalone guide module mismatch for ${enId}`);
      }
      continue;
    }

    const registered = getToolById(enId);
    if (!registered) {
      throw new Error(`Tool guide references unknown tool ID: ${enId}`);
    }
    if (
      entry.en.module !== registered.categoryId ||
      entry["zh-CN"].module !== registered.categoryId
    ) {
      throw new Error(`Tool guide module mismatch for ${enId}`);
    }
  }

  for (const tool of tools) {
    if (tool.status === "available" && !guideEntryById.has(tool.id)) {
      throw new Error(
        `Missing required tool guide for available tool: ${tool.id}`,
      );
    }
  }
}

validateToolGuides();

function resolveLocale(language?: string): "en" | "zh-CN" {
  return language === "zh-CN" ? "zh-CN" : "en";
}

/**
 * Return all tool guides for the given language ("en" | "zh-CN").
 */
export function getToolGuides(language?: string): ToolGuide[] {
  const locale = resolveLocale(language);
  return toolGuideEntries.map((entry) => entry[locale]);
}

/**
 * Resolve a single tool guide by canonical toolId or legacy alias (e.g. "prompt-skill").
 */
export function getToolGuideById(
  toolId: string,
  language?: string,
): ToolGuide | undefined {
  const resolved = getToolById(toolId)?.id ?? toolId;
  const entry = guideEntryById.get(resolved);
  if (!entry) return undefined;
  return entry[resolveLocale(language)];
}

/**
 * Check whether a tool has a structured usage guide.
 */
export function hasToolGuide(toolId: string): boolean {
  const resolved = getToolById(toolId)?.id ?? toolId;
  return guideEntryById.has(resolved);
}
