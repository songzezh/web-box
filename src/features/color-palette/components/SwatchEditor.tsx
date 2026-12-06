/**
 * @file Focused HSL slider and direct HEX/RGB/HSL input panel for fine-tuning a selected swatch.
 *
 * 色块微调面板：支持调整所选色块的色相/饱和度/亮度（HSL）、手动输入颜色值或设为当前主色。
 */
import { useState } from "react";
import { Pipette } from "lucide-react";
import { hexToHsl, hslToHex, parseColorInput } from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { PaletteSwatch } from "../types.ts";

interface SwatchEditorProps {
  swatch: PaletteSwatch;
  index: number;
  onChangeHex: (hex: string) => void;
  onPromoteToBase: (hex: string) => void;
}

export default function SwatchEditor({
  swatch,
  index,
  onChangeHex,
  onPromoteToBase,
}: SwatchEditorProps) {
  const { label } = useColorPaletteTranslation();
  const hsl = hexToHsl(swatch.hex);
  const [draftState, setDraftState] = useState<{
    sourceHex: string;
    value: string;
    invalid: boolean;
  }>({ sourceHex: swatch.hex, value: swatch.hex, invalid: false });

  const inputValue =
    draftState.sourceHex === swatch.hex ? draftState.value : swatch.hex;
  const isInvalid =
    draftState.sourceHex === swatch.hex ? draftState.invalid : false;

  const updateHsl = (patch: Partial<{ h: number; s: number; l: number }>) => {
    const nextHex = hslToHex({ ...hsl, ...patch });
    setDraftState({ sourceHex: nextHex, value: nextHex, invalid: false });
    onChangeHex(nextHex);
  };

  const applyDraft = (raw: string) => {
    const parsed = parseColorInput(raw);
    if (!parsed) {
      setDraftState({ sourceHex: swatch.hex, value: raw, invalid: true });
      return;
    }
    setDraftState({ sourceHex: parsed, value: parsed, invalid: false });
    onChangeHex(parsed);
  };

  const satStart = hslToHex({ h: hsl.h, s: 0, l: hsl.l });
  const satEnd = hslToHex({ h: hsl.h, s: 100, l: hsl.l });
  const lightMid = hslToHex({ h: hsl.h, s: hsl.s, l: 50 });

  return (
    <section
      className="cp-editor-panel"
      aria-label={label("editingSwatch", { index: index + 1 })}
    >
      <div className="cp-editor-header">
        <div className="cp-editor-title-group">
          <span
            className="cp-editor-dot"
            style={{ backgroundColor: swatch.hex }}
            aria-hidden="true"
          />
          <div>
            <h3>{label("editingSwatch", { index: index + 1 })}</h3>
            <p className="cp-mono-sub">{swatch.hex}</p>
          </div>
        </div>

        <button
          type="button"
          className="cp-btn cp-btn-secondary"
          onClick={() => onPromoteToBase(swatch.hex)}
        >
          <Pipette size={14} aria-hidden="true" />
          <span>{label("setAsBase")}</span>
        </button>
      </div>

      <div className="cp-editor-grid">
        <div className="cp-sliders">
          <label className="cp-slider-field">
            <span className="cp-slider-label">
              <span>{label("hue")}</span>
              <span className="cp-mono">{hsl.h}°</span>
            </span>
            <input
              type="range"
              min={0}
              max={359}
              value={hsl.h}
              className="cp-range cp-range-hue"
              onChange={(e) => updateHsl({ h: Number(e.target.value) })}
            />
          </label>

          <label className="cp-slider-field">
            <span className="cp-slider-label">
              <span>{label("saturation")}</span>
              <span className="cp-mono">{hsl.s}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={hsl.s}
              className="cp-range"
              style={{
                background: `linear-gradient(90deg, ${satStart}, ${satEnd})`,
              }}
              onChange={(e) => updateHsl({ s: Number(e.target.value) })}
            />
          </label>

          <label className="cp-slider-field">
            <span className="cp-slider-label">
              <span>{label("lightness")}</span>
              <span className="cp-mono">{hsl.l}%</span>
            </span>
            <input
              type="range"
              min={0}
              max={100}
              value={hsl.l}
              className="cp-range"
              style={{
                background: `linear-gradient(90deg, #000000, ${lightMid}, #ffffff)`,
              }}
              onChange={(e) => updateHsl({ l: Number(e.target.value) })}
            />
          </label>
        </div>

        <form
          className="cp-direct-form"
          onSubmit={(e) => {
            e.preventDefault();
            applyDraft(inputValue);
          }}
        >
          <label className="cp-field-label" htmlFor="cp-swatch-direct-input">
            {label("directValue")}
          </label>
          <div className="cp-direct-row">
            <input
              type="color"
              className="cp-color-input"
              aria-label={label("editingSwatch", { index: index + 1 })}
              value={swatch.hex}
              onChange={(e) => applyDraft(e.target.value)}
            />
            <input
              id="cp-swatch-direct-input"
              type="text"
              className={`cp-text-input cp-mono${isInvalid ? " is-invalid" : ""}`}
              value={inputValue}
              onChange={(e) =>
                setDraftState({
                  sourceHex: swatch.hex,
                  value: e.target.value,
                  invalid: false,
                })
              }
              spellCheck={false}
            />
            <button type="submit" className="cp-btn cp-btn-secondary">
              {label("applyColor")}
            </button>
          </div>
          {isInvalid && (
            <p className="cp-error-text" role="alert">
              {label("invalidColor")}
            </p>
          )}
        </form>
      </div>
    </section>
  );
}
