/**
 * @file Pure runtime validation, normalization, catalog aggregation, and local search
 * utilities for JSON-backed classic color palettes.
 *
 * 经典色卡纯逻辑校验与查询层：负责校验分类与色卡 JSON 结构、规范化 HEX 色值、过滤异常/重复条目及本地模糊检索（无构建器特定依赖，便于纯 Node 单测）。
 */
import {
  MAX_SWATCH_COUNT,
  MIN_SWATCH_COUNT,
  normalizeHex,
} from "./colorMath.ts";
import type {
  ClassicPalette,
  ClassicPaletteCategoryMeta,
  ClassicPaletteColor,
  LocalizedText,
  PaletteCatalog,
} from "./types.ts";

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function resolveLocalizedText(
  text: LocalizedText | undefined,
  isZh: boolean,
): string {
  if (!text) return "";
  return isZh ? text.zh : text.en;
}

function parseLocalizedText(raw: unknown): LocalizedText | null {
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    return trimmed ? { zh: trimmed, en: trimmed } : null;
  }
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const zh = typeof obj.zh === "string" ? obj.zh.trim() : "";
  const en = typeof obj.en === "string" ? obj.en.trim() : "";
  if (!zh && !en) return null;
  return { zh: zh || en, en: en || zh };
}

export function validateCategory(
  raw: unknown,
): ClassicPaletteCategoryMeta | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" ? obj.id.trim() : "";
  if (!id || !ID_PATTERN.test(id)) return null;

  const name = parseLocalizedText(obj.name);
  const description = parseLocalizedText(obj.description);
  if (!name || !description) return null;

  if (
    typeof obj.order !== "number" ||
    !Number.isInteger(obj.order) ||
    obj.order < 1
  ) {
    return null;
  }

  return {
    id,
    name,
    description,
    order: obj.order,
  };
}

function validatePaletteColor(raw: unknown): ClassicPaletteColor | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  if (typeof obj.hex !== "string") return null;
  const hex = normalizeHex(obj.hex);
  if (!hex) return null;

  const name =
    obj.name !== undefined
      ? (parseLocalizedText(obj.name) ?? undefined)
      : undefined;
  return name ? { hex, name } : { hex };
}

export function validatePalette(
  raw: unknown,
  validCategoryIds?: ReadonlySet<string>,
): ClassicPalette | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" ? obj.id.trim() : "";
  if (!id || !ID_PATTERN.test(id)) return null;

  const name = parseLocalizedText(obj.name);
  const description = parseLocalizedText(obj.description);
  const category = typeof obj.category === "string" ? obj.category.trim() : "";
  if (!name || !description || !category || !ID_PATTERN.test(category)) {
    return null;
  }
  if (validCategoryIds && !validCategoryIds.has(category)) {
    return null;
  }

  if (!Array.isArray(obj.tags)) return null;
  const tags = [
    ...new Set(
      obj.tags
        .filter((t): t is string => typeof t === "string")
        .map((t) => t.trim())
        .filter(Boolean),
    ),
  ];
  if (tags.length === 0) return null;

  if (!Array.isArray(obj.colors)) return null;
  const colors: ClassicPaletteColor[] = [];
  for (const item of obj.colors) {
    const validated = validatePaletteColor(item);
    if (!validated) return null;
    colors.push(validated);
  }
  if (colors.length < MIN_SWATCH_COUNT || colors.length > MAX_SWATCH_COUNT) {
    return null;
  }

  const source =
    typeof obj.source === "string" && obj.source.trim()
      ? obj.source.trim()
      : undefined;
  const author =
    typeof obj.author === "string" && obj.author.trim()
      ? obj.author.trim()
      : undefined;

  return {
    id,
    name,
    category,
    tags,
    description,
    ...(source ? { source } : {}),
    ...(author ? { author } : {}),
    colors,
  };
}

function extractArray(raw: unknown, property: string): unknown[] | null {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") {
    const value = (raw as Record<string, unknown>)[property];
    if (Array.isArray(value)) return value;
  }
  return null;
}

/**
 * Aggregate and validate raw categories and palette JSON collections, deduplicating IDs
 * and recording non-fatal warnings for any rejected entries.
 *
 * 聚合与校验分类及色卡 JSON 集合，自动按 order 排序分类、过滤非法/重复条目并记录诊断告警。
 */
export function buildPaletteCatalog(
  rawCategories: unknown,
  rawCollections: readonly unknown[],
): PaletteCatalog {
  const warnings: string[] = [];
  const rawCategoryList = extractArray(rawCategories, "categories") ?? [];
  const seenCategories = new Set<string>();
  const categories: ClassicPaletteCategoryMeta[] = [];

  for (const entry of rawCategoryList) {
    const validated = validateCategory(entry);
    if (!validated) {
      warnings.push("Skipped invalid category entry");
      continue;
    }
    if (seenCategories.has(validated.id)) {
      warnings.push(`Skipped duplicate category ID: ${validated.id}`);
      continue;
    }
    seenCategories.add(validated.id);
    categories.push(validated);
  }

  categories.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));

  const seenPalettes = new Set<string>();
  const palettes: ClassicPalette[] = [];

  for (const collection of rawCollections) {
    const rawList = extractArray(collection, "palettes");
    if (!rawList) {
      warnings.push("Skipped malformed palette collection");
      continue;
    }
    for (const entry of rawList) {
      const validated = validatePalette(entry, seenCategories);
      if (!validated) {
        const candidateId =
          entry &&
          typeof entry === "object" &&
          typeof (entry as { id?: unknown }).id === "string"
            ? (entry as { id: string }).id
            : "unknown";
        warnings.push(`Skipped invalid palette entry: ${candidateId}`);
        continue;
      }
      if (seenPalettes.has(validated.id)) {
        warnings.push(`Skipped duplicate palette ID: ${validated.id}`);
        continue;
      }
      seenPalettes.add(validated.id);
      palettes.push(validated);
    }
  }

  const categoryOrder = new Map(categories.map((cat, idx) => [cat.id, idx]));
  palettes.sort(
    (a, b) =>
      (categoryOrder.get(a.category) ?? Number.MAX_SAFE_INTEGER) -
      (categoryOrder.get(b.category) ?? Number.MAX_SAFE_INTEGER),
  );

  return { categories, palettes, warnings };
}

/**
 * Filter classic palettes by category ID and case-insensitive keyword search across
 * bilingual names, descriptions, source, tags, swatch names, and HEX codes.
 *
 * 按分类与关键词本地过滤经典色卡，支持中英文名称、描述、出处、标签、传统色名与 HEX 模糊搜索。
 */
export function filterClassicPalettes(
  palettes: readonly ClassicPalette[],
  categoryId: string | "all",
  query: string,
): ClassicPalette[] {
  const normalizedQuery = query.trim().toLowerCase();
  return palettes.filter((palette) => {
    if (categoryId !== "all" && palette.category !== categoryId) {
      return false;
    }
    if (!normalizedQuery) return true;

    const haystacks = [
      palette.name.zh,
      palette.name.en,
      palette.description.zh,
      palette.description.en,
      palette.source ?? "",
      palette.author ?? "",
      ...palette.tags,
      ...palette.colors.flatMap((c) => [
        c.hex,
        c.name?.zh ?? "",
        c.name?.en ?? "",
      ]),
    ];

    return haystacks.some((field) =>
      field.toLowerCase().includes(normalizedQuery),
    );
  });
}
