/**
 * @file Local persistence and JSON backup helpers for the Design.md Generator.
 *
 * Design.md 生成工具本地持久化与导入/导出助手；读取时自动兼容并迁移旧版存量数据。
 */
import { DESIGN_MD_STORAGE_KEY } from "./config.ts";
import { emptyDesignMdLibrary, parseDesignMdLibrary } from "./domain.ts";
import {
  mergeLegacyDesignRecords,
  migrateLegacyDesignData,
  type StorageLike,
} from "./migration.ts";
import type { DesignMdLibrary, DesignMdRecord } from "./types.ts";

export function readDesignMdLibrary(
  storage: StorageLike = localStorage,
): DesignMdLibrary {
  const { inMemoryAdditions } = migrateLegacyDesignData(storage);
  const raw = storage.getItem(DESIGN_MD_STORAGE_KEY);
  const base = raw
    ? parseDesignMdLibrary(JSON.parse(raw))
    : emptyDesignMdLibrary();
  if (!inMemoryAdditions.length) return base;
  return mergeLegacyDesignRecords(base, inMemoryAdditions).library;
}

export function writeDesignMdLibrary(
  library: DesignMdLibrary,
  storage: StorageLike = localStorage,
) {
  const validated = parseDesignMdLibrary(library);
  storage.setItem(DESIGN_MD_STORAGE_KEY, JSON.stringify(validated));
}

export function exportDesignMdLibrary(
  records: DesignMdRecord[],
  deletedIds: string[],
  migratedLegacyIds: string[] = [],
): string {
  const data: DesignMdLibrary = {
    version: 1,
    records: structuredClone(records),
    deletedIds,
    migratedLegacyIds,
  };
  return JSON.stringify(data, null, 2);
}
