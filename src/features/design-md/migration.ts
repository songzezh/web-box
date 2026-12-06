/**
 * @file Smooth, idempotent migration of legacy Design.md records from Prompt & Skill
 * development storage into the dedicated Design.md Generator storage.
 *
 * 将旧版 Prompt & Skill 开发域中保存的 `type: "design"` 存量数据平滑、幂等地迁移至
 * Design.md 生成工具独立存储中，确保用户存量数据不丢失且旧工具不报错。
 */
import {
  DESIGN_MD_STORAGE_KEY,
  LEGACY_DEVELOPMENT_STORAGE_KEY,
} from "./config.ts";
import {
  convertLegacyDesignRecord,
  emptyDesignMdLibrary,
  parseDesignMdLibrary,
} from "./domain.ts";
import type { DesignMdLibrary, DesignMdRecord } from "./types.ts";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export interface LegacyExtractionResult {
  legacyDesignRecords: DesignMdRecord[];
  remainingPrompts: unknown[];
  hadLegacyDesignEntries: boolean;
}

/**
 * Partition legacy Prompt & Skill development entries into migrated Design.md records
 * and remaining Prompt/Skill items without throwing on unrelated entries.
 *
 * 将旧版开发域中的 prompts 拆分为待迁移的 Design.md 记录与保留的 Prompt/Skill 条目。
 */
export function extractLegacyDesignEntries(
  prompts: unknown[],
): LegacyExtractionResult {
  const legacyDesignRecords: DesignMdRecord[] = [];
  const remainingPrompts: unknown[] = [];
  let hadLegacyDesignEntries = false;

  for (const item of prompts) {
    if (
      item &&
      typeof item === "object" &&
      (item as { type?: string }).type === "design"
    ) {
      hadLegacyDesignEntries = true;
      try {
        legacyDesignRecords.push(convertLegacyDesignRecord(item));
      } catch {
        // Skip malformed legacy design entry rather than blocking valid records.
      }
    } else {
      remainingPrompts.push(item);
    }
  }

  return { legacyDesignRecords, remainingPrompts, hadLegacyDesignEntries };
}

/**
 * Merge legacy Design.md records into the current Design.md library idempotently.
 * Existing records, deleted tombstones, and already-migrated IDs are never overwritten
 * or resurrected.
 *
 * 幂等合并旧版 Design.md 记录：已存在的记录、已删除记录及已迁移过的 ID 不会被覆盖或复活。
 */
export function mergeLegacyDesignRecords(
  current: DesignMdLibrary,
  legacyRecords: DesignMdRecord[],
): { library: DesignMdLibrary; addedCount: number } {
  const existingIds = new Set(current.records.map((r) => r.id));
  const deletedIds = new Set(current.deletedIds);
  const migratedIds = new Set(current.migratedLegacyIds);
  const additions: DesignMdRecord[] = [];

  for (const record of legacyRecords) {
    if (
      existingIds.has(record.id) ||
      deletedIds.has(record.id) ||
      migratedIds.has(record.id)
    )
      continue;
    additions.push(record);
    migratedIds.add(record.id);
    existingIds.add(record.id);
  }

  if (!additions.length) return { library: current, addedCount: 0 };

  return {
    library: {
      ...current,
      records: [...current.records, ...additions],
      migratedLegacyIds: [...migratedIds],
    },
    addedCount: additions.length,
  };
}

/**
 * Migrate any legacy `type: "design"` items from Prompt & Skill development storage
 * into Design.md storage. Cleans up migrated entries from legacy storage only after
 * writing to the new key succeeds.
 *
 * 从 Prompt & Skill 开发域存储迁移存量 Design.md 数据到独立存储；
 * 仅在新存储写入成功后才清理旧存储中的 `type: "design"` 项，保证原子安全。
 */
export function migrateLegacyDesignData(
  storage: StorageLike = localStorage,
): {
  migratedCount: number;
  inMemoryAdditions: DesignMdRecord[];
} {
  let rawLegacy: string | null;
  try {
    rawLegacy = storage.getItem(LEGACY_DEVELOPMENT_STORAGE_KEY);
  } catch {
    return { migratedCount: 0, inMemoryAdditions: [] };
  }
  if (!rawLegacy) return { migratedCount: 0, inMemoryAdditions: [] };

  let parsedLegacy: unknown;
  try {
    parsedLegacy = JSON.parse(rawLegacy);
  } catch {
    return { migratedCount: 0, inMemoryAdditions: [] };
  }

  const legacyArray = Array.isArray(parsedLegacy)
    ? parsedLegacy
    : parsedLegacy &&
        typeof parsedLegacy === "object" &&
        Array.isArray((parsedLegacy as { prompts?: unknown[] }).prompts)
      ? (parsedLegacy as { prompts: unknown[] }).prompts
      : null;
  if (!legacyArray) return { migratedCount: 0, inMemoryAdditions: [] };

  const { legacyDesignRecords, remainingPrompts, hadLegacyDesignEntries } =
    extractLegacyDesignEntries(legacyArray);
  if (!hadLegacyDesignEntries)
    return { migratedCount: 0, inMemoryAdditions: [] };

  let currentLibrary = emptyDesignMdLibrary();
  try {
    const rawTarget = storage.getItem(DESIGN_MD_STORAGE_KEY);
    if (rawTarget) currentLibrary = parseDesignMdLibrary(JSON.parse(rawTarget));
  } catch {
    // Target storage is corrupt or unreadable; keep legacy intact and expose in-memory fallback.
    return { migratedCount: 0, inMemoryAdditions: legacyDesignRecords };
  }

  const { library: merged, addedCount } = mergeLegacyDesignRecords(
    currentLibrary,
    legacyDesignRecords,
  );

  try {
    if (addedCount > 0 || !storage.getItem(DESIGN_MD_STORAGE_KEY)) {
      storage.setItem(DESIGN_MD_STORAGE_KEY, JSON.stringify(merged));
    }
  } catch {
    // Quota or write restriction: never remove legacy data; return in-memory additions.
    return { migratedCount: 0, inMemoryAdditions: legacyDesignRecords };
  }

  // Only remove migrated design entries from legacy storage after target persistence succeeded.
  try {
    const cleanedLegacy = Array.isArray(parsedLegacy)
      ? remainingPrompts
      : {
          ...(parsedLegacy as Record<string, unknown>),
          prompts: remainingPrompts,
        };
    storage.setItem(
      LEGACY_DEVELOPMENT_STORAGE_KEY,
      JSON.stringify(cleanedLegacy),
    );
  } catch {
    // Target already persisted with migratedLegacyIds; leaving legacy untouched is safe and idempotent.
  }

  return { migratedCount: addedCount, inMemoryAdditions: [] };
}
