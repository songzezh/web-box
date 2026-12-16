/**
 * @file Persistent left-column Color Parameter Panel for Palette Mode:
 * binds directly to `swatches[activeIndex]` in the Single Source of Truth, providing:
 * 1) compact active-color overview bar (swatch preview, #index, native color picker,
 *    EyeDropper, lock/unlock, single-color randomize);
 * 2) direct HEX input (3/6-digit with or without `#`) + compact R/G/B (0..255) inputs;
 * 3) dynamic-gradient HSL sliders (Hue rainbow, live Saturation & Lightness tracks)
 *    with editable numeric boxes and grayscale Hue preservation (dragging L to 0% or
 *    100% and back never resets Hue to 0°).
 *
 * 色板模式左侧常驻「色彩设计参数面板」：直连顶层激活色块，提供当前色概览条（拾色器/吸管/锁定/单色随机）、HEX 与 RGB 快捷输入、带实时动态渐变轨道的 HSL 滑块与数值框，并内置灰阶色相保留机制（明度拖至 0%/100% 再拖回不丢失色相）。
 */
import { useMemo, useState } from "react";
import { Lock, Pipette, Shuffle, Sparkles, Unlock } from "lucide-react";
import {
  clamp,
  generateRandomHex,
  getRelativeLuminance,
  hexToHsl,
  hexToRgb,
  hslToHex,
  normalizeHex,
  normalizeHue,
  rgbToHex,
  rgbToHsl,
} from "../colorMath.ts";
import { sanitizeHsl } from "../colorWheelHarmony.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { HslColor, PaletteSwatch } from "../types.ts";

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

export interface ColorParameterPanelProps {
  swatch: PaletteSwatch;
  index: number;
  onUpdateHsl: (nextHsl: HslColor) => void;
  onUpdateHex: (nextHex: string, preservedHsl?: HslColor) => void;
  onToggleLock: () => void;
  onPromoteToBase: (hex: string) => void;
}

