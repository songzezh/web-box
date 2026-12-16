/**
 * @file Bidirectional Color Converter tab inside the Color Palette workspace:
 * supports HEX (3/4/6/8-digit), RGB/RGBA, HSL/HSLA, HSV/HSB, CMYK, OKLCH, and CSS
 * named colors with smart paste parsing, EyeDropper API screen picking, alpha slider,
 * WCAG contrast badges, 9-step tints/shades ramp, and seamless linkage to the main
 * Palette Generator and SingleColorPantoneModal. Strictly in-memory (no localStorage).
 *
 * 色彩转换视图面板：支持 HEX（含 8 位透明度）、RGB/RGBA、HSL/HSLA、HSV/HSB、CMYK、OKLCH 与 CSS 命名色的全格式实时双向转换与智能粘贴识别，集成屏幕吸管（EyeDropper）、透明度滑块、WCAG 对比度速查、9 阶明暗色带及与主画板、潘通单色详情卡的无缝联动（纯内存无持久化）。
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
  Sparkles,
} from "lucide-react";
import {
  CSS_NAMED_COLORS,
  DEFAULT_BASE_COLOR,
  evaluateWcag,
  formatColorBySpace,
  formatHex,
  formatRgb,
  generateRandomHex,
  generateTintsAndShades,
  getReadableTextColor,
  getRelativeLuminance,
  hexToRgb,
  normalizeHex,
  parseColorSmart,
} from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { ColorFormat, ConverterColorFormat } from "../types.ts";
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

export interface ColorConverterPanelProps {
  hex: string;
  alpha: number;
  savedInTray?: boolean;
  onChangeColor: (nextHex: string, nextAlpha?: number) => void;
  onCopyColor: (value: string, format?: ColorFormat) => void;
  onApplyToEditor: (hex: string) => void;
  onSaveToTray?: (hex: string, name?: string) => void;
}

const FORMAT_META: readonly {
  id: ConverterColorFormat;
  tag: string;
  copyKey:
    | "copyHex"
    | "copyRgb"
    | "copyHsl"
    | "copyHsv"
    | "copyCmyk"
    | "copyOklch";
}[] = [
  { id: "hex", tag: "HEX", copyKey: "copyHex" },
  { id: "rgb", tag: "RGB", copyKey: "copyRgb" },
  { id: "hsl", tag: "HSL", copyKey: "copyHsl" },
  { id: "hsv", tag: "HSV", copyKey: "copyHsv" },
  { id: "cmyk", tag: "CMYK", copyKey: "copyCmyk" },
  { id: "oklch", tag: "OKLCH", copyKey: "copyOklch" },
];

type EditableFieldId = ConverterColorFormat | "smart";

function findNamedColor(canonicalHex: string): string | undefined {
  for (const [name, value] of Object.entries(CSS_NAMED_COLORS)) {
    if (value === canonicalHex) return name;
  }
  return undefined;
}

function getEyeDropperCtor(): EyeDropperConstructor | null {
  if (typeof window === "undefined") return null;
  const ctor = (window as WindowWithEyeDropper).EyeDropper;
  return typeof ctor === "function" ? ctor : null;
}

export default function ColorConverterPanel({
  hex,
  alpha,
  savedInTray = false,
  onChangeColor,
  onCopyColor,
  onApplyToEditor,
  onSaveToTray,
}: ColorConverterPanelProps) {
  const { label } = useColorPaletteTranslation();
  const normalizedHex = normalizeHex(hex) ?? DEFAULT_BASE_COLOR;
  const safeAlpha = Number.isFinite(alpha)
    ? Math.min(1, Math.max(0, alpha))
    : 1;
  const alphaPercent = Math.round(safeAlpha * 100);

  const [drafts, setDrafts] = useState<
    Partial<Record<EditableFieldId, string>>
  >({});
  const [invalidFields, setInvalidFields] = useState<
    Partial<Record<EditableFieldId, boolean>>
  >({});
  const [smartValue, setSmartValue] = useState<string>("");
  const [detectedFormat, setDetectedFormat] = useState<string | null>(null);
  const [copiedFormat, setCopiedFormat] = useState<ConverterColorFormat | null>(
    null,
  );
  const [pantoneOpen, setPantoneOpen] = useState<boolean>(false);
  const copyTimerRef = useRef<number | null>(null);

  const supportsEyeDropper = Boolean(getEyeDropperCtor());

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const formattedValues = useMemo<Record<ConverterColorFormat, string>>(
    () => ({
      hex: formatColorBySpace(normalizedHex, "hex", safeAlpha),
      rgb: formatColorBySpace(normalizedHex, "rgb", safeAlpha),
      hsl: formatColorBySpace(normalizedHex, "hsl", safeAlpha),
      hsv: formatColorBySpace(normalizedHex, "hsv", safeAlpha),
      cmyk: formatColorBySpace(normalizedHex, "cmyk", safeAlpha),
      oklch: formatColorBySpace(normalizedHex, "oklch", safeAlpha),
    }),
    [normalizedHex, safeAlpha],
  );

  const matchedNamedColor = useMemo(
    () => findNamedColor(normalizedHex),
    [normalizedHex],
  );

  const wcagWhite = useMemo(
    () => evaluateWcag("#FFFFFF", normalizedHex),
    [normalizedHex],
  );
  const wcagBlack = useMemo(
    () => evaluateWcag("#000000", normalizedHex),
    [normalizedHex],
  );
  const scaleSteps = useMemo(
    () => generateTintsAndShades(normalizedHex),
    [normalizedHex],
  );

  const rgb = hexToRgb(normalizedHex);
  const previewCssColor = `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${safeAlpha})`;
  const luminance = getRelativeLuminance(normalizedHex);
  const isEdgeLight = luminance > 0.82;
  const isEdgeDark = luminance < 0.08;
  const previewInk =
    safeAlpha < 0.45 ? undefined : getReadableTextColor(normalizedHex);

  const clearOtherDrafts = (keepField?: EditableFieldId) => {
    setDrafts((prev) =>
      keepField && prev[keepField] !== undefined
        ? { [keepField]: prev[keepField] }
        : {},
    );
    setInvalidFields((prev) =>
      keepField && prev[keepField] ? { [keepField]: true } : {},
    );
  };

  const commitExternalColor = (nextHex: string, nextAlpha?: number) => {
    onChangeColor(nextHex, nextAlpha);
    setDrafts({});
    setInvalidFields({});
    setDetectedFormat(null);
  };

  const formatDetectedName = (fmt: ConverterColorFormat | "named"): string => {
    if (fmt === "named") return label("converterFormatNamed");
    return fmt.toUpperCase();
  };

  const handleFieldChange = (field: ConverterColorFormat, raw: string) => {
    setDrafts((prev) => ({ ...prev, [field]: raw }));
    const parsed = parseColorSmart(raw);
    if (parsed) {
      // Preserve existing alpha unless the pasted/edited string explicitly carries alpha
      // or specifies an alpha-capable format with non-1 alpha / 8-digit HEX / rgba / hsla.
      const hasExplicitAlpha =
        (parsed.format === "hex" &&
          (raw.trim().replace(/^#/, "").length === 4 ||
            raw.trim().replace(/^#/, "").length === 8)) ||
        /rgba\(|hsla\(|\/|,[^,]+,[^,]+,/.test(raw);
      const nextAlpha = hasExplicitAlpha ? parsed.alpha : safeAlpha;
      onChangeColor(parsed.hex, nextAlpha);
      setInvalidFields((prev) => ({ ...prev, [field]: false }));
      // Clear drafts on all OTHER fields so they immediately reflect the synced value
      setDrafts({ [field]: raw });
      setDetectedFormat(formatDetectedName(parsed.format));
    } else {
      setInvalidFields((prev) => ({ ...prev, [field]: true }));
    }
  };

  const handleFieldBlur = (field: ConverterColorFormat) => {
    if (!invalidFields[field]) {
      setDrafts((prev) => {
        if (!(field in prev)) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSmartInputChange = (raw: string) => {
    setSmartValue(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      setInvalidFields((prev) => ({ ...prev, smart: false }));
      setDetectedFormat(null);
      return;
    }
    const parsed = parseColorSmart(trimmed);
    if (parsed) {
      const hasExplicitAlpha =
        (parsed.format === "hex" &&
          (trimmed.replace(/^#/, "").length === 4 ||
            trimmed.replace(/^#/, "").length === 8)) ||
        /rgba\(|hsla\(|\/|,[^,]+,[^,]+,/.test(trimmed);
      onChangeColor(parsed.hex, hasExplicitAlpha ? parsed.alpha : safeAlpha);
      clearOtherDrafts();
      setInvalidFields((prev) => ({ ...prev, smart: false }));
      setDetectedFormat(formatDetectedName(parsed.format));
    } else {
      setInvalidFields((prev) => ({ ...prev, smart: true }));
      setDetectedFormat(null);
    }
  };

  const handleEyeDropper = async () => {
    const EyeDropperCtor = getEyeDropperCtor();
    if (!EyeDropperCtor) return;
    try {
      const dropper = new EyeDropperCtor();
      const result = await dropper.open();
      const parsed = parseColorSmart(result.sRGBHex);
      if (parsed) {
        commitExternalColor(parsed.hex, safeAlpha);
      }
    } catch {
      /* User canceled EyeDropper via Escape or browser declined; fail silently. */
    }
  };

  const handleCopyFormat = (format: ConverterColorFormat) => {
    const value = formattedValues[format];
    onCopyColor(value, format);
    setCopiedFormat(format);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedFormat((current) => (current === format ? null : current));
      copyTimerRef.current = null;
    }, 1400);
  };

  const wcagBadgeClass = (level: ReturnType<typeof evaluateWcag>["level"]) =>
    level === "Fail" ? "is-fail" : level === "AA-Large" ? "is-warn" : "is-pass";

  return (
    <section className="cp-converter" aria-label={label("tabConverter")}>
      {/* Left / Top column: live preview, quick pickers, alpha, WCAG & 9-step scale */}
      <div className="cp-converter-left">
        <div
          className={`cp-conv-preview-box${isEdgeLight ? " is-edge-light" : ""}${isEdgeDark ? " is-edge-dark" : ""}`}
          data-edge={isEdgeLight ? "light" : isEdgeDark ? "dark" : undefined}
        >
          <div
            className="cp-conv-preview-fill"
            style={{ backgroundColor: previewCssColor }}
          >
            <div
              className="cp-conv-preview-overlay"
              style={previewInk ? { color: previewInk } : undefined}
            >
              <span className="cp-conv-preview-hex cp-mono">
                {formatHex(normalizedHex, safeAlpha)}
              </span>
              <div className="cp-conv-preview-chips">
                {matchedNamedColor && (
                  <span className="cp-conv-chip cp-mono">
                    {matchedNamedColor}
                  </span>
                )}
                {alphaPercent < 100 && (
                  <span className="cp-conv-chip cp-mono">{alphaPercent}%</span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="cp-conv-quick-bar">
          <label
            className="cp-conv-tool-btn cp-conv-picker-label"
            title={label("converterPickColor")}
          >
            <input
              type="color"
              className="cp-conv-native-color"
              aria-label={label("converterPickColor")}
              value={normalizedHex}
              onChange={(e) =>
                commitExternalColor(e.target.value.toUpperCase(), safeAlpha)
              }
            />
            <span
              className="cp-conv-picker-dot"
              style={{ backgroundColor: normalizedHex }}
              aria-hidden="true"
            />
            <span>{label("converterPickColor")}</span>
          </label>

          {supportsEyeDropper && (
            <button
              type="button"
              className="cp-conv-tool-btn"
              onClick={() => void handleEyeDropper()}
              title={label("converterEyeDropperTitle")}
              aria-label={label("converterEyeDropperTitle")}
            >
              <Pipette size={14} aria-hidden="true" />
              <span>{label("converterEyeDropper")}</span>
            </button>
          )}

          <button
            type="button"
            className="cp-conv-tool-btn"
            onClick={() => commitExternalColor(generateRandomHex(), safeAlpha)}
          >
            <Shuffle size={14} aria-hidden="true" />
            <span>{label("converterRandom")}</span>
          </button>
        </div>

        <div className="cp-conv-alpha-row">
          <div className="cp-conv-alpha-head">
            <label htmlFor="cp-conv-alpha-slider" className="cp-field-label">
              {label("converterAlphaLabel")}
            </label>
            <div className="cp-conv-alpha-right">
              <span className="cp-mono cp-conv-alpha-val">{alphaPercent}%</span>
              {alphaPercent < 100 && (
                <button
                  type="button"
                  className="cp-conv-reset-alpha"
                  onClick={() => onChangeColor(normalizedHex, 1)}
                >
                  {label("converterResetAlpha")}
                </button>
              )}
            </div>
          </div>
          <input
            id="cp-conv-alpha-slider"
            type="range"
            min={0}
            max={100}
            step={1}
            value={alphaPercent}
            aria-label={label("converterAlphaLabel")}
            className="cp-conv-alpha-slider"
            style={{
              background: `linear-gradient(90deg, rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0), ${formatRgb(normalizedHex)})`,
            }}
            onChange={(e) => {
              const pct = Number(e.target.value);
              onChangeColor(normalizedHex, Math.round(pct) / 100);
            }}
          />
        </div>

        {/* WCAG Contrast Reference Badges */}
        <div className="cp-conv-block">
          <div className="cp-conv-block-head">
            <span className="cp-field-label">
              {label("converterWcagHeading")}
            </span>
          </div>
          <div className="cp-conv-wcag-grid">
            <div className="cp-conv-wcag-card">
              <span
                className="cp-conv-wcag-sample"
                style={{
                  backgroundColor: normalizedHex,
                  color: "#FFFFFF",
                }}
                aria-hidden="true"
              >
                Aa
              </span>
              <div className="cp-conv-wcag-info">
                <span className="cp-conv-wcag-label">
                  {label("converterOnWhite")}
                </span>
                <div className="cp-conv-wcag-meta">
                  <span className="cp-mono cp-conv-wcag-ratio">
                    {wcagWhite.ratio.toFixed(2)}:1
                  </span>
                  <span
                    className={`cp-wcag-badge ${wcagBadgeClass(wcagWhite.level)}`}
                  >
                    {wcagWhite.level}
                  </span>
                </div>
              </div>
            </div>

            <div className="cp-conv-wcag-card">
              <span
                className="cp-conv-wcag-sample"
                style={{
                  backgroundColor: normalizedHex,
                  color: "#000000",
                }}
                aria-hidden="true"
              >
                Aa
              </span>
              <div className="cp-conv-wcag-info">
                <span className="cp-conv-wcag-label">
                  {label("converterOnBlack")}
                </span>
                <div className="cp-conv-wcag-meta">
                  <span className="cp-mono cp-conv-wcag-ratio">
                    {wcagBlack.ratio.toFixed(2)}:1
                  </span>
                  <span
                    className={`cp-wcag-badge ${wcagBadgeClass(wcagBlack.level)}`}
                  >
                    {wcagBlack.level}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 9-Step Tints & Shades Strip */}
        <div className="cp-conv-block">
          <div className="cp-conv-block-head">
            <span className="cp-field-label">
              {label("converterScaleHeading")}
            </span>
            <span className="cp-conv-block-hint">
              {label("converterScaleHint")}
            </span>
          </div>
          <div
            className="cp-conv-scale-strip"
            role="group"
            aria-label={label("converterScaleHeading")}
          >
            {scaleSteps.map((item) => {
              const stepLum = getRelativeLuminance(item.hex);
              const stepInk = getReadableTextColor(item.hex);
              return (
                <button
                  key={item.step}
                  type="button"
                  className={`cp-conv-scale-step${item.isCurrent ? " is-current" : ""}${stepLum > 0.85 ? " is-light-edge" : ""}`}
                  style={{ backgroundColor: item.hex, color: stepInk }}
                  title={`${item.step} · ${item.hex}`}
                  aria-label={`${item.step} ${item.hex}`}
                  aria-pressed={item.isCurrent}
                  onClick={() => commitExternalColor(item.hex, safeAlpha)}
                >
                  {item.isCurrent && (
                    <span
                      className="cp-conv-scale-dot"
                      style={{ backgroundColor: stepInk }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="cp-conv-scale-num cp-mono">{item.step}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right / Main column: Smart paste bar, 6 bidirectional format rows, workflow linkage */}
      <div className="cp-converter-right">
        <div className="cp-conv-smart-box">
          <div className="cp-conv-smart-head">
            <label
              htmlFor="cp-conv-smart-input"
              className="cp-field-label cp-conv-smart-label"
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>{label("converterSmartLabel")}</span>
            </label>
            {detectedFormat && !invalidFields.smart && (
              <span className="cp-conv-detected-pill">
                {label("converterDetectedFormat", { format: detectedFormat })}
              </span>
            )}
          </div>
          <input
            id="cp-conv-smart-input"
            type="text"
            className={`cp-text-input cp-mono${invalidFields.smart ? " is-invalid" : ""}`}
            value={smartValue}
            placeholder={label("converterSmartPlaceholder")}
            onChange={(e) => handleSmartInputChange(e.target.value)}
            spellCheck={false}
            autoComplete="off"
          />
          {invalidFields.smart && (
            <span className="cp-error-text" role="alert">
              {label("converterInvalidHint")}
            </span>
          )}
        </div>

        <div className="cp-conv-formats-card">
          <div className="cp-conv-block-head">
            <span className="cp-field-label">
              {label("converterFormatsHeading")}
            </span>
          </div>

          <div className="cp-conv-rows">
            {FORMAT_META.map((row) => {
              const displayValue = drafts[row.id] ?? formattedValues[row.id];
              const isInvalid = Boolean(invalidFields[row.id]);
              const isCopied = copiedFormat === row.id;
              return (
                <div
                  key={row.id}
                  className={`cp-conv-row${isInvalid ? " is-invalid" : ""}`}
                >
                  <label
                    htmlFor={`cp-conv-field-${row.id}`}
                    className="cp-conv-row-tag cp-mono"
                  >
                    {row.tag}
                  </label>
                  <div className="cp-conv-row-input-wrap">
                    <input
                      id={`cp-conv-field-${row.id}`}
                      type="text"
                      data-format={row.id}
                      className={`cp-text-input cp-mono cp-conv-row-input${isInvalid ? " is-invalid" : ""}`}
                      value={displayValue}
                      aria-label={row.tag}
                      aria-invalid={isInvalid || undefined}
                      onChange={(e) =>
                        handleFieldChange(row.id, e.target.value)
                      }
                      onBlur={() => handleFieldBlur(row.id)}
                      spellCheck={false}
                      autoComplete="off"
                    />
                    {isInvalid && (
                      <span className="cp-error-text" role="alert">
                        {label("converterInvalidHint")}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className={`cp-conv-copy-btn${isCopied ? " is-copied" : ""}`}
                    onClick={() => handleCopyFormat(row.id)}
                    aria-label={`${label(row.copyKey)}: ${formattedValues[row.id]}`}
                    title={label(row.copyKey)}
                  >
                    {isCopied ? (
                      <Check size={14} aria-hidden="true" />
                    ) : (
                      <Copy size={14} aria-hidden="true" />
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Workflow Linkage Bar */}
        <div className="cp-conv-actions">
          <button
            type="button"
            className="cp-btn cp-btn-primary"
            onClick={() => onApplyToEditor(normalizedHex)}
          >
            <ArrowUpRight size={15} aria-hidden="true" />
            <span>{label("converterApplyToEditor")}</span>
          </button>

          {onSaveToTray && (
            <button
              type="button"
              className="cp-btn cp-btn-secondary"
              onClick={() => onSaveToTray(normalizedHex, matchedNamedColor)}
            >
              {savedInTray ? (
                <BookmarkCheck size={15} aria-hidden="true" />
              ) : (
                <BookmarkPlus size={15} aria-hidden="true" />
              )}
              <span>
                {savedInTray ? label("traySavedBtn") : label("traySaveBtn")}
              </span>
            </button>
          )}

          <button
            type="button"
            className="cp-btn cp-btn-secondary"
            onClick={() => setPantoneOpen(true)}
          >
            <CreditCard size={15} aria-hidden="true" />
            <span>{label("converterPantonePreview")}</span>
          </button>
        </div>
      </div>

      {pantoneOpen && (
        <SingleColorPantoneModal
          color={{
            hex: normalizedHex,
            enName: matchedNamedColor,
          }}
          savedInTray={savedInTray}
          onClose={() => setPantoneOpen(false)}
          onCopyColor={onCopyColor}
          onUseAsBaseColor={(targetHex) => {
            onApplyToEditor(targetHex);
          }}
          onSaveToTray={onSaveToTray}
        />
      )}
    </section>
  );
}
