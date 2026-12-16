/**
 * @file Unified Color Palette workbench under the Design category:
 * merges Palette Mode and Color Wheel Mode under a single "Palette Generator" top tab
 * backed by a Single Source of Truth (`swatches`, `selectedIndex`, `wheelRule`,
 * `displayFormat`), with unified vertical color bars, live UI & WCAG preview,
 * multi-format code & PNG export, Color Converter, Classic Palettes, Single Colors,
 * Data Builder, and global in-memory Color Tray. Strictly zero localStorage persistence.
 *
 * 配色工具主页面：将「色板模式」与「色轮模式」合并至统一的「配色生成」首 Tab，共享顶层唯一色盘数据源（`swatches`）、竖向颜色条多格式展示（HEX/RGB/HSL/HSV）与下方实时 UI 预览、WCAG 对比度、多格式及 PNG 导出；纯内存运行，不写入 localStorage。
 */
import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeftRight,
  Compass,
  Droplets,
  FilePlus2,
  Minus,
  Palette,
  Plus,
  Shuffle,
  Sparkles,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  DEFAULT_BASE_COLOR,
  DEFAULT_SWATCH_COUNT,
  HARMONY_RULES,
  MAX_SWATCH_COUNT,
  MIN_SWATCH_COUNT,
  applyHarmonyWithLocks,
  createSwatchId,
  generateHarmonyColors,
  generateRandomHex,
  hexToHsl,
  hslToHex,
  parseColorInput,
  resizeSwatches,
} from "./colorMath.ts";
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
import ColorTrayBar from "./components/ColorTrayBar.tsx";
import ColorWheelPanel from "./components/ColorWheelPanel.tsx";
import ExportPanel from "./components/ExportPanel.tsx";
import PaletteDataBuilderPanel from "./components/PaletteDataBuilderPanel.tsx";
import PreviewAndContrast from "./components/PreviewAndContrast.tsx";
import SingleColorPantoneModal from "./components/SingleColorPantoneModal.tsx";
import SingleColorsPanel from "./components/SingleColorsPanel.tsx";
import SwatchEditor from "./components/SwatchEditor.tsx";
import VerticalPaletteBars from "./components/VerticalPaletteBars.tsx";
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

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* Fall back to manual execCommand below. */
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

function mergeWheelHarmonyWithLocks(
  nextBaseHsl: HslColor,
  rule: HarmonyRule,
  spread: number,
  current: readonly PaletteSwatch[],
): PaletteSwatch[] {
  const generated = generateWheelHarmonyPalette(nextBaseHsl, rule, {
    analogousSpread: spread,
  });
  return generated.map((slot, idx) => {
    const existing = current[idx];
    if (existing?.locked) {
      return existing;
    }
    return {
      id: existing?.id ?? createSwatchId(idx),
      hex: slot.hex,
      hsl: slot.hsl,
      locked: false,
    };
  });
}

