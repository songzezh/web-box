/**
 * @file Left-column Color Wheel control panel wired directly to the unified Single
 * Source of Truth (`swatches`, `activeIndex`, `wheelRule`). Renders the Harmony / Free Pick
 * mode switcher, high-DPI ColorWheel, lightness & analogous-spread sliders, HEX / picker /
 * random / EyeDropper controls, 8 harmony rules + 9-mode ColorHarmonyModal, and Free Pick
 * quick actions. The right column (ColorSwatchRail + CompactQuickExport) stays permanently
 * mounted in ColorPalettePage for 0px layout shift on mode switches.
 *
 * 色轮模式左侧控制面板（直连顶层单一数据源）：承载模式切换、高 DPI 色轮、明度/跨度滑块、基准色或激活色点快捷编辑、8 种和谐规则与 9 模式图鉴弹窗；右侧色盘与导出区由顶层常驻复用，切模式零抖动。
 */
import { useMemo, useState } from "react";
import {
  LayoutGrid,
  Pipette,
  Plus,
  RotateCcw,
  Shuffle,
} from "lucide-react";
import {
  generateRandomHex,
  hexToHsl,
  hslToHex,
  parseColorInput,
} from "../colorMath.ts";
import {
  MAX_ANALOGOUS_SPREAD,
  MAX_FREE_PICK_COLORS,
  MIN_ANALOGOUS_SPREAD,
  MIN_PALETTE_BARS,
  WHEEL_HARMONY_RULES,
  generateWheelHarmonyPalette,
  sanitizeHsl,
  type FreePickPoint,
  type WheelHarmonyModalRule,
  type WheelHarmonySwatch,
  type WheelMode,
} from "../colorWheelHarmony.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type {
  ColorFormat,
  HarmonyRule,
  HslColor,
  PaletteSwatch,
} from "../types.ts";
import ColorHarmonyModal from "./ColorHarmonyModal.tsx";
import ColorWheel from "./ColorWheel.tsx";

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
  swatches: readonly PaletteSwatch[];
  activeIndex: number;
  wheelRule: WheelHarmonyModalRule;
  lastHarmonyRule: HarmonyRule;
  baseHsl: HslColor;
  analogousSpread: number;
  onChangeWheelRule: (nextRule: WheelHarmonyModalRule) => void;
  onChangeBaseHsl: (nextHsl: HslColor) => void;
  onChangeAnalogousSpread: (spread: number) => void;
  onSelectIndex: (index: number) => void;
  onAddColor: (hsl?: HslColor) => string | null;
  onUpdateSwatchHsl: (index: number, patch: Partial<HslColor>) => void;
  onRemoveSwatch: (index: number) => void;
  onResetCustomPalette: () => void;
  onCopyColor: (value: string, format?: ColorFormat) => void;
}

