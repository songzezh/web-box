/**
 * @file Right-column isolated preview & code generation stage for Design.md Generator.
 * Provides 3 views with zero host-theme pollution:
 * 1. Scoped Live UI Preview (inline `--dm-*` custom properties strictly scoped to the preview frame)
 * 2. Design Token Specimen & WCAG 2.1 Contrast Audit
 * 3. Fixed-height Generated Source Code (DESIGN.md EN/中文, `:root` CSS Variables, JSON)
 *
 * Design.md 生成工具右栏隔离预览与源码生成区：
 * 1. 隔离式实时 UI 渲染（仅内联 `--dm-*` 局部作用域变量，绝不污染宿主明暗主题）
 * 2. 设计令牌标本与 WCAG 2.1 对比度审计
 * 3. 固定高度零抖动生成源码区（支持中/英文 DESIGN.md、`:root` CSS Variables 与 JSON）
 */
import { type CSSProperties, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Code2,
  Copy,
  Download,
  Eye,
  Monitor,
  Palette,
  ShieldCheck,
  ShieldAlert,
  Smartphone,
  Sparkles,
} from "lucide-react";
import type {
  DesignMdExportLocale,
  DesignSystemSpec,
} from "../../../types/designMd";
import {
  designSystemSpecToCssVariables,
  designSystemSpecToScopedStyle,
  evaluateSpecContrast,
  resolveOnColorInk,
  serializeCopyForAi,
  serializeDesignSpecToDtcgJson,
  serializeDesignSpecToJson,
  serializeDesignSpecToMarkdown,
  serializeDesignSpecToTailwindV4,
} from "../../../utils/designMd";
import { useDesignMdTranslation } from "../i18n";

export type PreviewStageTab = "preview" | "tokens" | "code";
type CodeFormat =
  | "markdown"
  | "css"
  | "tailwind"
  | "dtcg"
  | "json"
  | "original";

export interface DesignSpecPreviewStageProps {
  spec: DesignSystemSpec;
  activeTab: PreviewStageTab;
  exportLocale: DesignMdExportLocale;
  onSelectTab: (tab: PreviewStageTab) => void;
  onSelectExportLocale: (locale: DesignMdExportLocale) => void;
  onCopyText: (text: string, labelKey?: string) => void;
  onDownloadText: (text: string, fileName: string, mime: string) => void;
}

