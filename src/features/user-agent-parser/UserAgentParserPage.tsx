/**
 * @file T-54 User-Agent Parser page component (FEAT-T-54).
 *
 * Security & architecture compliance:
 * - Pure local in-memory execution via `src/utils/userAgent/` with self-hosted versioned rules.
 * - Zero network requests, zero console logging, zero browser storage persistence,
 *   zero dynamic evaluation or raw HTML injection.
 * - Results explicitly labeled as heuristic inference with rulesVersion disclosure.
 * - Content-First layout: no large visual hero heading, single-row compact toolbar (<= 44px),
 *   roving-tabIndex radiogroups, fixed font-weight 400 controls, tabular-nums,
 *   scrollbar-gutter: stable, and right-aligned ToolHelpButton.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  Bot,
  Check,
  Copy,
  Cpu,
  Download,
  Eraser,
  Globe,
  Info,
  Layers,
  MonitorSmartphone,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import {
  UA_LIMITS,
  UA_PRESETS,
  UA_RULES_VERSION,
  buildUaExportMeta,
  formatUaSummary,
  getUtf8ByteLength,
  parseUserAgent,
  parseUserAgentBatch,
  serializeUaBatchCsv,
  type BrowserCategory,
  type ConfidenceLevel,
  type DeviceType,
} from "../../utils/userAgent/index.ts";
import {
  errorCodeToI18nKey,
  useUserAgentParserTranslation,
  warningCodeToI18nKey,
  type UserAgentParserKey,
} from "./i18n";
import "./user-agent-parser.css";

type ParserMode = "single" | "batch";
type InspectorTab = "tokens" | "json";

const PARSER_MODES: readonly ParserMode[] = ["single", "batch"];
const INSPECTOR_TABS: readonly InspectorTab[] = ["tokens", "json"];

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KiB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MiB`;
}

function handleRovingRadioKeyDown<T extends string>(
  e: KeyboardEvent<HTMLButtonElement>,
  options: readonly T[],
  current: T,
  onSelect: (next: T) => void,
) {
  const idx = options.indexOf(current);
  if (idx < 0) return;
  if (e.key === "ArrowRight" || e.key === "ArrowDown") {
    e.preventDefault();
    onSelect(options[(idx + 1) % options.length]);
  } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
    e.preventDefault();
    onSelect(options[(idx - 1 + options.length) % options.length]);
  } else if (e.key === "Home") {
    e.preventDefault();
    onSelect(options[0]);
  } else if (e.key === "End") {
    e.preventDefault();
    onSelect(options[options.length - 1]);
  }
}

function confidenceBadgeClass(level: ConfidenceLevel): string {
  if (level === "high") return "ua-badge ua-badge-success";
  if (level === "medium") return "ua-badge ua-badge-warning";
  if (level === "low") return "ua-badge ua-badge-danger";
  return "ua-badge ua-badge-neutral";
}

export default function UserAgentParserPage() {
  const { resolvedTheme } = useTheme();
  const copy = useCatalogTranslation();
  const { isZh, t } = useUserAgentParserTranslation();

  const [mode, setMode] = useState<ParserMode>("single");
  const [singleInput, setSingleInput] = useState<string>("");
  const [batchInput, setBatchInput] = useState<string>("");
  const [selectedPreset, setSelectedPreset] = useState<string>("");
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>("tokens");
  const [copiedTarget, setCopiedTarget] = useState<"summary" | "json" | null>(
    null,
  );

  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copiedTimerRef.current !== null) {
        window.clearTimeout(copiedTimerRef.current);
      }
    };
  }, []);

  const singleBytes = useMemo(
    () => getUtf8ByteLength(singleInput),
    [singleInput],
  );
  const batchBytes = useMemo(() => getUtf8ByteLength(batchInput), [batchInput]);
  const batchLineCount = useMemo(() => {
    if (!batchInput.trim()) return 0;
    return batchInput
      .split(/\r\n|\n|\r/)
      .filter((line) => line.trim().length > 0).length;
  }, [batchInput]);

  const singleOutcome = useMemo(() => {
    if (!singleInput.trim()) return null;
    return parseUserAgent({ source: singleInput });
  }, [singleInput]);

  const batchOutcome = useMemo(() => {
    if (!batchInput.trim()) return null;
    return parseUserAgentBatch(batchInput);
  }, [batchInput]);

  const singleResult = singleOutcome?.ok ? singleOutcome.result : null;
  const singleError =
    singleOutcome && !singleOutcome.ok ? singleOutcome.error : null;

  const batchResult = batchOutcome?.ok ? batchOutcome.result : null;
  const batchError =
    batchOutcome && !batchOutcome.ok ? batchOutcome.error : null;

  const formattedJson = useMemo(() => {
    if (mode === "single" && singleResult) {
      return JSON.stringify(singleResult, null, 2);
    }
    if (mode === "batch" && batchResult) {
      return JSON.stringify(batchResult, null, 2);
    }
    return "";
  }, [mode, singleResult, batchResult]);

  const markCopied = useCallback((target: "summary" | "json") => {
    setCopiedTarget(target);
    if (copiedTimerRef.current !== null) {
      window.clearTimeout(copiedTimerRef.current);
    }
    copiedTimerRef.current = window.setTimeout(() => {
      setCopiedTarget(null);
    }, 1800);
  }, []);

  const handleUseMyUa = useCallback(() => {
    const ua =
      typeof navigator !== "undefined" && typeof navigator.userAgent === "string"
        ? navigator.userAgent
        : "";
    if (!ua) {
      toast.error(t("toastNoNavigatorUa"));
      return;
    }
    setMode("single");
    setSingleInput(ua);
    setSelectedPreset("");
    toast.success(t("toastLoadedMyUa"));
  }, [t]);

  const handleSelectPreset = useCallback(
    (presetId: string) => {
      setSelectedPreset(presetId);
      if (!presetId) return;
      const preset = UA_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setMode("single");
      setSingleInput(preset.ua);
      toast.success(
        t("toastLoadedPreset", {
          name: isZh ? preset.labelZh : preset.labelEn,
        }),
      );
    },
    [isZh, t],
  );

  const handleLoadBatchSample = useCallback(() => {
    const sample = UA_PRESETS.map((p) => p.ua).join("\n");
    setMode("batch");
    setBatchInput(sample);
    toast.success(t("toastLoadedBatchSample"));
  }, [t]);

  const handleClear = useCallback(() => {
    if (mode === "single") {
      setSingleInput("");
      setSelectedPreset("");
    } else {
      setBatchInput("");
    }
    setCopiedTarget(null);
    toast.info(t("toastCleared"));
  }, [mode, t]);

  const handleCopySummary = useCallback(async () => {
    if (!singleResult) return;
    try {
      await copyTextToClipboard(formatUaSummary(singleResult));
      markCopied("summary");
      toast.success(t("toastCopiedSummary"));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [singleResult, markCopied, t]);

  const handleCopyJson = useCallback(async () => {
    if (!formattedJson) return;
    try {
      await copyTextToClipboard(formattedJson);
      markCopied("json");
      toast.success(t("toastCopiedJson"));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [formattedJson, markCopied, t]);

  const handleExport = useCallback(
    (format: "json" | "csv") => {
      let content = "";
      if (format === "json") {
        content = formattedJson;
      } else if (format === "csv" && batchResult) {
        content = serializeUaBatchCsv(batchResult);
      }
      if (!content) return;

      let objectUrl: string | null = null;
      try {
        const meta = buildUaExportMeta(format);
        const blob = new Blob([content], { type: meta.mimeType });
        objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = objectUrl;
        anchor.download = meta.filename;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        toast.success(t("toastExported", { filename: meta.filename }));
      } catch {
        toast.error(t("toastExportFailed"));
      } finally {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
        }
      }
    },
    [formattedJson, batchResult, t],
  );

  const handleInspectBatchLine = useCallback((rawUa: string) => {
    setSingleInput(rawUa);
    setSelectedPreset("");
    setMode("single");
  }, []);

  const confidenceLabel = (level: ConfidenceLevel): string => {
    if (level === "high") return t("confidenceHigh");
    if (level === "medium") return t("confidenceMedium");
    if (level === "low") return t("confidenceLow");
    return t("confidenceNone");
  };

  const browserCategoryLabel = (cat: BrowserCategory): string =>
    t(`cat.${cat}` as UserAgentParserKey);

  const deviceTypeLabel = (type: DeviceType): string =>
    t(`dev.${type}` as UserAgentParserKey);

  const desktopPresets = useMemo(
    () => UA_PRESETS.filter((p) => p.category === "desktop"),
    [],
  );
  const mobilePresets = useMemo(
    () => UA_PRESETS.filter((p) => p.category === "mobile"),
    [],
  );
  const botPresets = useMemo(
    () => UA_PRESETS.filter((p) => p.category === "bot"),
    [],
  );
  const cliPresets = useMemo(
    () => UA_PRESETS.filter((p) => p.category === "cli"),
    [],
  );

  const activeError = mode === "single" ? singleError : batchError;
  const hasOutput =
    (mode === "single" && Boolean(singleResult)) ||
    (mode === "batch" && Boolean(batchResult));

  return (
    <ToolPageLayout
      title={copy.tool("user-agent-parser", "name")}
      description={copy.tool("user-agent-parser", "description")}
      className="ua-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme}
        toastOptions={{ duration: 2400 }}
      />

      <div className="ua-shell">
        {/* Single-row compact toolbar (<= 44px) */}
        <div className="ua-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="ua-toolbar-group">
            <div
              className="ua-segmented"
              role="radiogroup"
              aria-label={t("modeGroupAria")}
            >
              {PARSER_MODES.map((m) => (
                <button
                  key={m}
                  type="button"
                  role="radio"
                  className="ua-seg-btn"
                  aria-checked={mode === m}
                  tabIndex={mode === m ? 0 : -1}
                  onClick={() => setMode(m)}
                  onKeyDown={(e) =>
                    handleRovingRadioKeyDown(e, PARSER_MODES, mode, setMode)
                  }
                >
                  {m === "single" ? t("modeSingle") : t("modeBatch")}
                </button>
              ))}
            </div>

            <span className="ua-divider" aria-hidden="true" />

            {mode === "single" ? (
              <>
                <button
                  type="button"
                  className="ua-btn ua-btn-primary"
                  onClick={handleUseMyUa}
                  title={t("actionUseMyUaTitle")}
                >
                  <Sparkles size={14} aria-hidden="true" />
                  <span>{t("actionUseMyUa")}</span>
                </button>

                <select
                  className="ua-select"
                  value={selectedPreset}
                  onChange={(e) => handleSelectPreset(e.target.value)}
                  aria-label={t("presetAria")}
                >
                  <option value="">{t("presetPlaceholder")}</option>
                  <optgroup label={t("presetGroupDesktop")}>
                    {desktopPresets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {isZh ? p.labelZh : p.labelEn}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={t("presetGroupMobile")}>
                    {mobilePresets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {isZh ? p.labelZh : p.labelEn}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={t("presetGroupBot")}>
                    {botPresets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {isZh ? p.labelZh : p.labelEn}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label={t("presetGroupCli")}>
                    {cliPresets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {isZh ? p.labelZh : p.labelEn}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </>
            ) : (
              <button
                type="button"
                className="ua-btn ua-btn-primary"
                onClick={handleLoadBatchSample}
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>{t("actionLoadBatchSample")}</span>
              </button>
            )}
          </div>

          <div className="ua-toolbar-group">
            {mode === "single" && (
              <button
                type="button"
                className="ua-btn"
                onClick={handleCopySummary}
                disabled={!singleResult}
              >
                {copiedTarget === "summary" ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Copy size={14} aria-hidden="true" />
                )}
                <span>
                  {copiedTarget === "summary"
                    ? t("actionCopied")
                    : t("actionCopySummary")}
                </span>
              </button>
            )}

            <button
              type="button"
              className="ua-btn"
              onClick={handleCopyJson}
              disabled={!hasOutput}
            >
              {copiedTarget === "json" ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              <span>
                {copiedTarget === "json"
                  ? t("actionCopied")
                  : t("actionCopyJson")}
              </span>
            </button>

            <button
              type="button"
              className="ua-btn"
              onClick={() => handleExport("json")}
              disabled={!hasOutput}
            >
              <Download size={14} aria-hidden="true" />
              <span>{t("actionExportJson")}</span>
            </button>

            {mode === "batch" && (
              <button
                type="button"
                className="ua-btn"
                onClick={() => handleExport("csv")}
                disabled={!batchResult}
              >
                <Download size={14} aria-hidden="true" />
                <span>{t("actionExportCsv")}</span>
              </button>
            )}

            <button
              type="button"
              className="ua-btn"
              onClick={handleClear}
              disabled={mode === "single" ? !singleInput : !batchInput}
            >
              <Eraser size={14} aria-hidden="true" />
              <span>{t("actionClear")}</span>
            </button>

            <span className="ua-divider" aria-hidden="true" />

            <ToolHelpButton toolId="user-agent-parser" />
          </div>
        </div>

        {/* Input panel */}
        <section className="ua-input-card">
          <div className="ua-card-header">
            <label
              htmlFor={mode === "single" ? "ua-single-input" : "ua-batch-input"}
              className="ua-card-title"
            >
              {mode === "single"
                ? t("inputLabelSingle")
                : t("inputLabelBatch", { max: UA_LIMITS.MAX_BATCH_LINES })}
            </label>
            <div className="ua-toolbar-group">
              {mode === "batch" && (
                <span className="ua-meta-pill ua-tabular">
                  {t("lineUsage", {
                    count: batchLineCount,
                    limit: UA_LIMITS.MAX_BATCH_LINES,
                  })}
                </span>
              )}
              <span className="ua-meta-pill ua-tabular">
                {t("byteUsage", {
                  bytes: formatByteSize(
                    mode === "single" ? singleBytes : batchBytes,
                  ),
                  limit: formatByteSize(
                    mode === "single"
                      ? UA_LIMITS.MAX_SINGLE_INPUT_BYTES
                      : UA_LIMITS.MAX_BATCH_INPUT_BYTES,
                  ),
                })}
              </span>
            </div>
          </div>

          {mode === "single" ? (
            <textarea
              id="ua-single-input"
              className="ua-textarea"
              value={singleInput}
              onChange={(e) => {
                setSingleInput(e.target.value);
                setSelectedPreset("");
              }}
              placeholder={t("inputPlaceholderSingle")}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
            />
          ) : (
            <textarea
              id="ua-batch-input"
              className="ua-textarea ua-textarea-batch"
              value={batchInput}
              onChange={(e) => setBatchInput(e.target.value)}
              placeholder={t("inputPlaceholderBatch")}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
            />
          )}
        </section>

        {/* Safe error banner (never echoes raw input) */}
        {activeError && (
          <div className="ua-error-banner" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>
              [{activeError.contractCode}]{" "}
              {t(errorCodeToI18nKey(activeError.code), {
                limit: activeError.limit,
              })}
            </span>
          </div>
        )}

        {/* Single UA Mode Output */}
        {mode === "single" && !singleResult && !singleError && (
          <div className="ua-empty">
            <div className="ua-empty-title">{t("emptyTitle")}</div>
            <div className="ua-empty-hint">{t("emptyHint")}</div>
          </div>
        )}

        {mode === "single" && singleResult && (
          <>
            {/* Status, Confidence & Rules Version bar */}
            <div className="ua-status-bar">
              <div className="ua-status-left">
                <span className={confidenceBadgeClass(singleResult.confidence.level)}>
                  <span>{t("confidenceLabel")}:</span>
                  <span className="ua-tabular">
                    {confidenceLabel(singleResult.confidence.level)} (
                    {singleResult.confidence.score}/100)
                  </span>
                </span>

                {singleResult.bot.isBot && (
                  <span className="ua-badge ua-badge-warning">
                    <Bot size={12} aria-hidden="true" />
                    <span>{singleResult.bot.name}</span>
                  </span>
                )}

                {singleResult.clientHints.isFrozenUa && (
                  <span className="ua-badge ua-badge-warning">
                    <span>{t("valueFrozenYes")}</span>
                  </span>
                )}
              </div>

              <div className="ua-status-right">
                <span className="ua-badge ua-badge-neutral">
                  {t("inferenceBadge")}
                </span>
                <span className="ua-badge ua-badge-neutral ua-mono">
                  {t("rulesVersionLabel")}: {singleResult.rulesVersion}
                </span>
              </div>
            </div>

            {/* 6 Anatomy Cards */}
            <div className="ua-grid">
              {/* Browser */}
              <article className="ua-info-card">
                <div className="ua-info-card-head">
                  <span className="ua-info-card-title">
                    <Globe size={14} aria-hidden="true" />
                    <span>{t("cardBrowser")}</span>
                  </span>
                  <span className="ua-badge ua-badge-neutral">
                    {browserCategoryLabel(singleResult.browser.category)}
                  </span>
                </div>
                <div
                  className={`ua-info-primary ${
                    singleResult.browser.name === "unknown" ? "is-unknown" : ""
                  }`}
                >
                  {singleResult.browser.name}
                </div>
                <dl className="ua-kv-list ua-tabular">
                  <dt>{t("fieldVersion")}</dt>
                  <dd
                    className={`ua-mono ${
                      singleResult.browser.version === "unknown"
                        ? "is-unknown"
                        : ""
                    }`}
                  >
                    {singleResult.browser.version}
                  </dd>
                  <dt>{t("fieldMajor")}</dt>
                  <dd
                    className={`ua-mono ${
                      singleResult.browser.major === "unknown"
                        ? "is-unknown"
                        : ""
                    }`}
                  >
                    {singleResult.browser.major}
                  </dd>
                </dl>
              </article>

              {/* Rendering Engine */}
              <article className="ua-info-card">
                <div className="ua-info-card-head">
                  <span className="ua-info-card-title">
                    <Layers size={14} aria-hidden="true" />
                    <span>{t("cardEngine")}</span>
                  </span>
                </div>
                <div
                  className={`ua-info-primary ${
                    singleResult.engine.name === "unknown" ? "is-unknown" : ""
                  }`}
                >
                  {singleResult.engine.name}
                </div>
                <dl className="ua-kv-list ua-tabular">
                  <dt>{t("fieldVersion")}</dt>
                  <dd
                    className={`ua-mono ${
                      singleResult.engine.version === "unknown"
                        ? "is-unknown"
                        : ""
                    }`}
                  >
                    {singleResult.engine.version}
                  </dd>
                </dl>
              </article>

              {/* Operating System */}
              <article className="ua-info-card">
                <div className="ua-info-card-head">
                  <span className="ua-info-card-title">
                    <MonitorSmartphone size={14} aria-hidden="true" />
                    <span>{t("cardOs")}</span>
                  </span>
                </div>
                <div
                  className={`ua-info-primary ${
                    singleResult.os.name === "unknown" ? "is-unknown" : ""
                  }`}
                >
                  {singleResult.os.name}
                </div>
                <dl className="ua-kv-list ua-tabular">
                  <dt>{t("fieldVersion")}</dt>
                  <dd
                    className={`ua-mono ${
                      singleResult.os.version === "unknown" ? "is-unknown" : ""
                    }`}
                  >
                    {singleResult.os.version}
                  </dd>
                  <dt>{t("fieldPlatform")}</dt>
                  <dd
                    className={
                      singleResult.os.platform === "unknown" ? "is-unknown" : ""
                    }
                  >
                    {singleResult.os.platform}
                  </dd>
                </dl>
              </article>

              {/* Device */}
              <article className="ua-info-card">
                <div className="ua-info-card-head">
                  <span className="ua-info-card-title">
                    <Smartphone size={14} aria-hidden="true" />
                    <span>{t("cardDevice")}</span>
                  </span>
                  <span className="ua-badge ua-badge-neutral">
                    {deviceTypeLabel(singleResult.device.type)}
                  </span>
                </div>
                <div
                  className={`ua-info-primary ${
                    singleResult.device.model === "unknown" ? "is-unknown" : ""
                  }`}
                >
                  {singleResult.device.model}
                </div>
                <dl className="ua-kv-list">
                  <dt>{t("fieldVendor")}</dt>
                  <dd
                    className={
                      singleResult.device.vendor === "unknown"
                        ? "is-unknown"
                        : ""
                    }
                  >
                    {singleResult.device.vendor}
                  </dd>
                  <dt>{t("fieldType")}</dt>
                  <dd
                    className={
                      singleResult.device.type === "unknown" ? "is-unknown" : ""
                    }
                  >
                    {singleResult.device.type}
                  </dd>
                </dl>
              </article>

              {/* CPU & Hints */}
              <article className="ua-info-card">
                <div className="ua-info-card-head">
                  <span className="ua-info-card-title">
                    <Cpu size={14} aria-hidden="true" />
                    <span>{t("cardCpu")}</span>
                  </span>
                </div>
                <div
                  className={`ua-info-primary ua-mono ${
                    singleResult.cpu.architecture === "unknown"
                      ? "is-unknown"
                      : ""
                  }`}
                >
                  {singleResult.cpu.architecture}
                </div>
                <dl className="ua-kv-list">
                  <dt>{t("fieldFrozenUa")}</dt>
                  <dd>
                    {singleResult.clientHints.isFrozenUa
                      ? t("valueFrozenYes")
                      : t("valueFrozenNo")}
                  </dd>
                </dl>
              </article>

              {/* Bot / Automation */}
              <article className="ua-info-card">
                <div className="ua-info-card-head">
                  <span className="ua-info-card-title">
                    <Bot size={14} aria-hidden="true" />
                    <span>{t("cardBot")}</span>
                  </span>
                </div>
                <div
                  className={`ua-info-primary ${
                    !singleResult.bot.isBot ? "is-unknown" : ""
                  }`}
                >
                  {singleResult.bot.isBot
                    ? singleResult.bot.name
                    : t("valueNo")}
                </div>
                <dl className="ua-kv-list">
                  <dt>{t("fieldIsBot")}</dt>
                  <dd>
                    {singleResult.bot.isBot ? t("valueYes") : t("valueNo")}
                  </dd>
                  <dt>{t("fieldBotCategory")}</dt>
                  <dd
                    className={
                      singleResult.bot.category === "none" ? "is-unknown" : ""
                    }
                  >
                    {singleResult.bot.category}
                  </dd>
                </dl>
              </article>
            </div>

            {/* Warnings & Inference Caveats */}
            {singleResult.warnings.length > 0 && (
              <section className="ua-warnings-panel">
                <div className="ua-card-title">{t("warningsTitle")}</div>
                <ul className="ua-warnings-list">
                  {singleResult.warnings.map((code) => (
                    <li key={code} className="ua-warning-item">
                      <Info size={14} aria-hidden="true" />
                      <span>{t(warningCodeToI18nKey(code))}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Lower Inspector: Token Anatomy & Structured JSON */}
            <section className="ua-inspector">
              <div className="ua-card-header">
                <div
                  className="ua-segmented"
                  role="radiogroup"
                  aria-label="Inspector view"
                >
                  {INSPECTOR_TABS.map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      role="radio"
                      className="ua-seg-btn"
                      aria-checked={inspectorTab === tab}
                      tabIndex={inspectorTab === tab ? 0 : -1}
                      onClick={() => setInspectorTab(tab)}
                      onKeyDown={(e) =>
                        handleRovingRadioKeyDown(
                          e,
                          INSPECTOR_TABS,
                          inspectorTab,
                          setInspectorTab,
                        )
                      }
                    >
                      {tab === "tokens"
                        ? t("tabTokens", { count: singleResult.tokens.length })
                        : t("tabJson")}
                    </button>
                  ))}
                </div>
              </div>

              {inspectorTab === "tokens" ? (
                <div className="ua-token-list">
                  {singleResult.tokens.map((tok, index) => (
                    <div
                      key={`${tok.product}-${tok.version}-${index}`}
                      className="ua-token-chip"
                    >
                      <div className="ua-token-head ua-mono">
                        <span className="ua-token-product">{tok.product}</span>
                        {tok.version ? (
                          <span className="ua-token-version">
                            /{tok.version}
                          </span>
                        ) : (
                          <span className="ua-token-comment">
                            ({t("tokenNoVersion")})
                          </span>
                        )}
                      </div>
                      {tok.comment && (
                        <div className="ua-token-comment ua-mono">
                          ({tok.comment})
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <pre className="ua-json-pre">{formattedJson}</pre>
              )}
            </section>
          </>
        )}

        {/* Batch Log Mode Output */}
        {mode === "batch" && !batchResult && !batchError && (
          <div className="ua-empty">
            <div className="ua-empty-title">{t("emptyBatchTitle")}</div>
            <div className="ua-empty-hint">{t("emptyBatchHint")}</div>
          </div>
        )}

        {mode === "batch" && batchResult && (
          <>
            <div className="ua-batch-kpis ua-tabular">
              <div className="ua-kpi-chip">
                <span className="ua-kpi-label">{t("batchTotal")}</span>
                <span className="ua-kpi-value">
                  {batchResult.summary.totalLines}
                </span>
              </div>
              <div className="ua-kpi-chip">
                <span className="ua-kpi-label">{t("batchParsed")}</span>
                <span className="ua-kpi-value">
                  {batchResult.summary.parsedCount}
                </span>
              </div>
              <div className="ua-kpi-chip">
                <span className="ua-kpi-label">{t("batchBots")}</span>
                <span className="ua-kpi-value">
                  {batchResult.summary.botCount}
                </span>
              </div>
              <div className="ua-kpi-chip">
                <span className="ua-kpi-label">{t("batchFrozen")}</span>
                <span className="ua-kpi-value">
                  {batchResult.summary.frozenCount}
                </span>
              </div>
              {batchResult.summary.errorCount > 0 && (
                <div className="ua-kpi-chip">
                  <span className="ua-kpi-label">{t("batchErrors")}</span>
                  <span className="ua-kpi-value">
                    {batchResult.summary.errorCount}
                  </span>
                </div>
              )}
              <span className="ua-badge ua-badge-neutral ua-mono">
                {t("rulesVersionLabel")}: {batchResult.rulesVersion}
              </span>
            </div>

            <div className="ua-table-wrap">
              <table className="ua-table ua-tabular">
                <thead>
                  <tr>
                    <th>{t("colLine")}</th>
                    <th>{t("colBrowser")}</th>
                    <th>{t("colOs")}</th>
                    <th>{t("colDevice")}</th>
                    <th>{t("colConfidence")}</th>
                    <th>{t("colRaw")}</th>
                    <th>{t("colAction")}</th>
                  </tr>
                </thead>
                <tbody>
                  {batchResult.items.map((item) => (
                    <tr key={item.lineNumber}>
                      <td className="ua-mono">{item.lineNumber}</td>
                      {item.ok && item.result ? (
                        <>
                          <td>
                            {item.result.browser.name}
                            {item.result.browser.major !== "unknown"
                              ? ` ${item.result.browser.major}`
                              : ""}
                          </td>
                          <td>
                            {item.result.os.name}
                            {item.result.os.version !== "unknown"
                              ? ` ${item.result.os.version}`
                              : ""}
                          </td>
                          <td>
                            {deviceTypeLabel(item.result.device.type)}
                            {item.result.device.model !== "unknown"
                              ? ` · ${item.result.device.model}`
                              : ""}
                          </td>
                          <td>
                            <span
                              className={confidenceBadgeClass(
                                item.result.confidence.level,
                              )}
                            >
                              {confidenceLabel(item.result.confidence.level)} (
                              {item.result.confidence.score})
                            </span>
                          </td>
                          <td className="ua-table-raw" title={item.raw}>
                            {item.raw}
                          </td>
                          <td>
                            <button
                              type="button"
                              className="ua-btn"
                              onClick={() => handleInspectBatchLine(item.raw)}
                            >
                              {t("actionInspect")}
                            </button>
                          </td>
                        </>
                      ) : (
                        <>
                          <td colSpan={4}>
                            <span className="ua-badge ua-badge-danger">
                              {item.error?.contractCode ?? "ERR"} ·{" "}
                              {item.error
                                ? t(errorCodeToI18nKey(item.error.code), {
                                    limit: item.error.limit,
                                  })
                                : "Error"}
                            </span>
                          </td>
                          <td className="ua-table-raw" title={item.raw}>
                            {item.raw}
                          </td>
                          <td />
                        </>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Local privacy & inference footer */}
        <div className="ua-footer-notice">
          <ShieldCheck size={14} aria-hidden="true" />
          <span>
            {t("localNotice")} · {UA_RULES_VERSION}
          </span>
        </div>
      </div>
    </ToolPageLayout>
  );
}
