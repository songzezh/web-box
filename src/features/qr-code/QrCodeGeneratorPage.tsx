/**
 * @file T-15 Local QR Code Generator page component (FEAT-T-15).
 *
 * Security & architecture compliance:
 * - Pure local in-memory execution via `src/utils/qrCode/` (ISO/IEC 18004 zero-dependency encoder).
 * - Zero network requests, zero debug logging of inputs/outputs/Wi-Fi passwords,
 *   zero browser storage persistence.
 * - Content-First layout: no oversized visual title, single-row compact toolbar (<= 44px),
 *   fixed-geometry preview stage (Zero Layout Shift), tabular-nums, scrollbar-gutter: stable,
 *   dark-mode safe light preview mat, and right-aligned ToolHelpButton.
 */

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  Code2,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileCode2,
  Image as ImageIcon,
  QrCode,
  RotateCcw,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import {
  copyBlobImageToClipboard,
  downloadBlob,
  isClipboardImageSupported,
} from "../../utils/browser/fileExport";
import {
  QR_ECC_LEVELS,
  QR_LIMITS,
  QR_SIZE_PRESETS,
  buildWifiPayload,
  containsNonAsciiBytes,
  encodeUtf8NoBom,
  exportQrPngBlob,
  generateQrCode,
  getMaxPayloadBytes,
  validateStrictHexColor,
  type QrContentMode,
  type QrErrorCorrectionLevel,
  type QrGenerationResult,
  type QrSizePreset,
  type WifiEncryption,
} from "../../utils/qrCode/index.ts";
import { errorCodeToI18nKey, useQrCodeTranslation } from "./i18n";
import { QR_TEXT_SAMPLE, QR_WIFI_SAMPLE } from "./sample";
import "./qr-code.css";

const EMPTY_WIFI = {
  ssid: "",
  encryption: "WPA" as WifiEncryption,
  password: "",
  hidden: false,
};

