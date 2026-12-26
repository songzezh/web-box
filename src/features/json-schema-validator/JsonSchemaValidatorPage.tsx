/**
 * @file T-28 JSON Schema Validator tool page (FEAT-T-28).
 *
 * Architecture & compliance:
 * - Pure local browser memory execution via CSP-safe interpretive engine (`src/utils/jsonSchemaTool/`).
 * - Zero remote `$ref` fetching (hard-blocked), zero network uploads, zero logging, zero persistence.
 * - Reuses T-02 (`src/utils/jsonTool/`) position counting, UTF-16 offset conversion, and lossless format/minify.
 * - Content-First layout: no large visible hero heading, compact single-row toolbar,
 *   first-screen status banner, equal-width dual panes with live cursor `Ln X, Col Y`,
 *   collapsible structured error diagnostics with one-click jump-to-location, and `?` help modal.
 *
 * T-28 JSON Schema 校验工具页面。
 */
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type SyntheticEvent,
} from "react";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Crosshair,
  Download,
  Eraser,
  FileJson,
  Info,
  Minimize2,
  Play,
  ShieldAlert,
  Sparkles,
  Upload,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  JSON_SCHEMA_TOOL_LIMITS,
  type JsonSchemaDraftSelection,
  type SchemaDiagnosticError,
  type SchemaValidationError,
  type SchemaValidationResult,
} from "../../utils/jsonSchemaTool/index.ts";
import {
  formatJson,
  getCodePointSelectionEnd,
  minifyJson,
  positionToUtf16Offset,
  utf16OffsetToPosition,
  type JsonPosition,
} from "../../utils/jsonTool/index.ts";
import {
  syntaxCodeToI18nKey,
  useJsonSchemaValidatorTranslation,
  type JsonSchemaValidatorKey,
} from "./i18n";
import { JSON_SCHEMA_SAMPLES, type JsonSchemaSample } from "./samples";
import { JsonSchemaTaskController } from "./taskController";
import "./json-schema-validator.css";

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function measureUtf8Bytes(text: string): number {
  let bytes = 0;
  for (let i = 0; i < text.length; i += 1) {
    const cu = text.charCodeAt(i);
    if (cu >= 0xd800 && cu <= 0xdbff && i + 1 < text.length) {
      const next = text.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
        continue;
      }
    }
    if (cu <= 0x7f) bytes += 1;
    else if (cu <= 0x7ff) bytes += 2;
    else bytes += 3;
  }
  return bytes;
}

