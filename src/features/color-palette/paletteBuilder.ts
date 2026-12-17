/**
 * @file Pure helpers for the visual Classic Palette Data Builder: slug generation,
 * batch HEX extraction, schema-aligned validation, live preview construction, JSON
 * serialization (single entry or full collection with $schema), and existing JSON import.
 *
 * 色卡数据生成面板纯逻辑工具：支持 slug 生成、批量 HEX 提取、严格对齐 schema.json 的字段校验、实时预览对象构造、单条/集合 JSON 序列化与已有色卡 JSON 导入。
 */
import {
  DEFAULT_BASE_COLOR,
  normalizeHex,
} from "./colorMath.ts";
import { validatePalette } from "./paletteCatalog.ts";
import type { ClassicPalette, ClassicPaletteColor } from "./types.ts";

/** Classic palette JSON schema color count bounds (data/schema.json: 3..6). */
export const CLASSIC_PALETTE_MIN_COLORS = 3;
export const CLASSIC_PALETTE_MAX_COLORS = 6;

export const CUSTOM_CATEGORY_VALUE = "__custom__";
export const PALETTE_COLLECTION_SCHEMA_REF = "../schema.json";

const KEBAB_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export interface BuilderColorDraft {
  key: string;
  hex: string;
  nameZh: string;
  nameEn: string;
}

export interface PaletteBuilderDraft {
  id: string;
  idTouched: boolean;
  nameZh: string;
  nameEn: string;
  category: string;
  customCategory: string;
  tags: string[];
  descriptionZh: string;
  descriptionEn: string;
  source: string;
  author: string;
  colors: BuilderColorDraft[];
}

export type BuilderExportMode = "collection" | "single";

export interface BuilderValidationErrors {
  id?: "required" | "format";
  nameZh?: "required";
  nameEn?: "required";
  category?: "required" | "format";
  tags?: "required";
  descriptionZh?: "required";
  descriptionEn?: "required";
  colors?: "count" | "invalidHex";
  invalidColorKeys: string[];
}

export interface BuilderValidationResult {
  palette: ClassicPalette | null;
  errors: BuilderValidationErrors;
  isDuplicateId: boolean;
  hasErrors: boolean;
}

let keySeq = 0;

