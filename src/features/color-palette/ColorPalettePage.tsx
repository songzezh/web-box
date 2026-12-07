/**
 * @file Full Color Palette generator, classic palettes gallery, HSL tuner, live UI &
 * WCAG accessibility preview, and multi-format exporter under the Design category.
 * Stateless / memory-only (no localStorage persistence).
 *
 * 配色工具主页面：提供「配色生成 / 经典色卡」双视图切换，支持色彩理论搭配生成、25 套经典色卡浏览与一键载入编辑、空格键随机刷新、色块锁定与 HSL 微调、实时 UI 预览、WCAG 对比度检查及多格式导出；纯内存运行，不写入 localStorage。
 */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Minus, Palette, Plus, Shuffle, Sparkles, X } from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ModalWindowControls } from "../../components/ui/ModalWindowControls";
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
  parseColorInput,
  resizeSwatches,
} from "./colorMath.ts";
import ClassicPalettesPanel from "./components/ClassicPalettesPanel.tsx";
import ExportPanel from "./components/ExportPanel.tsx";
import PreviewAndContrast from "./components/PreviewAndContrast.tsx";
import SwatchCard from "./components/SwatchCard.tsx";
import SwatchEditor from "./components/SwatchEditor.tsx";
import { formatPaletteExport } from "./exporters.ts";
import { useColorPaletteTranslation } from "./i18n.ts";
import { resolveLocalizedText } from "./paletteRepository.ts";
import type {
  ClassicPalette,
  ColorFormat,
  HarmonyRule,
  PaletteSwatch,
  PaletteWorkspaceTab,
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
  const [quickExportPalette, setQuickExportPalette] =
    useState<ClassicPalette | null>(null);
  const exportDialogRef = useRef<HTMLDialogElement>(null);

  const [baseColor, setBaseColor] = useState<string>(DEFAULT_BASE_COLOR);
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
      setSwatches((prev) =>
        applyHarmonyWithLocks(nextHex, rule, prev, prev.length),
      );
    },
    [harmony],
  );

  const handleHarmonyChange = (nextRule: HarmonyRule) => {
    setHarmony(nextRule);
    setActivePaletteName("");
    setSwatches((prev) =>
      applyHarmonyWithLocks(baseColor, nextRule, prev, prev.length),
    );
  };

  const handleRandomize = useCallback(() => {
    const nextHex = generateRandomHex();
    setBaseColor(nextHex);
    setBaseInput({ sourceHex: nextHex, value: nextHex, invalid: false });
    setActivePaletteName("");
    setSwatches((prev) =>
      applyHarmonyWithLocks(nextHex, harmony, prev, prev.length),
    );
  }, [harmony]);

  // Global Space shortcut only runs in Generator view when no modal or interactive control has focus.
  useEffect(() => {
    if (activeTab !== "generator" || quickExportPalette) return;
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
  }, [activeTab, quickExportPalette, handleRandomize]);

  // Manage native modal dialog lifecycle safely in both browsers and JSDOM.
  useEffect(() => {
    const dialog = exportDialogRef.current;
    if (!quickExportPalette || !dialog) return;
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    return () => {
      if (typeof dialog.close === "function" && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    };
  }, [quickExportPalette]);

  const handleBaseInputChange = (raw: string) => {
    const parsed = parseColorInput(raw);
    if (parsed) {
      setBaseColor(parsed);
      setBaseInput({ sourceHex: parsed, value: raw, invalid: false });
      setActivePaletteName("");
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

  const handleCopyClassicCss = async (palette: ClassicPalette) => {
    const displayName = resolveLocalizedText(palette.name, isZh);
    const colors = palette.colors.map((item) => item.hex.toUpperCase());
    const css = formatPaletteExport(
      {
        name: displayName,
        harmony,
        baseColor: colors[0] ?? DEFAULT_BASE_COLOR,
        colors,
      },
      "css",
    );
    await handleCopyExport(css, label("export.css"));
  };

  const quickExportTitle = quickExportPalette
    ? resolveLocalizedText(quickExportPalette.name, isZh)
    : "";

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
              onClick={() => setActiveTab("generator")}
            >
              <Palette size={15} aria-hidden="true" />
              <span>{label("tabGenerator")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "classics"}
              className={`cp-view-tab${activeTab === "classics" ? " is-active" : ""}`}
              onClick={() => setActiveTab("classics")}
            >
              <Sparkles size={15} aria-hidden="true" />
              <span>{label("tabClassics")}</span>
            </button>
          </div>
          <span className="cp-local-notice">{label("localNotice")}</span>
        </div>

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

            <div className="cp-toolbar-meta">
              <span>
                <kbd className="cp-kbd">Space</kbd> {label("spaceHint")}
              </span>
              {activePaletteName && (
                <span className="cp-active-preset-badge">
                  {activePaletteName}
                </span>
              )}
            </div>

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
                  onSelect={() => setSelectedIndex(index)}
                  onToggleLock={() => handleToggleLock(index)}
                  onCopy={handleCopyColor}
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
              paletteName={activePaletteName || undefined}
              onCopyCode={handleCopyExport}
              onDownloadCode={handleDownloadExport}
            />
          </>
        ) : (
          <ClassicPalettesPanel
            onCopyHex={(hex) => handleCopyColor(hex, "hex")}
            onApplyPalette={handleApplyClassicPalette}
            onCopyCss={handleCopyClassicCss}
            onOpenExport={(palette) => setQuickExportPalette(palette)}
          />
        )}
      </div>

      {quickExportPalette && (
        <dialog
          ref={exportDialogRef}
          className="modal-window cp-export-dialog"
          aria-labelledby="cp-quick-export-title"
          onCancel={(e) => {
            e.preventDefault();
            setQuickExportPalette(null);
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setQuickExportPalette(null);
            }
          }}
        >
          <div className="modal-window-header">
            <ModalWindowControls />
            <h2 id="cp-quick-export-title">
              {label("classicsExportTitle", { name: quickExportTitle })}
            </h2>
            <button
              type="button"
              onClick={() => setQuickExportPalette(null)}
              aria-label={label("classicsCloseDialog")}
              title={label("classicsCloseDialog")}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
          <div className="modal-window-body">
            <ExportPanel
              colors={quickExportPalette.colors.map((c) => c.hex.toUpperCase())}
              harmony={harmony}
              baseColor={
                quickExportPalette.colors[0]?.hex.toUpperCase() ??
                DEFAULT_BASE_COLOR
              }
              paletteName={quickExportTitle}
              onCopyCode={handleCopyExport}
              onDownloadCode={handleDownloadExport}
            />
          </div>
        </dialog>
      )}
    </ToolPageLayout>
  );
}
