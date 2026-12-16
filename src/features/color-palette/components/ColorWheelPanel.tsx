/**
 * @file Interactive Color Wheel & Harmony Generator workspace panel:
 * supports both Harmony Rules mode (6 balanced geometric rules) and Free Pick mode
 * (click blank wheel to add up to 8 numbered colors, drag independently, tune per-point
 * lightness/HEX, right-click/double-click/card-delete), with lossless mode switching and
 * full linkage to the Editor, Color Tray, Pantone Modal, and CSS Variables export.
 *
 * 色轮配色视图面板：支持「和谐规则」与「自由多点」双模式无损切换；桌面左右双栏/移动上下堆叠布局，集成高 DPI 交互式色轮、明度/跨度滑块、基准色或激活色点快捷编辑、平衡色盘展示及主画板/单色盘/潘通弹窗/CSS 变量联动（纯内存无持久化）。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  CreditCard,
  LayoutGrid,
  Pipette,
  Plus,
  RotateCcw,
  Shuffle,
  X,
} from "lucide-react";
import {
  formatHsl,
  formatRgb,
  generateRandomHex,
  getReadableTextColor,
  getRelativeLuminance,
  hexToHsl,
  hslToHex,
  parseColorInput,
} from "../colorMath.ts";
import {
  DEFAULT_ANALOGOUS_SPREAD,
  MAX_ANALOGOUS_SPREAD,
  MAX_FREE_PICK_COLORS,
  MIN_ANALOGOUS_SPREAD,
  MIN_FREE_PICK_COLORS,
  WHEEL_HARMONY_RULES,
  addFreePickPoint,
  buildHarmonyCssVariables,
  createFreePickPoint,
  freePointsToWheelSwatches,
  generateWheelHarmonyPalette,
  inheritFreePointsFromSwatches,
  removeFreePickPoint,
  sanitizeHsl,
  updateFreePickPoint,
  type FreePickPoint,
  type WheelHarmonyModalRule,
  type WheelHarmonySwatch,
  type WheelMode,
} from "../colorWheelHarmony.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { ColorFormat, HarmonyRule, HslColor } from "../types.ts";
import ColorHarmonyModal from "./ColorHarmonyModal.tsx";
import ColorWheel from "./ColorWheel.tsx";
import SingleColorPantoneModal from "./SingleColorPantoneModal.tsx";

interface EyeDropperResult {
  sRGBHex: string;
}

interface EyeDropperInstance {
  open: () => Promise<EyeDropperResult>;
}

type EyeDropperConstructor = new () => EyeDropperInstance;

interface WindowWithEyeDropper extends Window {
  EyeDropper?: EyeDropperConstructor;
}

function getEyeDropperCtor(): EyeDropperConstructor | null {
  if (typeof window === "undefined") return null;
  const ctor = (window as WindowWithEyeDropper).EyeDropper;
  return typeof ctor === "function" ? ctor : null;
}

const HARMONY_ANGLE_HINTS: Record<HarmonyRule, string> = {
  complementary: "180°",
  analogous: "±30°",
  triadic: "120°",
  "split-complementary": "150°/210°",
  tetradic: "90°",
  compound: "30°/150°",
  shades: "L",
  monochromatic: "S/L",
};

export interface ColorWheelPanelProps {
  mode: WheelMode;
  baseHsl: HslColor;
  harmony: HarmonyRule;
  freePoints: FreePickPoint[];
  isSavedInTray: (hex: string) => boolean;
  onChangeMode: (nextMode: WheelMode) => void;
  onChangeBaseHsl: (next: HslColor) => void;
  onChangeHarmony: (nextRule: HarmonyRule) => void;
  onChangeFreePoints: (nextPoints: FreePickPoint[]) => void;
  onCopyColor: (value: string, format?: ColorFormat) => void;
  onCopyCss: (css: string, toastMessage: string) => void;
  onNotifyInfo?: (message: string) => void;
  onApplyPaletteToEditor: (
    colors: string[],
    rule: HarmonyRule | "custom",
    baseHex: string,
  ) => void;
  onSaveToTray: (hex: string, name?: string) => void;
  onSaveAllToTray: (items: { hex: string; name?: string }[]) => void;
}

export default function ColorWheelPanel({
  mode,
  baseHsl,
  harmony,
  freePoints,
  isSavedInTray,
  onChangeMode,
  onChangeBaseHsl,
  onChangeHarmony,
  onChangeFreePoints,
  onCopyColor,
  onCopyCss,
  onNotifyInfo,
  onApplyPaletteToEditor,
  onSaveToTray,
  onSaveAllToTray,
}: ColorWheelPanelProps) {
  const { label } = useColorPaletteTranslation();
  const safeBaseHsl = useMemo(() => sanitizeHsl(baseHsl), [baseHsl]);

  const [analogousSpread, setAnalogousSpread] = useState<number>(
    DEFAULT_ANALOGOUS_SPREAD,
  );
  const [activeSwatchId, setActiveSwatchId] = useState<string>("base");
  const [pantoneTarget, setPantoneTarget] =
    useState<WheelHarmonySwatch | null>(null);
  const [harmonyModalOpen, setHarmonyModalOpen] = useState<boolean>(false);
  const [copiedCss, setCopiedCss] = useState<boolean>(false);
  const cssTimerRef = useRef<number | null>(null);

  const supportsEyeDropper = Boolean(getEyeDropperCtor());

  useEffect(() => {
    return () => {
      if (cssTimerRef.current !== null) {
        window.clearTimeout(cssTimerRef.current);
      }
    };
  }, []);

  const harmonySwatches = useMemo(
    () =>
      generateWheelHarmonyPalette(safeBaseHsl, harmony, { analogousSpread }),
    [safeBaseHsl, harmony, analogousSpread],
  );

  const freeSwatches = useMemo(
    () => freePointsToWheelSwatches(freePoints),
    [freePoints],
  );

  const swatches = mode === "free" ? freeSwatches : harmonySwatches;

  // Resolve valid active swatch & active HSL for sliders/inputs
  const activeSwatchIndex = useMemo(() => {
    const idx = swatches.findIndex((s) => s.id === activeSwatchId);
    return idx >= 0 ? idx : 0;
  }, [swatches, activeSwatchId]);

  const activeSwatch = swatches[activeSwatchIndex] ?? swatches[0];
  const resolvedActiveId = activeSwatch?.id ?? "base";

  const controlHsl = useMemo(
    () =>
      mode === "free" && activeSwatch
        ? sanitizeHsl(activeSwatch.hsl)
        : safeBaseHsl,
    [mode, activeSwatch, safeBaseHsl],
  );
  const controlHex = useMemo(() => hslToHex(controlHsl), [controlHsl]);

  const [hexInput, setHexInput] = useState<{
    sourceHex: string;
    value: string;
    invalid: boolean;
  }>({
    sourceHex: controlHex,
    value: controlHex,
    invalid: false,
  });

  const displayedHexInput =
    hexInput.sourceHex === controlHex ? hexInput.value : controlHex;
  const isHexInvalid =
    hexInput.sourceHex === controlHex ? hexInput.invalid : false;

  const formatRoleLabel = (swatch: WheelHarmonySwatch): string => {
    if (swatch.roleKey === "wheelRoleHarmony") {
      return label("wheelRoleHarmony", { index: swatch.roleIndex ?? 1 });
    }
    if (swatch.roleKey === "wheelRoleCustom") {
      return label("wheelRoleCustom", { index: swatch.roleIndex ?? 1 });
    }
    return label(swatch.roleKey);
  };

  const handleSwitchMode = (nextMode: WheelMode) => {
    if (nextMode === mode) return;
    if (nextMode === "free") {
      const inherited = inheritFreePointsFromSwatches(harmonySwatches);
      onChangeFreePoints(inherited);
      const baseIdx = harmonySwatches.findIndex(
        (s) => s.id === resolvedActiveId,
      );
      const nextActive = inherited[baseIdx >= 0 ? baseIdx : 0] ?? inherited[0];
      if (nextActive) {
        setActiveSwatchId(nextActive.id);
      }
      onChangeMode("free");
    } else {
      // Switching back to Harmony uses the currently active Free Pick point as new base color
      if (activeSwatch) {
        onChangeBaseHsl(sanitizeHsl(activeSwatch.hsl));
      }
      setActiveSwatchId("base");
      onChangeMode("harmony");
    }
  };

  const handleApplyModalRule = (nextRule: WheelHarmonyModalRule) => {
    if (nextRule === "custom") {
      if (mode !== "free") {
        handleSwitchMode("free");
      }
      return;
    }
    if (mode === "free") {
      if (activeSwatch) {
        onChangeBaseHsl(sanitizeHsl(activeSwatch.hsl));
      }
      setActiveSwatchId("base");
      onChangeMode("harmony");
    }
    onChangeHarmony(nextRule);
  };

  const applyControlledHex = (nextHex: string) => {
    const nextHsl = hexToHsl(nextHex);
    if (mode === "free" && activeSwatch) {
      onChangeFreePoints(
        updateFreePickPoint(freePoints, activeSwatch.id, nextHsl),
      );
    } else {
      onChangeBaseHsl(nextHsl);
    }
    setHexInput({ sourceHex: nextHex, value: nextHex, invalid: false });
  };

  const handleHexInputChange = (raw: string) => {
    const parsed = parseColorInput(raw);
    if (parsed) {
      const nextHsl = hexToHsl(parsed);
      if (mode === "free" && activeSwatch) {
        onChangeFreePoints(
          updateFreePickPoint(freePoints, activeSwatch.id, nextHsl),
        );
      } else {
        onChangeBaseHsl(nextHsl);
      }
      setHexInput({ sourceHex: parsed, value: raw, invalid: false });
    } else {
      setHexInput({ sourceHex: controlHex, value: raw, invalid: false });
    }
  };

  const handleHexInputCommit = (raw: string) => {
    const parsed = parseColorInput(raw);
    if (!parsed) {
      setHexInput({ sourceHex: controlHex, value: raw, invalid: true });
      return;
    }
    applyControlledHex(parsed);
  };

  const handleRandomControlledColor = () => {
    applyControlledHex(generateRandomHex());
  };

  const handleEyeDropper = async () => {
    const Ctor = getEyeDropperCtor();
    if (!Ctor) return;
    try {
      const dropper = new Ctor();
      const result = await dropper.open();
      const parsed = parseColorInput(result.sRGBHex);
      if (parsed) {
        applyControlledHex(parsed);
      }
    } catch {
      /* User cancelled screen picking. */
    }
  };

  const handleFreeAddAt = (h: number, s: number): string | null => {
    const outcome = addFreePickPoint(freePoints, {
      h,
      s,
      l: controlHsl.l,
    });
    if (outcome.atLimit || !outcome.added) {
      onNotifyInfo?.(
        label("wheelFreeMaxToast", { max: MAX_FREE_PICK_COLORS }),
      );
      return null;
    }
    onChangeFreePoints(outcome.points);
    setActiveSwatchId(outcome.added.id);
    return outcome.added.id;
  };

  const handleFreeDragPoint = (id: string, h: number, s: number) => {
    onChangeFreePoints(updateFreePickPoint(freePoints, id, { h, s }));
  };

  const handleFreeRemovePoint = (id: string) => {
    const outcome = removeFreePickPoint(freePoints, id);
    if (!outcome.removed) {
      onNotifyInfo?.(label("wheelFreeMinToast"));
      return;
    }
    onChangeFreePoints(outcome.points);
    if (outcome.nextActiveId) {
      setActiveSwatchId(outcome.nextActiveId);
    }
  };

  const handleFreeAddRandom = () => {
    const randomHsl = hexToHsl(generateRandomHex());
    const outcome = addFreePickPoint(freePoints, randomHsl);
    if (outcome.atLimit || !outcome.added) {
      onNotifyInfo?.(
        label("wheelFreeMaxToast", { max: MAX_FREE_PICK_COLORS }),
      );
      return;
    }
    onChangeFreePoints(outcome.points);
    setActiveSwatchId(outcome.added.id);
  };

  const handleFreeReset = () => {
    const fresh = createFreePickPoint(controlHsl);
    onChangeFreePoints([fresh]);
    setActiveSwatchId(fresh.id);
  };

  const handleLightnessChange = (nextL: number) => {
    if (mode === "free" && activeSwatch) {
      onChangeFreePoints(
        updateFreePickPoint(freePoints, activeSwatch.id, { l: nextL }),
      );
    } else {
      onChangeBaseHsl({ ...safeBaseHsl, l: nextL });
    }
  };

  const handleCopyCssClick = () => {
    const css = buildHarmonyCssVariables(
      swatches,
      mode === "free" ? "custom" : harmony,
    );
    onCopyCss(css, label("wheelCopiedCss"));
    setCopiedCss(true);
    if (cssTimerRef.current !== null) {
      window.clearTimeout(cssTimerRef.current);
    }
    cssTimerRef.current = window.setTimeout(() => {
      setCopiedCss(false);
      cssTimerRef.current = null;
    }, 1500);
  };

  const handleWheelSelectSwatch = (swatch: WheelHarmonySwatch) => {
    setActiveSwatchId(swatch.id);
    if (mode === "harmony") {
      onCopyColor(swatch.hex, "hex");
    }
  };

  const lightnessTrackBg = `linear-gradient(to right, hsl(${controlHsl.h}, ${controlHsl.s}%, 0%), hsl(${controlHsl.h}, ${controlHsl.s}%, 50%), hsl(${controlHsl.h}, ${controlHsl.s}%, 100%))`;
  const activeNumber = activeSwatchIndex + 1;

  return (
    <section
      className="cp-wheel-panel"
      aria-label={label("tabWheel")}
    >
      {/* Left column: mode toggle + interactive wheel + lightness + input + rules/free actions */}
      <div className="cp-wheel-left">
        <div className="cp-wheel-card">
          <div
            className="cp-wheel-mode-switch"
            role="group"
            aria-label={label("wheelModeLabel")}
          >
            <button
              type="button"
              className={`cp-wheel-mode-btn${mode === "harmony" ? " is-active" : ""}`}
              aria-pressed={mode === "harmony"}
              data-wheel-mode-btn="harmony"
              onClick={() => handleSwitchMode("harmony")}
            >
              {label("wheelModeHarmony")}
            </button>
            <button
              type="button"
              className={`cp-wheel-mode-btn${mode === "free" ? " is-active" : ""}`}
              aria-pressed={mode === "free"}
              data-wheel-mode-btn="free"
              onClick={() => handleSwitchMode("free")}
            >
              <span>{label("wheelModeFree")}</span>
              {mode === "free" && (
                <span className="cp-wheel-mode-count cp-mono">
                  {freePoints.length}/{MAX_FREE_PICK_COLORS}
                </span>
              )}
            </button>
          </div>

          <div className="cp-wheel-canvas-wrap">
            <ColorWheel
              mode={mode}
              baseHsl={safeBaseHsl}
              displayLightness={controlHsl.l}
              harmony={harmony}
              swatches={swatches}
              activeSwatchId={resolvedActiveId}
              size={264}
              ariaLabel={
                mode === "free"
                  ? label("wheelFreeAriaLabel")
                  : label("wheelAriaLabel")
              }
              onChangeHueSaturation={(h, s) => {
                onChangeBaseHsl({ h, s, l: safeBaseHsl.l });
              }}
              onSelectSwatch={handleWheelSelectSwatch}
              onFreeAddPoint={handleFreeAddAt}
              onFreeDragPoint={handleFreeDragPoint}
              onFreeRemovePoint={handleFreeRemovePoint}
            />
          </div>

          <div className="cp-wheel-slider-group">
            <div className="cp-wheel-slider-head">
              <label htmlFor="cp-wheel-lightness" className="cp-field-label">
                {mode === "free"
                  ? label("wheelFreeActiveLightness", { index: activeNumber })
                  : label("wheelLightnessLabel")}
              </label>
              <span className="cp-wheel-slider-val cp-mono">
                {controlHsl.l}%
              </span>
            </div>
            <input
              id="cp-wheel-lightness"
              type="range"
              min={0}
              max={100}
              value={controlHsl.l}
              className="cp-wheel-slider"
              style={{ background: lightnessTrackBg }}
              onChange={(e) => handleLightnessChange(Number(e.target.value))}
            />
          </div>

          {mode === "harmony" && harmony === "analogous" && (
            <div className="cp-wheel-slider-group">
              <div className="cp-wheel-slider-head">
                <label htmlFor="cp-wheel-spread" className="cp-field-label">
                  {label("wheelSpreadLabel")}
                </label>
                <span className="cp-wheel-slider-val cp-mono">
                  ±{analogousSpread}°
                </span>
              </div>
              <input
                id="cp-wheel-spread"
                type="range"
                min={MIN_ANALOGOUS_SPREAD}
                max={MAX_ANALOGOUS_SPREAD}
                step={1}
                value={analogousSpread}
                className="cp-wheel-slider cp-wheel-spread-slider"
                onChange={(e) => setAnalogousSpread(Number(e.target.value))}
              />
            </div>
          )}

          <form
            className="cp-wheel-base-form"
            onSubmit={(e) => {
              e.preventDefault();
              handleHexInputCommit(displayedHexInput);
            }}
          >
            <label htmlFor="cp-wheel-base-input" className="cp-field-label">
              {mode === "free"
                ? label("wheelFreeActiveColor", { index: activeNumber })
                : label("wheelBaseColorLabel")}
            </label>
            <div className="cp-wheel-base-row">
              <input
                type="color"
                className="cp-color-input"
                aria-label={label("converterPickColor")}
                value={controlHex}
                onChange={(e) =>
                  applyControlledHex(e.target.value.toUpperCase())
                }
              />
              <input
                id="cp-wheel-base-input"
                type="text"
                className={`cp-text-input cp-mono${isHexInvalid ? " is-invalid" : ""}`}
                value={displayedHexInput}
                placeholder="#3B82F6"
                onChange={(e) => handleHexInputChange(e.target.value)}
                onBlur={(e) => handleHexInputCommit(e.target.value)}
                spellCheck={false}
                aria-invalid={isHexInvalid || undefined}
              />
              <button
                type="button"
                className="cp-wheel-icon-btn"
                onClick={handleRandomControlledColor}
                title={label("converterRandom")}
                aria-label={label("converterRandom")}
              >
                <Shuffle size={15} aria-hidden="true" />
              </button>
              {supportsEyeDropper && (
                <button
                  type="button"
                  className="cp-wheel-icon-btn"
                  onClick={() => void handleEyeDropper()}
                  title={label("converterEyeDropperTitle")}
                  aria-label={label("converterEyeDropper")}
                >
                  <Pipette size={15} aria-hidden="true" />
                </button>
              )}
            </div>
            {isHexInvalid && (
              <span className="cp-error-text" role="alert">
                {label("invalidColor")}
              </span>
            )}
          </form>

          {mode === "harmony" ? (
            <div className="cp-wheel-harmony-block">
              <div className="cp-wheel-harmony-head">
                <span className="cp-field-label">
                  {label("wheelHarmonyHeading")}
                </span>
                <button
                  type="button"
                  className="cp-wheel-explore-btn"
                  onClick={() => setHarmonyModalOpen(true)}
                >
                  <LayoutGrid size={13} aria-hidden="true" />
                  <span>{label("harmonyModalTrigger")}</span>
                </button>
              </div>
              <div
                className="cp-wheel-harmony-grid"
                role="group"
                aria-label={label("wheelHarmonyHeading")}
              >
                {WHEEL_HARMONY_RULES.map((rule) => {
                  const isActive = harmony === rule;
                  const angleHint =
                    rule === "analogous"
                      ? `±${analogousSpread}°`
                      : HARMONY_ANGLE_HINTS[rule];
                  return (
                    <button
                      key={rule}
                      type="button"
                      className={`cp-wheel-rule-btn${isActive ? " is-active" : ""}`}
                      aria-pressed={isActive}
                      data-wheel-rule={rule}
                      onClick={() => onChangeHarmony(rule)}
                    >
                      <span className="cp-wheel-rule-name">
                        {label(`harmony.${rule}`)}
                      </span>
                      <span className="cp-wheel-rule-angle cp-mono">
                        {angleHint}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="cp-wheel-free-controls">
              <div className="cp-wheel-harmony-head">
                <span className="cp-field-label">
                  {label("wheelModeFree")}
                </span>
                <button
                  type="button"
                  className="cp-wheel-explore-btn"
                  onClick={() => setHarmonyModalOpen(true)}
                >
                  <LayoutGrid size={13} aria-hidden="true" />
                  <span>{label("harmonyModalTrigger")}</span>
                </button>
              </div>
              <p className="cp-wheel-free-hint">{label("wheelFreeHint")}</p>
              <div className="cp-wheel-free-actions">
                <button
                  type="button"
                  className="cp-wheel-free-btn"
                  onClick={handleFreeAddRandom}
                  disabled={freePoints.length >= MAX_FREE_PICK_COLORS}
                >
                  <Plus size={14} aria-hidden="true" />
                  <span>{label("wheelFreeAddRandom")}</span>
                </button>
                <button
                  type="button"
                  className="cp-wheel-free-btn"
                  onClick={handleFreeReset}
                  disabled={freePoints.length <= MIN_FREE_PICK_COLORS}
                >
                  <RotateCcw size={13} aria-hidden="true" />
                  <span>{label("wheelFreeReset")}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right column: live palette + workflow linkage bar */}
      <div className="cp-wheel-right">
        <div className="cp-wheel-palette-card">
          <div className="cp-wheel-palette-head">
            <span className="cp-field-label">
              {label("wheelPaletteHeading")} ({swatches.length}
              {mode === "free" ? ` / ${MAX_FREE_PICK_COLORS}` : ""})
            </span>
            <span className="cp-conv-block-hint">
              {mode === "free"
                ? label("wheelFreePaletteHint")
                : label("wheelPaletteHint")}
            </span>
          </div>

          {/* Continuous visual balance strip */}
          <div className="cp-wheel-strip" role="presentation">
            {swatches.map((swatch, idx) => {
              const ink = getReadableTextColor(swatch.hex);
              const lum = getRelativeLuminance(swatch.hex);
              const edgeClass =
                lum > 0.85
                  ? " is-light-edge"
                  : lum < 0.08
                    ? " is-dark-edge"
                    : "";
              return (
                <button
                  key={swatch.id}
                  type="button"
                  className={`cp-wheel-strip-seg${edgeClass}${resolvedActiveId === swatch.id ? " is-selected" : ""}`}
                  style={{ backgroundColor: swatch.hex, color: ink }}
                  onClick={() => handleWheelSelectSwatch(swatch)}
                  title={`${formatRoleLabel(swatch)} · ${swatch.hex}`}
                >
                  <span className="cp-wheel-strip-hex cp-mono">
                    {mode === "free" ? `#${idx + 1} ${swatch.hex}` : swatch.hex}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Swatch detail rows/cards */}
          <div className="cp-wheel-swatch-list">
            {swatches.map((swatch, idx) => {
              const ink = getReadableTextColor(swatch.hex);
              const lum = getRelativeLuminance(swatch.hex);
              const isEdgeLight = lum > 0.85;
              const isEdgeDark = lum < 0.08;
              const saved = isSavedInTray(swatch.hex);
              const rgbText = formatRgb(swatch.hex);
              const hslText = formatHsl(swatch.hex);
              const roleLabel = formatRoleLabel(swatch);
              const offsetBadge =
                mode === "free"
                  ? `#${idx + 1}`
                  : swatch.isBase
                    ? "0°"
                    : swatch.hueOffset === 0
                      ? "L"
                      : `${swatch.hueOffset > 0 ? "+" : ""}${swatch.hueOffset}°`;

              return (
                <article
                  key={swatch.id}
                  className={`cp-wheel-swatch-item${resolvedActiveId === swatch.id ? " is-selected" : ""}`}
                  data-wheel-card-id={swatch.id}
                  data-wheel-card-hex={swatch.hex}
                  data-wheel-card-index={idx + 1}
                  onClick={() => setActiveSwatchId(swatch.id)}
                >
                  <div
                    className={`cp-wheel-swatch-chip${isEdgeLight ? " is-light-edge" : isEdgeDark ? " is-dark-edge" : ""}`}
                    style={{ backgroundColor: swatch.hex, color: ink }}
                  >
                    <span className="cp-wheel-chip-role">{roleLabel}</span>
                    <span className="cp-wheel-chip-angle cp-mono">
                      {offsetBadge}
                    </span>
                  </div>

                  <div className="cp-wheel-swatch-codes">
                    <button
                      type="button"
                      className="cp-wheel-code-btn cp-wheel-code-hex cp-mono"
                      onClick={(e) => {
                        e.stopPropagation();
                        onCopyColor(swatch.hex, "hex");
                      }}
                      title={`${label("copyHex")}: ${swatch.hex}`}
                    >
                      <span>{swatch.hex}</span>
                      <Copy size={12} aria-hidden="true" />
                    </button>
                    <div className="cp-wheel-code-subs">
                      <button
                        type="button"
                        className="cp-wheel-code-btn cp-mono"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCopyColor(rgbText, "rgb");
                        }}
                        title={`${label("copyRgb")}: ${rgbText}`}
                      >
                        {rgbText}
                      </button>
                      <button
                        type="button"
                        className="cp-wheel-code-btn cp-mono"
                        onClick={(e) => {
                          e.stopPropagation();
                          onCopyColor(hslText, "hsl");
                        }}
                        title={`${label("copyHsl")}: ${hslText}`}
                      >
                        {hslText}
                      </button>
                    </div>
                  </div>

                  <div className="cp-wheel-swatch-actions">
                    <button
                      type="button"
                      className={`cp-wheel-act-btn${saved ? " is-saved" : ""}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSaveToTray(swatch.hex, roleLabel);
                      }}
                      title={
                        saved ? label("traySavedBtn") : label("traySaveBtn")
                      }
                      aria-label={`${saved ? label("traySavedBtn") : label("traySaveBtn")} ${swatch.hex}`}
                    >
                      {saved ? (
                        <BookmarkCheck size={14} aria-hidden="true" />
                      ) : (
                        <BookmarkPlus size={14} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      className="cp-wheel-act-btn"
                      onClick={(e) => {
                        e.stopPropagation();
                        setPantoneTarget(swatch);
                      }}
                      title={label("wheelPantoneBtn")}
                      aria-label={`${label("wheelPantoneBtn")} ${swatch.hex}`}
                    >
                      <CreditCard size={14} aria-hidden="true" />
                    </button>
                    {mode === "free" && (
                      <button
                        type="button"
                        className="cp-wheel-act-btn cp-wheel-remove-btn"
                        disabled={freePoints.length <= MIN_FREE_PICK_COLORS}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleFreeRemovePoint(swatch.id);
                        }}
                        title={label("wheelFreeRemoveBtn", { index: idx + 1 })}
                        aria-label={label("wheelFreeRemoveBtn", {
                          index: idx + 1,
                        })}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* Workflow linkage actions bar */}
        <div className="cp-wheel-workflow-bar">
          <button
            type="button"
            className="cp-btn cp-btn-primary"
            onClick={() =>
              onApplyPaletteToEditor(
                swatches.map((s) => s.hex),
                mode === "free" ? "custom" : harmony,
                controlHex,
              )
            }
          >
            <ArrowUpRight size={15} aria-hidden="true" />
            <span>{label("wheelApplyToEditor")}</span>
          </button>

          <button
            type="button"
            className="cp-btn cp-btn-secondary"
            onClick={handleCopyCssClick}
          >
            {copiedCss ? (
              <Check size={15} aria-hidden="true" />
            ) : (
              <Copy size={15} aria-hidden="true" />
            )}
            <span>{label("wheelCopyCss")}</span>
          </button>

          <button
            type="button"
            className="cp-btn cp-btn-secondary"
            onClick={() =>
              onSaveAllToTray(
                swatches.map((swatch) => ({
                  hex: swatch.hex,
                  name: formatRoleLabel(swatch),
                })),
              )
            }
          >
            <BookmarkPlus size={15} aria-hidden="true" />
            <span>{label("wheelSaveAllTray")}</span>
          </button>
        </div>
      </div>

      {pantoneTarget && (
        <SingleColorPantoneModal
          color={{
            hex: pantoneTarget.hex,
            name: formatRoleLabel(pantoneTarget),
            group:
              mode === "free"
                ? label("wheelModeFree")
                : label(`harmony.${harmony}`),
          }}
          savedInTray={isSavedInTray(pantoneTarget.hex)}
          onClose={() => setPantoneTarget(null)}
          onCopyColor={onCopyColor}
          onUseAsBaseColor={(hex) => {
            applyControlledHex(hex);
          }}
          onSaveToTray={(hex, name) => onSaveToTray(hex, name)}
        />
      )}

      {harmonyModalOpen && (
        <ColorHarmonyModal
          baseHsl={controlHsl}
          currentRule={mode === "free" ? "custom" : harmony}
          analogousSpread={analogousSpread}
          customPoints={freePoints}
          onApply={handleApplyModalRule}
          onClose={() => setHarmonyModalOpen(false)}
        />
      )}
    </section>
  );
}