export function createColorDraftKey(): string {
  keySeq += 1;
  return `draft-color-${keySeq}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createInitialBuilderDraft(
  defaultCategory = "chinese-traditional",
  seedHexes: readonly string[] = [
    "#264653",
    "#2A9D8F",
    "#E9C46A",
    "#F4A261",
    "#E76F51",
  ],
): PaletteBuilderDraft {
  const usableHexes = seedHexes
    .map((h) => normalizeHex(h))
    .filter((h): h is string => Boolean(h))
    .slice(0, CLASSIC_PALETTE_MAX_COLORS);
  const colors = (
    usableHexes.length >= CLASSIC_PALETTE_MIN_COLORS
      ? usableHexes
      : ["#264653", "#2A9D8F", "#E9C46A"]
  ).map((hex) => ({
    key: createColorDraftKey(),
    hex,
    nameZh: "",
    nameEn: "",
  }));

  return {
    id: "",
    idTouched: false,
    nameZh: "",
    nameEn: "",
    category: defaultCategory,
    customCategory: "",
    tags: [],
    descriptionZh: "",
    descriptionEn: "",
    source: "",
    author: "",
    colors,
  };
}

export function draftFromClassicPalette(
  palette: ClassicPalette,
  knownCategoryIds: ReadonlySet<string>,
): PaletteBuilderDraft {
  const isKnown = knownCategoryIds.has(palette.category);
  return {
    id: palette.id,
    idTouched: true,
    nameZh: palette.name.zh,
    nameEn: palette.name.en,
    category: isKnown ? palette.category : CUSTOM_CATEGORY_VALUE,
    customCategory: isKnown ? "" : palette.category,
    tags: [...palette.tags],
    descriptionZh: palette.description.zh,
    descriptionEn: palette.description.en,
    source: palette.source ?? "",
    author: palette.author ?? "",
    colors: palette.colors.map((c) => ({
      key: createColorDraftKey(),
      hex: c.hex.toUpperCase(),
      nameZh: c.name?.zh ?? "",
      nameEn: c.name?.en ?? "",
    })),
  };
}

/**
 * Convert an English/ASCII name into a schema-compliant kebab-case slug.
 *
 * 根据名称生成符合 schema.json 约束的 kebab-case 标识。
 */
export function slugifyPaletteId(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Extract valid HEX colors (#RRGGBB or #RGB) from arbitrary pasted text and normalize
 * them to uppercase #RRGGBB, capped to CLASSIC_PALETTE_MAX_COLORS (6).
 *
 * 从粘贴文本中正则提取 HEX 色值并规范化为大写 #RRGGBB（最多 6 个）。
 */
export function extractHexColorsFromText(raw: string): string[] {
  const matches = raw.match(/#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{3})\b/g) ?? [];
  const extracted: string[] = [];
  for (const token of matches) {
    const normalized = normalizeHex(token);
    if (normalized) {
      extracted.push(normalized);
    }
    if (extracted.length >= CLASSIC_PALETTE_MAX_COLORS) break;
  }
  return extracted;
}

export function resolveDraftCategory(draft: PaletteBuilderDraft): string {
  return draft.category === CUSTOM_CATEGORY_VALUE
    ? draft.customCategory.trim()
    : draft.category.trim();
}

/**
 * Validate a builder draft strictly against src/features/color-palette/data/schema.json.
 *
 * 严格按 schema.json 规则校验表单草稿，返回合法 ClassicPalette 对象、逐字段错误与重复 ID 告警。
 */
export function validateBuilderDraft(
  draft: PaletteBuilderDraft,
  existingIds: ReadonlySet<string>,
): BuilderValidationResult {
  const errors: BuilderValidationErrors = { invalidColorKeys: [] };

  const id = draft.id.trim();
  if (!id) {
    errors.id = "required";
  } else if (!KEBAB_ID_PATTERN.test(id)) {
    errors.id = "format";
  }
  const isDuplicateId = Boolean(id && existingIds.has(id));

  const nameZh = draft.nameZh.trim();
  const nameEn = draft.nameEn.trim();
  if (!nameZh) errors.nameZh = "required";
  if (!nameEn) errors.nameEn = "required";

  const category = resolveDraftCategory(draft);
  if (!category) {
    errors.category = "required";
  } else if (!KEBAB_ID_PATTERN.test(category)) {
    errors.category = "format";
  }

  const tags = [...new Set(draft.tags.map((t) => t.trim()).filter(Boolean))];
  if (tags.length === 0) errors.tags = "required";

  const descriptionZh = draft.descriptionZh.trim();
  const descriptionEn = draft.descriptionEn.trim();
  if (!descriptionZh) errors.descriptionZh = "required";
  if (!descriptionEn) errors.descriptionEn = "required";

  const validColors: ClassicPaletteColor[] = [];
  for (const item of draft.colors) {
    const hex = normalizeHex(item.hex);
    if (!hex) {
      errors.invalidColorKeys.push(item.key);
      continue;
    }
    const zh = item.nameZh.trim();
    const en = item.nameEn.trim();
    validColors.push(
      zh || en ? { hex, name: { zh: zh || en, en: en || zh } } : { hex },
    );
  }

  if (errors.invalidColorKeys.length > 0) {
    errors.colors = "invalidHex";
  } else if (
    validColors.length < CLASSIC_PALETTE_MIN_COLORS ||
    validColors.length > CLASSIC_PALETTE_MAX_COLORS
  ) {
    errors.colors = "count";
  }

  const hasErrors = Boolean(
    errors.id ||
    errors.nameZh ||
    errors.nameEn ||
    errors.category ||
    errors.tags ||
    errors.descriptionZh ||
    errors.descriptionEn ||
    errors.colors,
  );

  if (hasErrors) {
    return { palette: null, errors, isDuplicateId, hasErrors: true };
  }

  const source = draft.source.trim();
  const author = draft.author.trim();

  return {
    palette: {
      id,
      name: { zh: nameZh, en: nameEn },
      category,
      tags,
      description: { zh: descriptionZh, en: descriptionEn },
      ...(source ? { source } : {}),
      ...(author ? { author } : {}),
      colors: validColors,
    },
    errors,
    isDuplicateId,
    hasErrors: false,
  };
}

/**
 * Build a safe ClassicPalette object for real-time PaletteCard preview even while draft
 * fields are still being typed.
 *
 * 为实时 PaletteCard 预览构造安全色卡对象，草稿未填完时自动使用占位标题与合法色值。
 */
export function buildPreviewPaletteFromDraft(
  draft: PaletteBuilderDraft,
  fallbackTitle: { zh: string; en: string },
): ClassicPalette {
  const colors: ClassicPaletteColor[] = draft.colors.map((item) => {
    const hex = normalizeHex(item.hex) ?? DEFAULT_BASE_COLOR;
    const zh = item.nameZh.trim();
    const en = item.nameEn.trim();
    return zh || en ? { hex, name: { zh: zh || en, en: en || zh } } : { hex };
  });

  const safeColors =
    colors.length >= CLASSIC_PALETTE_MIN_COLORS
      ? colors.slice(0, CLASSIC_PALETTE_MAX_COLORS)
      : [
          ...colors,
          ...Array.from({ length: CLASSIC_PALETTE_MIN_COLORS - colors.length }, () => ({
            hex: DEFAULT_BASE_COLOR,
          })),
        ];

  const source = draft.source.trim();
  const author = draft.author.trim();

  return {
    id: draft.id.trim() || "preview-palette",
    name: {
      zh: draft.nameZh.trim() || fallbackTitle.zh,
      en: draft.nameEn.trim() || fallbackTitle.en,
    },
    category: resolveDraftCategory(draft) || "custom",
    tags: draft.tags.length > 0 ? draft.tags : ["draft"],
    description: {
      zh: draft.descriptionZh.trim() || fallbackTitle.zh,
      en: draft.descriptionEn.trim() || fallbackTitle.en,
    },
    ...(source ? { source } : {}),
    ...(author ? { author } : {}),
    colors: safeColors,
  };
}

/**
 * Serialize either a single ClassicPalette entry or a full schema-compliant collection
 * JSON file (`{ "$schema": "../schema.json", "palettes": [...] }`) with 2-space indent.
 *
 * 序列化单条色卡 JSON 或含 `$schema` 的完整色卡集合 JSON（2 空格缩进）。
 */
export function serializePaletteExportJson(
  mode: BuilderExportMode,
  currentPalette: ClassicPalette | null,
  stagedPalettes: readonly ClassicPalette[],
): string {
  if (mode === "single") {
    const target = currentPalette ?? stagedPalettes[0];
    return target ? JSON.stringify(target, null, 2) : "{}";
  }

  const merged: ClassicPalette[] = [...stagedPalettes];
  if (currentPalette) {
    const existingIdx = merged.findIndex((p) => p.id === currentPalette.id);
    if (existingIdx >= 0) {
      merged[existingIdx] = currentPalette;
    } else {
      merged.push(currentPalette);
    }
  }

  return JSON.stringify(
    {
      $schema: PALETTE_COLLECTION_SCHEMA_REF,
      palettes: merged,
    },
    null,
    2,
  );
}

/**
 * Parse an imported existing palette JSON file (collection wrapper, array, or single
 * palette object) into validated ClassicPalette entries.
 *
 * 解析导入的已有色卡 JSON 文件（支持含 palettes 包装对象、数组或单条色卡对象）。
 */
export function parseImportedPaletteFile(rawText: string): {
  palettes: ClassicPalette[];
  skipped: number;
  error: boolean;
} {
  try {
    const parsed: unknown = JSON.parse(rawText);
    let candidates: unknown[];
    if (Array.isArray(parsed)) {
      candidates = parsed;
    } else if (
      parsed &&
      typeof parsed === "object" &&
      Array.isArray((parsed as { palettes?: unknown }).palettes)
    ) {
      candidates = (parsed as { palettes: unknown[] }).palettes;
    } else if (parsed && typeof parsed === "object") {
      candidates = [parsed];
    } else {
      return { palettes: [], skipped: 0, error: true };
    }

    const seen = new Set<string>();
    const palettes: ClassicPalette[] = [];
    let skipped = 0;

    for (const entry of candidates) {
      const validated = validatePalette(entry);
      if (!validated || seen.has(validated.id)) {
        skipped += 1;
        continue;
      }
      seen.add(validated.id);
      palettes.push(validated);
    }

    return { palettes, skipped, error: palettes.length === 0 };
  } catch {
    return { palettes: [], skipped: 0, error: true };
  }
}

export function getBuilderDownloadFileName(
  mode: BuilderExportMode,
  draft: PaletteBuilderDraft,
  stagedPalettes: readonly ClassicPalette[],
): string {
  if (mode === "single") {
    const id = slugifyPaletteId(draft.id || draft.nameEn || "palette");
    return `${id || "palette"}.json`;
  }
  const category =
    resolveDraftCategory(draft) || stagedPalettes[0]?.category || "palettes";
  const slug = slugifyPaletteId(category);
  return `${slug || "palettes"}.json`;
}
