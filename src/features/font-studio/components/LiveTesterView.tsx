/**
 * @file Live Tester & Waterfall view for Font Studio.
 * Applies the runtime FontFace family, font-variation-settings, and
 * font-feature-settings in real time across editable copy and a multi-size waterfall.
 *
 * 实时文本测试台与字号瀑布流视图。
 */
import { useState, type CSSProperties } from "react";
import { AlignCenter, AlignLeft, AlignRight } from "lucide-react";
import type { FontDocument } from "../../../types/fontStudio";
import { useFontStudioTranslation } from "../i18n";

interface LiveTesterViewProps {
  doc: FontDocument;
  previewTheme: "light" | "dark";
  fontVariationSettings?: string;
  fontFeatureSettings?: string;
}

const WATERFALL_SIZES = [12, 14, 16, 20, 24, 32, 40, 48] as const;

export default function LiveTesterView({
  doc,
  previewTheme,
  fontVariationSettings,
  fontFeatureSettings,
}: LiveTesterViewProps) {
  const { t } = useFontStudioTranslation();
  const [fontSize, setFontSize] = useState(36);
  const [lineHeight, setLineHeight] = useState(1.4);
  const [letterSpacingEm, setLetterSpacingEm] = useState(0);
  const [textAlign, setTextAlign] = useState<"left" | "center" | "right">(
    "left",
  );
  const [sampleText, setSampleText] = useState(() => t("defaultSampleMixed"));
  const [showWaterfall, setShowWaterfall] = useState(true);

  const fontStyle: CSSProperties = {
    fontFamily: `"${doc.runtimeFamilyName}", system-ui, sans-serif`,
    fontVariationSettings: fontVariationSettings || undefined,
    fontFeatureSettings: fontFeatureSettings || undefined,
    letterSpacing: `${letterSpacingEm}em`,
  };

  const waterfallLine =
    sampleText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .find(Boolean) || t("defaultSampleMixed");

  return (
    <div className="fs-stage-body">
      {/* Compact Tester Controls */}
      <div className="fs-tester-controls">
        <label className="fs-inline-control">
          <span>{t("fontSize")}</span>
          <input
            type="range"
            min={12}
            max={120}
            step={1}
            value={fontSize}
            onChange={(e) => setFontSize(Number(e.target.value))}
          />
          <span className="fs-mono">{fontSize}px</span>
        </label>

        <label className="fs-inline-control">
          <span>{t("lineHeight")}</span>
          <input
            type="range"
            min={1}
            max={2.4}
            step={0.05}
            value={lineHeight}
            onChange={(e) => setLineHeight(Number(e.target.value))}
          />
          <span className="fs-mono">{lineHeight.toFixed(2)}</span>
        </label>

        <label className="fs-inline-control">
          <span>{t("letterSpacing")}</span>
          <input
            type="range"
            min={-0.1}
            max={0.3}
            step={0.005}
            value={letterSpacingEm}
            onChange={(e) => setLetterSpacingEm(Number(e.target.value))}
          />
          <span className="fs-mono">{letterSpacingEm.toFixed(3)}em</span>
        </label>

        <div className="fs-segmented" role="group" aria-label="Text alignment">
          <button
            type="button"
            className={`fs-seg-btn${textAlign === "left" ? " is-active" : ""}`}
            aria-label={t("alignLeft")}
            aria-pressed={textAlign === "left"}
            onClick={() => setTextAlign("left")}
          >
            <AlignLeft size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`fs-seg-btn${textAlign === "center" ? " is-active" : ""}`}
            aria-label={t("alignCenter")}
            aria-pressed={textAlign === "center"}
            onClick={() => setTextAlign("center")}
          >
            <AlignCenter size={13} aria-hidden="true" />
          </button>
          <button
            type="button"
            className={`fs-seg-btn${textAlign === "right" ? " is-active" : ""}`}
            aria-label={t("alignRight")}
            aria-pressed={textAlign === "right"}
            onClick={() => setTextAlign("right")}
          >
            <AlignRight size={13} aria-hidden="true" />
          </button>
        </div>

        <div className="fs-preset-pills">
          <button
            type="button"
            className="fs-btn fs-btn--sm"
            onClick={() => setSampleText(t("defaultSampleMixed"))}
          >
            {t("presetMixed")}
          </button>
          <button
            type="button"
            className="fs-btn fs-btn--sm"
            onClick={() => setSampleText(t("defaultSampleZh"))}
          >
            {t("presetZh")}
          </button>
          <button
            type="button"
            className="fs-btn fs-btn--sm"
            onClick={() => setSampleText(t("defaultSampleEn"))}
          >
            {t("presetEn")}
          </button>
          <button
            type="button"
            className="fs-btn fs-btn--sm"
            onClick={() => setSampleText(t("defaultSampleNums"))}
          >
            {t("presetNums")}
          </button>
        </div>
      </div>

      {/* Scrollable Preview Area */}
      <div
        className="fs-stage-scroll fs-preview-theme"
        data-preview-theme={previewTheme}
      >
        <textarea
          className="fs-tester-textarea"
          aria-label={t("tabTester")}
          placeholder={t("samplePlaceholder")}
          value={sampleText}
          onChange={(e) => setSampleText(e.target.value)}
          style={{
            ...fontStyle,
            fontSize: `${fontSize}px`,
            lineHeight,
            textAlign,
          }}
        />

        <div className="fs-waterfall-section">
          <div className="fs-waterfall-header">
            <span>{t("waterfallTitle")} (12px – 48px)</span>
            <button
              type="button"
              className="fs-btn fs-btn--sm"
              onClick={() => setShowWaterfall((prev) => !prev)}
            >
              {showWaterfall
                ? t("waterfallToggleHide")
                : t("waterfallToggleShow")}
            </button>
          </div>

          {showWaterfall && (
            <div className="fs-waterfall-list">
              {WATERFALL_SIZES.map((size) => (
                <div key={size} className="fs-waterfall-row">
                  <span className="fs-waterfall-size">{size}px</span>
                  <div
                    className="fs-waterfall-text"
                    style={{
                      ...fontStyle,
                      fontSize: `${size}px`,
                      lineHeight: 1.35,
                    }}
                  >
                    {waterfallLine}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
