/**
 * @file Top-level React hook managing the global in-memory Single Color Tray shared
 * across all Color Palette tabs AND Gradient Studio. Strictly in-memory: never writes
 * to localStorage.
 *
 * 顶层单色暂存条 Hook：基于纯内存外部 Store 在配色工具各视图与渐变实验室间实时共享同一单色列表数据源，提供去重添加、重复闪烁高亮、移除、排序与清空能力（纯内存，不写入 localStorage）。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  MAX_TRAY_COLORS,
  addTrayColorState,
  removeTrayColorState,
  reorderTrayColorsState,
  type AddTrayColorInput,
  type AddTrayColorOutcome,
} from "./colorTray.ts";
import { normalizeHex } from "./colorMath.ts";
import type { SavedSingleColor } from "./types.ts";

let sharedTrayColors: SavedSingleColor[] = [];
const trayListeners = new Set<() => void>();

function emitTray(): void {
  for (const listener of trayListeners) {
    listener();
  }
}

function subscribeTray(listener: () => void): () => void {
  trayListeners.add(listener);
  return () => {
    trayListeners.delete(listener);
  };
}

function getTraySnapshot(): SavedSingleColor[] {
  return sharedTrayColors;
}

/** Reset the in-memory shared color tray (useful in unit tests). */
export function resetSharedColorTray(): void {
  sharedTrayColors = [];
  emitTray();
}

export interface UseColorTrayResult {
  colors: SavedSingleColor[];
  highlightedId: string | null;
  maxColors: number;
  hasHex: (hex: string) => boolean;
  addColor: (input: AddTrayColorInput) => AddTrayColorOutcome;
  removeColor: (id: string) => void;
  clearColors: () => void;
  reorderColors: (fromIndex: number, toIndex: number) => void;
}

export function useColorTray(): UseColorTrayResult {
  const colors = useSyncExternalStore(
    subscribeTray,
    getTraySnapshot,
    getTraySnapshot,
  );
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
      }
    };
  }, []);

  const flashHighlight = useCallback((id: string) => {
    setHighlightedId(id);
    if (highlightTimerRef.current !== null) {
      window.clearTimeout(highlightTimerRef.current);
    }
    highlightTimerRef.current = window.setTimeout(() => {
      setHighlightedId((current) => (current === id ? null : current));
      highlightTimerRef.current = null;
    }, 950);
  }, []);

  const hexSet = useMemo(
    () => new Set(colors.map((item) => item.hex)),
    [colors],
  );

  const hasHex = useCallback(
    (hex: string) => {
      const normalized = normalizeHex(hex);
      return normalized ? hexSet.has(normalized) : false;
    },
    [hexSet],
  );

  const addColor = useCallback(
    (input: AddTrayColorInput): AddTrayColorOutcome => {
      const outcome = addTrayColorState(sharedTrayColors, input);
      if (outcome.status === "added") {
        sharedTrayColors = outcome.list;
        emitTray();
        if (outcome.item) {
          flashHighlight(outcome.item.id);
        }
      } else if (outcome.status === "duplicate" && outcome.item) {
        flashHighlight(outcome.item.id);
      }
      return outcome;
    },
    [flashHighlight],
  );

  const removeColor = useCallback((id: string) => {
    sharedTrayColors = removeTrayColorState(sharedTrayColors, id);
    emitTray();
  }, []);

  const clearColors = useCallback(() => {
    sharedTrayColors = [];
    emitTray();
    setHighlightedId(null);
  }, []);

  const reorderColors = useCallback((fromIndex: number, toIndex: number) => {
    sharedTrayColors = reorderTrayColorsState(
      sharedTrayColors,
      fromIndex,
      toIndex,
    );
    emitTray();
  }, []);

  return {
    colors,
    highlightedId,
    maxColors: MAX_TRAY_COLORS,
    hasHex,
    addColor,
    removeColor,
    clearColors,
    reorderColors,
  };
}