export default function ColorWheelPanel({
  swatches,
  activeIndex,
  wheelRule,
  lastHarmonyRule,
  baseHsl,
  analogousSpread,
  onChangeWheelRule,
  onChangeBaseHsl,
  onChangeAnalogousSpread,
  onSelectIndex,
  onAddColor,
  onUpdateSwatchHsl,
  onRemoveSwatch,
  onResetCustomPalette,
  onCopyColor,
}: ColorWheelPanelProps) {
  const { label } = useColorPaletteTranslation();
  const mode: WheelMode = wheelRule === "custom" ? "free" : "harmony";
  const activeHarmony: HarmonyRule =
    wheelRule === "custom" ? lastHarmonyRule : wheelRule;
  const safeBaseHsl = useMemo(() => sanitizeHsl(baseHsl), [baseHsl]);

  const [harmonyModalOpen, setHarmonyModalOpen] = useState<boolean>(false);
  const supportsEyeDropper = Boolean(getEyeDropperCtor());

  const safeActiveIndex = Math.min(
    Math.max(0, activeIndex),
    Math.max(0, swatches.length - 1),
  );
  const activeSwatch = swatches[safeActiveIndex] ?? swatches[0];

  const wheelSwatches = useMemo<WheelHarmonySwatch[]>(() => {
    if (mode === "free") {
      return swatches.map((sw, idx) => {
        const clean = sanitizeHsl(sw.hsl ?? hexToHsl(sw.hex));
        return {
          id: sw.id,
          roleKey: "wheelRoleCustom",
          roleIndex: idx + 1,
          hex: sw.hex,
          hsl: clean,
          hueOffset: 0,
          isBase: idx === 0,
          showOnWheel: true,
          locked: sw.locked,
        };
      });
    }

    const theoretical = generateWheelHarmonyPalette(safeBaseHsl, activeHarmony, {
      analogousSpread,
    });
    return theoretical.map((slot, idx) => {
      const live = swatches[idx];
      if (!live) return slot;
      const liveHsl = sanitizeHsl(live.hsl ?? hexToHsl(live.hex));
      return {
        ...slot,
        id: live.id,
        hex: live.hex,
        hsl: live.locked ? liveHsl : slot.hsl,
        locked: live.locked,
      };
    });
  }, [mode, swatches, safeBaseHsl, activeHarmony, analogousSpread]);

  const controlHsl = useMemo(() => {
    if (mode === "free" && activeSwatch) {
      return sanitizeHsl(activeSwatch.hsl ?? hexToHsl(activeSwatch.hex));
    }
    return safeBaseHsl;
  }, [mode, activeSwatch, safeBaseHsl]);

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

  const customPointsForModal = useMemo<FreePickPoint[]>(
    () =>
      swatches.map((sw) => ({
        id: sw.id,
        hsl: sanitizeHsl(sw.hsl ?? hexToHsl(sw.hex)),
      })),
    [swatches],
  );

  const applyControlledHex = (nextHex: string) => {
    const nextHsl = hexToHsl(nextHex);
    if (mode === "free") {
      onUpdateSwatchHsl(safeActiveIndex, nextHsl);
    } else {
      onChangeBaseHsl(nextHsl);
    }
    setHexInput({ sourceHex: nextHex, value: nextHex, invalid: false });
  };

  const handleHexInputChange = (raw: string) => {
    const parsed = parseColorInput(raw);
    if (parsed) {
      const nextHsl = hexToHsl(parsed);
      if (mode === "free") {
        onUpdateSwatchHsl(safeActiveIndex, nextHsl);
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

  const lightnessTrackBg = `linear-gradient(to right, hsl(${controlHsl.h}, ${controlHsl.s}%, 0%), hsl(${controlHsl.h}, ${controlHsl.s}%, 50%), hsl(${controlHsl.h}, ${controlHsl.s}%, 100%))`;
  const activeNumber = safeActiveIndex + 1;

  return (
    <section className="cp-wheel-card" aria-label={label("genModeWheel")}>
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
          onClick={() => onChangeWheelRule(lastHarmonyRule)}
        >
          {label("wheelModeHarmony")}
        </button>
        <button
          type="button"
          className={`cp-wheel-mode-btn${mode === "free" ? " is-active" : ""}`}
          aria-pressed={mode === "free"}
          data-wheel-mode-btn="free"
          onClick={() => onChangeWheelRule("custom")}
        >
          <span>{label("wheelModeFree")}</span>
          {mode === "free" && (
            <span className="cp-wheel-mode-count cp-mono">
              {swatches.length}/{MAX_FREE_PICK_COLORS}
            </span>
          )}
        </button>
      </div>

      <div className="cp-wheel-canvas-wrap">
        <ColorWheel
          mode={mode}
          baseHsl={safeBaseHsl}
          displayLightness={controlHsl.l}
          harmony={activeHarmony}
          swatches={wheelSwatches}
          activeSwatchId={activeSwatch?.id ?? null}
          size={264}
          ariaLabel={
            mode === "free"
              ? label("wheelFreeAriaLabel")
              : label("wheelAriaLabel")
          }
          onChangeHueSaturation={(h, s) => {
            onChangeBaseHsl({ h, s, l: safeBaseHsl.l });
          }}
          onSelectSwatch={(sw) => {
            const idx = swatches.findIndex((item) => item.id === sw.id);
            if (idx >= 0) {
              onSelectIndex(idx);
            }
            if (mode === "harmony") {
              onCopyColor(sw.hex, "hex");
            }
          }}
          onFreeAddPoint={(h, s) => onAddColor({ h, s, l: controlHsl.l })}
          onFreeDragPoint={(id, h, s) => {
            const idx = swatches.findIndex((item) => item.id === id);
            if (idx >= 0) {
              onUpdateSwatchHsl(idx, { h, s });
            }
          }}
          onFreeRemovePoint={(id) => {
            const idx = swatches.findIndex((item) => item.id === id);
            if (idx >= 0) {
              onRemoveSwatch(idx);
            }
          }}
        />
      </div>

      <div className="cp-wheel-slider-group">
        <div className="cp-wheel-slider-head">
          <label htmlFor="cp-wheel-lightness" className="cp-field-label">
            {mode === "free"
              ? label("wheelFreeActiveLightness", { index: activeNumber })
              : label("wheelLightnessLabel")}
          </label>
          <span className="cp-wheel-slider-val cp-mono">{controlHsl.l}%</span>
        </div>
        <input
          id="cp-wheel-lightness"
          type="range"
          min={0}
          max={100}
          value={controlHsl.l}
          className="cp-wheel-slider"
          style={{ background: lightnessTrackBg }}
          onChange={(e) => {
            const nextL = Number(e.target.value);
            if (mode === "free") {
              onUpdateSwatchHsl(safeActiveIndex, { l: nextL });
            } else {
              onChangeBaseHsl({ ...safeBaseHsl, l: nextL });
            }
          }}
        />
      </div>

      {mode === "harmony" && activeHarmony === "analogous" && (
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
            onChange={(e) => onChangeAnalogousSpread(Number(e.target.value))}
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
            onChange={(e) => applyControlledHex(e.target.value.toUpperCase())}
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
            onClick={() => applyControlledHex(generateRandomHex())}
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
              const isActive = wheelRule === rule;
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
                  onClick={() => onChangeWheelRule(rule)}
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
            <span className="cp-field-label">{label("wheelModeFree")}</span>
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
              onClick={() => onAddColor()}
              disabled={swatches.length >= MAX_FREE_PICK_COLORS}
            >
              <Plus size={14} aria-hidden="true" />
              <span>{label("wheelFreeAddRandom")}</span>
            </button>
            <button
              type="button"
              className="cp-wheel-free-btn"
              onClick={onResetCustomPalette}
              disabled={swatches.length <= MIN_PALETTE_BARS}
            >
              <RotateCcw size={13} aria-hidden="true" />
              <span>{label("wheelFreeReset")}</span>
            </button>
          </div>
        </div>
      )}

      {harmonyModalOpen && (
        <ColorHarmonyModal
          baseHsl={controlHsl}
          currentRule={wheelRule}
          analogousSpread={analogousSpread}
          customPoints={customPointsForModal}
          onApply={(nextRule) => onChangeWheelRule(nextRule)}
          onClose={() => setHarmonyModalOpen(false)}
        />
      )}
    </section>
  );
}