function focusAndScrollToPosition(
  textarea: HTMLTextAreaElement | null,
  source: string,
  position: JsonPosition,
  onCursorUpdate: (offset: number) => void,
): void {
  if (!textarea) return;
  const start = positionToUtf16Offset(source, position);
  const end = getCodePointSelectionEnd(source, start);

  textarea.focus();
  textarea.setSelectionRange(start, end);
  onCursorUpdate(start);

  const computed = window.getComputedStyle(textarea);
  const fontSize = Number.parseFloat(computed.fontSize) || 13;
  const parsedLineHeight = Number.parseFloat(computed.lineHeight);
  const lineHeight = Number.isFinite(parsedLineHeight)
    ? parsedLineHeight
    : fontSize * 1.55;
  const paddingTop = Number.parseFloat(computed.paddingTop) || 0;
  const targetY = paddingTop + (Math.max(1, position.line) - 1) * lineHeight;
  const centeredTop = Math.max(
    0,
    targetY - textarea.clientHeight / 2 + lineHeight / 2,
  );

  if (typeof textarea.scrollTo === "function") {
    const prefersReducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    textarea.scrollTo({
      top: centeredTop,
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  } else {
    textarea.scrollTop = centeredTop;
  }
}

export default function JsonSchemaValidatorPage() {
  const copy = useCatalogTranslation();
  const { t } = useJsonSchemaValidatorTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory session state; starts completely empty (samples are user-triggered only).
  const [schemaInput, setSchemaInput] = useState("");
  const [dataInput, setDataInput] = useState("");
  const [schemaCursorOffset, setSchemaCursorOffset] = useState(0);
  const [dataCursorOffset, setDataCursorOffset] = useState(0);
  const [draft, setDraft] = useState<JsonSchemaDraftSelection>("auto");
  const [validateFormats, setValidateFormats] = useState(true);
  const [schemaWrap, setSchemaWrap] = useState(false);
  const [dataWrap, setDataWrap] = useState(false);

  const [result, setResult] = useState<SchemaValidationResult | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorsExpanded, setErrorsExpanded] = useState(true);
  const [keywordFilter, setKeywordFilter] = useState("all");
  const [searchFilter, setSearchFilter] = useState("");
  const [sampleMenuOpen, setSampleMenuOpen] = useState(false);
  const [reportCopied, setReportCopied] = useState(false);

  const [controller] = useState(() => new JsonSchemaTaskController());
  const schemaTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const dataTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const schemaFileInputRef = useRef<HTMLInputElement | null>(null);
  const dataFileInputRef = useRef<HTMLInputElement | null>(null);
  const sampleDropdownRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );
  const errorsBodyId = useId();

  useEffect(() => {
    const revokes = pendingRevokesRef.current;
    return () => {
      controller.dispose();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      for (const [timerId, url] of revokes.entries()) {
        clearTimeout(timerId);
        URL.revokeObjectURL(url);
      }
      revokes.clear();
    };
  }, [controller]);

  // Close sample dropdown on outside click or Escape
  useEffect(() => {
    if (!sampleMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        sampleDropdownRef.current &&
        !sampleDropdownRef.current.contains(event.target as Node)
      ) {
        setSampleMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSampleMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [sampleMenuOpen]);

  const invalidateResults = useCallback(() => {
    controller.invalidate();
    setResult(null);
    setIsProcessing(false);
    setReportCopied(false);
    setKeywordFilter("all");
    setSearchFilter("");
  }, [controller]);

  const handleSchemaChange = useCallback(
    (nextValue: string, nextCursor: number) => {
      setSchemaInput(nextValue);
      setSchemaCursorOffset(nextCursor);
      invalidateResults();
    },
    [invalidateResults],
  );

  const handleDataChange = useCallback(
    (nextValue: string, nextCursor: number) => {
      setDataInput(nextValue);
      setDataCursorOffset(nextCursor);
      invalidateResults();
    },
    [invalidateResults],
  );

  const handleDraftChange = useCallback(
    (nextDraft: JsonSchemaDraftSelection) => {
      if (nextDraft === draft) return;
      setDraft(nextDraft);
      invalidateResults();
    },
    [draft, invalidateResults],
  );

  const handleFormatToggle = useCallback(
    (checked: boolean) => {
      setValidateFormats(checked);
      invalidateResults();
    },
    [invalidateResults],
  );

  const handleRunValidation = useCallback(() => {
    setReportCopied(false);
    setKeywordFilter("all");
    setSearchFilter("");
    controller.submit(
      schemaInput,
      dataInput,
      { draft, validateFormats },
      {
        onStart: () => {
          setIsProcessing(true);
          setResult(null);
        },
        onComplete: (_taskId, nextResult) => {
          setIsProcessing(false);
          setResult(nextResult);
          if (nextResult.ok && !nextResult.valid) {
            setErrorsExpanded(true);
          }
        },
      },
    );
  }, [controller, schemaInput, dataInput, draft, validateFormats]);

  const handleTransformPane = useCallback(
    (pane: "schema" | "data", mode: "format" | "minify") => {
      const source = pane === "schema" ? schemaInput : dataInput;
      if (!source.trim()) {
        toast.error(t("toastFormatFailed"));
        return;
      }
      const res =
        mode === "format" ? formatJson(source, 2) : minifyJson(source);
      if (!res.ok || typeof res.output !== "string") {
        toast.error(t("toastFormatFailed"));
        return;
      }
      if (pane === "schema") {
        setSchemaInput(res.output);
        setSchemaCursorOffset(0);
        toast.success(
          t(mode === "format" ? "toastFormattedSchema" : "toastMinifiedSchema"),
        );
      } else {
        setDataInput(res.output);
        setDataCursorOffset(0);
        toast.success(
          t(mode === "format" ? "toastFormattedData" : "toastMinifiedData"),
        );
      }
      invalidateResults();
    },
    [schemaInput, dataInput, invalidateResults, t],
  );

  const handleImportFile = useCallback(
    async (pane: "schema" | "data", event: ChangeEvent<HTMLInputElement>) => {
      const file = event.target.files?.[0];
      event.target.value = "";
      if (!file) return;

      const maxBytes =
        pane === "schema"
          ? JSON_SCHEMA_TOOL_LIMITS.maxSchemaBytes
          : JSON_SCHEMA_TOOL_LIMITS.maxDataBytes;
      if (file.size > maxBytes) {
        toast.error(
          t("toastImportTooLarge", { maxSize: formatByteSize(maxBytes) }),
        );
        return;
      }

      try {
        const text = await file.text();
        if (pane === "schema") {
          setSchemaInput(text);
          setSchemaCursorOffset(0);
          toast.success(t("toastImportedSchema"));
        } else {
          setDataInput(text);
          setDataCursorOffset(0);
          toast.success(t("toastImportedData"));
        }
        invalidateResults();
      } catch {
        toast.error(t("toastImportFailed"));
      }
    },
    [invalidateResults, t],
  );

  const handleEditorKeyDown = useCallback(
    (
      pane: "schema" | "data",
      event: ReactKeyboardEvent<HTMLTextAreaElement>,
    ) => {
      if (event.nativeEvent.isComposing || event.keyCode === 229) {
        return;
      }
      const isFormatShortcut =
        event.shiftKey &&
        event.altKey &&
        !event.ctrlKey &&
        !event.metaKey &&
        (event.key === "F" || event.key === "f" || event.code === "KeyF");
      if (isFormatShortcut) {
        event.preventDefault();
        handleTransformPane(pane, "format");
        return;
      }
      const isValidateShortcut =
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        !event.shiftKey &&
        event.key === "Enter";
      if (isValidateShortcut) {
        event.preventDefault();
        handleRunValidation();
      }
    },
    [handleRunValidation, handleTransformPane],
  );

  const handleLoadSample = useCallback(
    (sample: JsonSchemaSample) => {
      setSchemaInput(sample.schema);
      setDataInput(sample.data);
      setSchemaCursorOffset(0);
      setDataCursorOffset(0);
      setSampleMenuOpen(false);
      invalidateResults();
      toast.info(t("toastSampleLoaded"));
    },
    [invalidateResults, t],
  );

  const isPristine =
    schemaInput === "" &&
    dataInput === "" &&
    result === null &&
    !isProcessing &&
    draft === "auto" &&
    validateFormats === true;

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setSchemaInput("");
    setDataInput("");
    setSchemaCursorOffset(0);
    setDataCursorOffset(0);
    setDraft("auto");
    setValidateFormats(true);
    setSampleMenuOpen(false);
    invalidateResults();
    toast.info(t("toastCleared"));
  }, [invalidateResults, isPristine, t]);

  const handleJumpToSchema = useCallback(
    (position: JsonPosition) => {
      focusAndScrollToPosition(
        schemaTextareaRef.current,
        schemaInput,
        position,
        setSchemaCursorOffset,
      );
    },
    [schemaInput],
  );

  const handleJumpToData = useCallback(
    (position: JsonPosition) => {
      focusAndScrollToPosition(
        dataTextareaRef.current,
        dataInput,
        position,
        setDataCursorOffset,
      );
    },
    [dataInput],
  );

  const formatValidationErrorMessage = useCallback(
    (err: SchemaValidationError): string => {
      const key = err.messageKey as JsonSchemaValidatorKey;
      return t(key, err.messageParams);
    },
    [t],
  );

  const formatDiagnosticMessage = useCallback(
    (diag: SchemaDiagnosticError): string => {
      if (
        diag.code === "SCHEMA_SYNTAX_ERROR" ||
        diag.code === "DATA_SYNTAX_ERROR"
      ) {
        return t(syntaxCodeToI18nKey(diag.syntaxErrorCode));
      }
      if (diag.code === "SCHEMA_TOO_LARGE" || diag.code === "DATA_TOO_LARGE") {
        const defaultMax =
          diag.code === "SCHEMA_TOO_LARGE"
            ? JSON_SCHEMA_TOOL_LIMITS.maxSchemaBytes
            : JSON_SCHEMA_TOOL_LIMITS.maxDataBytes;
        return t(`diag.${diag.code}` as JsonSchemaValidatorKey, {
          maxSize: formatByteSize(diag.maxBytes ?? defaultMax),
        });
      }
      if (
        diag.code === "SCHEMA_DUPLICATE_KEY" ||
        diag.code === "DATA_DUPLICATE_KEY"
      ) {
        return t(`diag.${diag.code}` as JsonSchemaValidatorKey, {
          firstLine: diag.firstPosition?.line ?? 1,
          firstCol: diag.firstPosition?.column ?? 1,
        });
      }
      return t(`diag.${diag.code}` as JsonSchemaValidatorKey, {
        draftValue: diag.draftValue ?? "",
        refValue: diag.refValue ?? "",
        keyword: diag.keyword ?? "",
        schemaPath: diag.schemaPath ?? "#",
        detail: diag.detail ?? "",
      });
    },
    [t],
  );

  const buildErrorReportJson = useCallback((): string => {
    if (!result || !result.ok || result.valid) return "";
    return JSON.stringify(
      {
        valid: false,
        effectiveDraft: result.effectiveDraft,
        validateFormats: result.validateFormats,
        totalErrors: result.totalErrors,
        errorsTruncated: result.errorsTruncated,
        errors: result.errors.map((err) => ({
          instancePath: err.instancePath,
          schemaPath: err.schemaPath,
          keyword: err.keyword,
          message: formatValidationErrorMessage(err),
          location: err.location ?? null,
        })),
      },
      null,
      2,
    );
  }, [result, formatValidationErrorMessage]);

  const handleCopyReport = useCallback(async () => {
    const report = buildErrorReportJson();
    if (!report) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(report);
      setReportCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setReportCopied(false), 1800);
      toast.success(t("toastReportCopied"));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [buildErrorReportJson, t]);

  const handleDownloadReport = useCallback(() => {
    const report = buildErrorReportJson();
    if (!report) return;
    const filename = "json-schema-validation-report.json";
    try {
      if (
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        throw new Error("Blob URL unavailable");
      }
      const blob = new Blob([report], {
        type: "application/json;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      anchor.style.display = "none";
      try {
        document.body.appendChild(anchor);
        anchor.click();
      } finally {
        anchor.remove();
        const timerId = setTimeout(() => {
          URL.revokeObjectURL(url);
          pendingRevokesRef.current.delete(timerId);
        }, 0);
        pendingRevokesRef.current.set(timerId, url);
      }
      toast.success(t("toastReportDownloaded", { filename }));
    } catch {
      toast.error(t("toastDownloadFailed"));
    }
  }, [buildErrorReportJson, t]);

  // Live cursor & byte stats (deferred for smooth large-file typing)
  const deferredSchema = useDeferredValue(schemaInput);
  const deferredData = useDeferredValue(dataInput);
  const deferredSchemaOffset = useDeferredValue(schemaCursorOffset);
  const deferredDataOffset = useDeferredValue(dataCursorOffset);

  const schemaBytes = useMemo(
    () => measureUtf8Bytes(deferredSchema),
    [deferredSchema],
  );
  const dataBytes = useMemo(
    () => measureUtf8Bytes(deferredData),
    [deferredData],
  );
  const schemaCursorPos = useMemo(
    () => utf16OffsetToPosition(deferredSchema, deferredSchemaOffset),
    [deferredSchema, deferredSchemaOffset],
  );
  const dataCursorPos = useMemo(
    () => utf16OffsetToPosition(deferredData, deferredDataOffset),
    [deferredData, deferredDataOffset],
  );

  // Distinct keywords & filtered errors for Stage 4 error list
  const stage4Errors = useMemo(
    () => (result && result.ok && !result.valid ? result.errors : []),
    [result],
  );

  const availableKeywords = useMemo(() => {
    const set = new Set<string>();
    for (const err of stage4Errors) {
      set.add(err.keyword);
    }
    return Array.from(set).sort();
  }, [stage4Errors]);

  const filteredErrors = useMemo(() => {
    const query = searchFilter.trim().toLowerCase();
    return stage4Errors.filter((err) => {
      if (keywordFilter !== "all" && err.keyword !== keywordFilter) {
        return false;
      }
      if (!query) return true;
      const msg = formatValidationErrorMessage(err).toLowerCase();
      return (
        err.instancePath.toLowerCase().includes(query) ||
        err.schemaPath.toLowerCase().includes(query) ||
        err.keyword.toLowerCase().includes(query) ||
        msg.includes(query)
      );
    });
  }, [stage4Errors, keywordFilter, searchFilter, formatValidationErrorMessage]);

  const syncSchemaCursor = useCallback(
    (e: SyntheticEvent<HTMLTextAreaElement>) => {
      setSchemaCursorOffset(e.currentTarget.selectionStart ?? 0);
    },
    [],
  );
  const syncDataCursor = useCallback(
    (e: SyntheticEvent<HTMLTextAreaElement>) => {
      setDataCursorOffset(e.currentTarget.selectionStart ?? 0);
    },
    [],
  );

  const bomBadgeText = useMemo(() => {
    if (!result) return null;
    if (result.schemaBomIgnored && result.dataBomIgnored) {
      return t("bomBothBadge");
    }
    if (result.schemaBomIgnored) return t("bomSchemaBadge");
    if (result.dataBomIgnored) return t("bomDataBadge");
    return null;
  }, [result, t]);

  const stageTitle = useMemo(() => {
    if (!result || result.ok) return "";
    if (result.error.code === "REMOTE_REF_BLOCKED") {
      return t("stageRemoteRefBlocked");
    }
    switch (result.stage) {
      case "precheck":
        return t("stagePrecheck");
      case "schema-syntax":
        return t("stageSchemaSyntax");
      case "schema-meta":
        return t("stageSchemaMeta");
      case "data-syntax":
        return t("stageDataSyntax");
      default:
        return t("stageRuntime");
    }
  }, [result, t]);

  const showFeedbackBar = isProcessing || result !== null;
  const isSecurityBlocked =
    result !== null && !result.ok && result.error.code === "REMOTE_REF_BLOCKED";

  return (
    <ToolPageLayout
      title={copy.tool("json-schema-validator", "name")}
      description={copy.tool("json-schema-validator", "description")}
      className="jsv-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="jsv-shell">
        {/* Top single-row compact toolbar */}
        <div className="jsv-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="jsv-toolbar-group">
            <button
              type="button"
              className="jsv-btn jsv-btn--primary"
              onClick={handleRunValidation}
              data-testid="jsv-btn-validate"
            >
              <Play size={14} aria-hidden="true" />
              {t("actionValidate")}
            </button>
            <button
              type="button"
              className="jsv-btn jsv-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="jsv-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>

            <span className="jsv-toolbar-divider" aria-hidden="true" />

            <div className="jsv-control-inline">
              <label className="jsv-control-label" htmlFor="jsv-draft-select">
                {t("draftLabel")}
              </label>
              <select
                id="jsv-draft-select"
                className="jsv-select"
                value={draft}
                onChange={(e) =>
                  handleDraftChange(e.target.value as JsonSchemaDraftSelection)
                }
                data-testid="jsv-draft-select"
              >
                <option value="auto">{t("draftAuto")}</option>
                <option value="2020-12">{t("draft202012")}</option>
                <option value="2019-09">{t("draft201909")}</option>
                <option value="draft-07">{t("draft07")}</option>
              </select>
            </div>

            <label
              className="jsv-switch-label"
              title={t("formatToggleTooltip")}
            >
              <input
                type="checkbox"
                checked={validateFormats}
                onChange={(e) => handleFormatToggle(e.target.checked)}
                data-testid="jsv-format-toggle"
              />
              <span>{t("formatToggleLabel")}</span>
            </label>
          </div>

          <div className="jsv-toolbar-group">
            <div className="jsv-dropdown" ref={sampleDropdownRef}>
              <button
                type="button"
                className="jsv-btn jsv-btn--ghost"
                aria-haspopup="menu"
                aria-expanded={sampleMenuOpen}
                onClick={() => setSampleMenuOpen((prev) => !prev)}
                data-testid="jsv-btn-sample"
              >
                <FileJson size={14} aria-hidden="true" />
                {t("actionLoadSample")}
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {sampleMenuOpen && (
                <div
                  className="jsv-dropdown-menu"
                  role="menu"
                  data-testid="jsv-sample-menu"
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="jsv-dropdown-item"
                    onClick={() => handleLoadSample(JSON_SCHEMA_SAMPLES[0])}
                  >
                    {t("sampleUserProfile")}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="jsv-dropdown-item"
                    onClick={() => handleLoadSample(JSON_SCHEMA_SAMPLES[1])}
                  >
                    {t("sampleNestedRefs")}
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="jsv-dropdown-item"
                    onClick={() => handleLoadSample(JSON_SCHEMA_SAMPLES[2])}
                  >
                    {t("sampleFailureDemo")}
                  </button>
                </div>
              )}
            </div>
            <ToolHelpButton toolId="json-schema-validator" />
          </div>
        </div>

        {/* First-screen compact feedback banner (zero height when idle) */}
        {showFeedbackBar && (
          <div
            className={`jsv-feedback-bar${
              result === null
                ? ""
                : result.ok && result.valid
                  ? " jsv-feedback-bar--success"
                  : isSecurityBlocked
                    ? " jsv-feedback-bar--security"
                    : " jsv-feedback-bar--error"
            }`}
            role={result && (!result.ok || !result.valid) ? "alert" : "status"}
            aria-live={
              result && (!result.ok || !result.valid) ? undefined : "polite"
            }
            data-testid="jsv-feedback-bar"
          >
            <div className="jsv-feedback-main">
              {isProcessing ? (
                <>
                  <Info
                    size={15}
                    className="jsv-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="jsv-feedback-message">
                    {t("statusProcessing")}
                  </span>
                </>
              ) : result && result.ok && result.valid ? (
                <>
                  <CheckCircle2
                    size={15}
                    className="jsv-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="jsv-feedback-title" data-testid="jsv-status">
                    {t("statusValidTitle")}
                  </span>
                  <span className="jsv-feedback-message">
                    {t("statusValidSummary", {
                      draft: result.effectiveDraft,
                      source:
                        result.draftSource === "schema"
                          ? t("draftSourceSchema")
                          : result.draftSource === "manual"
                            ? t("draftSourceManual")
                            : t("draftSourceDefault"),
                      rules: result.checkedRules,
                      ms: result.durationMs,
                    })}
                  </span>
                  {result.warnings.length > 0 && (
                    <span className="jsv-bom-badge">
                      {t("unknownKeywordNotice", {
                        count: result.warnings.length,
                      })}
                    </span>
                  )}
                </>
              ) : result && result.ok && !result.valid ? (
                <>
                  <AlertCircle
                    size={15}
                    className="jsv-feedback-icon"
                    aria-hidden="true"
                  />
                  <span className="jsv-feedback-title" data-testid="jsv-status">
                    {t("statusInvalidTitle")}
                  </span>
                  <span className="jsv-feedback-message">
                    {result.errorsTruncated
                      ? t("statusInvalidTruncated", {
                          total: result.totalErrors,
                          shown: result.errors.length,
                        })
                      : t("statusInvalidSummary", {
                          total: result.totalErrors,
                        })}
                  </span>
                </>
              ) : result && !result.ok ? (
                <>
                  {isSecurityBlocked ? (
                    <ShieldAlert
                      size={15}
                      className="jsv-feedback-icon"
                      aria-hidden="true"
                    />
                  ) : (
                    <AlertCircle
                      size={15}
                      className="jsv-feedback-icon"
                      aria-hidden="true"
                    />
                  )}
                  <span className="jsv-feedback-title" data-testid="jsv-status">
                    {stageTitle}
                  </span>
                  {result.error.position && (
                    <button
                      type="button"
                      className="jsv-pos-btn"
                      onClick={() => {
                        if (result.error.target === "schema") {
                          handleJumpToSchema(result.error.position!);
                        } else {
                          handleJumpToData(result.error.position!);
                        }
                      }}
                      title={t("jumpToPositionTitle")}
                      aria-label={t(
                        result.error.target === "schema"
                          ? "jumpToSchemaAria"
                          : "jumpToDataAria",
                        {
                          line: result.error.position.line,
                          column: result.error.position.column,
                        },
                      )}
                      data-testid="jsv-diag-position"
                    >
                      <Crosshair size={12} aria-hidden="true" />
                      {t("positionLabel", {
                        line: result.error.position.line,
                        column: result.error.position.column,
                      })}
                    </button>
                  )}
                  <span className="jsv-feedback-message">
                    {formatDiagnosticMessage(result.error)}
                  </span>
                </>
              ) : null}
            </div>

            <div className="jsv-feedback-aside">
              {bomBadgeText && (
                <span
                  className="jsv-bom-badge"
                  title={t("bomTooltip")}
                  data-testid="jsv-bom-badge"
                >
                  <Info size={12} aria-hidden="true" />
                  {bomBadgeText}
                </span>
              )}
              {result && result.ok && !result.valid && (
                <>
                  <button
                    type="button"
                    className="jsv-btn jsv-btn--xs"
                    onClick={() => void handleCopyReport()}
                    data-testid="jsv-btn-copy-report"
                  >
                    {reportCopied ? (
                      <Check size={13} aria-hidden="true" />
                    ) : (
                      <Copy size={13} aria-hidden="true" />
                    )}
                    {t("actionCopyReport")}
                  </button>
                  <button
                    type="button"
                    className="jsv-btn jsv-btn--xs"
                    onClick={handleDownloadReport}
                    data-testid="jsv-btn-download-report"
                  >
                    <Download size={13} aria-hidden="true" />
                    {t("actionDownloadReport")}
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {/* Equal-width dual panes: Left Schema / Right JSON Instance Data */}
        <div className="jsv-workspace">
          <div className="jsv-pane">
            <div className="jsv-pane-header">
              <div className="jsv-pane-heading">
                <label className="jsv-pane-title" htmlFor="jsv-schema-editor">
                  {t("schemaPaneTitle")}
                </label>
                <span
                  className="jsv-pane-cursor"
                  data-testid="jsv-schema-cursor"
                >
                  {t("cursorPosition", {
                    line: schemaCursorPos.line,
                    column: schemaCursorPos.column,
                  })}
                </span>
                <span className="jsv-pane-meta">
                  {formatByteSize(schemaBytes)}
                </span>
              </div>
              <div className="jsv-pane-actions">
                <button
                  type="button"
                  className="jsv-btn jsv-btn--xs"
                  onClick={() => handleTransformPane("schema", "format")}
                  data-testid="jsv-schema-format"
                >
                  <Sparkles size={12} aria-hidden="true" />
                  {t("paneFormat")}
                </button>
                <button
                  type="button"
                  className="jsv-btn jsv-btn--xs"
                  onClick={() => handleTransformPane("schema", "minify")}
                  data-testid="jsv-schema-minify"
                >
                  <Minimize2 size={12} aria-hidden="true" />
                  {t("paneMinify")}
                </button>
                <button
                  type="button"
                  className={`jsv-btn jsv-btn--xs jsv-btn--toggle${schemaWrap ? " is-active" : ""}`}
                  aria-pressed={schemaWrap}
                  title={t("paneWrapTooltip")}
                  onClick={() => setSchemaWrap((prev) => !prev)}
                >
                  <WrapText size={12} aria-hidden="true" />
                  {t("paneWrap")}
                </button>
                <button
                  type="button"
                  className="jsv-btn jsv-btn--xs"
                  title={t("paneImportTooltip")}
                  onClick={() => schemaFileInputRef.current?.click()}
                >
                  <Upload size={12} aria-hidden="true" />
                  {t("paneImport")}
                </button>
                <input
                  ref={schemaFileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="jsv-file-input-hidden"
                  onChange={(e) => void handleImportFile("schema", e)}
                  aria-label={t("paneImport")}
                />
              </div>
            </div>
            <textarea
              ref={schemaTextareaRef}
              id="jsv-schema-editor"
              className={`jsv-editor${schemaWrap ? " jsv-editor--wrap" : ""}`}
              value={schemaInput}
              onChange={(e) =>
                handleSchemaChange(
                  e.target.value,
                  e.currentTarget.selectionStart ?? e.target.value.length,
                )
              }
              onClick={syncSchemaCursor}
              onKeyUp={syncSchemaCursor}
              onSelect={syncSchemaCursor}
              onKeyDown={(e) => handleEditorKeyDown("schema", e)}
              placeholder={t("schemaPlaceholder")}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              data-testid="jsv-schema-input"
            />
          </div>

          <div className="jsv-pane">
            <div className="jsv-pane-header">
              <div className="jsv-pane-heading">
                <label className="jsv-pane-title" htmlFor="jsv-data-editor">
                  {t("dataPaneTitle")}
                </label>
                <span className="jsv-pane-cursor" data-testid="jsv-data-cursor">
                  {t("cursorPosition", {
                    line: dataCursorPos.line,
                    column: dataCursorPos.column,
                  })}
                </span>
                <span className="jsv-pane-meta">
                  {formatByteSize(dataBytes)}
                </span>
              </div>
              <div className="jsv-pane-actions">
                <button
                  type="button"
                  className="jsv-btn jsv-btn--xs"
                  onClick={() => handleTransformPane("data", "format")}
                  data-testid="jsv-data-format"
                >
                  <Sparkles size={12} aria-hidden="true" />
                  {t("paneFormat")}
                </button>
                <button
                  type="button"
                  className="jsv-btn jsv-btn--xs"
                  onClick={() => handleTransformPane("data", "minify")}
                  data-testid="jsv-data-minify"
                >
                  <Minimize2 size={12} aria-hidden="true" />
                  {t("paneMinify")}
                </button>
                <button
                  type="button"
                  className={`jsv-btn jsv-btn--xs jsv-btn--toggle${dataWrap ? " is-active" : ""}`}
                  aria-pressed={dataWrap}
                  title={t("paneWrapTooltip")}
                  onClick={() => setDataWrap((prev) => !prev)}
                >
                  <WrapText size={12} aria-hidden="true" />
                  {t("paneWrap")}
                </button>
                <button
                  type="button"
                  className="jsv-btn jsv-btn--xs"
                  title={t("paneImportTooltip")}
                  onClick={() => dataFileInputRef.current?.click()}
                >
                  <Upload size={12} aria-hidden="true" />
                  {t("paneImport")}
                </button>
                <input
                  ref={dataFileInputRef}
                  type="file"
                  accept=".json,application/json"
                  className="jsv-file-input-hidden"
                  onChange={(e) => void handleImportFile("data", e)}
                  aria-label={t("paneImport")}
                />
              </div>
            </div>
            <textarea
              ref={dataTextareaRef}
              id="jsv-data-editor"
              className={`jsv-editor${dataWrap ? " jsv-editor--wrap" : ""}`}
              value={dataInput}
              onChange={(e) =>
                handleDataChange(
                  e.target.value,
                  e.currentTarget.selectionStart ?? e.target.value.length,
                )
              }
              onClick={syncDataCursor}
              onKeyUp={syncDataCursor}
              onSelect={syncDataCursor}
              onKeyDown={(e) => handleEditorKeyDown("data", e)}
              placeholder={t("dataPlaceholder")}
              spellCheck={false}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              data-testid="jsv-data-input"
            />
          </div>
        </div>

        {/* Collapsible structured Stage 4 error diagnostics panel */}
        {result && result.ok && !result.valid && stage4Errors.length > 0 && (
          <section
            className="jsv-errors-card"
            aria-label={t("errorsPanelTitle", {
              shown: stage4Errors.length,
              total: result.totalErrors,
            })}
            data-testid="jsv-errors-panel"
          >
            <button
              type="button"
              className="jsv-errors-toggle"
              aria-expanded={errorsExpanded}
              aria-controls={errorsBodyId}
              onClick={() => setErrorsExpanded((prev) => !prev)}
            >
              <span className="jsv-errors-toggle-left">
                <AlertCircle size={15} aria-hidden="true" />
                <span>
                  {t("errorsPanelTitle", {
                    shown: stage4Errors.length,
                    total: result.totalErrors,
                  })}
                </span>
                {result.errorsTruncated && (
                  <span className="jsv-errors-truncated-pill">
                    {t("errorsPanelTruncated", { limit: result.maxErrors })}
                  </span>
                )}
              </span>
              <span className="jsv-errors-toggle-right">
                {errorsExpanded ? t("errorsCollapse") : t("errorsExpand")}
                {errorsExpanded ? (
                  <ChevronUp size={15} aria-hidden="true" />
                ) : (
                  <ChevronDown size={15} aria-hidden="true" />
                )}
              </span>
            </button>

            {errorsExpanded && (
              <div className="jsv-errors-body" id={errorsBodyId}>
                <div className="jsv-filter-bar">
                  <select
                    className="jsv-select"
                    value={keywordFilter}
                    onChange={(e) => setKeywordFilter(e.target.value)}
                    aria-label={t("filterKeywordAll")}
                    data-testid="jsv-filter-keyword"
                  >
                    <option value="all">{t("filterKeywordAll")}</option>
                    {availableKeywords.map((kw) => (
                      <option key={kw} value={kw}>
                        {kw}
                      </option>
                    ))}
                  </select>
                  <input
                    type="search"
                    className="jsv-filter-input"
                    value={searchFilter}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder={t("filterSearchPlaceholder")}
                    data-testid="jsv-filter-search"
                  />
                  <span className="jsv-filter-count">
                    {t("filterResultCount", { count: filteredErrors.length })}
                  </span>
                </div>

                {filteredErrors.length === 0 ? (
                  <div className="jsv-errors-empty">{t("filterEmpty")}</div>
                ) : (
                  <ol className="jsv-errors-list" data-testid="jsv-errors-list">
                    {filteredErrors.map((err, idx) => (
                      <li
                        key={`${err.instancePath}|${err.schemaPath}|${err.keyword}|${idx}`}
                        className="jsv-error-row"
                      >
                        <div className="jsv-error-row-top">
                          <div className="jsv-error-badges">
                            <span className="jsv-error-index">#{idx + 1}</span>
                            <span className="jsv-path-badge">
                              {err.instancePath}
                            </span>
                            <span className="jsv-keyword-tag">
                              {err.keyword}
                            </span>
                          </div>
                          {err.location && (
                            <button
                              type="button"
                              className="jsv-pos-btn"
                              onClick={() => handleJumpToData(err.location!)}
                              title={t("jumpToPositionTitle")}
                              aria-label={t("jumpToDataAria", {
                                line: err.location.line,
                                column: err.location.column,
                              })}
                              data-testid={`jsv-error-jump-${idx}`}
                            >
                              <Crosshair size={12} aria-hidden="true" />
                              {t("positionLabel", {
                                line: err.location.line,
                                column: err.location.column,
                              })}
                            </button>
                          )}
                        </div>
                        <div className="jsv-error-msg">
                          {formatValidationErrorMessage(err)}
                        </div>
                        <div className="jsv-error-schema-path">
                          {t("schemaPathLabel")}: {err.schemaPath}
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            )}
          </section>
        )}
      </div>
    </ToolPageLayout>
  );
}
