/**
 * @file Pure domain validation, query filtering and legacy record conversion for Design.md.
 *
 * Design.md 领域校验、多维筛选与存量记录转换逻辑（无浏览器副作用）。
 */
import { isValidSourceUrl } from "../prompt-skill/utils/sourceUrl.ts";
import {
  DEFAULT_DESIGN_MD_CATEGORY_ID,
  DEFAULT_DESIGN_MD_FILE_NAME,
  DEFAULT_DESIGN_MD_MODE,
  designMdCategories,
  designMdModes,
  normalizeDesignCategoryId,
} from "./config.ts";
import type {
  DesignMdLibrary,
  DesignMdMode,
  DesignMdQuery,
  DesignMdRecord,
} from "./types.ts";

export const emptyDesignMdLibrary = (): DesignMdLibrary => ({
  version: 1,
  records: [],
  deletedIds: [],
  migratedLegacyIds: [],
});

export const emptyDesignMdQuery = (): DesignMdQuery => ({
  mode: DEFAULT_DESIGN_MD_MODE,
  search: "",
  categoryId: "",
  tag: "",
});

export function newDesignMdRecord(
  overrides: Partial<DesignMdRecord> = {},
): DesignMdRecord {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    mode: DEFAULT_DESIGN_MD_MODE,
    title: "",
    description: "",
    categoryId: DEFAULT_DESIGN_MD_CATEGORY_ID,
    tags: [],
    fileName: DEFAULT_DESIGN_MD_FILE_NAME,
    content: "",
    createdAt: now,
    updatedAt: now,
    ...overrides,
  };
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

function isValidMode(value: unknown): value is DesignMdMode {
  return designMdModes.some((mode) => mode.id === value);
}

/**
 * Convert a legacy Prompt & Skill `type: "design"` entry into a canonical DesignMdRecord
 * under the default foundational mode ("record").
 *
 * 将原 Prompt & Skill 中的 `type: "design"` 存量记录转换为默认铺底类型（"record"）的 DesignMdRecord。
 */
export function convertLegacyDesignRecord(value: unknown): DesignMdRecord {
  if (!value || typeof value !== "object")
    throw new Error("Invalid legacy design record");
  const raw = value as Record<string, unknown>;
  const now = new Date().toISOString();
  const createdAt =
    typeof raw.createdAt === "string" &&
    Number.isFinite(Date.parse(raw.createdAt))
      ? raw.createdAt
      : now;
  const updatedAt =
    typeof raw.updatedAt === "string" &&
    Number.isFinite(Date.parse(raw.updatedAt))
      ? raw.updatedAt
      : createdAt;
  const candidate: Record<string, unknown> = {
    id:
      typeof raw.id === "string" && raw.id.trim()
        ? raw.id
        : crypto.randomUUID(),
    mode: DEFAULT_DESIGN_MD_MODE,
    title: typeof raw.title === "string" ? raw.title : "",
    categoryId: normalizeDesignCategoryId(
      typeof raw.categoryId === "string" ? raw.categoryId : undefined,
    ),
    tags: isStringArray(raw.tags) ? raw.tags : [],
    fileName:
      typeof raw.fileName === "string" && raw.fileName.trim()
        ? raw.fileName
        : DEFAULT_DESIGN_MD_FILE_NAME,
    content: typeof raw.content === "string" ? raw.content : "",
    createdAt,
    updatedAt,
  };
  for (const key of [
    "titleZh",
    "description",
    "descriptionZh",
    "sourceUrl",
    "notes",
    "notesZh",
  ] as const) {
    if (typeof raw[key] === "string" && raw[key]) candidate[key] = raw[key];
  }
  return validateDesignMdRecord(candidate);
}

/**
 * Validate external or user-edited Design.md records before persistence.
 *
 * 持久化与导入前的严格校验，确保字段完整性与来源链接安全。
 */
