/**
 * @file Top-level React hook managing the global in-memory Single Color Tray shared
 * across all Color Palette tabs (Generator, Converter, Classic Palettes, Single Colors,
 * and Data Builder). Strictly in-memory: never writes to localStorage.
 *
 * 配色工具顶层单色暂存条 Hook：在所有视图间共享同一单色列表数据源，提供去重添加、重复闪烁高亮、移除、排序与清空能力（纯内存，不写入 localStorage）。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  const [colors, setColors] = useState<SavedSingleColor[]>([]);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const colorsRef = useRef<SavedSingleColor[]>(colors);
  const highlightTimerRef = useRef<number | null>(null);

  useEffect(() => {
    colorsRef.current = colors;
  }, [colors]);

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
      const outcome = addTrayColorState(colorsRef.current, input);
      if (outcome.status === "added") {
        colorsRef.current = outcome.list;
        setColors(outcome.list);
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
    setColors((prev) => {
      const next = removeTrayColorState(prev, id);
      colorsRef.current = next;
      return next;
    });
  }, []);

  const clearColors = useCallback(() => {
    colorsRef.current = [];
    setColors([]);
    setHighlightedId(null);
  }, []);

  const reorderColors = useCallback((fromIndex: number, toIndex: number) => {
    setColors((prev) => {
      const next = reorderTrayColorsState(prev, fromIndex, toIndex);
      colorsRef.current = next;
      return next;
    });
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
