/**
 * @file Isolated right-hand live specimen preview stage for Typography Lab.
 * All typography tokens are injected purely via local CSS custom properties (--typo-*)
 * on the stage container, guaranteeing zero style leakage to outer app chrome.
 * Reuses evaluateWcag from Color Palette for live body & muted text contrast checks.
 *
 * 右侧局部样式隔离实时预览舞台：支持字阶标尺、长文阅读、界面组件、字体对照 4 种实景，
 * 亮/暗底色切换、可编辑示例文案及复用 Color Palette 的 WCAG 实时对比度校验。
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { Moon, Palette, Pencil, RotateCcw, Sun } from "lucide-react";
import type {
  ComputedTypeLevel,
  TypographyPreviewColors,
  TypographySpecimenTab,
  TypographyState,
} from "../../../types/typography";
import { evaluateWcag, normalizeHex } from "../../color-palette/colorMath";
import { buildPreviewCssVars } from "../../../utils/typography/scaleCalculator";
import { useTypographyTranslation } from "../i18n";

interface TypographyPreviewStageProps {
  state: TypographyState;
  levels: readonly ComputedTypeLevel[];
  previewColors?: TypographyPreviewColors;
  onSelectSpecimen: (specimen: TypographySpecimenTab) => void;
  onToggleTheme: (theme: "light" | "dark") => void;
}

const SPECIMEN_TABS: readonly {
  id: TypographySpecimenTab;
  labelKey: string;
}[] = [
  { id: "scale", labelKey: "specimenScale" },
  { id: "editorial", labelKey: "specimenEditorial" },
  { id: "ui", labelKey: "specimenUi" },
  { id: "specimen", labelKey: "specimenFont" },
];

const PREVIEW_PALETTE = {
  light: {
    bg: "#FFFFFF",
    text: "#0F172A",
    muted: "#475569",
  },
  dark: {
    bg: "#0F172A",
    text: "#F8FAFC",
    muted: "#94A3B8",
  },
} as const;

const SPECIMEN_WEIGHTS = [300, 400, 500, 600, 700, 800];

export default function TypographyPreviewStage({
  state,
  levels,
  previewColors,
  onSelectSpecimen,
  onToggleTheme,
}: TypographyPreviewStageProps) {
  const { t } = useTypographyTranslation();
  const canvasRef = useRef<HTMLDivElement>(null);
  const [editable, setEditable] = useState(false);
  const [sampleSeed, setSampleSeed] = useState(0);
  const hasSpecColors = Boolean(
    previewColors &&
      (previewColors.background ||
        previewColors.text ||
        previewColors.primary),
  );
  const [useSpecColors, setUseSpecColors] = useState(hasSpecColors);

  // Reset stage scrollTop on specimen switch for clean transitions
  useEffect(() => {
    if (canvasRef.current) {
      canvasRef.current.scrollTop = 0;
    }
  }, [state.activeSpecimen]);

  const activeSpecColors = hasSpecColors && useSpecColors ? previewColors : undefined;

  const previewCssVars = useMemo(() => {
    const vars = buildPreviewCssVars(state, levels);
    if (activeSpecColors) {
      if (activeSpecColors.background) vars["--tp-bg"] = activeSpecColors.background;
      if (activeSpecColors.surface) vars["--tp-surface"] = activeSpecColors.surface;
      if (activeSpecColors.text) vars["--tp-text"] = activeSpecColors.text;
      if (activeSpecColors.muted) vars["--tp-muted"] = activeSpecColors.muted;
      if (activeSpecColors.border) vars["--tp-border"] = activeSpecColors.border;
      if (activeSpecColors.primary) vars["--tp-accent"] = activeSpecColors.primary;
    }
    return vars as CSSProperties;
  }, [state, levels, activeSpecColors]);

  const basePalette = PREVIEW_PALETTE[state.previewTheme];
  const palette = {
    bg: normalizeHex(activeSpecColors?.background ?? "") ?? basePalette.bg,
    text: normalizeHex(activeSpecColors?.text ?? "") ?? basePalette.text,
    muted: normalizeHex(activeSpecColors?.muted ?? "") ?? basePalette.muted,
  };
  const bodyWcag = useMemo(
    () => evaluateWcag(palette.text, palette.bg),
    [palette.text, palette.bg],
  );
  const mutedWcag = useMemo(
    () => evaluateWcag(palette.muted, palette.bg),
    [palette.muted, palette.bg],
  );

  const wcagClass = (level: string) =>
    level === "AAA" || level === "AA"
      ? "is-pass"
      : level === "AA-Large"
        ? "is-warn"
        : "is-fail";

  return (
    <section className="tp-stage-shell" aria-label={t("specimenAria")}>
      {/* Stage top single-row control bar */}
      <div className="tp-stage-bar">
        <div
          className="tp-segmented"
          role="tablist"
          aria-label={t("specimenAria")}
        >
          {SPECIMEN_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={state.activeSpecimen === tab.id}
              className={`tp-seg-btn${state.activeSpecimen === tab.id ? " is-active" : ""}`}
              onClick={() => onSelectSpecimen(tab.id)}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </div>

        <div className="tp-stage-meta">
          <span
            className={`tp-wcag-badge ${wcagClass(bodyWcag.level)}`}
            title={`WCAG 2.1 ${palette.text} / ${palette.bg}`}
          >
            {t("bodyContrast")}{" "}
            <strong>
              {bodyWcag.ratio}:1 {bodyWcag.level}
            </strong>
          </span>
          <span
            className={`tp-wcag-badge ${wcagClass(mutedWcag.level)}`}
            title={`WCAG 2.1 ${palette.muted} / ${palette.bg}`}
          >
            {t("mutedContrast")}{" "}
            <strong>
              {mutedWcag.ratio}:1 {mutedWcag.level}
            </strong>
          </span>

          {state.activeSpecimen === "scale" && (
            <>
              <button
                type="button"
                className={`tp-btn tp-btn--sm${editable ? " tp-btn--accent" : ""}`}
                aria-pressed={editable}
                onClick={() => setEditable((prev) => !prev)}
              >
                <Pencil size={12} aria-hidden="true" />
                {t("editableSample")}
              </button>
              {editable && (
                <button
                  type="button"
                  className="tp-btn tp-btn--sm"
                  onClick={() => setSampleSeed((s) => s + 1)}
                  title={t("resetSample")}
                >
                  <RotateCcw size={12} aria-hidden="true" />
                </button>
              )}
            </>
          )}

          <div className="tp-segmented" role="group" aria-label="Canvas theme">
            {hasSpecColors && (
              <button
                type="button"
                className={`tp-seg-btn${useSpecColors ? " is-active" : ""}`}
                aria-pressed={useSpecColors}
                onClick={() => setUseSpecColors(true)}
              >
                <Palette size={12} aria-hidden="true" />
                {t("themeSpec")}
              </button>
            )}
            <button
              type="button"
              className={`tp-seg-btn${!useSpecColors && state.previewTheme === "light" ? " is-active" : ""}`}
              aria-pressed={!useSpecColors && state.previewTheme === "light"}
              onClick={() => {
                setUseSpecColors(false);
                onToggleTheme("light");
              }}
            >
              <Sun size={12} aria-hidden="true" />
              {t("themeLight")}
            </button>
            <button
              type="button"
              className={`tp-seg-btn${!useSpecColors && state.previewTheme === "dark" ? " is-active" : ""}`}
              aria-pressed={!useSpecColors && state.previewTheme === "dark"}
              onClick={() => {
                setUseSpecColors(false);
                onToggleTheme("dark");
              }}
            >
              <Moon size={12} aria-hidden="true" />
              {t("themeDark")}
            </button>
          </div>
        </div>
      </div>

      {/* Isolated live preview canvas */}
      <div
        ref={canvasRef}
        className="tp-stage-canvas"
        data-preview-theme={state.previewTheme}
        style={previewCssVars}
      >
        {state.activeSpecimen === "scale" && (
          <div className="tp-scale-list" key={sampleSeed}>
            {levels.map((level) => {
              const sampleText =
                level.role === "heading"
                  ? t("defaultScaleHeadline")
                  : level.id === "body"
                    ? t("defaultScaleBody")
                    : t("defaultScaleCaption");
              return (
                <div className="tp-scale-row" key={level.id}>
                  <div className="tp-scale-meta">
                    <span className="tp-scale-tag">
                      <span className="tp-scale-pill">{level.label}</span>
                      <span>
                        {level.currentPx}px · {level.currentRem}rem
                      </span>
                    </span>
                    <span>
                      lh {level.lineHeight} · w{level.weight}
                      {state.scaleMode === "fluid"
                        ? ` · @${state.previewViewportPx}px`
                        : ""}
                    </span>
                  </div>
                  <div
                    className="tp-scale-sample"
                    contentEditable={editable}
                    suppressContentEditableWarning
                    style={{
                      fontFamily:
                        level.role === "heading"
                          ? "var(--typo-font-heading)"
                          : "var(--typo-font-body)",
                      fontSize: `var(--typo-size-${level.id})`,
                      lineHeight: `var(--typo-lh-${level.id})`,
                      fontWeight: level.weight,
                      letterSpacing: `${level.letterSpacingEm}em`,
                    }}
                  >
                    {sampleText}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {state.activeSpecimen === "editorial" && (
          <div className="tp-editorial-wrap">
            <article className="tp-editorial-article">
              <div className="tp-measure-ruler">
                <span>
                  ← {t("measureGuideLabel")}: {state.body.measureCh}ch →
                </span>
                <span>
                  lh {state.body.lineHeight} · gap{" "}
                  {state.body.paragraphSpacingEm}em
                </span>
              </div>
              <h1>中西文混排与呼吸感：现代数字界面的排版基石</h1>
              <p className="tp-editorial-meta">
                Design Engineering Notes · 2026-12-24 · Reading time 4 min ·
                1,280 字
              </p>
              <p>
                优秀的排版并不刻意吸引注意力，而是像透明的玻璃一样，让信息结构自然浮现。当汉字方块字形与拉丁字母（Latin
                glyphs）在同一段落中并置时，字阶比例、行高（line-height）与最佳阅读行宽（measure）共同决定了眼睛扫读的舒适度。
              </p>
              <p>
                日本語の組版でも同様に、適切な行間（1.6〜1.8）と文字幅（55ch〜70ch）を保つことで、長文の可読性が飛躍的に向上します。Modern
                CSS <code>clamp()</code> enables fluid typographic scales
                without abrupt media-query jumps across 375px–1280px viewports.
              </p>
              <blockquote className="tp-editorial-quote">
                “Typography exists to honor content. Good CJK &amp; Latin
                pairing balances optical density, vertical rhythm, and crisp
                contrast.”
              </blockquote>
              <h2>工程化落地要点 / Engineering Checklist</h2>
              <ul className="tp-editorial-list">
                <li>
                  优先使用零外链跨平台系统字体栈（PingFang SC / Noto Sans SC /
                  Microsoft YaHei），消除首屏字体闪烁（FOIT/FOUT）。
                </li>
                <li>
                  通过 <code>--font-sans</code>、<code>--font-mono</code> 与{" "}
                  <code>--text-h1</code>～<code>--text-caption</code>{" "}
                  统一驱动设计系统。
                </li>
              </ul>
              <pre className="tp-editorial-code">
                <code>{`:root {\n  --font-size-base: ${state.baseSizePx}px;\n  --line-height-base: ${state.body.lineHeight};\n  --measure-body: ${state.body.measureCh}ch;\n}`}</code>
              </pre>
            </article>
          </div>
        )}

        {state.activeSpecimen === "ui" && (
          <div className="tp-ui-specimen">
            <div className="tp-ui-banner">
              <span>
                <strong>系统提示 / Notice：</strong>当前正在实景校验高密度 SaaS
                组件排版与{" "}
                <code>
                  {state.body.tabularNums
                    ? "tabular-nums"
                    : "proportional-nums"}
                </code>{" "}
                数字对齐效果。
              </span>
              <span className="tp-ui-badge">v2.4.0</span>
            </div>

            <div className="tp-ui-kpi-grid">
              <div className="tp-ui-kpi-card">
                <span className="tp-ui-kpi-label">
                  月活用户 / Monthly Active
                </span>
                <span className="tp-ui-kpi-value">1,284,905</span>
                <span className="tp-ui-kpi-delta">+14.82% vs last 30d</span>
              </div>
              <div className="tp-ui-kpi-card">
                <span className="tp-ui-kpi-label">接口 P99 耗时 / Latency</span>
                <span className="tp-ui-kpi-value">42.18 ms</span>
                <span className="tp-ui-kpi-delta">-8.05 ms improved</span>
              </div>
              <div className="tp-ui-kpi-card">
                <span className="tp-ui-kpi-label">可用性 SLA / Uptime</span>
                <span className="tp-ui-kpi-value">99.985%</span>
                <span className="tp-ui-kpi-delta">0 incidents · 24/7</span>
              </div>
            </div>

            <div className="tp-ui-form-card">
              <div className="tp-ui-form-head">
                <span className="tp-ui-form-title">
                  发布设计令牌配置 / Publish Design Tokens
                </span>
                <div className="tp-ui-badges">
                  <span className="tp-ui-badge">WCAG {bodyWcag.level}</span>
                  <span className="tp-ui-badge">{state.baseSizePx}px Base</span>
                  <span className="tp-ui-badge">Ratio {state.scaleRatio}</span>
                </div>
              </div>
              <div className="tp-ui-form-row">
                <div className="tp-ui-input-mock">
                  <label htmlFor="tp-mock-name">规范名称 / Spec Name</label>
                  <input
                    id="tp-mock-name"
                    type="text"
                    readOnly
                    value="Web Box Core Typography v1.0"
                  />
                </div>
                <div className="tp-ui-input-mock">
                  <label htmlFor="tp-mock-scope">作用域 / Token Scope</label>
                  <input
                    id="tp-mock-scope"
                    type="text"
                    readOnly
                    value=":root (Global CSS Variables)"
                  />
                </div>
              </div>
              <div className="tp-ui-actions">
                <button type="button" className="tp-ui-btn-primary">
                  应用到组件库 / Apply
                </button>
                <button type="button" className="tp-ui-btn-secondary">
                  导出变量 / Export CSS
                </button>
              </div>
            </div>
          </div>
        )}

        {state.activeSpecimen === "specimen" && (
          <div className="tp-specimen-grid">
            <div className="tp-specimen-section">
              <div className="tp-specimen-heading">
                Weight Ramp (300 – 800) · Heading &amp; Body Stack
              </div>
              <div className="tp-weight-list">
                {SPECIMEN_WEIGHTS.map((w) => (
                  <div className="tp-weight-row" key={w}>
                    <span className="tp-weight-num">{w}</span>
                    <span
                      style={{
                        fontFamily:
                          w >= 600
                            ? "var(--typo-font-heading)"
                            : "var(--typo-font-body)",
                        fontWeight: w,
                        fontSize: "var(--typo-size-h6)",
                        lineHeight: 1.4,
                      }}
                    >
                      敏捷开发与排版美学 Ag 0123
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="tp-specimen-section">
              <div className="tp-specimen-heading">
                Numeric Figures · Tabular vs. Proportional
              </div>
              <div className="tp-num-compare">
                <div
                  className="tp-num-box"
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  <div className="tp-num-box-label">tabular-nums (Aligned)</div>
                  <div>1,111,111.00 ¥</div>
                  <div>8,888,888.88 ¥</div>
                  <div>0,492,735.19 ¥</div>
                </div>
                <div
                  className="tp-num-box"
                  style={{ fontVariantNumeric: "proportional-nums" }}
                >
                  <div className="tp-num-box-label">
                    proportional-nums (Default)
                  </div>
                  <div>1,111,111.00 ¥</div>
                  <div>8,888,888.88 ¥</div>
                  <div>0,492,735.19 ¥</div>
                </div>
              </div>
            </div>

            <div className="tp-specimen-section">
              <div className="tp-specimen-heading">
                CJK Full-Width &amp; Latin Half-Width Punctuation + Mono
                Legibility
              </div>
              <div className="tp-punct-line">
                中文全角标点：「引号」、『书名号』、（括号）、逗号，句号。顿号、冒号：分号；——破折号……省略号！
                Latin: &ldquo;Quotes&rdquo;, (parens), [brackets], {"{braces}"},
                a/b/c, 100% &amp; $24.99.
              </div>
              <div className="tp-mono-line">
                Mono: 0O o 1lI | `const clamp = (v, min, max) =&gt;
                Math.min(max, Math.max(min, v));`
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