export function validateDesignMdRecord(value: unknown): DesignMdRecord {
  if (!value || typeof value !== "object")
    throw new Error("Invalid Design.md record");
  const raw = structuredClone(value) as Record<string, unknown>;
  const mode = raw.mode === undefined ? DEFAULT_DESIGN_MD_MODE : raw.mode;
  if (!isValidMode(mode)) throw new Error("Invalid Design.md mode");

  if (
    typeof raw.id !== "string" ||
    !raw.id.trim() ||
    typeof raw.title !== "string" ||
    !raw.title.trim() ||
    typeof raw.content !== "string" ||
    !raw.content.trim()
  )
    throw new Error("Missing Design.md required fields");

  const normalizedCategoryId =
    typeof raw.categoryId === "string"
      ? raw.categoryId.startsWith("development/")
        ? raw.categoryId.slice("development/".length)
        : raw.categoryId
      : "";
  if (!designMdCategories.some((c) => c.id === normalizedCategoryId))
    throw new Error("Invalid Design.md category");

  if (!isStringArray(raw.tags)) throw new Error("Invalid Design.md tags");

  const fileName = raw.fileName;
  if (
    fileName !== undefined &&
    // eslint-disable-next-line no-control-regex
    (typeof fileName !== "string" || /[\\/\x00-\x1f]/.test(fileName))
  )
    throw new Error("Invalid file name");

  for (const key of [
    "titleZh",
    "description",
    "descriptionZh",
    "sourceUrl",
    "notes",
    "notesZh",
  ] as const) {
    if (raw[key] !== undefined && typeof raw[key] !== "string")
      throw new Error("Invalid text field");
  }

  let sourceUrl: string | undefined;
  if (typeof raw.sourceUrl === "string") {
    const trimmed = raw.sourceUrl.trim();
    if (trimmed) {
      if (!isValidSourceUrl(trimmed)) throw new Error("Invalid source");
      sourceUrl = trimmed;
    }
  }

  if (
    typeof raw.createdAt !== "string" ||
    !Number.isFinite(Date.parse(raw.createdAt)) ||
    typeof raw.updatedAt !== "string" ||
    !Number.isFinite(Date.parse(raw.updatedAt))
  )
    throw new Error("Invalid dates");

  const record: DesignMdRecord = {
    id: raw.id,
    mode,
    title: raw.title,
    categoryId: normalizedCategoryId,
    tags: raw.tags,
    content: raw.content,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
  if (typeof fileName === "string" && fileName.trim())
    record.fileName = fileName.trim();
  if (typeof raw.titleZh === "string" && raw.titleZh)
    record.titleZh = raw.titleZh;
  if (typeof raw.description === "string" && raw.description)
    record.description = raw.description;
  if (typeof raw.descriptionZh === "string" && raw.descriptionZh)
    record.descriptionZh = raw.descriptionZh;
  if (sourceUrl) record.sourceUrl = sourceUrl;
  if (typeof raw.notes === "string" && raw.notes) record.notes = raw.notes;
  if (typeof raw.notesZh === "string" && raw.notesZh)
    record.notesZh = raw.notesZh;
  return record;
}

/**
 * Parse native Design.md v1 libraries as well as legacy Prompt & Skill v2 exports
 * containing `type: "design"` items.
 *
 * 解析新版 Design.md v1 备份，同时兼容旧版 Prompt & Skill v2 导出文件中的 `type: "design"` 记录。
 */
export function parseDesignMdLibrary(value: unknown): DesignMdLibrary {
  if (Array.isArray(value)) {
    const records = value
      .filter((item) => {
        if (!item || typeof item !== "object") return true;
        const t = (item as { type?: string }).type;
        return t === undefined || t === "design";
      })
      .map((item) =>
        item &&
        typeof item === "object" &&
        (item as { type?: string }).type === "design"
          ? convertLegacyDesignRecord(item)
          : validateDesignMdRecord(item),
      );
    if (new Set(records.map((r) => r.id)).size !== records.length)
      throw new Error("Duplicate IDs");
    return {
      version: 1,
      records,
      deletedIds: [],
      migratedLegacyIds: [],
    };
  }

  if (!value || typeof value !== "object")
    throw new Error("Invalid Design.md library");
  const obj = value as Record<string, unknown>;

  // Compatibility with legacy Prompt & Skill v2 JSON exports.
  if (obj.version === 2 && Array.isArray(obj.prompts)) {
    const records = obj.prompts
      .filter(
        (item) =>
          item &&
          typeof item === "object" &&
          (item as { type?: string }).type === "design",
      )
      .map((item) => convertLegacyDesignRecord(item));
    if (new Set(records.map((r) => r.id)).size !== records.length)
      throw new Error("Duplicate IDs");
    return {
      version: 1,
      records,
      deletedIds: [],
      migratedLegacyIds: [],
    };
  }

  if (obj.version !== 1 || !Array.isArray(obj.records))
    throw new Error("Unsupported version");
  const records = obj.records.map((item) => validateDesignMdRecord(item));
  if (new Set(records.map((r) => r.id)).size !== records.length)
    throw new Error("Duplicate IDs");
  if (obj.deletedIds !== undefined && !isStringArray(obj.deletedIds))
    throw new Error("Invalid deletions");
  if (
    obj.migratedLegacyIds !== undefined &&
    !isStringArray(obj.migratedLegacyIds)
  )
    throw new Error("Invalid migrated legacy IDs");

  return {
    version: 1,
    records,
    deletedIds: (obj.deletedIds as string[] | undefined) ?? [],
    migratedLegacyIds: (obj.migratedLegacyIds as string[] | undefined) ?? [],
  };
}

/**
 * Filter Design.md records by mode, category, tag and full-text search.
 *
 * 组合模式、分类、标签与全文搜索筛选 Design.md 记录。
 */
export function filterDesignMdRecords(
  records: DesignMdRecord[],
  query: DesignMdQuery,
): DesignMdRecord[] {
  const words = query.search
    .toLocaleLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return records.filter(
    (item) =>
      (query.mode === "all" || item.mode === query.mode) &&
      (!query.categoryId || item.categoryId === query.categoryId) &&
      (!query.tag || item.tags.includes(query.tag)) &&
      words.every((word) =>
        [
          item.title,
          item.titleZh,
          item.description,
          item.descriptionZh,
          item.content,
          item.fileName,
          item.sourceUrl,
          item.notes,
          item.notesZh,
          item.categoryId,
          ...item.tags,
        ]
          .join(" ")
          .toLocaleLowerCase()
          .includes(word),
      ),
  );
}
