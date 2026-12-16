/**
 * @file Full Color Palette generator, classic palettes gallery with detail modal, HSL
 * tuner, live UI & WCAG accessibility preview, and multi-format exporter under the
 * Design category. Stateless / memory-only (no localStorage persistence).
 *
 * 配色工具主页面：提供「配色生成 / 经典色卡」双视图切换，支持色彩理论搭配生成、JSON 驱动的经典色卡浏览与详情弹窗、空格键随机刷新、色块锁定与 HSL 微调、实时 UI 预览、WCAG 对比度检查及多格式导出；纯内存运行，不写入 localStorage。
 */
import { useCallback, useEffect, useState, type CSSProperties } from "react";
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
  parseColorInput,
  resizeSwatches,
} from "./colorMath.ts";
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
import SwatchCard from "./components/SwatchCard.tsx";
import SwatchEditor from "./components/SwatchEditor.tsx";
import { MAX_SYNTH_PALETTE_COLORS, MIN_SYNTH_PALETTE_COLORS } from "./colorTray.ts";
import {
  createFreePickPoint,
  type FreePickPoint,
  type WheelMode,
} from "./colorWheelHarmony.ts";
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
  HarmonyRule,
  HslColor,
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

export default function ColorPalettePage() {
  const copy = useCatalogTranslation();
  const { isZh, label } = useColorPaletteTranslation();
  const { resolvedTheme } = useTheme();

  const [activeTab, setActiveTab] = useState<PaletteWorkspaceTab>("generator");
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
  const colorTray = useColorTray();

  const [baseColor, setBaseColor] = useState<string>(DEFAULT_BASE_COLOR);
  const [wheelMode, setWheelMode] = useState<WheelMode>("harmony");
  const [wheelBaseHsl, setWheelBaseHsl] = useState<HslColor>(() =>
    hexToHsl(DEFAULT_BASE_COLOR),
  );
  const [wheelHarmony, setWheelHarmony] =
    useState<HarmonyRule>("complementary");
  const [wheelFreePoints, setWheelFreePoints] = useState<FreePickPoint[]>(() => [
    createFreePickPoint(hexToHsl(DEFAULT_BASE_COLOR), "free-seed-1"),
  ]);
  const [converterHex, setConverterHex] = useState<string>(DEFAULT_BASE_COLOR);
  const [converterAlpha, setConverterAlpha] = useState<number>(1);
  const [baseInput, setBaseInput] = useState<{
    sourceHex: string;
    value: string;
    invalid: boolean;
  }>({
    sourceHex: DEFAULT_BASE_COLOR,
    value: DEFAULT_BASE_COLOR,
    invalid: false,
  });
  const [harmony, setHarmony] = useState<HarmonyRule>("analogous");
  const [swatches, setSwatches] = useState<PaletteSwatch[]>(() =>
    generateHarmonyColors(
      DEFAULT_BASE_COLOR,
      "analogous",
      DEFAULT_SWATCH_COUNT,
    ).map((hex, idx) => ({
      id: createSwatchId(idx),
      hex,
      locked: false,
    })),
  );
  const [selectedIndex, setSelectedIndex] = useState<number>(0);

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

  const safeSelectedIndex = Math.min(selectedIndex, swatches.length - 1);
  const selectedSwatch = swatches[safeSelectedIndex];

  const applyBaseColor = useCallback(
    (nextHex: string, rule: HarmonyRule = harmony) => {
      setBaseColor(nextHex);
      setBaseInput({ sourceHex: nextHex, value: nextHex, invalid: false });
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) =>
        applyHarmonyWithLocks(nextHex, rule, prev, prev.length),
      );
    },
    [harmony],
  );

  const handleHarmonyChange = (nextRule: HarmonyRule) => {
    setHarmony(nextRule);
    setActivePaletteName("");
    setActivePaletteMeta(null);
    setSwatches((prev) =>
      applyHarmonyWithLocks(baseColor, nextRule, prev, prev.length),
    );
  };

  const handleRandomize = useCallback(() => {
    const nextHex = generateRandomHex();
    setBaseColor(nextHex);
    setBaseInput({ sourceHex: nextHex, value: nextHex, invalid: false });
    setActivePaletteName("");
    setActivePaletteMeta(null);
    setSwatches((prev) =>
      applyHarmonyWithLocks(nextHex, harmony, prev, prev.length),
    );
  }, [harmony]);

  // Global Space shortcut only runs in Generator view when no modal or interactive control has focus.
  useEffect(() => {
    if (activeTab !== "generator" || detailTarget || trayPantoneTarget) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.code !== "Space" && event.key !== " ") return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat)
        return;
      if (isInteractiveShortcutTarget(event.target)) return;
      event.preventDefault();
      handleRandomize();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, detailTarget, trayPantoneTarget, handleRandomize]);

  const handleBaseInputChange = (raw: string) => {
    const parsed = parseColorInput(raw);
    if (parsed) {
      setBaseColor(parsed);
      setBaseInput({ sourceHex: parsed, value: raw, invalid: false });
      setActivePaletteName("");
      setActivePaletteMeta(null);
      setSwatches((prev) =>
        applyHarmonyWithLocks(parsed, harmony, prev, prev.length),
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
      resizeSwatches(prev, targetCount, baseColor, harmony),
    );
    setSelectedIndex((prev) => Math.min(prev, targetCount - 1));
  };

  const handleToggleLock = (index: number) => {
    setSwatches((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, locked: !item.locked } : item,
      ),
    );
  };

  const handleSwatchHexChange = (index: number, nextHex: string) => {
    setSwatches((prev) =>
      prev.map((item, idx) =>
        idx === index ? { ...item, hex: nextHex } : item,
      ),
    );
  };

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

  const handleApplyClassicPalette = (palette: ClassicPalette) => {
    const displayName = resolveLocalizedText(palette.name, isZh);
    const nextColors = palette.colors
      .slice(0, MAX_SWATCH_COUNT)
      .map((item) => item.hex.toUpperCase());
    const primary = nextColors[0] ?? DEFAULT_BASE_COLOR;

    setBaseColor(primary);
    setBaseInput({ sourceHex: primary, value: primary, invalid: false });
    setActivePaletteName(displayName);
    setActivePaletteMeta({
      id: palette.id,
      description: resolveLocalizedText(palette.description, isZh),
      swatchNames: palette.colors
        .slice(0, MAX_SWATCH_COUNT)
        .map((item) => resolveLocalizedText(item.name, isZh) || undefined),
    });
    setSwatches(
      nextColors.map((hex, idx) => ({
        id: createSwatchId(idx),
        hex,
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

  const handleApplyWheelPaletteToEditor = useCallback(
    (colors: string[], rule: HarmonyRule | "custom", nextBaseHex: string) => {
      const sliced = colors.slice(0, MAX_SYNTH_PALETTE_COLORS);
      const primary = sliced[0] || nextBaseHex || DEFAULT_BASE_COLOR;
      setBaseColor(primary);
      setBaseInput({ sourceHex: primary, value: primary, invalid: false });
      if (rule !== "custom") {
        setHarmony(rule);
        setActivePaletteName("");
      } else {
        setActivePaletteName(label("wheelModeFree"));
      }
      setActivePaletteMeta(null);
      setSwatches(
        sliced.map((hex, idx) => ({
          id: createSwatchId(idx),
          hex,
          locked: false,
        })),
      );
      setSelectedIndex(0);
      setActiveTab("generator");
      toast.success(
        rule === "custom"
          ? label("wheelAppliedCustomToEditor", { count: sliced.length })
          : label("wheelAppliedToEditor", {
              harmony: label(`harmony.${rule}`),
              count: sliced.length,
            }),
      );
    },
    [label],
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
    setBaseInput({ sourceHex: primary, value: primary, invalid: false });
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
              aria-selected={activeTab === "wheel"}
              className={`cp-view-tab${activeTab === "wheel" ? " is-active" : ""}`}
              onClick={() => handleSelectTab("wheel")}
            >
              <Compass size={15} aria-hidden="true" />
              <span>{label("tabWheel")}</span>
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
            <section className="cp-toolbar" aria-label={label("swatchSection")}>
              <form
                className="cp-control-group"
                onSubmit={(e) => {
                  e.preventDefault();
                  handleBaseInputCommit(displayedBaseInput);
                }}
              >
                <label className="cp-field-label" htmlFor="cp-base-color-text">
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
                    onChange={(e) => handleBaseInputChange(e.target.value)}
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
                <span className="cp-field-label">{label("harmonyLabel")}</span>
                <div
                  className="cp-harmony-pills"
                  role="group"
                  aria-label={label("harmonyLabel")}
                >
                  {HARMONY_RULES.map((rule) => (
                    <button
                      key={rule}
                      type="button"
                      className={`cp-pill-btn${harmony === rule ? " is-active" : ""}`}
                      aria-pressed={harmony === rule}
                      onClick={() => handleHarmonyChange(rule)}
                    >
                      {label(`harmony.${rule}`)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="cp-control-group">
                <span className="cp-field-label">{label("swatchCount")}</span>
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

            <section
              className="cp-swatch-grid"
              style={{ "--swatch-count": swatches.length } as CSSProperties}
              aria-label={label("swatchSection")}
            >
              {swatches.map((swatch, index) => (
                <SwatchCard
                  key={swatch.id}
                  swatch={swatch}
                  index={index}
                  selected={index === safeSelectedIndex}
                  savedInTray={colorTray.hasHex(swatch.hex)}
                  onSelect={() => setSelectedIndex(index)}
                  onToggleLock={() => handleToggleLock(index)}
                  onCopy={handleCopyColor}
                  onSaveToTray={(hex) =>
                    handleSaveToTray(hex, undefined, "editor")
                  }
                />
              ))}
            </section>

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

            <PreviewAndContrast swatches={swatches} />

            <ExportPanel
              colors={swatches.map((s) => s.hex)}
              harmony={harmony}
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
        ) : activeTab === "wheel" ? (
          <ColorWheelPanel
            mode={wheelMode}
            baseHsl={wheelBaseHsl}
            harmony={wheelHarmony}
            freePoints={wheelFreePoints}
            isSavedInTray={colorTray.hasHex}
            onChangeMode={setWheelMode}
            onChangeBaseHsl={setWheelBaseHsl}
            onChangeHarmony={setWheelHarmony}
            onChangeFreePoints={setWheelFreePoints}
            onCopyColor={handleCopyColor}
            onCopyCss={handleCopyCssSnippet}
            onNotifyInfo={(msg) => toast.info(msg)}
            onApplyPaletteToEditor={handleApplyWheelPaletteToEditor}
            onSaveToTray={(hex, name) => handleSaveToTray(hex, name, "wheel")}
            onSaveAllToTray={handleSaveAllWheelToTray}
          />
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
          harmony={harmony}
          onClose={() => setDetailTarget(null)}
          onCopyColor={handleCopyColor}
          onCopyCssSnippet={handleCopyCssSnippet}
          onApplyPalette={handleApplyClassicPalette}
          onCopyExport={handleCopyExport}
          onDownloadExport={handleDownloadExport}
          isSavedInTray={colorTray.hasHex}
          onSaveToTray={(hex, name) =>
            handleSaveToTray(hex, name, "palette")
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
    </ToolPageLayout>
  );
}
