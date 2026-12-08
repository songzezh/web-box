/**
 * @file Top-right Request Builder pane: compact environment & export toolbar,
 * HTTP Method / URL / Timeout / Send-Cancel bar, {{var}} inline preview strip,
 * mixed-content warning, and Params / Headers / Auth / Body configuration tabs.
 *
 * 右上区请求构造区：紧凑环境切换与导出栏、请求行（方法/URL/超时/发送取消）、
 * {{var}} 实时解析预览条、混合内容提示及 Params/Headers/Auth/Body 配置页签。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ClipboardPaste,
  Copy,
  Download,
  Eraser,
  FileJson2,
  FileText,
  FileUp,
  FolderPlus,
  Loader2,
  Minimize2,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Send,
  SlidersHorizontal,
  Sparkles,
  Square,
  Terminal,
  Trash2,
  X,
} from "lucide-react";
import { PageHelpButton } from "../../../components/PageHelpButton";
import type { CurlTarget } from "../exporters/curlGenerator";
import {
  HTTP_METHODS,
  type ApiEnvironment,
  type ApiRequest,
  type AuthType,
  type BodyMode,
  type ExportModalTab,
  type FormDataRow,
  type HttpMethod,
  type RawBodyLanguage,
  type RequestTab,
} from "../types";
import { useApiClientTranslation } from "../i18n";
import { createEmptyFormDataRow } from "../utils/id";
import { copyToClipboard, formatBytes } from "../utils/formatters";
import {
  ensureJsonContentTypeHeader,
  formatJsonWithVariables,
  getAutoBeautifiedPaste,
  minifyJsonWithVariables,
} from "../utils/jsonEditorUtils";
import {
  COMMON_CONTENT_TYPES,
  COMMON_HEADER_NAMES,
  ensureUrlProtocol,
  isMixedContentUrl,
  syncParamsFromUrl,
  syncUrlFromParams,
} from "../utils/urlParams";
import {
  maskSecretValuesInText,
  resolveVariables,
  splitPreviewSegments,
  type VariableScope,
} from "../utils/variables";
import JsonBodyEditor, { type JsonBodyEditorHandle } from "./JsonBodyEditor";
import KeyValueEditor from "./KeyValueEditor";

export interface RequestBuilderProps {
  request: ApiRequest;
  isLinkedToCollection: boolean;
  environments: ApiEnvironment[];
  activeEnvId: string | null;
  scope: VariableScope;
  timeoutSec: number;
  isSending: boolean;
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
  onChangeRequest: (updater: (prev: ApiRequest) => ApiRequest) => void;
  onSaveToCollection: () => void;
  onSelectEnvironment: (envId: string | null) => void;
  onOpenEnvModal: () => void;
  curlTarget: CurlTarget;
  onQuickCopyCurl: () => void;
  onOpenExportModal: (tab: ExportModalTab) => void;
  onChangeTimeoutSec: (sec: number) => void;
  onSend: () => void;
  onCancel: () => void;
  onNotify: (
    kind: "success" | "info" | "warning" | "error",
    message: string,
  ) => void;
}

const TIMEOUT_PRESETS = [10, 30, 60, 120] as const;

export default function RequestBuilder({
  request,
  isLinkedToCollection,
  environments,
  activeEnvId,
  scope,
  timeoutSec,
  isSending,
  sidebarCollapsed,
  onToggleSidebar,
  onChangeRequest,
  onSaveToCollection,
  onSelectEnvironment,
  onOpenEnvModal,
  curlTarget,
  onQuickCopyCurl,
  onOpenExportModal,
  onChangeTimeoutSec,
  onSend,
  onCancel,
  onNotify,
}: RequestBuilderProps) {
  const { t } = useApiClientTranslation();
  const [activeTab, setActiveTab] = useState<RequestTab>("params");
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [jsonCopyMenuOpen, setJsonCopyMenuOpen] = useState(false);
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const jsonCopyMenuRef = useRef<HTMLDivElement>(null);
  const jsonEditorRef = useRef<JsonBodyEditorHandle>(null);

  useEffect(() => {
    if (!exportMenuOpen && !jsonCopyMenuOpen) return undefined;
    const onPointerDown = (e: PointerEvent) => {
      if (
        exportMenuOpen &&
        e.target instanceof Node &&
        !exportMenuRef.current?.contains(e.target)
      ) {
        setExportMenuOpen(false);
      }
      if (
        jsonCopyMenuOpen &&
        e.target instanceof Node &&
        !jsonCopyMenuRef.current?.contains(e.target)
      ) {
        setJsonCopyMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setExportMenuOpen(false);
        setJsonCopyMenuOpen(false);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [exportMenuOpen, jsonCopyMenuOpen]);

  const currentDialectLabel =
    curlTarget === "cmd"
      ? t("exportCurlTargetCmd")
      : curlTarget === "powershell"
        ? t("exportCurlTargetPowershell")
        : t("exportCurlTargetBash");

  const urlSegments = useMemo(
    () => splitPreviewSegments(request.url, scope),
    [request.url, scope],
  );
  const hasUrlVars = urlSegments.some((s) => s.kind === "variable");

  const resolvedUrlForCheck = useMemo(() => {
    const res = resolveVariables(request.url, scope);
    return ensureUrlProtocol(res.text);
  }, [request.url, scope]);

  const mixedContentDetected = useMemo(
    () => isMixedContentUrl(resolvedUrlForCheck),
    [resolvedUrlForCheck],
  );

  const enabledParamsCount = request.params.filter(
    (p) => p.enabled && p.key.trim().length > 0,
  ).length;
  const enabledHeadersCount = request.headers.filter(
    (h) => h.enabled && h.key.trim().length > 0,
  ).length;
  const hasAuth = request.auth.type !== "none";
  const hasBody =
    request.method !== "GET" &&
    request.method !== "HEAD" &&
    request.body.mode !== "none";

  const handleUrlChange = (nextUrl: string) => {
    onChangeRequest((prev) => ({
      ...prev,
      url: nextUrl,
      params: syncParamsFromUrl(nextUrl, prev.params),
    }));
  };

  const handleUrlBlur = () => {
    const completed = ensureUrlProtocol(request.url);
    if (completed !== request.url) {
      onChangeRequest((prev) => ({
        ...prev,
        url: completed,
      }));
    }
  };

  const handleParamsChange = (nextParams: ApiRequest["params"]) => {
    onChangeRequest((prev) => ({
      ...prev,
      params: nextParams,
      url: syncUrlFromParams(prev.url, nextParams),
    }));
  };

  const handleSwitchBodyMode = (nextMode: BodyMode) => {
    onChangeRequest((prev) => ({
      ...prev,
      headers:
        nextMode === "json"
          ? ensureJsonContentTypeHeader(prev.headers)
          : prev.headers,
      body: { ...prev.body, mode: nextMode },
    }));
  };

  const handleFormatJson = () => {
    const res = formatJsonWithVariables(request.body.json);
    if (res.ok) {
      if (jsonEditorRef.current) {
        jsonEditorRef.current.replaceAllUndoable(res.text);
      } else {
        onChangeRequest((prev) => ({
          ...prev,
          body: { ...prev.body, json: res.text },
        }));
      }
      onNotify("success", t("toastJsonFormatted"));
    } else {
      onNotify("error", t("toastJsonInvalid", { error: res.error ?? "" }));
    }
  };

  const handleMinifyJson = () => {
    const res = minifyJsonWithVariables(request.body.json);
    if (res.ok) {
      if (jsonEditorRef.current) {
        jsonEditorRef.current.replaceAllUndoable(res.text);
      } else {
        onChangeRequest((prev) => ({
          ...prev,
          body: { ...prev.body, json: res.text },
        }));
      }
      onNotify("success", t("toastJsonMinified"));
    } else {
      onNotify("error", t("toastJsonInvalid", { error: res.error ?? "" }));
    }
  };

  const handleCopyJson = async (variant: "raw" | "minified" | "resolved") => {
    const raw = request.body.json;
    if (!raw.trim()) return;
    let payload = raw;
    let successKey:
      | "toastJsonCopied"
      | "toastJsonCopiedMinified"
      | "toastJsonCopiedResolved" = "toastJsonCopied";

    if (variant === "minified") {
      const res = minifyJsonWithVariables(raw);
      if (!res.ok) {
        onNotify("error", t("toastJsonInvalid", { error: res.error ?? "" }));
        return;
      }
      payload = res.text;
      successKey = "toastJsonCopiedMinified";
    } else if (variant === "resolved") {
      const resolved = resolveVariables(raw, scope, { maskSecrets: true }).text;
      payload = maskSecretValuesInText(resolved, scope.secretValues);
      successKey = "toastJsonCopiedResolved";
    }

    const ok = await copyToClipboard(payload);
    if (ok) onNotify("success", t(successKey));
    else onNotify("error", t("exportCopyFailed"));
  };

  const handlePasteJson = async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard?.readText) {
      onNotify("warning", t("toastJsonPasteDenied"));
      jsonEditorRef.current?.focus();
      return;
    }
    try {
      const clipText = await navigator.clipboard.readText();
      if (!clipText || !clipText.trim()) {
        onNotify("info", t("toastJsonPasteEmpty"));
        return;
      }
      const autoFormatted = getAutoBeautifiedPaste(request.body.json, clipText);
      const nextText = autoFormatted ?? clipText;
      if (jsonEditorRef.current) {
        jsonEditorRef.current.replaceAllUndoable(nextText);
      } else {
        onChangeRequest((prev) => ({
          ...prev,
          body: { ...prev.body, json: nextText },
        }));
      }
      onNotify(
        "success",
        autoFormatted ? t("toastJsonPasteAutoFormatted") : t("toastJsonPasted"),
      );
    } catch {
      onNotify("warning", t("toastJsonPasteDenied"));
      jsonEditorRef.current?.focus();
    }
  };

  const handleClearJson = () => {
    if (!request.body.json) return;
    if (jsonEditorRef.current) {
      jsonEditorRef.current.replaceAllUndoable("");
    } else {
      onChangeRequest((prev) => ({
        ...prev,
        body: { ...prev.body, json: "" },
      }));
    }
    onNotify("info", t("toastJsonCleared"));
  };

  const updateFormDataRow = (id: string, patch: Partial<FormDataRow>) => {
    onChangeRequest((prev) => ({
      ...prev,
      body: {
        ...prev.body,
        formData: prev.body.formData.map((r) =>
          r.id === id ? { ...r, ...patch } : r,
        ),
      },
    }));
  };

  const removeFormDataRow = (id: string) => {
    onChangeRequest((prev) => ({
      ...prev,
      body: {
        ...prev.body,
        formData: prev.body.formData.filter((r) => r.id !== id),
      },
    }));
  };

  const addFormDataRow = () => {
    onChangeRequest((prev) => ({
      ...prev,
      body: {
        ...prev.body,
        formData: [...prev.body.formData, createEmptyFormDataRow()],
      },
    }));
  };

  const isGetOrHead = request.method === "GET" || request.method === "HEAD";

  return (
    <section className="ac-request-pane" aria-label="Request Builder">
      {/* Compact Environment & Request Action Bar */}
      <div className="ac-top-bar">
        <button
          type="button"
          className="ac-icon-btn"
          onClick={onToggleSidebar}
          title={sidebarCollapsed ? t("expandSidebar") : t("collapseSidebar")}
          aria-label={t("toggleSidebar")}
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen size={16} aria-hidden="true" />
          ) : (
            <PanelLeftClose size={16} aria-hidden="true" />
          )}
        </button>

        <input
          type="text"
          className="ac-request-name-input"
          value={request.name}
          placeholder={t("requestNamePlaceholder")}
          aria-label={t("requestNamePlaceholder")}
          onChange={(e) =>
            onChangeRequest((prev) => ({ ...prev, name: e.target.value }))
          }
        />

        {!isLinkedToCollection && (
          <button
            type="button"
            className="ac-btn ac-btn--ghost ac-btn--sm"
            onClick={onSaveToCollection}
            title={t("saveToCollection")}
          >
            <FolderPlus size={14} aria-hidden="true" />
            <span className="ac-hide-sm">{t("saveToCollection")}</span>
          </button>
        )}

        <div className="ac-top-bar-spacer" />

        {/* Environment Switcher */}
        <div className="ac-env-group">
          <select
            className="ac-env-select"
            value={activeEnvId ?? ""}
            onChange={(e) => onSelectEnvironment(e.target.value || null)}
            aria-label={t("manageEnvironments")}
          >
            <option value="">{t("environmentNone")}</option>
            {environments.map((env) => (
              <option key={env.id} value={env.id}>
                {env.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            className="ac-btn ac-btn--ghost ac-btn--sm"
            onClick={onOpenEnvModal}
            title={t("manageEnvironments")}
          >
            <SlidersHorizontal size={14} aria-hidden="true" />
            <span className="ac-hide-md">{t("manageEnvironments")}</span>
          </button>
        </div>

        <div className="ac-export-menu-wrap" ref={exportMenuRef}>
          <button
            type="button"
            className="ac-btn ac-btn--ghost ac-btn--sm"
            onClick={() => setExportMenuOpen((v) => !v)}
            aria-expanded={exportMenuOpen}
            aria-haspopup="menu"
            title={t("exportMenu")}
          >
            <Download size={14} aria-hidden="true" />
            <span className="ac-hide-sm">{t("exportMenu")}</span>
            <ChevronDown size={12} aria-hidden="true" />
          </button>

          {exportMenuOpen && (
            <div className="ac-export-dropdown" role="menu">
              <button
                type="button"
                role="menuitem"
                className="ac-dropdown-item ac-dropdown-item--accent"
                onClick={() => {
                  setExportMenuOpen(false);
                  onQuickCopyCurl();
                }}
              >
                <Copy size={13} aria-hidden="true" />
                <span>
                  {t("exportMenuQuickCopyCurl", {
                    dialect: currentDialectLabel,
                  })}
                </span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="ac-dropdown-item"
                onClick={() => {
                  setExportMenuOpen(false);
                  onOpenExportModal("curl");
                }}
              >
                <Terminal size={13} aria-hidden="true" />
                <span>{t("exportMenuOpenCurl")}</span>
              </button>
              <div className="ac-dropdown-sep" role="separator" />
              <button
                type="button"
                role="menuitem"
                className="ac-dropdown-item"
                onClick={() => {
                  setExportMenuOpen(false);
                  onOpenExportModal("report");
                }}
              >
                <FileText size={13} aria-hidden="true" />
                <span>{t("exportMenuOpenReport")}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="ac-dropdown-item"
                onClick={() => {
                  setExportMenuOpen(false);
                  onOpenExportModal("collection");
                }}
              >
                <FileJson2 size={13} aria-hidden="true" />
                <span>{t("exportMenuOpenCollection")}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="ac-dropdown-item"
                onClick={() => {
                  setExportMenuOpen(false);
                  onOpenExportModal("environment");
                }}
              >
                <SlidersHorizontal size={13} aria-hidden="true" />
                <span>{t("exportMenuOpenEnvironment")}</span>
              </button>
            </div>
          )}
        </div>

        <PageHelpButton title={t("helpTitle")} description={t("helpDesc")}>
          <p className="page-help-desc">{t("helpShortcutSend")}</p>
          <p className="page-help-desc">{t("helpCorsNote")}</p>
        </PageHelpButton>
      </div>

      {/* Request Line: Method + URL + Timeout + Send/Cancel */}
      <div className="ac-url-bar">
        <select
          className={`ac-method-select ac-method--${request.method.toLowerCase()}`}
          value={request.method}
          onChange={(e) =>
            onChangeRequest((prev) => ({
              ...prev,
              method: e.target.value as HttpMethod,
            }))
          }
          aria-label="HTTP Method"
        >
          {HTTP_METHODS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>

        <input
          type="text"
          className="ac-url-input"
          value={request.url}
          onChange={(e) => handleUrlChange(e.target.value)}
          onBlur={handleUrlBlur}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              if (!isSending) onSend();
            }
          }}
          placeholder={t("urlPlaceholder")}
          aria-label="Request URL"
          spellCheck={false}
        />

        <select
          className="ac-timeout-select"
          value={timeoutSec}
          onChange={(e) => onChangeTimeoutSec(Number(e.target.value))}
          title={t("timeoutLabel")}
          aria-label={t("timeoutLabel")}
        >
          {TIMEOUT_PRESETS.map((sec) => (
            <option key={sec} value={sec}>
              {t("timeoutSeconds", { sec })}
            </option>
          ))}
        </select>

        {isSending ? (
          <button
            type="button"
            className="ac-btn ac-btn--danger ac-send-btn"
            onClick={onCancel}
          >
            <Square size={13} aria-hidden="true" />
            <span>{t("cancel")}</span>
          </button>
        ) : (
          <button
            type="button"
            className="ac-btn ac-btn--primary ac-send-btn"
            onClick={onSend}
          >
            <Send size={14} aria-hidden="true" />
            <span>{t("send")}</span>
          </button>
        )}
      </div>

      {/* Live {{var}} Resolution Preview Strip */}
      {hasUrlVars && (
        <div className="ac-var-preview-bar" aria-live="polite">
          <span className="ac-var-preview-label">{t("resolvedUrlLabel")}:</span>
          <div className="ac-var-preview-tokens">
            {urlSegments.map((seg, idx) => {
              if (seg.kind === "text") {
                return (
                  <span key={idx} className="ac-var-preview-text">
                    {seg.text}
                  </span>
                );
              }
              const tok = seg.token!;
              const tooltip = tok.resolved
                ? `${tok.raw} = ${tok.isSecret ? "*** (" + t("varSecretValue") + ")" : tok.value} [${tok.source === "environment" ? t("varSourceEnv") : t("varSourceCollection")}]`
                : `${tok.raw} — ${t("unresolvedVarHint")}`;
              return (
                <span
                  key={idx}
                  className={`ac-var-chip${tok.resolved ? " ac-var-chip--ok" : " ac-var-chip--unresolved"}`}
                  title={tooltip}
                >
                  {tok.resolved
                    ? tok.isSecret
                      ? "***"
                      : tok.value || tok.raw
                    : tok.raw}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Mixed Content Warning */}
      {mixedContentDetected && (
        <div className="ac-inline-banner ac-inline-banner--warn" role="status">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>{t("mixedContentWarning")}</span>
        </div>
      )}

      {/* Request Config Sub-Tabs */}
      <div className="ac-tabs-row" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "params"}
          className={`ac-tab${activeTab === "params" ? " is-active" : ""}`}
          onClick={() => setActiveTab("params")}
        >
          <span>{t("tabParams")}</span>
          {enabledParamsCount > 0 && (
            <span className="ac-count-pill">{enabledParamsCount}</span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "headers"}
          className={`ac-tab${activeTab === "headers" ? " is-active" : ""}`}
          onClick={() => setActiveTab("headers")}
        >
          <span>{t("tabHeaders")}</span>
          {enabledHeadersCount > 0 && (
            <span className="ac-count-pill">{enabledHeadersCount}</span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "auth"}
          className={`ac-tab${activeTab === "auth" ? " is-active" : ""}`}
          onClick={() => setActiveTab("auth")}
        >
          <span>{t("tabAuth")}</span>
          {hasAuth && <span className="ac-active-dot" aria-hidden="true" />}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "body"}
          className={`ac-tab${activeTab === "body" ? " is-active" : ""}`}
          onClick={() => setActiveTab("body")}
        >
          <span>{t("tabBody")}</span>
          {hasBody && <span className="ac-active-dot" aria-hidden="true" />}
        </button>
        {isSending && (
          <span className="ac-sending-indicator">
            <Loader2 size={13} className="ac-spin" aria-hidden="true" />
            <span>{t("sending")}</span>
          </span>
        )}
      </div>

      {/* Tab Content Panel */}
      <div className="ac-tab-panel">
        {activeTab === "params" && (
          <KeyValueEditor
            rows={request.params}
            onChange={handleParamsChange}
            scope={scope}
            emptyText={t("kvEmptyParams")}
          />
        )}

        {activeTab === "headers" && (
          <KeyValueEditor
            rows={request.headers}
            onChange={(nextHeaders) =>
              onChangeRequest((prev) => ({ ...prev, headers: nextHeaders }))
            }
            scope={scope}
            emptyText={t("kvEmptyHeaders")}
            keySuggestions={COMMON_HEADER_NAMES}
            valueSuggestions={COMMON_CONTENT_TYPES}
            checkForbiddenHeaders
          />
        )}

        {activeTab === "auth" && (
          <div className="ac-auth-panel">
            <div className="ac-field-row">
              <label className="ac-field-label" htmlFor="ac-auth-type">
                {t("authTypeLabel")}
              </label>
              <select
                id="ac-auth-type"
                className="ac-select"
                value={request.auth.type}
                onChange={(e) =>
                  onChangeRequest((prev) => ({
                    ...prev,
                    auth: { ...prev.auth, type: e.target.value as AuthType },
                  }))
                }
              >
                <option value="none">{t("authNone")}</option>
                <option value="bearer">{t("authBearer")}</option>
                <option value="basic">{t("authBasic")}</option>
                <option value="apikey">{t("authApiKey")}</option>
              </select>
            </div>

            {request.auth.type === "none" && (
              <p className="ac-muted-note">{t("authNoneHint")}</p>
            )}

            {request.auth.type === "bearer" && (
              <div className="ac-auth-fields">
                <div className="ac-field-col">
                  <label className="ac-field-label" htmlFor="ac-auth-token">
                    {t("authTokenLabel")}
                  </label>
                  <input
                    id="ac-auth-token"
                    type="text"
                    className="ac-input"
                    value={request.auth.bearerToken}
                    placeholder={t("authTokenPlaceholder")}
                    onChange={(e) =>
                      onChangeRequest((prev) => ({
                        ...prev,
                        auth: { ...prev.auth, bearerToken: e.target.value },
                      }))
                    }
                  />
                </div>
                <p className="ac-muted-note">{t("authAutoHeaderHint")}</p>
              </div>
            )}

            {request.auth.type === "basic" && (
              <div className="ac-auth-fields">
                <div className="ac-field-grid">
                  <div className="ac-field-col">
                    <label className="ac-field-label" htmlFor="ac-auth-user">
                      {t("authUsernameLabel")}
                    </label>
                    <input
                      id="ac-auth-user"
                      type="text"
                      className="ac-input"
                      value={request.auth.basicUsername}
                      onChange={(e) =>
                        onChangeRequest((prev) => ({
                          ...prev,
                          auth: { ...prev.auth, basicUsername: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="ac-field-col">
                    <label className="ac-field-label" htmlFor="ac-auth-pass">
                      {t("authPasswordLabel")}
                    </label>
                    <input
                      id="ac-auth-pass"
                      type="password"
                      className="ac-input"
                      value={request.auth.basicPassword}
                      onChange={(e) =>
                        onChangeRequest((prev) => ({
                          ...prev,
                          auth: { ...prev.auth, basicPassword: e.target.value },
                        }))
                      }
                    />
                  </div>
                </div>
                <p className="ac-muted-note">{t("authAutoHeaderHint")}</p>
              </div>
            )}

            {request.auth.type === "apikey" && (
              <div className="ac-auth-fields">
                <div className="ac-field-grid ac-field-grid--3">
                  <div className="ac-field-col">
                    <label className="ac-field-label" htmlFor="ac-apikey-name">
                      {t("authApiKeyNameLabel")}
                    </label>
                    <input
                      id="ac-apikey-name"
                      type="text"
                      className="ac-input"
                      value={request.auth.apiKeyName}
                      placeholder="X-Api-Key"
                      onChange={(e) =>
                        onChangeRequest((prev) => ({
                          ...prev,
                          auth: { ...prev.auth, apiKeyName: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="ac-field-col">
                    <label className="ac-field-label" htmlFor="ac-apikey-val">
                      {t("authApiKeyValueLabel")}
                    </label>
                    <input
                      id="ac-apikey-val"
                      type="text"
                      className="ac-input"
                      value={request.auth.apiKeyValue}
                      placeholder="{{apiKey}}"
                      onChange={(e) =>
                        onChangeRequest((prev) => ({
                          ...prev,
                          auth: { ...prev.auth, apiKeyValue: e.target.value },
                        }))
                      }
                    />
                  </div>
                  <div className="ac-field-col">
                    <label className="ac-field-label" htmlFor="ac-apikey-in">
                      {t("authApiKeyAddToLabel")}
                    </label>
                    <select
                      id="ac-apikey-in"
                      className="ac-select"
                      value={request.auth.apiKeyIn}
                      onChange={(e) =>
                        onChangeRequest((prev) => ({
                          ...prev,
                          auth: {
                            ...prev.auth,
                            apiKeyIn: e.target.value as "header" | "query",
                          },
                        }))
                      }
                    >
                      <option value="header">{t("authApiKeyHeader")}</option>
                      <option value="query">{t("authApiKeyQuery")}</option>
                    </select>
                  </div>
                </div>
                <p className="ac-muted-note">{t("authAutoHeaderHint")}</p>
              </div>
            )}
          </div>
        )}

        {activeTab === "body" && (
          <div className="ac-body-panel">
            {isGetOrHead && (
              <div className="ac-inline-banner ac-inline-banner--info">
                <span>{t("bodyGetHeadHint")}</span>
              </div>
            )}

            <div className="ac-body-mode-bar">
              <div className="ac-seg-group">
                {(
                  [
                    ["none", t("bodyNone")],
                    ["json", t("bodyJson")],
                    ["form-data", t("bodyFormData")],
                    ["urlencoded", t("bodyUrlencoded")],
                    ["raw", t("bodyRaw")],
                  ] as const
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    className={`ac-seg-btn${request.body.mode === mode ? " is-active" : ""}`}
                    onClick={() => handleSwitchBodyMode(mode as BodyMode)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {request.body.mode === "json" && (
                <div className="ac-body-mode-actions">
                  <button
                    type="button"
                    className="ac-btn ac-btn--ghost ac-btn--xs"
                    onClick={handleFormatJson}
                    disabled={!request.body.json.trim()}
                    title={t("bodyFormatJsonTooltip")}
                  >
                    <Sparkles size={12} aria-hidden="true" />
                    <span>{t("bodyFormatJson")}</span>
                  </button>
                  <button
                    type="button"
                    className="ac-btn ac-btn--ghost ac-btn--xs"
                    onClick={handleMinifyJson}
                    disabled={!request.body.json.trim()}
                    title={t("bodyMinifyJsonTooltip")}
                  >
                    <Minimize2 size={12} aria-hidden="true" />
                    <span>{t("bodyMinifyJson")}</span>
                  </button>

                  <div className="ac-split-btn" ref={jsonCopyMenuRef}>
                    <button
                      type="button"
                      className="ac-btn ac-btn--ghost ac-btn--xs ac-split-btn-main"
                      onClick={() => void handleCopyJson("raw")}
                      disabled={!request.body.json.trim()}
                      title={t("bodyCopyJson")}
                    >
                      <Copy size={12} aria-hidden="true" />
                      <span>{t("bodyCopyJson")}</span>
                    </button>
                    <button
                      type="button"
                      className="ac-btn ac-btn--ghost ac-btn--xs ac-split-btn-caret"
                      onClick={() => setJsonCopyMenuOpen((v) => !v)}
                      disabled={!request.body.json.trim()}
                      aria-expanded={jsonCopyMenuOpen}
                      aria-haspopup="menu"
                      aria-label={t("bodyCopyJson")}
                    >
                      <ChevronDown size={11} aria-hidden="true" />
                    </button>
                    {jsonCopyMenuOpen && (
                      <div
                        className="ac-export-dropdown ac-json-copy-menu"
                        role="menu"
                      >
                        <button
                          type="button"
                          role="menuitem"
                          className="ac-dropdown-item"
                          onClick={() => {
                            setJsonCopyMenuOpen(false);
                            void handleCopyJson("minified");
                          }}
                        >
                          <Minimize2 size={12} aria-hidden="true" />
                          <span>{t("bodyCopyJsonMinified")}</span>
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          className="ac-dropdown-item"
                          onClick={() => {
                            setJsonCopyMenuOpen(false);
                            void handleCopyJson("resolved");
                          }}
                        >
                          <Copy size={12} aria-hidden="true" />
                          <span>{t("bodyCopyJsonResolved")}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    className="ac-btn ac-btn--ghost ac-btn--xs"
                    onClick={() => void handlePasteJson()}
                    title={t("bodyPasteJsonTooltip")}
                  >
                    <ClipboardPaste size={12} aria-hidden="true" />
                    <span>{t("bodyPasteJson")}</span>
                  </button>

                  <button
                    type="button"
                    className="ac-btn ac-btn--ghost ac-btn--xs ac-btn--danger-ghost"
                    onClick={handleClearJson}
                    disabled={!request.body.json}
                    title={t("bodyClearJson")}
                  >
                    <Eraser size={12} aria-hidden="true" />
                    <span className="ac-hide-sm">{t("bodyClearJson")}</span>
                  </button>
                </div>
              )}

              {request.body.mode === "raw" && (
                <div className="ac-body-mode-actions">
                  <select
                    className="ac-select ac-select--sm"
                    value={request.body.rawLanguage}
                    onChange={(e) =>
                      onChangeRequest((prev) => ({
                        ...prev,
                        body: {
                          ...prev.body,
                          rawLanguage: e.target.value as RawBodyLanguage,
                        },
                      }))
                    }
                    aria-label="Raw Language"
                  >
                    <option value="text">{t("bodyRawLangText")}</option>
                    <option value="xml">{t("bodyRawLangXml")}</option>
                    <option value="html">{t("bodyRawLangHtml")}</option>
                  </select>
                </div>
              )}
            </div>

            {request.body.mode === "none" && (
              <p className="ac-muted-note">{t("bodyNoneHint")}</p>
            )}

            {request.body.mode === "json" && (
              <JsonBodyEditor
                ref={jsonEditorRef}
                value={request.body.json}
                scope={scope}
                placeholder={
                  '{\n  "id": {{userId}},\n  "name": "{{username}}"\n}'
                }
                onChange={(nextJson) =>
                  onChangeRequest((prev) => ({
                    ...prev,
                    body: { ...prev.body, json: nextJson },
                  }))
                }
                onBeautifyShortcut={handleFormatJson}
                onAutoBeautifiedPaste={() =>
                  onNotify("info", t("toastJsonPasteAutoFormatted"))
                }
                onUnescapedJson={() =>
                  onNotify("success", t("toastJsonUnescaped"))
                }
              />
            )}

            {request.body.mode === "raw" && (
              <div className="ac-code-editor-wrap">
                <textarea
                  className="ac-code-textarea"
                  value={request.body.raw}
                  onChange={(e) =>
                    onChangeRequest((prev) => ({
                      ...prev,
                      body: { ...prev.body, raw: e.target.value },
                    }))
                  }
                  placeholder="Raw request body…"
                  spellCheck={false}
                />
              </div>
            )}

            {request.body.mode === "urlencoded" && (
              <KeyValueEditor
                rows={request.body.urlencoded}
                onChange={(nextRows) =>
                  onChangeRequest((prev) => ({
                    ...prev,
                    body: { ...prev.body, urlencoded: nextRows },
                  }))
                }
                scope={scope}
                emptyText={t("bodyNoneHint")}
              />
            )}

            {request.body.mode === "form-data" && (
              <div className="ac-kv-editor">
                {request.body.formData.length === 0 ? (
                  <div className="ac-kv-empty">
                    <span>{t("bodyNoneHint")}</span>
                  </div>
                ) : (
                  <div className="ac-kv-table-wrap">
                    <table className="ac-kv-table">
                      <thead>
                        <tr>
                          <th
                            className="ac-kv-col-check"
                            aria-label="Enabled"
                          />
                          <th>{t("kvKey")}</th>
                          <th className="ac-kv-col-type">{t("kvType")}</th>
                          <th>{t("kvValue")}</th>
                          <th
                            className="ac-kv-col-act"
                            aria-label={t("deleteItem")}
                          />
                        </tr>
                      </thead>
                      <tbody>
                        {request.body.formData.map((row) => (
                          <tr
                            key={row.id}
                            className={
                              !row.enabled ? "ac-kv-row--disabled" : undefined
                            }
                          >
                            <td className="ac-kv-col-check">
                              <input
                                type="checkbox"
                                checked={row.enabled}
                                onChange={(e) =>
                                  updateFormDataRow(row.id, {
                                    enabled: e.target.checked,
                                  })
                                }
                              />
                            </td>
                            <td>
                              <input
                                type="text"
                                className="ac-kv-input"
                                value={row.key}
                                placeholder={t("kvKey")}
                                onChange={(e) =>
                                  updateFormDataRow(row.id, {
                                    key: e.target.value,
                                  })
                                }
                              />
                            </td>
                            <td className="ac-kv-col-type">
                              <select
                                className="ac-select ac-select--xs"
                                value={row.type}
                                onChange={(e) =>
                                  updateFormDataRow(row.id, {
                                    type: e.target.value as "text" | "file",
                                    file: null,
                                  })
                                }
                              >
                                <option value="text">
                                  {t("bodyFormText")}
                                </option>
                                <option value="file">
                                  {t("bodyFormFile")}
                                </option>
                              </select>
                            </td>
                            <td>
                              {row.type === "file" ? (
                                <div className="ac-file-cell">
                                  <label className="ac-btn ac-btn--ghost ac-btn--xs ac-file-label">
                                    <FileUp size={12} aria-hidden="true" />
                                    <span>{t("bodyChooseFile")}</span>
                                    <input
                                      type="file"
                                      className="sr-only"
                                      onChange={(e) => {
                                        const file =
                                          e.target.files?.[0] ?? null;
                                        updateFormDataRow(row.id, {
                                          file,
                                          fileName: file ? file.name : "",
                                        });
                                      }}
                                    />
                                  </label>
                                  <span className="ac-file-name">
                                    {row.file
                                      ? `${row.file.name} (${formatBytes(row.file.size)})`
                                      : row.fileName || t("bodyNoFile")}
                                  </span>
                                  {(row.file || row.fileName) && (
                                    <button
                                      type="button"
                                      className="ac-icon-btn"
                                      onClick={() =>
                                        updateFormDataRow(row.id, {
                                          file: null,
                                          fileName: "",
                                        })
                                      }
                                      title={t("bodyClearFile")}
                                      aria-label={t("bodyClearFile")}
                                    >
                                      <X size={12} aria-hidden="true" />
                                    </button>
                                  )}
                                </div>
                              ) : (
                                <input
                                  type="text"
                                  className="ac-kv-input"
                                  value={row.value}
                                  placeholder={t("kvValue")}
                                  onChange={(e) =>
                                    updateFormDataRow(row.id, {
                                      value: e.target.value,
                                    })
                                  }
                                />
                              )}
                            </td>
                            <td className="ac-kv-col-act">
                              <button
                                type="button"
                                className="ac-icon-btn ac-icon-btn--danger"
                                onClick={() => removeFormDataRow(row.id)}
                                title={t("deleteItem")}
                                aria-label={t("deleteItem")}
                              >
                                <Trash2 size={14} aria-hidden="true" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <div className="ac-kv-footer">
                  <button
                    type="button"
                    className="ac-btn ac-btn--ghost ac-btn--sm"
                    onClick={addFormDataRow}
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>{t("bodyAddField")}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
