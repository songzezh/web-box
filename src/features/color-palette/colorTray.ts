/**
 * @file Pure state transition helpers for the global Single Color Tray (in-memory only).
 * Kept framework-agnostic so Node unit tests can import and verify tray logic directly.
 *
 * 全局单色暂存条（Color Tray）纯函数状态变更逻辑：支持规范化去重添加、容量上限约束、移除与排序（纯内存无持久化）。
 */
import { parseColorInput } from "./colorMath.ts";
import type { SavedColorSource, SavedSingleColor } from "./types.ts";

export const MAX_TRAY_COLORS = 16;
export const MIN_SYNTH_PALETTE_COLORS = 2;
export const MAX_SYNTH_PALETTE_COLORS = 8;

export interface AddTrayColorInput {
  hex: string;
  name?: string;
  source?: SavedColorSource;
}

export interface AddTrayColorOutcome {
  list: SavedSingleColor[];
  status: "added" | "duplicate" | "full" | "invalid";
  item?: SavedSingleColor;
}

export function createTrayColorId(hex: string, now: number = Date.now()): string {
  const suffix = Math.random().toString(36).slice(2, 6);
  return `tray-${hex.slice(1).toLowerCase()}-${now.toString(36)}-${suffix}`;
}

/**
 * Add a color into the tray with canonical HEX normalization, deduplication, and capacity cap.
 *
 * 将颜色规范化后加入单色盘：若 HEX 已存在返回 duplicate（不重复堆积），超上限返回 full，非法输入返回 invalid。
 */
export function addTrayColorState(
  current: readonly SavedSingleColor[],
  input: AddTrayColorInput,
  now: number = Date.now(),
): AddTrayColorOutcome {
  const normalizedHex = parseColorInput(input.hex);
  if (!normalizedHex) {
    return { list: [...current], status: "invalid" };
  }

  const existing = current.find((item) => item.hex === normalizedHex);
  if (existing) {
    return { list: [...current], status: "duplicate", item: existing };
  }

  if (current.length >= MAX_TRAY_COLORS) {
    return { list: [...current], status: "full" };
  }

  const trimmedName = input.name?.trim() || undefined;
  const item: SavedSingleColor = {
    id: createTrayColorId(normalizedHex, now),
    hex: normalizedHex,
    name: trimmedName,
    source: input.source,
    createdAt: now,
  };

  return {
    list: [...current, item],
    status: "added",
    item,
  };
}

export function removeTrayColorState(
  current: readonly SavedSingleColor[],
  id: string,
): SavedSingleColor[] {
  return current.filter((item) => item.id !== id);
}

export function reorderTrayColorsState(
  current: readonly SavedSingleColor[],
  fromIndex: number,
  toIndex: number,
): SavedSingleColor[] {
  if (
    fromIndex === toIndex ||
    fromIndex < 0 ||
    toIndex < 0 ||
    fromIndex >= current.length ||
    toIndex >= current.length
  ) {
    return [...current];
  }
  const next = [...current];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}