export default function ColorParameterPanel({
  swatch,
  index,
  onUpdateHsl,
  onUpdateHex,
  onToggleLock,
  onPromoteToBase,
}: ColorParameterPanelProps) {
  const { label } = useColorPaletteTranslation();
  const supportsEyeDropper = Boolean(getEyeDropperCtor());

  const resolvedHsl = useMemo<HslColor>(
    () => sanitizeHsl(swatch.hsl ?? hexToHsl(swatch.hex)),
    [swatch.hex, swatch.hsl],
  );

  const rgb = useMemo(() => hexToRgb(swatch.hex), [swatch.hex]);

  const [hexDraft, setHexDraft] = useState<{
    sourceHex: string;
    swatchId: string;
    value: string;
    invalid: boolean;
  }>({
    sourceHex: swatch.hex,
    swatchId: swatch.id,
    value: swatch.hex,
    invalid: false,
  });

  const displayedHex =
    hexDraft.swatchId === swatch.id && hexDraft.sourceHex === swatch.hex
      ? hexDraft.value
      : swatch.hex;
  const isHexInvalid =
    hexDraft.swatchId === swatch.id && hexDraft.sourceHex === swatch.hex
      ? hexDraft.invalid
      : false;

  const commitHsl = (next: HslColor) => {
    onUpdateHsl(sanitizeHsl(next));
  };

  const commitExternalHex = (nextHex: string) => {
    const derived = hexToHsl(nextHex);
    const isChromatic = derived.s > 0 && derived.l > 0 && derived.l < 100;
    const finalHsl: HslColor = isChromatic
      ? derived
      : { ...derived, h: resolvedHsl.h };
    onUpdateHex(nextHex, finalHsl);
    setHexDraft({
      sourceHex: nextHex,
      swatchId: swatch.id,
      value: nextHex,
      invalid: false,
    });
  };

  const handleHexChange = (raw: string) => {
    const normalized = normalizeHex(raw);
    if (normalized) {
      const derived = hexToHsl(normalized);
      const isChromatic = derived.s > 0 && derived.l > 0 && derived.l < 100;
      onUpdateHex(
        normalized,
        isChromatic ? derived : { ...derived, h: resolvedHsl.h },
      );
      setHexDraft({
        sourceHex: normalized,
        swatchId: swatch.id,
        value: raw,
        invalid: false,
      });
    } else {
      setHexDraft({
        sourceHex: swatch.hex,
        swatchId: swatch.id,
        value: raw,
        invalid: false,
      });
    }
  };

  const handleHexCommit = (raw: string) => {
    const normalized = normalizeHex(raw);
    if (!normalized) {
      setHexDraft({
        sourceHex: swatch.hex,
        swatchId: swatch.id,
        value: swatch.hex,
        invalid: false,
      });
      return;
    }
    commitExternalHex(normalized);
  };

  const handleRgbChannelChange = (
    channel: "r" | "g" | "b",
    rawValue: string,
  ) => {
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed)) return;
    const clamped = clamp(Math.round(parsed), 0, 255);
    const nextRgb = { ...rgb, [channel]: clamped };
    const nextHex = rgbToHex(nextRgb);
    const nextHsl = rgbToHsl(nextRgb);
    const isChromatic = nextHsl.s > 0 && nextHsl.l > 0 && nextHsl.l < 100;
    const preserved: HslColor = isChromatic
      ? nextHsl
      : { ...nextHsl, h: resolvedHsl.h };
    onUpdateHex(nextHex, preserved);
  };

  const handleEyeDropper = async () => {
    const Ctor = getEyeDropperCtor();
    if (!Ctor) return;
    try {
      const dropper = new Ctor();
      const result = await dropper.open();
      const normalized = normalizeHex(result.sRGBHex);
      if (normalized) {
        commitExternalHex(normalized);
      }
    } catch {
      /* User cancelled screen picking. */
    }
  };

  const lum = getRelativeLuminance(swatch.hex);
  const previewEdgeClass =
    lum > 0.85 ? " is-light-edge" : lum < 0.08 ? " is-dark-edge" : "";
  const lockLabel = swatch.locked ? label("unlockColor") : label("lockColor");

  // Dynamic gradient tracks for H, S, L sliders
  const hueTrack =
    "linear-gradient(to right, #FF0000 0%, #FFFF00 17%, #00FF00 33%, #00FFFF 50%, #0000FF 67%, #FF00FF 83%, #FF0000 100%)";
  const satStart = hslToHex({ h: resolvedHsl.h, s: 0, l: resolvedHsl.l });
  const satEnd = hslToHex({ h: resolvedHsl.h, s: 100, l: resolvedHsl.l });
  const satTrack = `linear-gradient(to right, ${satStart}, ${satEnd})`;
  const lightMid = hslToHex({ h: resolvedHsl.h, s: resolvedHsl.s, l: 50 });
  const lightTrack = `linear-gradient(to right, #000000, ${lightMid}, #FFFFFF)`;

  return (
    <section
      className="cp-param-panel"
      aria-label={label("paramPanelAria", { index: index + 1 })}
    >
      {/* 1. Compact Active Color Overview Bar */}
      <div className="cp-param-overview">
        <div className="cp-param-identity">
          <span
            className={`cp-param-swatch${previewEdgeClass}`}
            style={{ backgroundColor: swatch.hex }}
            aria-hidden="true"
          />
          <div className="cp-param-id-text">
            <span className="cp-param-title">
              {label("paramColorIndex", { index: index + 1 })}
            </span>
            {swatch.name && (
              <span className="cp-param-name">{swatch.name}</span>
            )}
          </div>
        </div>

        <div className="cp-param-quick-actions">
          <input
            type="color"
            className="cp-param-color-picker"
            aria-label={label("converterPickColor")}
            title={label("converterPickColor")}
            value={swatch.hex}
            onChange={(e) => commitExternalHex(e.target.value.toUpperCase())}
          />

          {supportsEyeDropper && (
            <button
              type="button"
              className="cp-param-icon-btn"
              onClick={() => void handleEyeDropper()}
              title={label("converterEyeDropperTitle")}
              aria-label={label("converterEyeDropper")}
            >
              <Pipette size={14} aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            className={`cp-param-icon-btn${swatch.locked ? " is-active" : ""}`}
            aria-label={lockLabel}
            aria-pressed={swatch.locked}
            title={lockLabel}
            onClick={onToggleLock}
          >
            {swatch.locked ? (
              <Lock size={14} aria-hidden="true" />
            ) : (
              <Unlock size={14} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            className="cp-param-icon-btn"
            onClick={() => commitExternalHex(generateRandomHex())}
            title={label("paramRandomSingle")}
            aria-label={label("paramRandomSingle")}
          >
            <Shuffle size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* 2. Direct HEX Input + Compact RGB 3-Column Inputs */}
      <div className="cp-param-inputs">
        <form
          className="cp-param-field"
          onSubmit={(e) => {
            e.preventDefault();
            handleHexCommit(displayedHex);
          }}
        >
          <label htmlFor="cp-param-hex-input" className="cp-field-label">
            HEX
          </label>
          <input
            id="cp-param-hex-input"
            type="text"
            className={`cp-text-input cp-mono cp-param-hex-input${isHexInvalid ? " is-invalid" : ""}`}
            value={displayedHex}
            placeholder="#3B82F6"
            onChange={(e) => handleHexChange(e.target.value)}
            onBlur={(e) => handleHexCommit(e.target.value)}
            spellCheck={false}
          />
        </form>

        <div className="cp-param-rgb-grid">
          {(["r", "g", "b"] as const).map((ch) => (
            <label key={ch} className="cp-param-rgb-cell">
              <span className="cp-param-rgb-tag cp-mono">
                {ch.toUpperCase()}
              </span>
              <input
                type="number"
                min={0}
                max={255}
                value={rgb[ch]}
                aria-label={`RGB ${ch.toUpperCase()}`}
                data-param-rgb={ch}
                className="cp-param-num-input cp-mono"
                onChange={(e) => handleRgbChannelChange(ch, e.target.value)}
              />
            </label>
          ))}
        </div>
      </div>

      {/* 3. Visual Dynamic-Gradient HSL Sliders */}
      <div className="cp-param-sliders">
        {/* Hue */}
        <div className="cp-param-slider-row">
          <div className="cp-param-slider-head">
            <label htmlFor="cp-param-hue" className="cp-field-label">
              {label("hue")}
            </label>
            <div className="cp-param-num-wrap">
              <input
                type="number"
                min={0}
                max={360}
                value={resolvedHsl.h}
                aria-label={label("hue")}
                data-param-hsl="h"
                className="cp-param-mini-num cp-mono"
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (!Number.isFinite(v)) return;
                  commitHsl({ ...resolvedHsl, h: normalizeHue(v) });
                }}
              />
              <span className="cp-param-unit cp-mono">°</span>
            </div>
          </div>
          <input
            id="cp-param-hue"
            type="range"
            min={0}
            max={359}
            value={resolvedHsl.h}
            className="cp-param-range"
            style={{ background: hueTrack }}
            onChange={(e) =>
              commitHsl({ ...resolvedHsl, h: Number(e.target.value) })
            }
          />
        </div>

        {/* Saturation */}
        <div className="cp-param-slider-row">
          <div className="cp-param-slider-head">
            <label htmlFor="cp-param-sat" className="cp-field-label">
              {label("saturation")}
            </label>
            <div className="cp-param-num-wrap">
              <input
                type="number"
                min={0}
                max={100}
                value={resolvedHsl.s}
                aria-label={label("saturation")}
                data-param-hsl="s"
                className="cp-param-mini-num cp-mono"
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (!Number.isFinite(v)) return;
                  commitHsl({
                    ...resolvedHsl,
                    s: clamp(Math.round(v), 0, 100),
                  });
                }}
              />
              <span className="cp-param-unit cp-mono">%</span>
            </div>
          </div>
          <input
            id="cp-param-sat"
            type="range"
            min={0}
            max={100}
            value={resolvedHsl.s}
            className="cp-param-range"
            style={{ background: satTrack }}
            onChange={(e) =>
              commitHsl({ ...resolvedHsl, s: Number(e.target.value) })
            }
          />
        </div>

        {/* Lightness */}
        <div className="cp-param-slider-row">
          <div className="cp-param-slider-head">
            <label htmlFor="cp-param-light" className="cp-field-label">
              {label("lightness")}
            </label>
            <div className="cp-param-num-wrap">
              <input
                type="number"
                min={0}
                max={100}
                value={resolvedHsl.l}
                aria-label={label("lightness")}
                data-param-hsl="l"
                className="cp-param-mini-num cp-mono"
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (!Number.isFinite(v)) return;
                  commitHsl({
                    ...resolvedHsl,
                    l: clamp(Math.round(v), 0, 100),
                  });
                }}
              />
              <span className="cp-param-unit cp-mono">%</span>
            </div>
          </div>
          <input
            id="cp-param-light"
            type="range"
            min={0}
            max={100}
            value={resolvedHsl.l}
            className="cp-param-range"
            style={{ background: lightTrack }}
            onChange={(e) =>
              commitHsl({ ...resolvedHsl, l: Number(e.target.value) })
            }
          />
        </div>
      </div>

      {/* 4. Quick Harmony Promotion */}
      <div className="cp-param-footer">
        <button
          type="button"
          className="cp-param-promote-btn"
          onClick={() => onPromoteToBase(swatch.hex)}
        >
          <Sparkles size={14} aria-hidden="true" />
          <span>{label("paramGenerateFromColor")}</span>
        </button>
      </div>
    </section>
  );
}