export default function QrCodeGeneratorPage() {
  const copy = useCatalogTranslation();
  const { t } = useQrCodeTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory session state; initial state is clean/empty (no auto-loaded sample).
  const [mode, setMode] = useState<QrContentMode>("text");
  const [textInput, setTextInput] = useState("");
  const [wifiSsid, setWifiSsid] = useState(EMPTY_WIFI.ssid);
  const [wifiEncryption, setWifiEncryption] = useState<WifiEncryption>(
    EMPTY_WIFI.encryption,
  );
  const [wifiPassword, setWifiPassword] = useState(EMPTY_WIFI.password);
  const [wifiHidden, setWifiHidden] = useState(EMPTY_WIFI.hidden);
  const [showPassword, setShowPassword] = useState(false);

  const [ecc, setEcc] = useState<QrErrorCorrectionLevel>(QR_LIMITS.defaultEcc);
  const [size, setSize] = useState<QrSizePreset>(QR_LIMITS.defaultSize);
  const [margin, setMargin] = useState<number>(QR_LIMITS.defaultMargin);
  const [foreground, setForeground] = useState<string>(
    QR_LIMITS.defaultForeground,
  );
  const [background, setBackground] = useState<string>(
    QR_LIMITS.defaultBackground,
  );

  const [result, setResult] = useState<QrGenerationResult | null>(null);
  const [copiedAction, setCopiedAction] = useState<"png" | "svg" | null>(null);

  const taskIdRef = useRef(0);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Derive active payload & live UTF-8 byte count
  const activePayloadState = useMemo(() => {
    if (mode === "text") {
      if (textInput.length === 0) {
        return { kind: "empty" as const, payload: "", bytes: 0, nonAscii: false };
      }
      const bytes = encodeUtf8NoBom(textInput);
      return {
        kind: "ready" as const,
        payload: textInput,
        bytes: bytes.byteLength,
        nonAscii: containsNonAsciiBytes(bytes),
      };
    }

    if (wifiSsid.length === 0) {
      return {
        kind: "empty" as const,
        payload: "",
        bytes: 0,
        nonAscii: false,
      };
    }

    const built = buildWifiPayload({
      ssid: wifiSsid,
      encryption: wifiEncryption,
      password: wifiPassword,
      hidden: wifiHidden,
    });
    if (!built.ok) {
      return {
        kind: "error" as const,
        code: built.code,
        payload: "",
        bytes: 0,
        nonAscii: false,
      };
    }
    const bytes = encodeUtf8NoBom(built.payload);
    return {
      kind: "ready" as const,
      payload: built.payload,
      bytes: bytes.byteLength,
      nonAscii: containsNonAsciiBytes(bytes),
    };
  }, [mode, textInput, wifiEncryption, wifiHidden, wifiPassword, wifiSsid]);

  const maxBytesForEcc = useMemo(
    () => getMaxPayloadBytes(ecc, activePayloadState.nonAscii),
    [activePayloadState.nonAscii, ecc],
  );

  const fgValid = validateStrictHexColor(foreground) !== null;
  const bgValid = validateStrictHexColor(background) !== null;

  // Anti-race async generation with monotonic taskId
  useEffect(() => {
    const currentTaskId = ++taskIdRef.current;

    if (activePayloadState.kind === "empty") {
      const timerId = setTimeout(() => {
        if (taskIdRef.current !== currentTaskId) return;
        setResult(null);
      }, 0);
      return () => clearTimeout(timerId);
    }

    if (activePayloadState.kind === "error") {
      const errCode = activePayloadState.code;
      const timerId = setTimeout(() => {
        if (taskIdRef.current !== currentTaskId) return;
        setResult({ ok: false, error: { code: errCode, field: "content" } });
      }, 0);
      return () => clearTimeout(timerId);
    }

    const timerId = setTimeout(() => {
      if (taskIdRef.current !== currentTaskId) return;
      const outcome = generateQrCode({
        content: activePayloadState.payload,
        ecc,
        size,
        margin,
        foreground,
        background,
      });
      if (taskIdRef.current !== currentTaskId) return;
      setResult(outcome);
    }, 16);

    return () => clearTimeout(timerId);
  }, [activePayloadState, background, ecc, foreground, margin, size]);

  // Derive SVG Blob Object URL cleanly and revoke on replacement/unmount
  const previewUrl = useMemo(() => {
    if (!result || !result.ok) return null;
    if (
      typeof URL !== "undefined" &&
      typeof URL.createObjectURL === "function"
    ) {
      const blob = new Blob([result.svg], {
        type: "image/svg+xml;charset=utf-8",
      });
      return URL.createObjectURL(blob);
    }
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.svg)}`;
  }, [result]);

  useEffect(() => {
    if (!previewUrl || !previewUrl.startsWith("blob:")) return;
    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  // Cleanup copy timer on unmount
  useEffect(() => {
    return () => {
      if (copyTimerRef.current) {
        clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const validResult = result && result.ok ? result : null;
  const errorResult = result && !result.ok ? result.error : null;

  const isPristine =
    textInput === "" &&
    wifiSsid === "" &&
    wifiEncryption === "WPA" &&
    wifiPassword === "" &&
    !wifiHidden &&
    !showPassword &&
    ecc === QR_LIMITS.defaultEcc &&
    size === QR_LIMITS.defaultSize &&
    margin === QR_LIMITS.defaultMargin &&
    foreground === QR_LIMITS.defaultForeground &&
    background === QR_LIMITS.defaultBackground &&
    result === null;

  const isDefaultColors =
    foreground.toUpperCase() === QR_LIMITS.defaultForeground &&
    background.toUpperCase() === QR_LIMITS.defaultBackground;

  const handleLoadSample = useCallback(() => {
    if (mode === "wifi") {
      setWifiSsid(QR_WIFI_SAMPLE.ssid);
      setWifiEncryption(QR_WIFI_SAMPLE.encryption);
      setWifiPassword(QR_WIFI_SAMPLE.password);
      setWifiHidden(QR_WIFI_SAMPLE.hidden);
    } else {
      setTextInput(QR_TEXT_SAMPLE);
    }
    toast.info(t("toastSampleLoaded"));
  }, [mode, t]);

  const handleClear = useCallback(() => {
    taskIdRef.current++;
    setTextInput("");
    setWifiSsid(EMPTY_WIFI.ssid);
    setWifiEncryption(EMPTY_WIFI.encryption);
    setWifiPassword(EMPTY_WIFI.password);
    setWifiHidden(EMPTY_WIFI.hidden);
    setShowPassword(false);
    setEcc(QR_LIMITS.defaultEcc);
    setSize(QR_LIMITS.defaultSize);
    setMargin(QR_LIMITS.defaultMargin);
    setForeground(QR_LIMITS.defaultForeground);
    setBackground(QR_LIMITS.defaultBackground);
    setResult(null);
    setCopiedAction(null);
    toast.info(t("toastCleared"));
  }, [t]);

  const handleResetColors = useCallback(() => {
    setForeground(QR_LIMITS.defaultForeground);
    setBackground(QR_LIMITS.defaultBackground);
  }, []);

  const flashCopied = useCallback((kind: "png" | "svg") => {
    setCopiedAction(kind);
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    copyTimerRef.current = setTimeout(() => setCopiedAction(null), 1600);
  }, []);

  const handleDownloadSvg = useCallback(() => {
    if (!validResult) return;
    try {
      const blob = new Blob([validResult.svg], {
        type: "image/svg+xml;charset=utf-8",
      });
      downloadBlob(blob, "qrcode.svg");
      toast.success(t("toastSvgDownloaded"));
    } catch {
      toast.error(t("toastExportFailed"));
    }
  }, [t, validResult]);

  const handleDownloadPng = useCallback(async () => {
    if (!validResult || !validResult.canExportPng) return;
    try {
      const blob = await exportQrPngBlob(validResult.matrix, {
        size: validResult.size,
        margin: validResult.margin,
        foreground: validResult.foreground,
        background: validResult.background,
      });
      if (!blob) {
        toast.error(t("toastExportFailed"));
        return;
      }
      downloadBlob(blob, "qrcode.png");
      toast.success(t("toastPngDownloaded"));
    } catch {
      toast.error(t("toastExportFailed"));
    }
  }, [t, validResult]);

  const handleCopySvg = useCallback(async () => {
    if (!validResult) return;
    const ok = await copyTextToClipboard(validResult.svg);
    if (ok) {
      flashCopied("svg");
      toast.success(t("toastSvgCopied"));
    } else {
      toast.error(t("toastCopyFailed"));
    }
  }, [flashCopied, t, validResult]);

  const handleCopyPng = useCallback(async () => {
    if (!validResult || !validResult.canExportPng) return;
    if (!isClipboardImageSupported()) {
      toast.info(t("toastCopyImageUnsupported"));
      return;
    }
    try {
      const blob = await exportQrPngBlob(validResult.matrix, {
        size: validResult.size,
        margin: validResult.margin,
        foreground: validResult.foreground,
        background: validResult.background,
      });
      if (!blob) {
        toast.error(t("toastExportFailed"));
        return;
      }
      const ok = await copyBlobImageToClipboard(blob);
      if (ok) {
        flashCopied("png");
        toast.success(t("toastPngCopied"));
      } else {
        toast.error(t("toastCopyFailed"));
      }
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [flashCopied, t, validResult]);

  const errorMessage = useMemo(() => {
    if (!errorResult) return null;
    const key = errorCodeToI18nKey(errorResult.code);
    return t(key, {
      bytes: errorResult.byteLength ?? 0,
      maxBytes: errorResult.maxBytes ?? maxBytesForEcc,
      ecc: errorResult.ecc ?? ecc,
    });
  }, [ecc, errorResult, maxBytesForEcc, t]);

  const capacityRatio =
    maxBytesForEcc > 0 ? activePayloadState.bytes / maxBytesForEcc : 0;
  const capacityClass =
    activePayloadState.bytes > maxBytesForEcc
      ? " is-error"
      : capacityRatio >= 0.85
        ? " is-warn"
        : "";

  const eccTitleMap: Record<QrErrorCorrectionLevel, string> = {
    L: t("eccTitleL"),
    M: t("eccTitleM"),
    Q: t("eccTitleQ"),
    H: t("eccTitleH"),
  };

  return (
    <ToolPageLayout
      title={copy.tool("qr-code", "name")}
      description={copy.tool("qr-code", "description")}
      className="qr-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="qr-shell">
        {/* Single-row compact toolbar (<= 44px desktop) */}
        <div className="qr-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="qr-toolbar-group">
            {/* Content mode switch */}
            <div
              className="qr-segmented"
              role="tablist"
              aria-label={t("toolLabel")}
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "text"}
                className={`qr-segmented-btn${mode === "text" ? " is-active" : ""}`}
                onClick={() => setMode("text")}
                data-testid="qr-mode-text"
              >
                <QrCode size={13} aria-hidden="true" />
                {t("modeText")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "wifi"}
                className={`qr-segmented-btn${mode === "wifi" ? " is-active" : ""}`}
                onClick={() => setMode("wifi")}
                data-testid="qr-mode-wifi"
              >
                <Wifi size={13} aria-hidden="true" />
                {t("modeWifi")}
              </button>
            </div>

            <span className="qr-toolbar-divider" aria-hidden="true" />

            {/* ECC level switch */}
            <span className="qr-toolbar-label">{t("labelEcc")}</span>
            <div
              className="qr-segmented"
              role="group"
              aria-label={t("labelEcc")}
            >
              {QR_ECC_LEVELS.map((level) => (
                <button
                  key={level}
                  type="button"
                  className={`qr-segmented-btn${ecc === level ? " is-active" : ""}`}
                  onClick={() => setEcc(level)}
                  title={eccTitleMap[level]}
                  aria-pressed={ecc === level}
                  data-testid={`qr-ecc-${level}`}
                >
                  {level}
                </button>
              ))}
            </div>

            <span className="qr-toolbar-divider" aria-hidden="true" />

            {/* Export size selector */}
            <label className="qr-toolbar-label" htmlFor="qr-size-select">
              {t("labelSize")}
            </label>
            <select
              id="qr-size-select"
              className="qr-select"
              value={size}
              onChange={(e) => setSize(Number(e.target.value) as QrSizePreset)}
              data-testid="qr-size-select"
            >
              {QR_SIZE_PRESETS.map((preset) => (
                <option key={preset} value={preset}>
                  {preset} px
                </option>
              ))}
            </select>
          </div>

          <div className="qr-toolbar-group">
            <button
              type="button"
              className="qr-btn"
              onClick={handleLoadSample}
              data-testid="qr-btn-sample"
            >
              <FileCode2 size={14} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>
            <button
              type="button"
              className="qr-btn"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="qr-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>
            <ToolHelpButton toolId="qr-code" />
          </div>
        </div>

        {/* Main 2-column workspace */}
        <div className="qr-workspace">
          {/* LEFT PANE: Input & style controls */}
          <section
            className="qr-pane"
            aria-label={
              mode === "wifi" ? t("inputWifiTitle") : t("inputTextTitle")
            }
          >
            <div className="qr-pane-header">
              <span className="qr-pane-title">
                {mode === "wifi" ? t("inputWifiTitle") : t("inputTextTitle")}
              </span>
              <span className="qr-pill qr-pill--info">
                <ShieldCheck size={12} aria-hidden="true" />
                {t("wifiPrivacyBadge")}
              </span>
            </div>

            {mode === "text" ? (
              <textarea
                className="qr-editor"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder={t("inputTextPlaceholder")}
                spellCheck={false}
                autoComplete="off"
                aria-label={t("inputTextTitle")}
                data-testid="qr-text-input"
              />
            ) : (
              <div className="qr-wifi-form">
                <div className="qr-field">
                  <label className="qr-field-label" htmlFor="qr-wifi-ssid">
                    {t("wifiSsidLabel")}
                  </label>
                  <input
                    id="qr-wifi-ssid"
                    type="text"
                    className="qr-input"
                    value={wifiSsid}
                    onChange={(e) => setWifiSsid(e.target.value)}
                    placeholder={t("wifiSsidPlaceholder")}
                    autoComplete="off"
                    spellCheck={false}
                    data-testid="qr-wifi-ssid"
                  />
                </div>

                <div className="qr-field">
                  <span className="qr-field-label">
                    {t("wifiEncryptionLabel")}
                  </span>
                  <div
                    className="qr-segmented"
                    role="group"
                    aria-label={t("wifiEncryptionLabel")}
                  >
                    {(
                      [
                        { id: "WPA", label: t("wifiEncWpa") },
                        { id: "WEP", label: t("wifiEncWep") },
                        { id: "nopass", label: t("wifiEncNone") },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        className={`qr-segmented-btn${wifiEncryption === opt.id ? " is-active" : ""}`}
                        onClick={() => setWifiEncryption(opt.id)}
                        aria-pressed={wifiEncryption === opt.id}
                        data-testid={`qr-wifi-enc-${opt.id}`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="qr-field">
                  <label className="qr-field-label" htmlFor="qr-wifi-password">
                    {t("wifiPasswordLabel")}
                  </label>
                  <div className="qr-input-row">
                    <input
                      id="qr-wifi-password"
                      type={showPassword ? "text" : "password"}
                      className="qr-input"
                      value={wifiEncryption === "nopass" ? "" : wifiPassword}
                      onChange={(e) => setWifiPassword(e.target.value)}
                      disabled={wifiEncryption === "nopass"}
                      placeholder={
                        wifiEncryption === "nopass"
                          ? t("wifiPasswordDisabledPlaceholder")
                          : t("wifiPasswordPlaceholder")
                      }
                      autoComplete="off"
                      spellCheck={false}
                      data-testid="qr-wifi-password"
                    />
                    <button
                      type="button"
                      className="qr-btn qr-btn--icon"
                      onClick={() => setShowPassword((prev) => !prev)}
                      disabled={wifiEncryption === "nopass"}
                      aria-label={
                        showPassword
                          ? t("wifiHidePassword")
                          : t("wifiShowPassword")
                      }
                      title={
                        showPassword
                          ? t("wifiHidePassword")
                          : t("wifiShowPassword")
                      }
                    >
                      {showPassword ? (
                        <EyeOff size={15} aria-hidden="true" />
                      ) : (
                        <Eye size={15} aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <label className="qr-checkbox-label">
                  <input
                    type="checkbox"
                    checked={wifiHidden}
                    onChange={(e) => setWifiHidden(e.target.checked)}
                    data-testid="qr-wifi-hidden"
                  />
                  <span>{t("wifiHiddenLabel")}</span>
                </label>
              </div>
            )}

            {/* Capacity status strip */}
            <div
              className={`qr-capacity-bar${capacityClass}`}
              data-testid="qr-capacity-bar"
            >
              <span>
                {t("capacityText", {
                  bytes: activePayloadState.bytes,
                  maxBytes: maxBytesForEcc,
                  ecc,
                })}
              </span>
              {activePayloadState.bytes > maxBytesForEcc ? (
                <span>{t("capacityExceededBadge")}</span>
              ) : capacityRatio >= 0.85 ? (
                <span>{t("capacityNearLimit")}</span>
              ) : null}
            </div>

            {/* Compact style bar: colors + quiet zone */}
            <div className="qr-style-bar">
              <div className="qr-style-group">
                <div className="qr-color-control">
                  <label className="qr-toolbar-label" htmlFor="qr-fg-hex">
                    {t("styleFgLabel")}
                  </label>
                  <input
                    type="color"
                    className="qr-color-swatch"
                    value={fgValid ? foreground : QR_LIMITS.defaultForeground}
                    onChange={(e) => setForeground(e.target.value.toUpperCase())}
                    aria-label={t("styleFgLabel")}
                  />
                  <input
                    id="qr-fg-hex"
                    type="text"
                    className={`qr-hex-input${fgValid ? "" : " is-invalid"}`}
                    value={foreground}
                    onChange={(e) => setForeground(e.target.value)}
                    maxLength={7}
                    spellCheck={false}
                    aria-label={t("styleFgLabel")}
                    data-testid="qr-fg-hex"
                  />
                </div>

                <div className="qr-color-control">
                  <label className="qr-toolbar-label" htmlFor="qr-bg-hex">
                    {t("styleBgLabel")}
                  </label>
                  <input
                    type="color"
                    className="qr-color-swatch"
                    value={bgValid ? background : QR_LIMITS.defaultBackground}
                    onChange={(e) => setBackground(e.target.value.toUpperCase())}
                    aria-label={t("styleBgLabel")}
                  />
                  <input
                    id="qr-bg-hex"
                    type="text"
                    className={`qr-hex-input${bgValid ? "" : " is-invalid"}`}
                    value={background}
                    onChange={(e) => setBackground(e.target.value)}
                    maxLength={7}
                    spellCheck={false}
                    aria-label={t("styleBgLabel")}
                    data-testid="qr-bg-hex"
                  />
                </div>

                <button
                  type="button"
                  className="qr-btn qr-btn--sm"
                  onClick={handleResetColors}
                  disabled={isDefaultColors}
                  data-testid="qr-btn-reset-colors"
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  {t("actionResetColors")}
                </button>
              </div>

              <div className="qr-margin-control">
                <label className="qr-toolbar-label" htmlFor="qr-margin-slider">
                  {t("styleMarginLabel")}
                </label>
                <input
                  id="qr-margin-slider"
                  type="range"
                  className="qr-margin-slider"
                  min={QR_LIMITS.minMargin}
                  max={QR_LIMITS.maxMargin}
                  step={1}
                  value={margin}
                  onChange={(e) => setMargin(Number(e.target.value))}
                  data-testid="qr-margin-slider"
                />
                <span className="qr-margin-value">
                  {t("styleMarginUnit", { count: margin })}
                </span>
              </div>
            </div>
          </section>

          {/* RIGHT PANE: Fixed-size QR preview & exports */}
          <section className="qr-pane" aria-label={t("previewTitle")}>
            <div className="qr-pane-header">
              <span className="qr-pane-title">{t("previewTitle")}</span>
              {validResult ? (
                <div className="qr-meta-pills">
                  <span className="qr-pill">
                    {t("previewMetaVersion", {
                      version: validResult.version,
                      modules: validResult.matrixSize,
                    })}
                  </span>
                  {validResult.eciUtf8 ? (
                    <span className="qr-pill qr-pill--info">
                      {t("previewMetaEci")}
                    </span>
                  ) : null}
                  <span className="qr-pill">
                    {t("previewMetaContrast", {
                      ratio: validResult.contrastRatio.toFixed(1),
                    })}
                  </span>
                </div>
              ) : null}
            </div>

            <div className="qr-preview-body">
              <div
                className={`qr-stage-frame${
                  errorResult
                    ? " is-error"
                    : !validResult
                      ? " is-empty"
                      : ""
                }`}
                data-testid="qr-preview-stage"
              >
                {validResult && previewUrl ? (
                  <img
                    src={previewUrl}
                    alt={t("toolLabel")}
                    className="qr-stage-image"
                    data-testid="qr-preview-img"
                  />
                ) : errorResult ? (
                  <div className="qr-stage-placeholder qr-stage-placeholder--error">
                    <AlertCircle size={28} aria-hidden="true" />
                    <span className="qr-stage-placeholder-title">
                      {t("previewErrorTitle")}
                    </span>
                  </div>
                ) : (
                  <div className="qr-stage-placeholder">
                    <QrCode size={32} aria-hidden="true" />
                    <span className="qr-stage-placeholder-title">
                      {t("previewEmptyTitle")}
                    </span>
                    <span className="qr-stage-placeholder-hint">
                      {t("previewEmptyHint")}
                    </span>
                  </div>
                )}
              </div>

              {/* Fixed-slot warnings / error feedback */}
              <div className="qr-notice-slot">
                {errorMessage ? (
                  <div
                    className="qr-notice qr-notice--error"
                    role="alert"
                    data-testid="qr-error-notice"
                  >
                    <AlertCircle size={15} aria-hidden="true" />
                    <span>{errorMessage}</span>
                  </div>
                ) : validResult && validResult.warnings.length > 0 ? (
                  validResult.warnings.map((warn) => {
                    const text =
                      warn.code === "INVERTED_COLORS"
                        ? t("warnInvertedColors")
                        : warn.code === "LOW_CONTRAST"
                          ? t("warnLowContrast", {
                              ratio: (warn.contrastRatio ?? 1).toFixed(2),
                            })
                          : warn.code === "SMALL_QUIET_ZONE"
                            ? t("warnSmallQuietZone", {
                                margin: warn.margin ?? 0,
                              })
                            : t("warnPngSizeTooSmall", {
                                minSize: warn.requiredMinSize ?? 256,
                              });
                    return (
                      <div
                        key={warn.code}
                        className="qr-notice qr-notice--warn"
                        role="status"
                        data-testid={`qr-warn-${warn.code}`}
                      >
                        <AlertTriangle size={15} aria-hidden="true" />
                        <span>{text}</span>
                      </div>
                    );
                  })
                ) : null}
              </div>
            </div>

            {/* Bottom export actions */}
            <div className="qr-export-bar">
              <button
                type="button"
                className="qr-btn qr-btn--primary"
                onClick={handleDownloadPng}
                disabled={!validResult || !validResult.canExportPng}
                data-testid="qr-btn-download-png"
              >
                <Download size={14} aria-hidden="true" />
                {t("actionDownloadPng")}
              </button>
              <button
                type="button"
                className="qr-btn"
                onClick={handleDownloadSvg}
                disabled={!validResult}
                data-testid="qr-btn-download-svg"
              >
                <Download size={14} aria-hidden="true" />
                {t("actionDownloadSvg")}
              </button>
              <button
                type="button"
                className="qr-btn"
                onClick={handleCopyPng}
                disabled={!validResult || !validResult.canExportPng}
                data-testid="qr-btn-copy-png"
              >
                {copiedAction === "png" ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <ImageIcon size={14} aria-hidden="true" />
                )}
                {copiedAction === "png" ? t("actionCopied") : t("actionCopyPng")}
              </button>
              <button
                type="button"
                className="qr-btn"
                onClick={handleCopySvg}
                disabled={!validResult}
                data-testid="qr-btn-copy-svg"
              >
                {copiedAction === "svg" ? (
                  <Check size={14} aria-hidden="true" />
                ) : (
                  <Code2 size={14} aria-hidden="true" />
                )}
                {copiedAction === "svg" ? t("actionCopied") : t("actionCopySvg")}
              </button>
            </div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
