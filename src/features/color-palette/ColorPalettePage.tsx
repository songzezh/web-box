/**
 * @file Unified Color Palette workbench under the Design category:
 * merges Palette Mode and Color Wheel Mode under a single "Palette Generator" top tab
 * with a unified two-column skeleton (Left: ColorParameterPanel <-> ColorWheelPanel;
 * Right: constant ColorSwatchRail + CompactQuickExport; Details/UI Preview/WCAG/Gradients
 * & 2x PNG export consolidated inside ClassicPaletteDetailModal) backed by a Single
 * Source of Truth. Strictly zero localStorage persistence.
 *
 * 配色工具主页面：统一「配色生成」左右双栏骨架——左侧按需切换「色彩设计参数面板 / 交互式色轮」，右侧常驻「极简响应式色盘 + 定高快捷导出区」，详情/UI 预览/WCAG/过渡渐变与 2x PNG 导出收拢至详情弹窗；纯内存运行，不写入 localStorage。
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  Compass,
  Droplets,
  FilePlus2,
  Palette,
  Sparkles,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import ImagePaletteExtractorModal from "../../components/ui/ImagePaletteExtractorModal.tsx";
import { useTheme } from "../../hooks/useTheme";
import {
  isEditableKeyboardTarget,
  useUndoRedo,
} from "../../hooks/useUndoRedo.ts";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import type { ColorVisionMode } from "./colorBlindness.ts";
import {
  buildShareablePaletteUrl,
  parsePaletteFromQuery,
} from "./paletteUrlState.ts";
import {
  DEFAULT_BASE_COLOR,
  DEFAULT_SWATCH_COUNT,
  applyHarmonyWithLocks,
  createSwatchId,
  generateHarmonyColors,
  generateRandomHex,
  hexToHsl,
  hslToHex,
  normalizeHex,
} from "./colorMath.ts";
import {
  getRecentPaletteSnapshot,
  setRecentPaletteSnapshot,
} from "./colorBridge.ts";
import { copyTextToClipboard } from "../../utils/browser/clipboard.ts";
import { downloadBlob } from "../../utils/browser/fileExport.ts";
import type {
  ColorPaletteRouteState,
  GradientStudioRouteState,
} from "../../types/gradientStudio.ts";
import {
  DEFAULT_ANALOGOUS_SPREAD,
  MAX_FREE_PICK_COLORS,
  MAX_PALETTE_BARS,
  MIN_PALETTE_BARS,
  generateWheelHarmonyPalette,
  sanitizeHsl,
  type WheelHarmonyModalRule,
} from "./colorWheelHarmony.ts";
import ClassicPaletteDetailModal from "./components/ClassicPaletteDetailModal.tsx";
import ClassicPalettesPanel from "./components/ClassicPalettesPanel.tsx";
import ColorConverterPanel from "./components/ColorConverterPanel.tsx";
import ColorParameterPanel from "./components/ColorParameterPanel.tsx";
import ColorSwatchRail from "./components/ColorSwatchRail.tsx";
import ColorTrayBar from "./components/ColorTrayBar.tsx";
import ColorWheelPanel from "./components/ColorWheelPanel.tsx";
import CompactQuickExport from "./components/CompactQuickExport.tsx";
import PaletteDataBuilderPanel from "./components/PaletteDataBuilderPanel.tsx";
import SingleColorPantoneModal from "./components/SingleColorPantoneModal.tsx";
import SingleColorsPanel from "./components/SingleColorsPanel.tsx";
import {
  MAX_SYNTH_PALETTE_COLORS,
  MIN_SYNTH_PALETTE_COLORS,
} from "./colorTray.ts";
import { useColorPaletteTranslation } from "./i18n.ts";
import {
  loadClassicPaletteCatalog,
  resolveLocalizedText,
} from "./paletteRepository.ts";
import { loadSingleColorCatalog } from "./singleColorRepository.ts";
import { useColorTray } from "./useColorTray.ts";
import type {
  ClassicDetailTab,
  ClassicPalette,
  ColorFormat,
  GeneratorViewMode,
  HarmonyRule,
  HslColor,
  PaletteDisplayFormat,
  PaletteSwatch,
  PaletteWorkspaceTab,
  SavedColorSource,
  SavedSingleColor,
} from "./types.ts";
import "./color-palette.css";

function isInteractiveShortcutTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName.toLowerCase();
  if (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    tag === "button" ||
    tag === "a" ||
    tag === "summary"
  ) {
    return true;
  }
  return Boolean(
    target.closest(
      'input, textarea, select, button, a, [contenteditable="true"], [role="textbox"]',
    ),
  );
}

function mergeWheelHarmonyWithLocks(
  nextBaseHsl: HslColor,
  rule: HarmonyRule,
  spread: number,
  current: readonly PaletteSwatch[],
): PaletteSwatch[] {
  const targetCount = Math.max(
    MIN_PALETTE_BARS,
    Math.min(MAX_PALETTE_BARS, current.length || DEFAULT_SWATCH_COUNT),
  );
  const generated = generateWheelHarmonyPalette(nextBaseHsl, rule, {
    analogousSpread: spread,
  });
  const extendedHexes =
    targetCount > generated.length
      ? generateHarmonyColors(hslToHex(nextBaseHsl), rule, targetCount)
      : null;

  return Array.from({ length: targetCount }, (_, idx) => {
    const existing = current[idx];
    if (existing?.locked) {
      return existing;
    }
    const slot = generated[idx];
    if (slot) {
      return {
        id: existing?.id ?? createSwatchId(idx),
        hex: slot.hex,
        hsl: slot.hsl,
        locked: false,
      };
    }
    const fallbackHex = extendedHexes?.[idx] ?? hslToHex(nextBaseHsl);
    return {
      id: existing?.id ?? createSwatchId(idx),
      hex: fallbackHex,
      hsl: hexToHsl(fallbackHex),
      locked: false,
    };
  });
}

export default function ColorPalettePage() {
  const copy = useCatalogTranslation();
  const { isZh, label } = useColorPaletteTranslation();
  const { resolvedTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const consumedImportKeyRef = useRef<string | null>(null);

  const initialRouteImport = (() => {
    const routeState = location.state as ColorPaletteRouteState | null;
    if (
      !routeState?.importColors ||
      routeState.importColors.length < MIN_PALETTE_BARS
    ) {
      return null;
    }
    const valid = routeState.importColors
      .map((c) => normalizeHex(c))
      .filter((c): c is string => Boolean(c))
      .slice(0, MAX_PALETTE_BARS);
    if (valid.length < MIN_PALETTE_BARS) return null;
    return {
      colors: valid,
      paletteName: routeState.paletteName ?? "",
    };
  })();

  const initialUrlImport = (() => {
    if (initialRouteImport) return null;
    const parsed = parsePaletteFromQuery(location.search);
    if (!parsed) return null;
    return {
      colors: parsed.colors,
      paletteName: parsed.name ?? "",
      rule: parsed.rule,
    };
  })();

  const initialRestoredSnapshot = (() => {
    if (initialRouteImport || initialUrlImport) return null;
    const recent = getRecentPaletteSnapshot();
    if (!recent || recent.colors.length < MIN_PALETTE_BARS) return null;
    const valid = recent.colors
      .map((c) => normalizeHex(c))
      .filter((c): c is string => Boolean(c))
      .slice(0, MAX_PALETTE_BARS);
    if (valid.length < MIN_PALETTE_BARS) return null;
    return {
      colors: valid,
      paletteName: recent.name ?? "",
    };
  })();

  const initialSeed =
    initialRouteImport ?? initialUrlImport ?? initialRestoredSnapshot;

  const [activeTab, setActiveTab] = useState<PaletteWorkspaceTab>("generator");
  const [generatorMode, setGeneratorMode] =
    useState<GeneratorViewMode>("palette");
  const [displayFormat, setDisplayFormat] =
    useState<PaletteDisplayFormat>("hex");

  const [activePaletteName, setActivePaletteName] = useState<string>(
    () => initialSeed?.paletteName ?? "",
  );
  const [activePaletteMeta, setActivePaletteMeta] = useState<{
    id: string;
    description: string;
    swatchNames: (string | undefined)[];
  } | null>(null);
  const [detailTarget, setDetailTarget] = useState<{
    palette: ClassicPalette;
    categoryLabel: string;
    source?: "library" | "editor";
    initialTab?: ClassicDetailTab;
  } | null>(null);
  const [trayPantoneTarget, setTrayPantoneTarget] =
    useState<SavedSingleColor | null>(null);
  const colorTray = useColorTray();

  // Single Source of Truth for the active palette across Palette Mode, Color Wheel Mode,
  // ColorSwatchRail, CompactQuickExport, Detail Modal, and Data Builder.
  const [baseColor, setBaseColor] = useState<string>(
    () => initialSeed?.colors[0] ?? DEFAULT_BASE_COLOR,
  );
  const [baseHsl, setBaseHsl] = useState<HslColor>(() =>
    hexToHsl(initialSeed?.colors[0] ?? DEFAULT_BASE_COLOR),
  );
  const [wheelRule, setWheelRule] = useState<WheelHarmonyModalRule>(() =>
    initialUrlImport?.rule ?? (initialSeed ? "custom" : "analogous"),
  );
  const [lastHarmonyRule, setLastHarmonyRule] =
    useState<HarmonyRule>("analogous");
  const [analogousSpread, setAnalogousSpread] = useState<number>(
    DEFAULT_ANALOGOUS_SPREAD,
  );
  const [swatches, setSwatches] = useState<PaletteSwatch[]>(() => {
    const initialColors =
      initialSeed?.colors ??
      generateHarmonyColors(
        DEFAULT_BASE_COLOR,
        "analogous",
        DEFAULT_SWATCH_COUNT,
      );
    return initialColors.map((hex, idx) => ({
      id: createSwatchId(idx),
      hex,
      hsl: hexToHsl(hex),
      locked: false,
    }));
  });
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

  const [converterHex, setConverterHex] = useState<string>(DEFAULT_BASE_COLOR);
  const [converterAlpha, setConverterAlpha] = useState<number>(1);
  const [visionMode, setVisionMode] = useState<ColorVisionMode>("normal");
  const [imageExtractorOpen, setImageExtractorOpen] = useState<boolean>(false);

  interface PaletteHistoryEntry {
    swatches: PaletteSwatch[];
    wheelRule: WheelHarmonyModalRule;
    baseColor: string;
    baseHsl: HslColor;
  }

  const history = useUndoRedo<PaletteHistoryEntry>({ maxHistory: 30 });
  const lastHistoryBurstRef = useRef<number>(0);

  const captureHistoryEntry = useCallback(
    (): PaletteHistoryEntry => ({
      swatches: swatches.map((s) => ({ ...s, hsl: s.hsl ? { ...s.hsl } : undefined })),
      wheelRule,
      baseColor,
      baseHsl: { ...baseHsl },
    }),
    [swatches, wheelRule, baseColor, baseHsl],
  );

  const pushHistory = useCallback(
    (coalesceMs: number = 0) => {
      const now = Date.now();
      if (coalesceMs > 0 && now - lastHistoryBurstRef.current < coalesceMs) {
        return;
      }
      lastHistoryBurstRef.current = now;
      history.pushSnapshot(captureHistoryEntry());
    },
    [history, captureHistoryEntry],
  );

  const handleUndo = useCallback(() => {
    const prev = history.undo(captureHistoryEntry());
    if (!prev) return;
    setSwatches(prev.swatches);
    setWheelRule(prev.wheelRule);
    setBaseColor(prev.baseColor);
    setBaseHsl(prev.baseHsl);
  }, [history, captureHistoryEntry]);

  const handleRedo = useCallback(() => {
    const next = history.redo(captureHistoryEntry());
    if (!next) return;
    setSwatches(next.swatches);
    setWheelRule(next.wheelRule);
    setBaseColor(next.baseColor);
    setBaseHsl(next.baseHsl);
  }, [history, captureHistoryEntry]);

  const handleCopyShareLink = useCallback(async () => {
    const url = buildShareablePaletteUrl({
      colors: swatches.map((s) => s.hex),
      rule: wheelRule,
      name: activePaletteName || undefined,
    });
    const ok = await copyTextToClipboard(url);
    if (ok) {
      toast.success(label("copiedShareLink"));
    } else {
      toast.error(label("copyFailed"));
    }
  }, [swatches, wheelRule, activePaletteName, label]);

  const handleApplyImageColors = useCallback(
    (colors: string[], sourceName?: string) => {
      const valid = colors
        .map((c) => normalizeHex(c))
        .filter((c): c is string => Boolean(c))
        .slice(0, MAX_PALETTE_BARS);
      if (valid.length < MIN_PALETTE_BARS) return;
      pushHistory();
      const firstHsl = hexToHsl(valid[0]);
      setWheelRule("custom");
      setBaseColor(valid[0]);
      setBaseHsl(firstHsl);
      setActivePaletteName(sourceName ?? "");
      setActivePaletteMeta(null);
      setSwatches(
        valid.map((hex, idx) => ({
          id: createSwatchId(idx),
          hex,
          hsl: hexToHsl(hex),
          locked: false,
        })),
      );
      setSelectedIndex(0);
      toast.success(label("imageExtractedToast", { count: valid.length }));
    },
    [pushHistory, label],
  );

  // Prewarm in-memory JSON catalogs on mount so switching to Classics, Singles, or Data
  // Builder renders synchronously from cache without loading-skeleton layout collapse.
  useEffect(() => {
    void loadClassicPaletteCatalog().catch(() => {});
    void loadSingleColorCatalog().catch(() => {});
  }, []);

  // Keep in-memory bridge synchronized so Gradient Studio can import the active palette
  useEffect(() => {
    setRecentPaletteSnapshot(
      swatches.map((s) => s.hex),
      activePaletteName || undefined,
    );
  }, [swatches, activePaletteName]);

  // Notify user when reverse transfer arrived from Gradient Studio -> Color Palette
  useEffect(() => {
    const routeState = location.state as ColorPaletteRouteState | null;
    if (!routeState?.importColors || routeState.importColors.length < 2) return;
    const key = `${location.key}:${routeState.importColors.join(",")}`;
    if (consumedImportKeyRef.current === key) return;
    consumedImportKeyRef.current = key;

    const validColors = routeState.importColors
      .map((c) => normalizeHex(c))
      .filter((c): c is string => Boolean(c))
      .slice(0, MAX_PALETTE_BARS);
    if (validColors.length < MIN_PALETTE_BARS) return;

    toast.success(
      label("gradientImportedToast", { count: validColors.length }),
    );
  }, [location.key, location.state, label]);

  const handleOpenInGradientStudio = useCallback(
    (
      colors: string[],
      paletteName?: string,
      source: "color-palette" | "classic-detail" = "color-palette",
    ) => {
      const navState: GradientStudioRouteState = {
        colors,
        paletteName: paletteName || undefined,
        source,
      };
      navigate("/design/gradient-studio", { state: navState });
    },
    [navigate],
  );

  const handleSelectTab = useCallback(
    (nextTab: PaletteWorkspaceTab) => {
      if (nextTab === activeTab) return;
      setActiveTab(nextTab);
      if (typeof window !== "undefined" && window.scrollY > 0) {
        window.scrollTo(0, 0);
      }
    },
    [activeTab],
  );

  const safeSelectedIndex = Math.min(
    Math.max(0, selectedIndex),
    Math.max(0, swatches.length - 1),
  );
  const selectedSwatch = swatches[safeSelectedIndex];
  const activeHarmonyForPalette: HarmonyRule =
    wheelRule === "custom" ? lastHarmonyRule : wheelRule;

  const applyBaseColor = useCallback(
    (nextHex: string, rule: HarmonyRule = activeHarmonyForPalette) => {
      const nextHsl = hexToHsl(nextHex);
      setBaseColor(nextHex);
      setBaseHsl(nextHsl);
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) =>
        applyHarmonyWithLocks(nextHex, rule, prev, prev.length).map((sw) => ({
          ...sw,
          hsl: sw.hsl ?? hexToHsl(sw.hex),
        })),
      );
    },
    [activeHarmonyForPalette],
  );

  const handleWheelRuleChange = useCallback(
    (nextRule: WheelHarmonyModalRule) => {
      if (nextRule === "custom") {
        setWheelRule("custom");
        return;
      }
      const seedHsl =
        wheelRule === "custom" && selectedSwatch
          ? sanitizeHsl(selectedSwatch.hsl ?? hexToHsl(selectedSwatch.hex))
          : sanitizeHsl(baseHsl);
      const seedHex = hslToHex(seedHsl);
      setWheelRule(nextRule);
      setLastHarmonyRule(nextRule);
      setBaseHsl(seedHsl);
      setBaseColor(seedHex);
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) =>
        mergeWheelHarmonyWithLocks(seedHsl, nextRule, analogousSpread, prev),
      );
      setSelectedIndex(0);
    },
    [wheelRule, selectedSwatch, baseHsl, analogousSpread],
  );

  const handleWheelBaseHslChange = useCallback(
    (nextHsl: HslColor) => {
      const clean = sanitizeHsl(nextHsl);
      const nextHex = hslToHex(clean);
      const rule = wheelRule === "custom" ? lastHarmonyRule : wheelRule;
      setBaseHsl(clean);
      setBaseColor(nextHex);
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) =>
        mergeWheelHarmonyWithLocks(clean, rule, analogousSpread, prev),
      );
    },
    [wheelRule, lastHarmonyRule, analogousSpread],
  );

  const handleWheelSpreadChange = useCallback(
    (nextSpread: number) => {
      setAnalogousSpread(nextSpread);
      if (wheelRule === "analogous") {
        setSwatches((prev) =>
          mergeWheelHarmonyWithLocks(baseHsl, "analogous", nextSpread, prev),
        );
      }
    },
    [wheelRule, baseHsl],
  );

  const handleRandomize = useCallback(() => {
    pushHistory();
    const nextHex = generateRandomHex();
    const nextHsl = hexToHsl(nextHex);
    setBaseColor(nextHex);
    setBaseHsl(nextHsl);
    setActivePaletteName("");
    setActivePaletteMeta(null);

    if (wheelRule === "custom") {
      setSwatches((prev) =>
        prev.map((sw) => {
          if (sw.locked) return sw;
          const rHex = generateRandomHex();
          return { ...sw, hex: rHex, hsl: hexToHsl(rHex) };
        }),
      );
      return;
    }

    if (generatorMode === "wheel") {
      setSwatches((prev) =>
        mergeWheelHarmonyWithLocks(nextHsl, wheelRule, analogousSpread, prev),
      );
    } else {
      setSwatches((prev) =>
        applyHarmonyWithLocks(nextHex, wheelRule, prev, prev.length).map(
          (sw) => ({
            ...sw,
            hsl: sw.hsl ?? hexToHsl(sw.hex),
          }),
        ),
      );
    }
  }, [pushHistory, wheelRule, generatorMode, analogousSpread]);

  // Global Space + Undo/Redo shortcuts in Generator tab when no modal/dialog or input has focus.
  useEffect(() => {
    if (
      activeTab !== "generator" ||
      detailTarget ||
      trayPantoneTarget ||
      imageExtractorOpen
    ) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        typeof document !== "undefined" &&
        document.querySelector("dialog[open]")
      ) {
        return;
      }

      if ((event.ctrlKey || event.metaKey) && !event.altKey) {
        if (isEditableKeyboardTarget(event.target)) return;
        const lower = event.key.toLowerCase();
        if (lower === "z" && !event.shiftKey) {
          event.preventDefault();
          handleUndo();
          return;
        }
        if ((lower === "z" && event.shiftKey) || lower === "y") {
          event.preventDefault();
          handleRedo();
          return;
        }
      }

      if (event.code !== "Space" && event.key !== " ") return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat)
        return;
      if (isInteractiveShortcutTarget(event.target)) return;
      event.preventDefault();
      handleRandomize();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    activeTab,
    detailTarget,
    trayPantoneTarget,
    imageExtractorOpen,
    handleRandomize,
    handleUndo,
    handleRedo,
  ]);

  const handleToggleLock = useCallback((index: number) => {
    setSwatches((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, locked: !item.locked } : item,
      ),
    );
  }, []);

  // Direct manual parameter tuning (allowed even if swatch is locked; switches rule to "custom" to prevent wheel overwrite)
  const handleParameterHslChange = useCallback(
    (index: number, nextHsl: HslColor) => {
      pushHistory(350);
      const clean = sanitizeHsl(nextHsl);
      const nextHex = hslToHex(clean);
      setWheelRule("custom");
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) =>
        prev.map((item, idx) =>
          idx === index ? { ...item, hex: nextHex, hsl: clean } : item,
        ),
      );
      if (index === 0) {
        setBaseColor(nextHex);
        setBaseHsl(clean);
      }
    },
    [pushHistory],
  );

  const handleParameterHexChange = useCallback(
    (index: number, nextHex: string, preservedHsl?: HslColor) => {
      pushHistory(350);
      const nextHsl = sanitizeHsl(preservedHsl ?? hexToHsl(nextHex));
      setWheelRule("custom");
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) =>
        prev.map((item, idx) =>
          idx === index ? { ...item, hex: nextHex, hsl: nextHsl } : item,
        ),
      );
      if (index === 0) {
        setBaseColor(nextHex);
        setBaseHsl(nextHsl);
      }
    },
    [pushHistory],
  );

  // Wheel Free Pick drag respects `locked`
  const handleWheelUpdateSwatchHsl = useCallback(
    (index: number, patch: Partial<HslColor>) => {
      setWheelRule("custom");
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) =>
        prev.map((item, idx) => {
          if (idx !== index || item.locked) return item;
          const currentHsl = sanitizeHsl(item.hsl ?? hexToHsl(item.hex));
          const merged = sanitizeHsl({
            h: patch.h ?? currentHsl.h,
            s: patch.s ?? currentHsl.s,
            l: patch.l ?? currentHsl.l,
          });
          return { ...item, hsl: merged, hex: hslToHex(merged) };
        }),
      );
    },
    [],
  );

  const handleAddColor = useCallback(
    (hsl?: HslColor): string | null => {
      if (swatches.length >= MAX_PALETTE_BARS) {
        toast.info(label("wheelFreeMaxToast", { max: MAX_FREE_PICK_COLORS }));
        return null;
      }
      pushHistory();
      const nextHsl = hsl ? sanitizeHsl(hsl) : hexToHsl(generateRandomHex());
      const nextHex = hslToHex(nextHsl);
      const id = createSwatchId(swatches.length);
      setWheelRule("custom");
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) => [
        ...prev,
        { id, hex: nextHex, hsl: nextHsl, locked: false },
      ]);
      setSelectedIndex(swatches.length);
      return id;
    },
    [swatches.length, label, pushHistory],
  );

  const handleRemoveSwatch = useCallback(
    (index: number) => {
      const target = swatches[index];
      if (!target) return;
      if (target.locked) {
        toast.info(label("vbarsLockedNoRemove"));
        return;
      }
      if (swatches.length <= MIN_PALETTE_BARS) {
        toast.info(label("vbarsMinToast", { min: MIN_PALETTE_BARS }));
        return;
      }
      pushHistory();
      setWheelRule("custom");
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) => prev.filter((_, idx) => idx !== index));
      setSelectedIndex((prev) =>
        Math.min(prev, Math.max(0, swatches.length - 2)),
      );
    },
    [swatches, label, pushHistory],
  );

  const handleReorderSwatches = useCallback(
    (fromIndex: number, toIndex: number) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= swatches.length ||
        toIndex >= swatches.length
      ) {
        return;
      }
      setWheelRule("custom");
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) => {
        const next = [...prev];
        const [moved] = next.splice(fromIndex, 1);
        next.splice(toIndex, 0, moved);
        return next;
      });
      setSelectedIndex(toIndex);
    },
    [swatches.length],
  );

  const openEditorDetailModal = useCallback(
    (initialTab: ClassicDetailTab = "swatches") => {
      const ruleName =
        wheelRule === "custom"
          ? label("wheelModeFree")
          : label(`harmony.${wheelRule}`);
      const titleText = activePaletteName || label("imageExportDefaultName");
      const editorPalette: ClassicPalette = {
        id: activePaletteMeta?.id || "editor-live-palette",
        name: { zh: titleText, en: titleText },
        category: "custom",
        tags: [ruleName, `${swatches.length} Colors`],
        description: {
          zh:
            activePaletteMeta?.description ||
            label("imageExportHarmonyDesc", {
              harmony: ruleName,
              base: baseColor,
            }),
          en:
            activePaletteMeta?.description ||
            label("imageExportHarmonyDesc", {
              harmony: ruleName,
              base: baseColor,
            }),
        },
        colors: swatches.map((sw, idx) => ({
          hex: sw.hex,
          name: sw.name
            ? { zh: sw.name, en: sw.name }
            : { zh: `#${idx + 1}`, en: `#${idx + 1}` },
        })),
      };
      setDetailTarget({
        palette: editorPalette,
        categoryLabel: ruleName,
        source: "editor",
        initialTab,
      });
    },
    [
      wheelRule,
      activePaletteName,
      activePaletteMeta,
      swatches,
      baseColor,
      label,
    ],
  );

  const handleResetCustomPalette = useCallback(() => {
    const first = swatches[safeSelectedIndex] ?? swatches[0];
    const firstHsl = sanitizeHsl(first?.hsl ?? hexToHsl(baseColor));
    const secondHex = generateRandomHex();
    const secondHsl = hexToHsl(secondHex);
    setWheelRule("custom");
    setActivePaletteName("");
    setActivePaletteMeta(null);
    setSwatches([
      {
        id: createSwatchId(0),
        hex: hslToHex(firstHsl),
        hsl: firstHsl,
        locked: false,
      },
      {
        id: createSwatchId(1),
        hex: secondHex,
        hsl: secondHsl,
        locked: false,
      },
    ]);
    setSelectedIndex(0);
  }, [swatches, safeSelectedIndex, baseColor]);

  const handleCopyColor = async (value: string, _format?: ColorFormat) => {
    void _format;
    const ok = await copyTextToClipboard(value);
    if (ok) {
      toast.success(label("copiedValue", { value }));
    } else {
      toast.error(label("copyFailed"));
    }
  };

  const handleCopyExport = async (code: string, formatLabel: string) => {
    const ok = await copyTextToClipboard(code);
    if (ok) {
      toast.success(label("codeCopied", { format: formatLabel }));
    } else {
      toast.error(label("copyFailed"));
    }
  };

  const handleCopyCssSnippet = async (css: string, toastMessage: string) => {
    const ok = await copyTextToClipboard(css);
    if (ok) {
      toast.success(toastMessage);
    } else {
      toast.error(label("copyFailed"));
    }
  };

  const handleDownloadExport = (
    code: string,
    fileName: string,
    mimeType: string,
  ) => {
    try {
      const blob = new Blob([code], { type: mimeType });
      downloadBlob(blob, fileName);
      toast.success(label("fileDownloaded", { fileName }));
    } catch {
      toast.error(label("copyFailed"));
    }
  };

  const handleApplyClassicPalette = (palette: ClassicPalette) => {
    const displayName = resolveLocalizedText(palette.name, isZh);
    const nextColors = palette.colors
      .slice(0, MAX_PALETTE_BARS)
      .map((item) => ({
        hex: item.hex.toUpperCase(),
        name: resolveLocalizedText(item.name, isZh) || undefined,
      }));
    const primary = nextColors[0]?.hex ?? DEFAULT_BASE_COLOR;

    setBaseColor(primary);
    setBaseHsl(hexToHsl(primary));
    setWheelRule("custom");
    setActivePaletteName(displayName);
    setActivePaletteMeta({
      id: palette.id,
      description: resolveLocalizedText(palette.description, isZh),
      swatchNames: nextColors.map((item) => item.name),
    });
    setSwatches(
      nextColors.map((item, idx) => ({
        id: createSwatchId(idx),
        hex: item.hex,
        hsl: hexToHsl(item.hex),
        name: item.name,
        locked: false,
      })),
    );
    setSelectedIndex(0);
    setActiveTab("generator");
    toast.success(label("classicsApplied", { name: displayName }));
  };

  const handleUseSingleAsBase = (hex: string, displayName: string) => {
    applyBaseColor(hex);
    setActiveTab("generator");
    toast.success(label("singlesAppliedBase", { name: displayName, hex }));
  };

  const handleConverterColorChange = useCallback(
    (nextHex: string, nextAlpha?: number) => {
      setConverterHex(nextHex);
      if (typeof nextAlpha === "number" && Number.isFinite(nextAlpha)) {
        setConverterAlpha(Math.min(1, Math.max(0, nextAlpha)));
      }
    },
    [],
  );

  const handleApplyConverterToEditor = useCallback(
    (hex: string) => {
      applyBaseColor(hex);
      setActiveTab("generator");
      toast.success(label("converterAppliedBase", { hex }));
    },
    [applyBaseColor, label],
  );

  const handleSaveAllToTray = useCallback(() => {
    let added = 0;
    let hitFull = false;
    for (let idx = 0; idx < swatches.length; idx++) {
      const sw = swatches[idx];
      const outcome = colorTray.addColor({
        hex: sw.hex,
        name: sw.name || `#${idx + 1}`,
        source: generatorMode === "wheel" ? "wheel" : "editor",
      });
      if (outcome.status === "added") {
        added += 1;
      } else if (outcome.status === "full") {
        hitFull = true;
      }
    }
    if (added > 0 && hitFull) {
      toast.warning(
        label("wheelSavedAllTrayPartial", {
          added,
          max: colorTray.maxColors,
        }),
      );
    } else if (added > 0) {
      toast.success(label("wheelSavedAllTray", { added }));
    } else if (hitFull) {
      toast.warning(label("trayFullToast", { max: colorTray.maxColors }));
    } else {
      toast.info(label("wheelSavedAllTrayDup"));
    }
  }, [swatches, generatorMode, colorTray, label]);

  const handleSaveToTray = useCallback(
    (hex: string, name?: string, source?: SavedColorSource) => {
      const outcome = colorTray.addColor({ hex, name, source });
      if (outcome.status === "added" && outcome.item) {
        toast.success(label("trayAddedToast", { hex: outcome.item.hex }));
      } else if (outcome.status === "duplicate" && outcome.item) {
        toast.info(label("trayDuplicateToast", { hex: outcome.item.hex }));
      } else if (outcome.status === "full") {
        toast.warning(label("trayFullToast", { max: colorTray.maxColors }));
      }
    },
    [colorTray, label],
  );

  const handleOpenInConverter = useCallback(
    (hex: string) => {
      setConverterHex(hex);
      setConverterAlpha(1);
      setActiveTab("converter");
      toast.success(label("traySentToConverter", { hex }));
    },
    [label],
  );

  const handleRemoveFromTray = useCallback(
    (id: string) => {
      const target = colorTray.colors.find((item) => item.id === id);
      colorTray.removeColor(id);
      if (target) {
        toast.success(label("trayRemovedToast", { hex: target.hex }));
      }
    },
    [colorTray, label],
  );

  const handleClearTray = useCallback(() => {
    colorTray.clearColors();
    toast.success(label("trayClearedToast"));
  }, [colorTray, label]);

  const handleSynthesizeTrayPalette = useCallback(() => {
    if (colorTray.colors.length < MIN_SYNTH_PALETTE_COLORS) return;
    const selected = colorTray.colors.slice(0, MAX_SYNTH_PALETTE_COLORS);
    const primary = selected[0].hex;
    setBaseColor(primary);
    setBaseHsl(hexToHsl(primary));
    setWheelRule("custom");
    setActivePaletteName(label("trayLabel"));
    setActivePaletteMeta({
      id: "color-tray-palette",
      description: "",
      swatchNames: selected.map((item) => item.name),
    });
    setSwatches(
      selected.map((item, idx) => ({
        id: createSwatchId(idx),
        hex: item.hex,
        hsl: hexToHsl(item.hex),
        name: item.name,
        locked: false,
      })),
    );
    setSelectedIndex(0);
    setActiveTab("generator");
    toast.success(label("traySynthesizedToast", { count: selected.length }));
  }, [colorTray.colors, label]);

  return (
    <ToolPageLayout
      title={copy.tool("color-palette", "name")}
      description={copy.tool("color-palette", "description")}
    >
      <Toaster theme={resolvedTheme} position="bottom-right" />

      <div className="cp-workspace">
        <div className="cp-view-bar">
          <div
            className="cp-view-tabs"
            role="tablist"
            aria-label={copy.tool("color-palette", "name")}
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "generator"}
              className={`cp-view-tab${activeTab === "generator" ? " is-active" : ""}`}
              onClick={() => handleSelectTab("generator")}
            >
              <Palette size={15} aria-hidden="true" />
              <span>{label("tabGenerator")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "converter"}
              className={`cp-view-tab${activeTab === "converter" ? " is-active" : ""}`}
              onClick={() => handleSelectTab("converter")}
            >
              <ArrowLeftRight size={15} aria-hidden="true" />
              <span>{label("tabConverter")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "classics"}
              className={`cp-view-tab${activeTab === "classics" ? " is-active" : ""}`}
              onClick={() => handleSelectTab("classics")}
            >
              <Sparkles size={15} aria-hidden="true" />
              <span>{label("tabClassics")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "singles"}
              className={`cp-view-tab${activeTab === "singles" ? " is-active" : ""}`}
              onClick={() => handleSelectTab("singles")}
            >
              <Droplets size={15} aria-hidden="true" />
              <span>{label("tabSingles")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "builder"}
              className={`cp-view-tab${activeTab === "builder" ? " is-active" : ""}`}
              onClick={() => handleSelectTab("builder")}
            >
              <FilePlus2 size={15} aria-hidden="true" />
              <span>{label("tabBuilder")}</span>
            </button>
          </div>
          <div className="cp-view-bar-right">
            {activeTab === "generator" && activePaletteName && (
              <span className="cp-active-preset-badge">
                {activePaletteName}
              </span>
            )}
            <span className="cp-local-notice">{label("localNotice")}</span>
            <ToolHelpButton toolId="color-palette" />
          </div>
        </div>

        {activeTab !== "generator" && (
          <ColorTrayBar
            colors={colorTray.colors}
            highlightedId={colorTray.highlightedId}
            maxColors={colorTray.maxColors}
            onAddManualColor={(hex) =>
              handleSaveToTray(hex, undefined, "manual")
            }
            onCopyColor={handleCopyColor}
            onApplyToEditor={(hex, name) => {
              if (name) {
                handleUseSingleAsBase(hex, name);
              } else {
                handleApplyConverterToEditor(hex);
              }
            }}
            onOpenInConverter={handleOpenInConverter}
            onPreviewPantone={(item) => setTrayPantoneTarget(item)}
            onRemoveColor={handleRemoveFromTray}
            onReorderColors={colorTray.reorderColors}
            onSynthesizePalette={handleSynthesizeTrayPalette}
            onClearColors={handleClearTray}
          />
        )}

        <div className="cp-tab-panel" role="tabpanel">
          {activeTab === "generator" ? (
            <>
              {/* Compact single-row mode switcher */}
              <div className="cp-gen-mode-bar">
                <div
                  className="cp-gen-mode-switch"
                  role="tablist"
                  aria-label={label("genModeLabel")}
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={generatorMode === "palette"}
                    className={`cp-gen-mode-btn${generatorMode === "palette" ? " is-active" : ""}`}
                    data-gen-mode="palette"
                    onClick={() => setGeneratorMode("palette")}
                  >
                    <Palette size={14} aria-hidden="true" />
                    <span>{label("genModePalette")}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={generatorMode === "wheel"}
                    className={`cp-gen-mode-btn${generatorMode === "wheel" ? " is-active" : ""}`}
                    data-gen-mode="wheel"
                    onClick={() => setGeneratorMode("wheel")}
                  >
                    <Compass size={14} aria-hidden="true" />
                    <span>{label("genModeWheel")}</span>
                  </button>
                </div>

                <span className="cp-gen-mode-hint">{label("spaceHint")}</span>
              </div>

              {/* Unified two-column skeleton: Left switches (Parameter Panel <-> Color Wheel), Right stays constant (Minimal Swatch Rail + Fixed-Height Quick Export) */}
              <div className="cp-gen-split">
                <div className="cp-gen-left">
                  {generatorMode === "palette" ? (
                    selectedSwatch && (
                      <ColorParameterPanel
                        swatch={selectedSwatch}
                        index={safeSelectedIndex}
                        onUpdateHsl={(nextHsl) =>
                          handleParameterHslChange(safeSelectedIndex, nextHsl)
                        }
                        onUpdateHex={(nextHex, preservedHsl) =>
                          handleParameterHexChange(
                            safeSelectedIndex,
                            nextHex,
                            preservedHsl,
                          )
                        }
                        onToggleLock={() => handleToggleLock(safeSelectedIndex)}
                        onPromoteToBase={(hex) => applyBaseColor(hex)}
                      />
                    )
                  ) : (
                    <ColorWheelPanel
                      swatches={swatches}
                      activeIndex={safeSelectedIndex}
                      wheelRule={wheelRule}
                      lastHarmonyRule={lastHarmonyRule}
                      baseHsl={baseHsl}
                      analogousSpread={analogousSpread}
                      onChangeWheelRule={handleWheelRuleChange}
                      onChangeBaseHsl={handleWheelBaseHslChange}
                      onChangeAnalogousSpread={handleWheelSpreadChange}
                      onSelectIndex={setSelectedIndex}
                      onAddColor={handleAddColor}
                      onUpdateSwatchHsl={handleWheelUpdateSwatchHsl}
                      onRemoveSwatch={handleRemoveSwatch}
                      onResetCustomPalette={handleResetCustomPalette}
                      onCopyColor={handleCopyColor}
                    />
                  )}
                </div>

                <div className="cp-gen-right">
                  <ColorSwatchRail
                    swatches={swatches}
                    activeIndex={safeSelectedIndex}
                    displayFormat={displayFormat}
                    onChangeDisplayFormat={setDisplayFormat}
                    onSelectIndex={setSelectedIndex}
                    onCopyValue={handleCopyColor}
                    onToggleLock={handleToggleLock}
                    onRemoveIndex={handleRemoveSwatch}
                    onAddColor={() => handleAddColor()}
                    onReorderSwatches={handleReorderSwatches}
                    onOpenDetailModal={() => openEditorDetailModal("swatches")}
                    onOpenInGradientStudio={() =>
                      handleOpenInGradientStudio(
                        swatches.map((s) => s.hex),
                        activePaletteName || undefined,
                        "color-palette",
                      )
                    }
                    onSaveAllToTray={handleSaveAllToTray}
                    onRandomize={handleRandomize}
                    canUndo={history.canUndo}
                    canRedo={history.canRedo}
                    onUndo={handleUndo}
                    onRedo={handleRedo}
                    onCopyShareLink={handleCopyShareLink}
                    onOpenImageExtractor={() => setImageExtractorOpen(true)}
                    visionMode={visionMode}
                    onChangeVisionMode={setVisionMode}
                  />

                  <CompactQuickExport
                    colors={swatches.map((s) => s.hex)}
                    harmony={lastHarmonyRule}
                    baseColor={baseColor}
                    paletteName={activePaletteName || undefined}
                    onCopyCode={handleCopyExport}
                    onOpenFullExport={() => openEditorDetailModal("export")}
                  />
                </div>
              </div>
            </>
          ) : activeTab === "converter" ? (
            <ColorConverterPanel
              hex={converterHex}
              alpha={converterAlpha}
              savedInTray={colorTray.hasHex(converterHex)}
              onChangeColor={handleConverterColorChange}
              onCopyColor={handleCopyColor}
              onApplyToEditor={handleApplyConverterToEditor}
              onSaveToTray={(hex, name) =>
                handleSaveToTray(hex, name, "converter")
              }
            />
          ) : activeTab === "classics" ? (
            <ClassicPalettesPanel
              onCopyHex={(hex) => handleCopyColor(hex, "hex")}
              onOpenDetail={(palette, categoryLabel) =>
                setDetailTarget({ palette, categoryLabel })
              }
            />
          ) : activeTab === "singles" ? (
            <SingleColorsPanel
              onCopyColor={handleCopyColor}
              onUseAsBaseColor={handleUseSingleAsBase}
              isSavedInTray={colorTray.hasHex}
              onSaveToTray={(hex, name) =>
                handleSaveToTray(hex, name, "single-library")
              }
            />
          ) : (
            <PaletteDataBuilderPanel
              editorColors={swatches.map((s) => s.hex)}
              onCopyHex={(hex) => handleCopyColor(hex, "hex")}
              onCopyJson={handleCopyCssSnippet}
              onDownloadJson={handleDownloadExport}
              onOpenDetail={(palette, categoryLabel) =>
                setDetailTarget({ palette, categoryLabel })
              }
            />
          )}
        </div>
      </div>

      {detailTarget && (
        <ClassicPaletteDetailModal
          palette={detailTarget.palette}
          categoryLabel={detailTarget.categoryLabel}
          harmony={lastHarmonyRule}
          source={detailTarget.source}
          initialTab={detailTarget.initialTab}
          onClose={() => setDetailTarget(null)}
          onCopyColor={handleCopyColor}
          onCopyCssSnippet={handleCopyCssSnippet}
          onApplyPalette={handleApplyClassicPalette}
          onCopyExport={handleCopyExport}
          onDownloadExport={handleDownloadExport}
          isSavedInTray={colorTray.hasHex}
          onSaveToTray={(hex, name) => handleSaveToTray(hex, name, "palette")}
          onOpenInGradientStudio={(colors, paletteName) =>
            handleOpenInGradientStudio(colors, paletteName, "classic-detail")
          }
        />
      )}

      {trayPantoneTarget && (
        <SingleColorPantoneModal
          color={{
            hex: trayPantoneTarget.hex,
            name: trayPantoneTarget.name,
          }}
          savedInTray={colorTray.hasHex(trayPantoneTarget.hex)}
          onClose={() => setTrayPantoneTarget(null)}
          onCopyColor={handleCopyColor}
          onUseAsBaseColor={(hex, displayName) =>
            handleUseSingleAsBase(hex, displayName)
          }
          onSaveToTray={(hex, name) =>
            handleSaveToTray(hex, name, trayPantoneTarget.source)
          }
        />
      )}
      {imageExtractorOpen && (
        <ImagePaletteExtractorModal
          isZh={isZh}
          initialCount={Math.max(3, Math.min(8, swatches.length))}
          onApplyColors={handleApplyImageColors}
          onClose={() => setImageExtractorOpen(false)}
        />
      )}
    </ToolPageLayout>
  );
}
