/**
 * @file In-memory bidirectional bridge shared between Color Palette and Gradient Studio.
 * Stores the latest Color Palette board snapshot and session-favorite classic palettes
 * strictly in memory (zero localStorage / sessionStorage writes).
 *
 * 配色工具与渐变实验室共享纯内存状态桥：同步「最近配色画板」与会话内「我的收藏色卡」（零持久化，不写 localStorage）。
 */
import { useSyncExternalStore } from "react";
import { normalizeHex } from "./colorMath.ts";
import type { ClassicPalette } from "./types.ts";

export interface RecentPaletteSnapshot {
  colors: string[];
  name?: string;
  updatedAt: number;
}

interface ColorBridgeStoreState {
  recentPalette: RecentPaletteSnapshot | null;
  favoritePalettes: ClassicPalette[];
}

let bridgeState: ColorBridgeStoreState = {
  recentPalette: null,
  favoritePalettes: [],
};

const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): ColorBridgeStoreState {
  return bridgeState;
}

/**
 * Update the in-memory snapshot of the active Color Palette board.
 */
export function setRecentPaletteSnapshot(
  colors: readonly string[],
  name?: string,
): void {
  const normalized = colors
    .map((c) => normalizeHex(c))
    .filter((c): c is string => Boolean(c));
  if (normalized.length < 2) return;

  const prev = bridgeState.recentPalette;
  if (
    prev &&
    prev.name === name &&
    prev.colors.length === normalized.length &&
    prev.colors.every((hex, idx) => hex === normalized[idx])
  ) {
    return;
  }

  bridgeState = {
    ...bridgeState,
    recentPalette: {
      colors: normalized,
      name: name?.trim() || undefined,
      updatedAt: Date.now(),
    },
  };
  emit();
}

export function getRecentPaletteSnapshot(): RecentPaletteSnapshot | null {
  return bridgeState.recentPalette;
}

/**
 * Toggle a classic palette in the in-memory session favorites list.
 */
export function toggleFavoritePalette(palette: ClassicPalette): boolean {
  const exists = bridgeState.favoritePalettes.some((p) => p.id === palette.id);
  const nextFavorites = exists
    ? bridgeState.favoritePalettes.filter((p) => p.id !== palette.id)
    : [palette, ...bridgeState.favoritePalettes];
  bridgeState = {
    ...bridgeState,
    favoritePalettes: nextFavorites,
  };
  emit();
  return !exists;
}

export function isFavoritePalette(id: string): boolean {
  return bridgeState.favoritePalettes.some((p) => p.id === id);
}

/**
 * Reset in-memory bridge state (for deterministic unit tests).
 */
export function resetColorBridgeStore(): void {
  bridgeState = {
    recentPalette: null,
    favoritePalettes: [],
  };
  emit();
}

export function useColorBridge(): ColorBridgeStoreState {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
