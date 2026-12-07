/**
 * @file Pure runtime validation, normalization, catalog aggregation, and local search
 * utilities for JSON-backed typical single colors.
 *
 * 典型单色纯逻辑校验与查询层：校验分组与单色 JSON 结构、规范化 HEX 色值、过滤非法条目及本地模糊检索（无构建器特定依赖，便于纯 Node 单测）。
 */
import { normalizeHex } from "./colorMath.ts";
import type {
  LocalizedText,
  SingleColorCatalog,
  SingleColorGroupMeta,
  SingleColorItem,
} from "./types.ts";

const ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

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

export function validateSingleColorGroup(
  raw: unknown,
): SingleColorGroupMeta | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" ? obj.id.trim() : "";
  if (!id || !ID_PATTERN.test(id)) return null;

  const name = parseLocalizedText(obj.name);
  if (!name) return null;

  if (
    typeof obj.order !== "number" ||
    !Number.isInteger(obj.order) ||
    obj.order < 1
  ) {
    return null;
  }

  return { id, name, order: obj.order };
}

export function validateSingleColorItem(
  raw: unknown,
  validGroupIds?: ReadonlySet<string>,
): SingleColorItem | null {
  if (!raw || typeof raw !== "object") return null;
  const obj = raw as Record<string, unknown>;

  if (typeof obj.hex !== "string") return null;
  const hex = normalizeHex(obj.hex);
  if (!hex) return null;

  const name = typeof obj.name === "string" ? obj.name.trim() : "";
  const group = typeof obj.group === "string" ? obj.group.trim() : "";
  if (!name || !group || !ID_PATTERN.test(group)) return null;
  if (validGroupIds && !validGroupIds.has(group)) return null;

  const enName =
    typeof obj.enName === "string" && obj.enName.trim()
      ? obj.enName.trim()
      : undefined;
  const note =
    typeof obj.note === "string" && obj.note.trim()
      ? obj.note.trim()
      : undefined;

  return {
    hex,
    name,
    ...(enName ? { enName } : {}),
    group,
    ...(note ? { note } : {}),
  };
}

/**
 * Validate and assemble the single-color catalog from raw JSON, preserving group order
 * and deduplicating group+HEX pairs while capturing non-fatal warnings.
 *
 * 校验并聚合典型单色 JSON 数据，按 order 排序分组并过滤异常或重复条目。
 */
export function buildSingleColorCatalog(raw: unknown): SingleColorCatalog {
  const warnings: string[] = [];
  if (!raw || typeof raw !== "object") {
    return {
      groups: [],
      colors: [],
      warnings: ["Malformed single-colors JSON"],
    };
  }

  const root = raw as { groups?: unknown; colors?: unknown };
  const rawGroups = Array.isArray(root.groups) ? root.groups : [];
  const rawColors = Array.isArray(root.colors) ? root.colors : [];

  const seenGroups = new Set<string>();
  const groups: SingleColorGroupMeta[] = [];

  for (const entry of rawGroups) {
    const validated = validateSingleColorGroup(entry);
    if (!validated) {
      warnings.push("Skipped invalid single-color group");
      continue;
    }
    if (seenGroups.has(validated.id)) {
      warnings.push(`Skipped duplicate single-color group: ${validated.id}`);
      continue;
    }
    seenGroups.add(validated.id);
    groups.push(validated);
  }

  groups.sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));

  const seenColorKeys = new Set<string>();
  const colors: SingleColorItem[] = [];

  for (const entry of rawColors) {
    const validated = validateSingleColorItem(entry, seenGroups);
    if (!validated) {
      warnings.push("Skipped invalid single-color entry");
      continue;
    }
    const key = `${validated.group}:${validated.hex}`;
    if (seenColorKeys.has(key)) {
      warnings.push(`Skipped duplicate single-color entry: ${key}`);
      continue;
    }
    seenColorKeys.add(key);
    colors.push(validated);
  }

  return { groups, colors, warnings };
}

/**
 * Filter single colors by group ID and case-insensitive keyword search across Chinese
 * name, English name, HEX value, and optional note.
 *
 * 按分组与关键词本地过滤典型单色，支持中文名、英文名、HEX 色值与用途说明搜索。
 */
export function filterSingleColors(
  colors: readonly SingleColorItem[],
  groupId: string | "all",
  query: string,
): SingleColorItem[] {
  const normalizedQuery = query.trim().toLowerCase();
  return colors.filter((item) => {
    if (groupId !== "all" && item.group !== groupId) return false;
    if (!normalizedQuery) return true;
    const fields = [item.name, item.enName ?? "", item.hex, item.note ?? ""];
    return fields.some((f) => f.toLowerCase().includes(normalizedQuery));
  });
}

export interface GroupedSingleColors {
  group: SingleColorGroupMeta;
  items: SingleColorItem[];
}

export function groupSingleColors(
  groups: readonly SingleColorGroupMeta[],
  colors: readonly SingleColorItem[],
): GroupedSingleColors[] {
  const map = new Map<string, SingleColorItem[]>();
  for (const item of colors) {
    const list = map.get(item.group);
    if (list) list.push(item);
    else map.set(item.group, [item]);
  }
  return groups
    .map((group) => ({ group, items: map.get(group.id) ?? [] }))
    .filter((entry) => entry.items.length > 0);
}
