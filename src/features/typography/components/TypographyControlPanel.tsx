/**
 * @file Left fixed-width independently scrollable control panel for Typography Lab.
 * Controls type scale ratio, fluid viewport bounds + simulated viewport slider,
 * zero-dependency system/CJK font stacks, and heading/body micro-tuning.
 *
 * 字体排版实验室左侧固定宽度独立滚动控制面板。
 */
import type { TypographyState } from "../../../types/typography";
import {
  FONT_STACK_OPTIONS,
  SCALE_RATIO_OPTIONS,
} from "../../../data/typographyPresets";
import { useTypographyTranslation } from "../i18n";

interface TypographyControlPanelProps {
  state: TypographyState;
  onChange: (updater: (prev: TypographyState) => TypographyState) => void;
}

const HEADING_STACKS = FONT_STACK_OPTIONS.filter(
  (opt) => opt.category === "heading" || opt.category === "body",
);
const BODY_STACKS = FONT_STACK_OPTIONS.filter((opt) => opt.category === "body");
const MONO_STACKS = FONT_STACK_OPTIONS.filter((opt) => opt.category === "mono");

const HEADING_WEIGHTS = [400, 500, 600, 700, 800];
const BODY_WEIGHTS = [300, 400, 500, 600];

export default function TypographyControlPanel({
  state,
  onChange,
}: TypographyControlPanelProps) {
  const { isZh, t } = useTypographyTranslation();

  const matchingRatioPreset = SCALE_RATIO_OPTIONS.some(
    (opt) => Math.abs(opt.value - state.scaleRatio) < 0.0005,
  )
    ? String(state.scaleRatio)
    : "custom";

  const matchHeadingStack =
    HEADING_STACKS.find((o) => o.stack === state.fonts.headingStack)?.id ??
    "custom";
  const matchBodyStack =
    BODY_STACKS.find((o) => o.stack === state.fonts.bodyStack)?.id ?? "custom";
  const matchMonoStack =
    MONO_STACKS.find((o) => o.stack === state.fonts.monoStack)?.id ?? "custom";

  return (
    <aside className="tp-controls" aria-label={t("sectionScale")}>
      <div className="tp-controls-scroll">
        {/* 1. Type Scale & Fluid clamp() */}
        <section className="tp-card">
          <h2 className="tp-card-title">{t("sectionScale")}</h2>

          <div className="tp-field">
            <div className="tp-field-head">
              <label htmlFor="tp-base-size">{t("baseSize")}</label>
              <span className="tp-field-val">{state.baseSizePx}px</span>
            </div>
            <div className="tp-range-row">
              <input
                id="tp-base-size"
                className="tp-range"
                type="range"
                min={12}
                max={22}
                step={1}
                value={state.baseSizePx}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  onChange((prev) => ({ ...prev, baseSizePx: val }));
                }}
              />
              <input
                aria-label={t("baseSize")}
                className="tp-num-input"
                type="number"
                min={12}
                max={22}
                step={1}
                value={state.baseSizePx}
                onChange={(e) => {
                  const raw = Number(e.target.value);
                  if (Number.isFinite(raw)) {
                    onChange((prev) => ({
                      ...prev,
                      baseSizePx: Math.min(22, Math.max(12, Math.round(raw))),
                    }));
                  }
                }}
              />
            </div>
          </div>

          <div className="tp-field">
            <div className="tp-field-head">
              <label htmlFor="tp-ratio-select">{t("scaleRatio")}</label>
              <span className="tp-field-val">
                {state.scaleRatio.toFixed(3)}
              </span>
            </div>
            <select
              id="tp-ratio-select"
              className="tp-select"
              value={matchingRatioPreset}
              onChange={(e) => {
                if (e.target.value === "custom") return;
                const ratio = Number(e.target.value);
                onChange((prev) => ({ ...prev, scaleRatio: ratio }));
              }}
            >
              {SCALE_RATIO_OPTIONS.map((opt) => (
                <option key={opt.value} value={String(opt.value)}>
                  {isZh ? opt.nameZh : opt.name}
                </option>
              ))}
              {matchingRatioPreset === "custom" && (
                <option value="custom">
                  {t("customRatio")} ({state.scaleRatio.toFixed(3)})
                </option>
              )}
            </select>
            <input
              aria-label={t("customRatio")}
              className="tp-range"
              type="range"
              min={1.05}
              max={1.65}
              step={0.005}
              value={state.scaleRatio}
              onChange={(e) => {
                const ratio = Number(e.target.value);
                onChange((prev) => ({ ...prev, scaleRatio: ratio }));
              }}
            />
          </div>

          {state.scaleMode === "fluid" && (
            <div className="tp-fluid-box">
              <div className="tp-fluid-box-title">{t("fluidSettings")}</div>

              <div className="tp-field">
                <div className="tp-field-head">
                  <label htmlFor="tp-sim-vw">{t("previewViewport")}</label>
                  <span className="tp-field-val">
                    {state.previewViewportPx}px
                  </span>
                </div>
                <input
                  id="tp-sim-vw"
                  className="tp-range"
                  type="range"
                  min={Math.min(320, state.fluid.minViewportPx)}
                  max={Math.max(1440, state.fluid.maxViewportPx)}
                  step={5}
                  value={state.previewViewportPx}
                  onChange={(e) => {
                    const vw = Number(e.target.value);
                    onChange((prev) => ({ ...prev, previewViewportPx: vw }));
                  }}
                />
              </div>

              <div className="tp-grid-2">
                <div className="tp-field">
                  <label className="tp-field-head" htmlFor="tp-min-vw">
                    <span>{t("minViewport")}</span>
                  </label>
                  <input
                    id="tp-min-vw"
                    className="tp-num-input"
                    style={{ width: "100%" }}
                    type="number"
                    min={280}
                    max={960}
                    step={5}
                    value={state.fluid.minViewportPx}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        onChange((prev) => ({
                          ...prev,
                          fluid: {
                            ...prev.fluid,
                            minViewportPx: Math.min(
                              prev.fluid.maxViewportPx - 40,
                              Math.max(280, Math.round(val)),
                            ),
                          },
                        }));
                      }
                    }}
                  />
                </div>
                <div className="tp-field">
                  <label className="tp-field-head" htmlFor="tp-max-vw">
                    <span>{t("maxViewport")}</span>
                  </label>
                  <input
                    id="tp-max-vw"
                    className="tp-num-input"
                    style={{ width: "100%" }}
                    type="number"
                    min={640}
                    max={2560}
                    step={10}
                    value={state.fluid.maxViewportPx}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        onChange((prev) => ({
                          ...prev,
                          fluid: {
                            ...prev.fluid,
                            maxViewportPx: Math.max(
                              prev.fluid.minViewportPx + 40,
                              Math.min(2560, Math.round(val)),
                            ),
                          },
                        }));
                      }
                    }}
                  />
                </div>
              </div>

              <div className="tp-grid-2">
                <div className="tp-field">
                  <label className="tp-field-head" htmlFor="tp-min-base">
                    <span>{t("minBaseSize")}</span>
                  </label>
                  <input
                    id="tp-min-base"
                    className="tp-num-input"
                    style={{ width: "100%" }}
                    type="number"
                    min={12}
                    max={20}
                    step={1}
                    value={state.fluid.minBaseSizePx}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        onChange((prev) => ({
                          ...prev,
                          fluid: {
                            ...prev.fluid,
                            minBaseSizePx: Math.min(
                              20,
                              Math.max(12, Math.round(val)),
                            ),
                          },
                        }));
                      }
                    }}
                  />
                </div>
                <div className="tp-field">
                  <label className="tp-field-head" htmlFor="tp-min-ratio">
                    <span>{t("minScaleRatio")}</span>
                  </label>
                  <input
                    id="tp-min-ratio"
                    className="tp-num-input"
                    style={{ width: "100%" }}
                    type="number"
                    min={1.05}
                    max={1.5}
                    step={0.01}
                    value={state.fluid.minScaleRatio}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (Number.isFinite(val)) {
                        onChange((prev) => ({
                          ...prev,
                          fluid: {
                            ...prev.fluid,
                            minScaleRatio: Math.min(1.5, Math.max(1.05, val)),
                          },
                        }));
                      }
                    }}
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 2. Font Stacks */}
        <section className="tp-card">
          <h2 className="tp-card-title">{t("sectionFonts")}</h2>

          <div className="tp-field">
            <label className="tp-field-head" htmlFor="tp-heading-font">
              <span>{t("headingFont")}</span>
            </label>
            <select
              id="tp-heading-font"
              className="tp-select"
              value={matchHeadingStack}
              onChange={(e) => {
                const found = HEADING_STACKS.find(
                  (o) => o.id === e.target.value,
                );
                if (found) {
                  onChange((prev) => ({
                    ...prev,
                    fonts: { ...prev.fonts, headingStack: found.stack },
                  }));
                }
              }}
            >
              {HEADING_STACKS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {isZh ? opt.labelZh : opt.label}
                </option>
              ))}
              {matchHeadingStack === "custom" && (
                <option value="custom">{t("customStack")}</option>
              )}
            </select>
            <input
              aria-label={t("headingFont")}
              className="tp-text-input"
              type="text"
              value={state.fonts.headingStack}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  fonts: { ...prev.fonts, headingStack: e.target.value },
                }))
              }
            />
          </div>

          <div className="tp-field">
            <label className="tp-field-head" htmlFor="tp-body-font">
              <span>{t("bodyFont")}</span>
            </label>
            <select
              id="tp-body-font"
              className="tp-select"
              value={matchBodyStack}
              onChange={(e) => {
                const found = BODY_STACKS.find((o) => o.id === e.target.value);
                if (found) {
                  onChange((prev) => ({
                    ...prev,
                    fonts: { ...prev.fonts, bodyStack: found.stack },
                  }));
                }
              }}
            >
              {BODY_STACKS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {isZh ? opt.labelZh : opt.label}
                </option>
              ))}
              {matchBodyStack === "custom" && (
                <option value="custom">{t("customStack")}</option>
              )}
            </select>
            <input
              aria-label={t("bodyFont")}
              className="tp-text-input"
              type="text"
              value={state.fonts.bodyStack}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  fonts: { ...prev.fonts, bodyStack: e.target.value },
                }))
              }
            />
          </div>

          <div className="tp-field">
            <label className="tp-field-head" htmlFor="tp-mono-font">
              <span>{t("monoFont")}</span>
            </label>
            <select
              id="tp-mono-font"
              className="tp-select"
              value={matchMonoStack}
              onChange={(e) => {
                const found = MONO_STACKS.find((o) => o.id === e.target.value);
                if (found) {
                  onChange((prev) => ({
                    ...prev,
                    fonts: { ...prev.fonts, monoStack: found.stack },
                  }));
                }
              }}
            >
              {MONO_STACKS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {isZh ? opt.labelZh : opt.label}
                </option>
              ))}
              {matchMonoStack === "custom" && (
                <option value="custom">{t("customStack")}</option>
              )}
            </select>
            <input
              aria-label={t("monoFont")}
              className="tp-text-input"
              type="text"
              value={state.fonts.monoStack}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  fonts: { ...prev.fonts, monoStack: e.target.value },
                }))
              }
            />
          </div>
        </section>

        {/* 3. Heading Tuning */}
        <section className="tp-card">
          <h2 className="tp-card-title">{t("sectionHeading")}</h2>

          <div className="tp-field">
            <div className="tp-field-head">
              <label htmlFor="tp-h-weight">{t("weight")}</label>
              <span className="tp-field-val">{state.heading.weight}</span>
            </div>
            <select
              id="tp-h-weight"
              className="tp-select"
              value={state.heading.weight}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  heading: { ...prev.heading, weight: Number(e.target.value) },
                }))
              }
            >
              {HEADING_WEIGHTS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>

          <div className="tp-field">
            <div className="tp-field-head">
              <label htmlFor="tp-h-lh">{t("lineHeight")}</label>
              <span className="tp-field-val">
                {state.heading.lineHeight.toFixed(2)}
              </span>
            </div>
            <input
              id="tp-h-lh"
              className="tp-range"
              type="range"
              min={1.05}
              max={1.5}
              step={0.01}
              value={state.heading.lineHeight}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  heading: {
                    ...prev.heading,
                    lineHeight: Number(e.target.value),
                  },
                }))
              }
            />
          </div>

          <div className="tp-field">
            <div className="tp-field-head">
              <label htmlFor="tp-h-ls">{t("letterSpacing")}</label>
              <span className="tp-field-val">
                {state.heading.letterSpacingEm.toFixed(3)}em
              </span>
            </div>
            <input
              id="tp-h-ls"
              className="tp-range"
              type="range"
              min={-0.06}
              max={0.12}
              step={0.005}
              value={state.heading.letterSpacingEm}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  heading: {
                    ...prev.heading,
                    letterSpacingEm: Number(e.target.value),
                  },
                }))
              }
            />
          </div>
        </section>

        {/* 4. Body & Reading Tuning */}
        <section className="tp-card">
          <h2 className="tp-card-title">{t("sectionBody")}</h2>

          <div className="tp-field">
            <div className="tp-field-head">
              <label htmlFor="tp-b-weight">{t("weight")}</label>
              <span className="tp-field-val">{state.body.weight}</span>
            </div>
            <select
              id="tp-b-weight"
              className="tp-select"
              value={state.body.weight}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  body: { ...prev.body, weight: Number(e.target.value) },
                }))
              }
            >
              {BODY_WEIGHTS.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>

          <div className="tp-field">
            <div className="tp-field-head">
              <label htmlFor="tp-b-lh">{t("lineHeight")}</label>
              <span className="tp-field-val">
                {state.body.lineHeight.toFixed(2)}
              </span>
            </div>
            <input
              id="tp-b-lh"
              className="tp-range"
              type="range"
              min={1.3}
              max={2.1}
              step={0.02}
              value={state.body.lineHeight}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  body: { ...prev.body, lineHeight: Number(e.target.value) },
                }))
              }
            />
          </div>

          <div className="tp-field">
            <div className="tp-field-head">
              <label htmlFor="tp-b-ls">{t("letterSpacing")}</label>
              <span className="tp-field-val">
                {state.body.letterSpacingEm.toFixed(3)}em
              </span>
            </div>
            <input
              id="tp-b-ls"
              className="tp-range"
              type="range"
              min={-0.03}
              max={0.1}
              step={0.005}
              value={state.body.letterSpacingEm}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  body: {
                    ...prev.body,
                    letterSpacingEm: Number(e.target.value),
                  },
                }))
              }
            />
          </div>

          <div className="tp-field">
            <div className="tp-field-head">
              <label htmlFor="tp-b-pgap">{t("paragraphSpacing")}</label>
              <span className="tp-field-val">
                {state.body.paragraphSpacingEm.toFixed(2)}em
              </span>
            </div>
            <input
              id="tp-b-pgap"
              className="tp-range"
              type="range"
              min={0.5}
              max={2.0}
              step={0.05}
              value={state.body.paragraphSpacingEm}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  body: {
                    ...prev.body,
                    paragraphSpacingEm: Number(e.target.value),
                  },
                }))
              }
            />
          </div>

          <div className="tp-field">
            <div className="tp-field-head">
              <label htmlFor="tp-b-measure">{t("readingMeasure")}</label>
              <span className="tp-field-val">{state.body.measureCh}ch</span>
            </div>
            <input
              id="tp-b-measure"
              className="tp-range"
              type="range"
              min={45}
              max={85}
              step={1}
              value={state.body.measureCh}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  body: { ...prev.body, measureCh: Number(e.target.value) },
                }))
              }
            />
          </div>

          <label className="tp-toggle-row">
            <span>
              {t("tabularNums")}
              <span className="tp-toggle-hint">{t("tabularNumsHint")}</span>
            </span>
            <input
              type="checkbox"
              checked={state.body.tabularNums}
              onChange={(e) =>
                onChange((prev) => ({
                  ...prev,
                  body: { ...prev.body, tabularNums: e.target.checked },
                }))
              }
            />
          </label>
        </section>
      </div>
    </aside>
  );
}