export default function ColorPalettePage() {
  const copy = useCatalogTranslation();
  const { isZh, label } = useColorPaletteTranslation();
  const { resolvedTheme } = useTheme();

  const [activeTab, setActiveTab] = useState<PaletteWorkspaceTab>("generator");
  const [generatorMode, setGeneratorMode] =
    useState<GeneratorViewMode>("palette");
  const [displayFormat, setDisplayFormat] =
    useState<PaletteDisplayFormat>("hex");

  const [activePaletteName, setActivePaletteName] = useState<string>("");
  const [activePaletteMeta, setActivePaletteMeta] = useState<{
    id: string;
    description: string;
    swatchNames: (string | undefined)[];
  } | null>(null);
  const [detailTarget, setDetailTarget] = useState<{
    palette: ClassicPalette;
    categoryLabel: string;
  } | null>(null);
  const [trayPantoneTarget, setTrayPantoneTarget] =
    useState<SavedSingleColor | null>(null);
  const [barPantoneTarget, setBarPantoneTarget] = useState<{
    swatch: PaletteSwatch;
    index: number;
  } | null>(null);
  const colorTray = useColorTray();

  // Single Source of Truth for the active palette across Palette Mode, Color Wheel Mode,
  // Live UI Preview, WCAG Contrast, Export Panel, and Data Builder.
  const [baseColor, setBaseColor] = useState<string>(DEFAULT_BASE_COLOR);
  const [baseHsl, setBaseHsl] = useState<HslColor>(() =>
    hexToHsl(DEFAULT_BASE_COLOR),
  );
  const [wheelRule, setWheelRule] =
    useState<WheelHarmonyModalRule>("analogous");
  const [lastHarmonyRule, setLastHarmonyRule] =
    useState<HarmonyRule>("analogous");
  const [analogousSpread, setAnalogousSpread] = useState<number>(
    DEFAULT_ANALOGOUS_SPREAD,
  );
  const [swatches, setSwatches] = useState<PaletteSwatch[]>(() =>
    generateHarmonyColors(
      DEFAULT_BASE_COLOR,
      "analogous",
      DEFAULT_SWATCH_COUNT,
    ).map((hex, idx) => ({
      id: createSwatchId(idx),
      hex,
      hsl: hexToHsl(hex),
      locked: false,
    })),
  );
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [baseInput, setBaseInput] = useState<{
    sourceHex: string;
    value: string;
    invalid: boolean;
  }>({
    sourceHex: DEFAULT_BASE_COLOR,
    value: DEFAULT_BASE_COLOR,
    invalid: false,
  });

  const [converterHex, setConverterHex] = useState<string>(DEFAULT_BASE_COLOR);
  const [converterAlpha, setConverterAlpha] = useState<number>(1);

  // Prewarm in-memory JSON catalogs on mount so switching to Classics, Singles, or Data
  // Builder renders synchronously from cache without loading-skeleton layout collapse.
  useEffect(() => {
    void loadClassicPaletteCatalog().catch(() => {});
    void loadSingleColorCatalog().catch(() => {});
  }, []);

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

  const displayedBaseInput =
    baseInput.sourceHex === baseColor ? baseInput.value : baseColor;
  const isBaseInvalid =
    baseInput.sourceHex === baseColor ? baseInput.invalid : false;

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
      setBaseInput({ sourceHex: nextHex, value: nextHex, invalid: false });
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

  const handlePaletteHarmonyChange = (nextRule: HarmonyRule) => {
    setWheelRule(nextRule);
    setLastHarmonyRule(nextRule);
    setActivePaletteName("");
    setActivePaletteMeta(null);
    setSwatches((prev) =>
      applyHarmonyWithLocks(baseColor, nextRule, prev, prev.length).map(
        (sw) => ({
          ...sw,
          hsl: sw.hsl ?? hexToHsl(sw.hex),
        }),
      ),
    );
  };

  // Wheel mode SSOT handlers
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
      setBaseInput({ sourceHex: seedHex, value: seedHex, invalid: false });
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
      setBaseInput({ sourceHex: nextHex, value: nextHex, invalid: false });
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
    const nextHex = generateRandomHex();
    const nextHsl = hexToHsl(nextHex);
    setBaseColor(nextHex);
    setBaseHsl(nextHsl);
    setBaseInput({ sourceHex: nextHex, value: nextHex, invalid: false });
    setActivePaletteName("");
    setActivePaletteMeta(null);

    if (wheelRule === "custom") {
      // Randomize unlocked custom swatches independently while keeping locked ones intact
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
  }, [wheelRule, generatorMode, analogousSpread]);

  // Global Space shortcut runs in Generator tab (both Palette & Wheel modes) when no modal/dialog or input has focus.
  useEffect(() => {
    if (
      activeTab !== "generator" ||
      detailTarget ||
      trayPantoneTarget ||
      barPantoneTarget
    ) {
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" && event.key !== " ") return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat)
        return;
      if (
        typeof document !== "undefined" &&
        document.querySelector("dialog[open]")
      ) {
        return;
      }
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
    barPantoneTarget,
    handleRandomize,
  ]);

  const handleBaseInputChange = (raw: string) => {
    const parsed = parseColorInput(raw);
    if (parsed) {
      const nextHsl = hexToHsl(parsed);
      setBaseColor(parsed);
      setBaseHsl(nextHsl);
      setBaseInput({ sourceHex: parsed, value: raw, invalid: false });
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) =>
        applyHarmonyWithLocks(
          parsed,
          activeHarmonyForPalette,
          prev,
          prev.length,
        ).map((sw) => ({ ...sw, hsl: sw.hsl ?? hexToHsl(sw.hex) })),
      );
    } else {
      setBaseInput({ sourceHex: baseColor, value: raw, invalid: false });
    }
  };

  const handleBaseInputCommit = (raw: string) => {
    const parsed = parseColorInput(raw);
    if (!parsed) {
      setBaseInput({ sourceHex: baseColor, value: raw, invalid: true });
      return;
    }
    applyBaseColor(parsed);
  };

  const handleCountDelta = (delta: number) => {
    const targetCount = Math.min(
      MAX_SWATCH_COUNT,
      Math.max(MIN_SWATCH_COUNT, swatches.length + delta),
    );
    if (targetCount === swatches.length) return;
    setSwatches((prev) =>
      resizeSwatches(prev, targetCount, baseColor, activeHarmonyForPalette).map(
        (sw) => ({ ...sw, hsl: sw.hsl ?? hexToHsl(sw.hex) }),
      ),
    );
    setSelectedIndex((prev) => Math.min(prev, targetCount - 1));
  };

  const handleToggleLock = useCallback((index: number) => {
    setSwatches((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, locked: !item.locked } : item,
      ),
    );
  }, []);

  // Anti-overwrite guard: manually editing any swatch switches `wheelRule` to `"custom"`
  // so entering Wheel Mode never discards the user's hand-tuned palette.
  const handleSwatchHexChange = useCallback(
    (index: number, nextHex: string) => {
      const nextHsl = hexToHsl(nextHex);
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
        setBaseInput({ sourceHex: nextHex, value: nextHex, invalid: false });
      }
    },
    [],
  );

  const handleUpdateSwatchHsl = useCallback(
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
    [swatches.length, label],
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
      setWheelRule("custom");
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) => prev.filter((_, idx) => idx !== index));
      setSelectedIndex((prev) =>
        Math.min(prev, Math.max(0, swatches.length - 2)),
      );
    },
    [swatches, label],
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
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      URL.revokeObjectURL(url);
      toast.success(label("fileDownloaded", { fileName }));
    } catch {
      toast.error(label("copyFailed"));
    }
  };

  // External multi-color load: updates SSOT `swatches`, sets `wheelRule = "custom"` to prevent overwrite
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
    setBaseInput({ sourceHex: primary, value: primary, invalid: false });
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

  const handleSaveAllWheelToTray = useCallback(
    (items: { hex: string; name?: string }[]) => {
      let added = 0;
      let hitFull = false;
      for (const item of items) {
        const outcome = colorTray.addColor({
          hex: item.hex,
          name: item.name,
          source: "wheel",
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
    },
    [colorTray, label],
  );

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
    setBaseInput({ sourceHex: primary, value: primary, invalid: false });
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

        <div className="cp-tab-panel" role="tabpanel">
          {activeTab === "generator" ? (
            <>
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
                <span className="cp-gen-mode-hint">
                  {generatorMode === "palette"
                    ? label("spaceHint")
                    : label("genModeWheelHint")}
                </span>
              </div>

              {generatorMode === "palette" ? (
                <>
                  <section
                    className="cp-toolbar"
                    aria-label={label("swatchSection")}
                  >
                    <form
                      className="cp-control-group"
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleBaseInputCommit(displayedBaseInput);
                      }}
                    >
                      <label
                        className="cp-field-label"
                        htmlFor="cp-base-color-text"
                      >
                        {label("baseColor")}
                      </label>
                      <div className="cp-base-input-row">
                        <input
                          type="color"
                          className="cp-color-input"
                          aria-label={label("baseColor")}
                          value={baseColor}
                          onChange={(e) =>
                            applyBaseColor(e.target.value.toUpperCase())
                          }
                        />
                        <input
                          id="cp-base-color-text"
                          type="text"
                          className={`cp-text-input cp-mono${isBaseInvalid ? " is-invalid" : ""}`}
                          value={displayedBaseInput}
                          placeholder={label("baseColorPlaceholder")}
                          onChange={(e) =>
                            handleBaseInputChange(e.target.value)
                          }
                          onBlur={(e) => handleBaseInputCommit(e.target.value)}
                          spellCheck={false}
                        />
                      </div>
                      {isBaseInvalid && (
                        <span className="cp-error-text" role="alert">
                          {label("invalidColor")}
                        </span>
                      )}
                    </form>

                    <div className="cp-control-group">
                      <span className="cp-field-label">
                        {label("harmonyLabel")}
                      </span>
                      <div
                        className="cp-harmony-pills"
                        role="group"
                        aria-label={label("harmonyLabel")}
                      >
                        {HARMONY_RULES.map((rule) => (
                          <button
                            key={rule}
                            type="button"
                            className={`cp-pill-btn${wheelRule === rule ? " is-active" : ""}`}
                            aria-pressed={wheelRule === rule}
                            onClick={() => handlePaletteHarmonyChange(rule)}
                          >
                            {label(`harmony.${rule}`)}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="cp-control-group">
                      <span className="cp-field-label">
                        {label("swatchCount")}
                      </span>
                      <div
                        className="cp-stepper"
                        role="group"
                        aria-label={label("swatchCount")}
                      >
                        <button
                          type="button"
                          className="cp-stepper-btn"
                          onClick={() => handleCountDelta(-1)}
                          disabled={swatches.length <= MIN_SWATCH_COUNT}
                          aria-label={label("decreaseCount")}
                        >
                          <Minus size={14} aria-hidden="true" />
                        </button>
                        <span className="cp-stepper-value cp-mono">
                          {swatches.length}
                        </span>
                        <button
                          type="button"
                          className="cp-stepper-btn"
                          onClick={() => handleCountDelta(1)}
                          disabled={swatches.length >= MAX_SWATCH_COUNT}
                          aria-label={label("increaseCount")}
                        >
                          <Plus size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>

                    <div className="cp-control-group">
                      <button
                        type="button"
                        className="cp-btn cp-btn-primary"
                        onClick={handleRandomize}
                      >
                        <Shuffle size={15} aria-hidden="true" />
                        <span>{label("randomize")}</span>
                      </button>
                    </div>
                  </section>

                  <VerticalPaletteBars
                    swatches={swatches}
                    activeIndex={safeSelectedIndex}
                    displayFormat={displayFormat}
                    isSavedInTray={colorTray.hasHex}
                    showTuneButton
                    onChangeDisplayFormat={setDisplayFormat}
                    onSelectIndex={setSelectedIndex}
                    onCopyValue={handleCopyColor}
                    onToggleLock={handleToggleLock}
                    onTuneIndex={setSelectedIndex}
                    onSaveToTray={(hex, name) =>
                      handleSaveToTray(hex, name, "editor")
                    }
                    onOpenPantone={(swatch, index) =>
                      setBarPantoneTarget({ swatch, index })
                    }
                    onRemoveIndex={handleRemoveSwatch}
                    onAddColor={() => handleAddColor()}
                  />

                  {selectedSwatch && (
                    <SwatchEditor
                      swatch={selectedSwatch}
                      index={safeSelectedIndex}
                      onChangeHex={(hex) =>
                        handleSwatchHexChange(safeSelectedIndex, hex)
                      }
                      onPromoteToBase={(hex) => applyBaseColor(hex)}
                    />
                  )}
                </>
              ) : (
                <ColorWheelPanel
                  swatches={swatches}
                  activeIndex={safeSelectedIndex}
                  wheelRule={wheelRule}
                  lastHarmonyRule={lastHarmonyRule}
                  baseHsl={baseHsl}
                  analogousSpread={analogousSpread}
                  displayFormat={displayFormat}
                  isSavedInTray={colorTray.hasHex}
                  onChangeWheelRule={handleWheelRuleChange}
                  onChangeBaseHsl={handleWheelBaseHslChange}
                  onChangeAnalogousSpread={handleWheelSpreadChange}
                  onChangeDisplayFormat={setDisplayFormat}
                  onSelectIndex={setSelectedIndex}
                  onToggleLock={handleToggleLock}
                  onAddColor={handleAddColor}
                  onUpdateSwatchHsl={handleUpdateSwatchHsl}
                  onRemoveSwatch={handleRemoveSwatch}
                  onResetCustomPalette={handleResetCustomPalette}
                  onCopyColor={handleCopyColor}
                  onCopyCss={handleCopyCssSnippet}
                  onSaveToTray={(hex, name) =>
                    handleSaveToTray(hex, name, "wheel")
                  }
                  onSaveAllToTray={handleSaveAllWheelToTray}
                  onOpenPantone={(swatch, index) =>
                    setBarPantoneTarget({ swatch, index })
                  }
                />
              )}

              {/* Shared live downstream workspace: updates immediately in both Palette & Color Wheel modes */}
              <PreviewAndContrast swatches={swatches} />

              <ExportPanel
                colors={swatches.map((s) => s.hex)}
                harmony={lastHarmonyRule}
                baseColor={baseColor}
                paletteId={activePaletteMeta?.id}
                paletteName={activePaletteName || undefined}
                swatchDetails={
                  activePaletteMeta &&
                  activePaletteMeta.swatchNames.length === swatches.length
                    ? swatches.map((s, idx) => ({
                        hex: s.hex,
                        name: activePaletteMeta.swatchNames[idx],
                      }))
                    : undefined
                }
                onCopyCode={handleCopyExport}
                onDownloadCode={handleDownloadExport}
              />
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
          onClose={() => setDetailTarget(null)}
          onCopyColor={handleCopyColor}
          onCopyCssSnippet={handleCopyCssSnippet}
          onApplyPalette={handleApplyClassicPalette}
          onCopyExport={handleCopyExport}
          onDownloadExport={handleDownloadExport}
          isSavedInTray={colorTray.hasHex}
          onSaveToTray={(hex, name) => handleSaveToTray(hex, name, "palette")}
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

      {barPantoneTarget && (
        <SingleColorPantoneModal
          color={{
            hex: barPantoneTarget.swatch.hex,
            name:
              barPantoneTarget.swatch.name ||
              `#${barPantoneTarget.index + 1}`,
          }}
          savedInTray={colorTray.hasHex(barPantoneTarget.swatch.hex)}
          onClose={() => setBarPantoneTarget(null)}
          onCopyColor={handleCopyColor}
          onUseAsBaseColor={(hex, displayName) =>
            handleUseSingleAsBase(hex, displayName)
          }
          onSaveToTray={(hex, name) =>
            handleSaveToTray(
              hex,
              name,
              generatorMode === "wheel" ? "wheel" : "editor",
            )
          }
        />
      )}
    </ToolPageLayout>
  );
}