export default function DesignSpecPreviewStage({
  spec,
  activeTab,
  exportLocale,
  onSelectTab,
  onSelectExportLocale,
  onCopyText,
  onDownloadText,
}: DesignSpecPreviewStageProps) {
  const { zh, label } = useDesignMdTranslation();
  const [codeFormat, setCodeFormat] = useState<CodeFormat>("markdown");
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [copiedCode, setCopiedCode] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const effectiveCodeFormat: CodeFormat =
    codeFormat === "original" && !spec.legacyRawContent
      ? "markdown"
      : codeFormat;

  const scopedStyle = useMemo(
    () => designSystemSpecToScopedStyle(spec) as CSSProperties,
    [spec],
  );
  const contrastChecks = useMemo(() => evaluateSpecContrast(spec), [spec]);

  const generatedCode = useMemo(() => {
    switch (effectiveCodeFormat) {
      case "css":
        return designSystemSpecToCssVariables(spec);
      case "tailwind":
        return serializeDesignSpecToTailwindV4(spec);
      case "dtcg":
        return serializeDesignSpecToDtcgJson(spec);
      case "json":
        return serializeDesignSpecToJson(spec);
      case "original":
        return spec.legacyRawContent ?? "";
      case "markdown":
      default:
        return serializeDesignSpecToMarkdown(spec, exportLocale);
    }
  }, [spec, effectiveCodeFormat, exportLocale]);

  const downloadMeta = useMemo(() => {
    const slug =
      spec.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "design-system";
    if (effectiveCodeFormat === "css") {
      return { fileName: `${slug}-tokens.css`, mime: "text/css;charset=utf-8" };
    }
    if (effectiveCodeFormat === "tailwind") {
      return {
        fileName: `${slug}-theme.css`,
        mime: "text/css;charset=utf-8",
      };
    }
    if (effectiveCodeFormat === "dtcg") {
      return {
        fileName: `${slug}.tokens.json`,
        mime: "application/json;charset=utf-8",
      };
    }
    if (effectiveCodeFormat === "json") {
      return {
        fileName: `${slug}.design-spec.json`,
        mime: "application/json;charset=utf-8",
      };
    }
    if (effectiveCodeFormat === "original") {
      return {
        fileName: `${slug}-original.md`,
        mime: "text/markdown;charset=utf-8",
      };
    }
    return { fileName: "DESIGN.md", mime: "text/markdown;charset=utf-8" };
  }, [spec.name, effectiveCodeFormat]);

  const handleCopyCode = () => {
    onCopyText(generatedCode);
    setCopiedCode(true);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedCode(false);
      copyTimerRef.current = null;
    }, 1600);
  };

  const handleCopyForAi = () => {
    onCopyText(serializeCopyForAi(spec, exportLocale));
  };

  const displayName = zh ? spec.nameZh || spec.name : spec.name;
  const displayPositioning = zh
    ? spec.positioningZh || spec.positioning
    : spec.positioning;

  return (
    <section className="dm-stage-panel" aria-label={label("previewStageAria")}>
      {/* Stage header */}
      <div className="dm-stage-header">
        <div
          className="dm-segmented"
          role="tablist"
          aria-label={label("stageTabsAria")}
        >
          <button
            type="button"
            role="tab"
            className={`dm-seg-btn${activeTab === "preview" ? " is-active" : ""}`}
            aria-selected={activeTab === "preview"}
            onClick={() => onSelectTab("preview")}
          >
            <Eye size={13} aria-hidden="true" />
            {label("tab.preview")}
          </button>
          <button
            type="button"
            role="tab"
            className={`dm-seg-btn${activeTab === "tokens" ? " is-active" : ""}`}
            aria-selected={activeTab === "tokens"}
            onClick={() => onSelectTab("tokens")}
          >
            <Palette size={13} aria-hidden="true" />
            {label("tab.tokens")}
          </button>
          <button
            type="button"
            role="tab"
            className={`dm-seg-btn${activeTab === "code" ? " is-active" : ""}`}
            aria-selected={activeTab === "code"}
            onClick={() => onSelectTab("code")}
          >
            <Code2 size={13} aria-hidden="true" />
            {label("tab.code")}
          </button>
        </div>

        <div className="dm-stage-meta">
          {activeTab === "preview" && (
            <div
              className="dm-segmented"
              role="group"
              aria-label={label("viewportAria")}
            >
              <button
                type="button"
                className={`dm-seg-btn${viewport === "desktop" ? " is-active" : ""}`}
                aria-pressed={viewport === "desktop"}
                onClick={() => setViewport("desktop")}
                title={label("viewportDesktop")}
              >
                <Monitor size={12} aria-hidden="true" />
                {label("viewportDesktop")}
              </button>
              <button
                type="button"
                className={`dm-seg-btn${viewport === "mobile" ? " is-active" : ""}`}
                aria-pressed={viewport === "mobile"}
                onClick={() => setViewport("mobile")}
                title={label("viewportMobile")}
              >
                <Smartphone size={12} aria-hidden="true" />
                375px
              </button>
            </div>
          )}
          <span className="dm-mode-pill">
            {spec.colorMode === "dark"
              ? label("mode.dark")
              : label("mode.light")}
          </span>
          <span className="dm-mode-pill dm-mono">
            {spec.typography.baseSizePx}px · {spec.layout.radiusMd}
          </span>
        </div>
      </div>

      {/* View 1: Scoped Live UI Preview */}
      {activeTab === "preview" && (
        <div className="dm-stage-scroll">
          <div
            className={`dm-scoped-canvas${viewport === "mobile" ? " is-mobile-viewport" : ""}`}
            style={scopedStyle}
            data-spec-scheme={spec.colorMode}
          >
            {/* Simulated Navigation Bar */}
            <header className="dm-live-nav">
              <div className="dm-live-brand">
                <span className="dm-live-logo-dot" aria-hidden="true" />
                <strong>{displayName}</strong>
              </div>
              <nav
                className="dm-live-nav-links"
                aria-label="Sample preview navigation"
              >
                <span className="is-current">{label("live.navOverview")}</span>
                <span>{label("live.navTokens")}</span>
                <span>{label("live.navComponents")}</span>
              </nav>
              <button
                type="button"
                className="dm-live-btn dm-live-btn--primary"
              >
                {label("live.primaryCta")}
              </button>
            </header>

            {/* CJK & Latin Editorial / Content Card */}
            <article className="dm-live-card dm-live-hero-card">
              <div className="dm-live-kicker">
                <span>{label(`category.${spec.category}`)}</span>
                <code className="dm-live-code-chip">
                  --spacing-unit: {spec.layout.spacingUnitPx}px
                </code>
              </div>
              <h2 className="dm-live-heading">
                {zh
                  ? `${displayName} · 设计系统实时渲染样板`
                  : `${displayName} · Live Design System Specimen`}
              </h2>
              <p className="dm-live-body">{displayPositioning}</p>
              <p className="dm-live-body dm-live-body--muted">
                {zh
                  ? "中英混排测试：Design Tokens 驱动所有色彩、字阶（14px–32px）、圆角与阴影，确保 WCAG AA 可读性与视觉层次稳定。"
                  : "CJK & Latin Mix: 中日英混排与 2026-12-25 等宽数字对齐验证，确保所有组件严格遵循 Design.md 语义变量与可读对比度。"}
              </p>
            </article>

            {/* Metric Cards Row */}
            <div className="dm-live-metrics">
              <div className="dm-live-card dm-live-metric-card">
                <span className="dm-live-metric-label">
                  {label("live.metricContrast")}
                </span>
                <strong className="dm-live-metric-val">
                  {contrastChecks[0]?.ratio.toFixed(2)}:1
                </strong>
                <span className="dm-live-metric-sub">
                  WCAG {contrastChecks[0]?.level ?? "AA"}
                </span>
              </div>
              <div className="dm-live-card dm-live-metric-card">
                <span className="dm-live-metric-label">
                  {label("live.metricType")}
                </span>
                <strong className="dm-live-metric-val">
                  {spec.typography.baseSizePx}px / {spec.typography.lineHeight}
                </strong>
                <span className="dm-live-metric-sub">
                  {spec.typography.cjkCategory.toUpperCase()} ·{" "}
                  {spec.typography.letterSpacing}
                </span>
              </div>
              <div className="dm-live-card dm-live-metric-card">
                <span className="dm-live-metric-label">
                  {label("live.metricGrid")}
                </span>
                <strong className="dm-live-metric-val">
                  {spec.layout.spacingUnitPx}px · {spec.layout.maxWidthPx}px
                </strong>
                <span className="dm-live-metric-sub">
                  {label(`density.${spec.layout.density}`)}
                </span>
              </div>
            </div>

            {/* Interactive Controls & Form Card */}
            <div className="dm-live-card dm-live-controls-card">
              <div className="dm-live-form-row">
                <label className="dm-live-field">
                  <span>{label("live.inputLabel")}</span>
                  <input
                    type="text"
                    readOnly
                    value={
                      zh
                        ? "输入示例：Design.md 语义化表单控件"
                        : "Sample input: tokenized form field"
                    }
                  />
                </label>
                <div className="dm-live-btn-group">
                  <button
                    type="button"
                    className="dm-live-btn dm-live-btn--primary"
                  >
                    {label("live.btnPrimary")}
                  </button>
                  <button
                    type="button"
                    className="dm-live-btn dm-live-btn--secondary"
                  >
                    {label("live.btnSecondary")}
                  </button>
                  <button
                    type="button"
                    className="dm-live-btn dm-live-btn--danger"
                  >
                    {label("live.btnDanger")}
                  </button>
                </div>
              </div>
            </div>

            {/* Guardrail Strip (Do's & Don'ts) */}
            <div className="dm-live-guardrails">
              <div className="dm-live-guardrail-box">
                <strong>DO</strong>
                <p>{spec.dos[0] ?? "Follow semantic design tokens."}</p>
              </div>
              <div className="dm-live-guardrail-box dm-live-guardrail-box--dont">
                <strong>DON&apos;T</strong>
                <p>{spec.donts[0] ?? "Avoid un-tokenized ad-hoc styles."}</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View 2: Design Token Specimen & WCAG Contrast Audit */}
      {activeTab === "tokens" && (
        <div className="dm-stage-scroll dm-specimen-stack">
          <div className="dm-specimen-card">
            <h3 className="dm-specimen-title">{label("specimen.palette")}</h3>
            <div className="dm-swatch-grid">
              {spec.colors.map((c, idx) => {
                const ink = resolveOnColorInk(c.hex);
                return (
                  <div key={`${c.role}-${idx}`} className="dm-swatch-item">
                    <div
                      className="dm-swatch-chip"
                      style={{ backgroundColor: c.hex, color: ink }}
                    >
                      <span className="dm-mono">{c.hex}</span>
                    </div>
                    <div className="dm-swatch-info">
                      <strong>{zh ? c.nameZh || c.name : c.name}</strong>
                      <code className="dm-mono">--color-{c.role}</code>
                      <span>{zh ? c.usageZh || c.usage : c.usage}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="dm-specimen-card">
            <h3 className="dm-specimen-title">{label("specimen.wcag")}</h3>
            <div className="dm-wcag-list">
              {contrastChecks.map((item) => {
                const pass = item.level === "AAA" || item.level === "AA";
                return (
                  <div key={item.id} className="dm-wcag-row">
                    <div className="dm-wcag-pair">
                      <span
                        className="dm-wcag-sample"
                        style={{
                          backgroundColor: item.backgroundHex,
                          color: item.foregroundHex,
                        }}
                      >
                        Aa
                      </span>
                      <div>
                        <div className="dm-wcag-label">
                          {zh ? item.labelZh : item.label}
                        </div>
                        <div className="dm-wcag-hex dm-mono">
                          {item.foregroundHex} / {item.backgroundHex}
                        </div>
                      </div>
                    </div>
                    <div className="dm-wcag-score">
                      <span className="dm-mono">{item.ratio.toFixed(2)}:1</span>
                      <span
                        className={`dm-wcag-badge${pass ? " is-pass" : " is-warn"}`}
                      >
                        {pass ? (
                          <ShieldCheck size={12} aria-hidden="true" />
                        ) : (
                          <ShieldAlert size={12} aria-hidden="true" />
                        )}
                        {item.level}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="dm-specimen-card">
            <h3 className="dm-specimen-title">{label("specimen.shape")}</h3>
            <div className="dm-shape-grid">
              <div className="dm-shape-box">
                <div
                  className="dm-shape-demo"
                  style={{ borderRadius: spec.layout.radiusSm }}
                >
                  sm
                </div>
                <code className="dm-mono">{spec.layout.radiusSm}</code>
              </div>
              <div className="dm-shape-box">
                <div
                  className="dm-shape-demo"
                  style={{ borderRadius: spec.layout.radiusMd }}
                >
                  md
                </div>
                <code className="dm-mono">{spec.layout.radiusMd}</code>
              </div>
              <div className="dm-shape-box">
                <div
                  className="dm-shape-demo"
                  style={{ borderRadius: spec.layout.radiusLg }}
                >
                  lg
                </div>
                <code className="dm-mono">{spec.layout.radiusLg}</code>
              </div>
              <div className="dm-shape-box">
                <div
                  className="dm-shape-demo"
                  style={{
                    borderRadius: spec.layout.radiusMd,
                    boxShadow: spec.layout.shadowMd,
                  }}
                >
                  elev
                </div>
                <code className="dm-mono">shadow-md</code>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View 3: Fixed-Height Generated Code */}
      {activeTab === "code" && (
        <div className="dm-code-panel">
          <div className="dm-code-bar">
            <div
              className="dm-segmented"
              role="tablist"
              aria-label={label("codeFormatAria")}
            >
              {(["markdown", "css", "tailwind", "dtcg", "json"] as const).map(
                (fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    role="tab"
                    className={`dm-seg-btn${effectiveCodeFormat === fmt ? " is-active" : ""}`}
                    aria-selected={effectiveCodeFormat === fmt}
                    onClick={() => setCodeFormat(fmt)}
                  >
                    {label(`format.${fmt}`)}
                  </button>
                ),
              )}
              {spec.legacyRawContent && (
                <button
                  type="button"
                  role="tab"
                  className={`dm-seg-btn${effectiveCodeFormat === "original" ? " is-active" : ""}`}
                  aria-selected={effectiveCodeFormat === "original"}
                  onClick={() => setCodeFormat("original")}
                >
                  {label("format.original")}
                </button>
              )}
            </div>

            <div className="dm-code-actions">
              {effectiveCodeFormat === "markdown" && (
                <div
                  className="dm-segmented"
                  role="group"
                  aria-label={label("exportLocaleAria")}
                >
                  <button
                    type="button"
                    className={`dm-seg-btn${exportLocale === "en" ? " is-active" : ""}`}
                    aria-pressed={exportLocale === "en"}
                    onClick={() => onSelectExportLocale("en")}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    className={`dm-seg-btn${exportLocale === "zh" ? " is-active" : ""}`}
                    aria-pressed={exportLocale === "zh"}
                    onClick={() => onSelectExportLocale("zh")}
                  >
                    中文
                  </button>
                </div>
              )}

              <button
                type="button"
                className="dm-btn dm-btn--sm"
                onClick={handleCopyCode}
              >
                {copiedCode ? (
                  <Check size={13} aria-hidden="true" />
                ) : (
                  <Copy size={13} aria-hidden="true" />
                )}
                {label(copiedCode ? "copied" : "copy")}
              </button>

              <button
                type="button"
                className="dm-btn dm-btn--accent dm-btn--sm"
                onClick={handleCopyForAi}
              >
                <Sparkles size={13} aria-hidden="true" />
                {label("copyForAi")}
              </button>

              <button
                type="button"
                className="dm-btn dm-btn--sm"
                onClick={() =>
                  onDownloadText(
                    generatedCode,
                    downloadMeta.fileName,
                    downloadMeta.mime,
                  )
                }
              >
                <Download size={13} aria-hidden="true" />
                {label("download")}
              </button>
            </div>
          </div>

          <pre className="dm-code-box" tabIndex={0}>
            <code>{generatedCode}</code>
          </pre>
        </div>
      )}
    </section>
  );
}
