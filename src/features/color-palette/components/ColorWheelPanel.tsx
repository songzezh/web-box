/**
 * @file Interactive Color Wheel & Harmony Generator workspace panel:
 * two-column responsive layout (wheel + lightness + base input + 6 harmony rules on the left;
 * balanced harmony palette strip, copyable HEX/RGB/HSL cards, tray & Pantone modal actions,
 * and Apply to Editor / Copy CSS / Save All to Tray bar on the right). Purely in-memory.
 *
 * 色轮配色视图面板：桌面左右双栏/移动上下堆叠布局；左侧承载高 DPI 交互式色轮、明度滑块、基准色快捷输入（含拾色器/随机/EyeDropper）与 6 种和谐规则切换，右侧实时展示视觉平衡色盘、多格式一键复制、单色盘记录、潘通色卡预览及主画板应用联动（纯内存无持久化）。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  CreditCard,
  Pipette,
  Shuffle,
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
  MIN_ANALOGOUS_SPREAD,
  WHEEL_HARMONY_RULES,
  buildHarmonyCssVariables,
  generateWheelHarmonyPalette,
  sanitizeHsl,
  type WheelHarmonySwatch,
} from "../colorWheelHarmony.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { ColorFormat, HarmonyRule, HslColor } from "../types.ts";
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
  monochromatic: "0°",
};

export interface ColorWheelPanelProps {
  baseHsl: HslColor;
  harmony: HarmonyRule;
  isSavedInTray: (hex: string) => boolean;
  onChangeBaseHsl: (next: HslColor) => void;
  onChangeHarmony: (nextRule: HarmonyRule) => void;
  onCopyColor: (value: string, format?: ColorFormat) => void;
  onCopyCss: (css: string, toastMessage: string) => void;
  onApplyPaletteToEditor: (
    colors: string[],
    harmony: HarmonyRule,
    baseHex: string,
  ) => void;
  onSaveToTray: (hex: string, name?: string) => void;
  onSaveAllToTray: (items: { hex: string; name?: string }[]) => void;
}

export default function ColorWheelPanel({
  baseHsl,
  harmony,
  isSavedInTray,
  onChangeBaseHsl,
  onChangeHarmony,
  onCopyColor,
  onCopyCss,
  onApplyPaletteToEditor,
  onSaveToTray,
  onSaveAllToTray,
}: ColorWheelPanelProps) {
  const { label } = useColorPaletteTranslation();
  const safeBaseHsl = useMemo(() => sanitizeHsl(baseHsl), [baseHsl]);
  const baseHex = useMemo(() => hslToHex(safeBaseHsl), [safeBaseHsl]);

  const [analogousSpread, setAnalogousSpread] = useState<number>(
    DEFAULT_ANALOGOUS_SPREAD,
  );
  const [hexInput, setHexInput] = useState<{
    sourceHex: string;
    value: string;
    invalid: boolean;
  }>({
    sourceHex: baseHex,
    value: baseHex,
    invalid: false,
  });
  const [activeSwatchId, setActiveSwatchId] = useState<string>("base");
  const [pantoneTarget, setPantoneTarget] = useState<WheelHarmonySwatch | null>(
    null,
  );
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

  const swatches = useMemo(
    () =>
      generateWheelHarmonyPalette(safeBaseHsl, harmony, { analogousSpread }),
    [safeBaseHsl, harmony, analogousSpread],
  );

  const displayedHexInput =
    hexInput.sourceHex === baseHex ? hexInput.value : baseHex;
  const isHexInvalid =
    hexInput.sourceHex === baseHex ? hexInput.invalid : false;

  const formatRoleLabel = (swatch: WheelHarmonySwatch): string => {
    if (swatch.roleKey === "wheelRoleHarmony") {
      return label("wheelRoleHarmony", { index: swatch.roleIndex ?? 1 });
    }
    return label(swatch.roleKey);
  };

  const applyExternalHex = (nextHex: string) => {
    const nextHsl = hexToHsl(nextHex);
    onChangeBaseHsl(nextHsl);
    setHexInput({ sourceHex: nextHex, value: nextHex, invalid: false });
  };

  const handleHexInputChange = (raw: string) => {
    const parsed = parseColorInput(raw);
    if (parsed) {
      onChangeBaseHsl(hexToHsl(parsed));
      setHexInput({ sourceHex: parsed, value: raw, invalid: false });
    } else {
      setHexInput({ sourceHex: baseHex, value: raw, invalid: false });
    }
  };

  const handleHexInputCommit = (raw: string) => {
    const parsed = parseColorInput(raw);
    if (!parsed) {
      setHexInput({ sourceHex: baseHex, value: raw, invalid: true });
      return;
    }
    applyExternalHex(parsed);
  };

  const handleRandomBase = () => {
    const randomHex = generateRandomHex();
    applyExternalHex(randomHex);
  };

  const handleEyeDropper = async () => {
    const Ctor = getEyeDropperCtor();
    if (!Ctor) return;
    try {
      const dropper = new Ctor();
      const result = await dropper.open();
      const parsed = parseColorInput(result.sRGBHex);
      if (parsed) {
        applyExternalHex(parsed);
      }
    } catch {
      /* User cancelled screen picking. */
    }
  };

  const handleCopyCssClick = () => {
    const css = buildHarmonyCssVariables(swatches, harmony);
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
    onCopyColor(swatch.hex, "hex");
  };

  const lightnessTrackBg = `linear-gradient(to right, hsl(${safeBaseHsl.h}, ${safeBaseHsl.s}%, 0%), hsl(${safeBaseHsl.h}, ${safeBaseHsl.s}%, 50%), hsl(${safeBaseHsl.h}, ${safeBaseHsl.s}%, 100%))`;

  return (
    <section className="cp-wheel-panel" aria-label={label("tabWheel")}>
      {/* Left column: interactive wheel + lightness + base input + harmony selector */}
      <div className="cp-wheel-left">
        <div className="cp-wheel-card">
          <div className="cp-wheel-canvas-wrap">
            <ColorWheel
              baseHsl={safeBaseHsl}
              harmony={harmony}
              swatches={swatches}
              activeSwatchId={activeSwatchId}
              size={264}
              ariaLabel={label("wheelAriaLabel")}
              onChangeHueSaturation={(h, s) => {
                onChangeBaseHsl({ h, s, l: safeBaseHsl.l });
              }}
              onSelectSwatch={handleWheelSelectSwatch}
            />
          </div>

          <div className="cp-wheel-slider-group">
            <div className="cp-wheel-slider-head">
              <label htmlFor="cp-wheel-lightness" className="cp-field-label">
                {label("wheelLightnessLabel")}
              </label>
              <span className="cp-wheel-slider-val cp-mono">
                {safeBaseHsl.l}%
              </span>
            </div>
            <input
              id="cp-wheel-lightness"
              type="range"
              min={0}
              max={100}
              value={safeBaseHsl.l}
              className="cp-wheel-slider"
              style={{ background: lightnessTrackBg }}
              onChange={(e) =>
                onChangeBaseHsl({
                  ...safeBaseHsl,
                  l: Number(e.target.value),
                })
              }
            />
          </div>

          {harmony === "analogous" && (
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
              {label("wheelBaseColorLabel")}
            </label>
            <div className="cp-wheel-base-row">
              <input
                type="color"
                className="cp-color-input"
                aria-label={label("converterPickColor")}
                value={baseHex}
                onChange={(e) => applyExternalHex(e.target.value.toUpperCase())}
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
                onClick={handleRandomBase}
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

          <div className="cp-wheel-harmony-block">
            <span className="cp-field-label">
              {label("wheelHarmonyHeading")}
            </span>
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
        </div>
      </div>

      {/* Right column: live balanced palette + workflow linkage bar */}
      <div className="cp-wheel-right">
        <div className="cp-wheel-palette-card">
          <div className="cp-wheel-palette-head">
            <span className="cp-field-label">
              {label("wheelPaletteHeading")} ({swatches.length})
            </span>
            <span className="cp-conv-block-hint">
              {label("wheelPaletteHint")}
            </span>
          </div>

          {/* Continuous visual balance strip */}
          <div className="cp-wheel-strip" role="presentation">
            {swatches.map((swatch) => {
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
                  className={`cp-wheel-strip-seg${edgeClass}${activeSwatchId === swatch.id ? " is-selected" : ""}`}
                  style={{ backgroundColor: swatch.hex, color: ink }}
                  onClick={() => handleWheelSelectSwatch(swatch)}
                  title={`${formatRoleLabel(swatch)} · ${swatch.hex}`}
                >
                  <span className="cp-wheel-strip-hex cp-mono">
                    {swatch.hex}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Swatch detail rows/cards */}
          <div className="cp-wheel-swatch-list">
            {swatches.map((swatch) => {
              const ink = getReadableTextColor(swatch.hex);
              const lum = getRelativeLuminance(swatch.hex);
              const isEdgeLight = lum > 0.85;
              const isEdgeDark = lum < 0.08;
              const saved = isSavedInTray(swatch.hex);
              const rgbText = formatRgb(swatch.hex);
              const hslText = formatHsl(swatch.hex);
              const roleLabel = formatRoleLabel(swatch);
              const offsetBadge = swatch.isBase
                ? "0°"
                : swatch.hueOffset === 0
                  ? "L"
                  : `${swatch.hueOffset > 0 ? "+" : ""}${swatch.hueOffset}°`;

              return (
                <article
                  key={swatch.id}
                  className={`cp-wheel-swatch-item${activeSwatchId === swatch.id ? " is-selected" : ""}`}
                  data-wheel-card-id={swatch.id}
                  data-wheel-card-hex={swatch.hex}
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
                harmony,
                baseHex,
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
            group: label(`harmony.${harmony}`),
          }}
          savedInTray={isSavedInTray(pantoneTarget.hex)}
          onClose={() => setPantoneTarget(null)}
          onCopyColor={onCopyColor}
          onUseAsBaseColor={(hex) => {
            applyExternalHex(hex);
          }}
          onSaveToTray={(hex, name) => onSaveToTray(hex, name)}
        />
      )}
    </section>
  );
}
