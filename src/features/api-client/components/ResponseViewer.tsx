/**
 * @file Bottom-right Response Viewer pane: status summary bar, Body (Pretty with collapsible
 * syntax-highlighted JSON tree & formatted XML/HTML, Raw, Preview for HTML/images),
 * keyword search, Headers table with copy, and Web CORS/Mixed-Content error guidance.
 *
 * 右下区响应展示区：状态摘要栏、Pretty（JSON 语法高亮与可折叠树 / XML & HTML 格式化高亮）、
 * Raw、Preview（HTML 沙箱预览 / 图片预览）、关键字搜索、响应头表格及 CORS/混合内容友好提示。
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileText,
  Loader2,
  Search,
  Terminal,
  X,
} from "lucide-react";
import type { ApiResponseData, ResponseBodyView, ResponseTab } from "../types";
import { useApiClientTranslation } from "../i18n";
import {
  formatBytes,
  formatDuration,
  formatXmlOrHtml,
} from "../utils/formatters";

export interface ResponseViewerProps {
  response: ApiResponseData | null;
  isSending: boolean;
  onCopyBody: (text: string) => void;
  onCopyHeader: (key: string, value: string) => void;
  onDownloadRaw: () => void;
  onOpenReportExport: () => void;
  onOpenCurlExport: () => void;
}

function getStatusBadgeClass(status: number): string {
  if (status >= 200 && status < 300) return "ac-status--2xx";
  if (status >= 300 && status < 400) return "ac-status--3xx";
  if (status >= 400 && status < 500) return "ac-status--4xx";
  if (status >= 500) return "ac-status--5xx";
  return "ac-status--err";
}

function highlightSearchText(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const nodes: ReactNode[] = [];
  let cursor = 0;
  let idx = lowerText.indexOf(lowerQ, cursor);
  let key = 0;
  while (idx !== -1) {
    if (idx > cursor) {
      nodes.push(text.slice(cursor, idx));
    }
    nodes.push(
      <mark key={key++} className="ac-search-mark">
        {text.slice(idx, idx + q.length)}
      </mark>,
    );
    cursor = idx + q.length;
    idx = lowerText.indexOf(lowerQ, cursor);
  }
  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }
  return nodes.length > 0 ? nodes : text;
}

function countOccurrences(text: string, query: string): number {
  const q = query.trim().toLowerCase();
  if (!q || !text) return 0;
  const lower = text.toLowerCase();
  let count = 0;
  let pos = lower.indexOf(q, 0);
  while (pos !== -1) {
    count += 1;
    pos = lower.indexOf(q, pos + q.length);
  }
  return count;
}

interface JsonTreeNodeProps {
  label?: string;
  value: unknown;
  depth: number;
  collapseSignal: { mode: "none" | "expand" | "collapse"; version: number };
  searchQuery: string;
  isLast: boolean;
}

function JsonTreeNode({
  label,
  value,
  depth,
  collapseSignal,
  searchQuery,
  isLast,
}: JsonTreeNodeProps) {
  const [collapsed, setCollapsed] = useState(() => {
    if (collapseSignal.mode === "expand") return false;
    if (collapseSignal.mode === "collapse") return depth >= 1;
    return depth >= 3;
  });

  const comma = isLast ? "" : ",";

  if (value === null) {
    return (
      <div className="ac-json-line">
        {label !== undefined && (
          <>
            <span className="ac-json-key">
              &quot;{highlightSearchText(label, searchQuery)}&quot;
            </span>
            <span className="ac-json-punct">: </span>
          </>
        )}
        <span className="ac-json-null">
          {highlightSearchText("null", searchQuery)}
        </span>
        <span className="ac-json-punct">{comma}</span>
      </div>
    );
  }

  if (typeof value === "boolean") {
    const str = String(value);
    return (
      <div className="ac-json-line">
        {label !== undefined && (
          <>
            <span className="ac-json-key">
              &quot;{highlightSearchText(label, searchQuery)}&quot;
            </span>
            <span className="ac-json-punct">: </span>
          </>
        )}
        <span className="ac-json-bool">
          {highlightSearchText(str, searchQuery)}
        </span>
        <span className="ac-json-punct">{comma}</span>
      </div>
    );
  }

  if (typeof value === "number") {
    const str = String(value);
    return (
      <div className="ac-json-line">
        {label !== undefined && (
          <>
            <span className="ac-json-key">
              &quot;{highlightSearchText(label, searchQuery)}&quot;
            </span>
            <span className="ac-json-punct">: </span>
          </>
        )}
        <span className="ac-json-num">
          {highlightSearchText(str, searchQuery)}
        </span>
        <span className="ac-json-punct">{comma}</span>
      </div>
    );
  }

  if (typeof value === "string") {
    return (
      <div className="ac-json-line">
        {label !== undefined && (
          <>
            <span className="ac-json-key">
              &quot;{highlightSearchText(label, searchQuery)}&quot;
            </span>
            <span className="ac-json-punct">: </span>
          </>
        )}
        <span className="ac-json-str">
          &quot;{highlightSearchText(value, searchQuery)}&quot;
        </span>
        <span className="ac-json-punct">{comma}</span>
      </div>
    );
  }

  const isArray = Array.isArray(value);
  const entries: readonly (readonly [string, unknown])[] = isArray
    ? value.map((item: unknown, index) => [String(index), item] as const)
    : Object.entries(value as Record<string, unknown>);
  const openChar = isArray ? "[" : "{";
  const closeChar = isArray ? "]" : "}";

  if (entries.length === 0) {
    return (
      <div className="ac-json-line">
        {label !== undefined && (
          <>
            <span className="ac-json-key">
              &quot;{highlightSearchText(label, searchQuery)}&quot;
            </span>
            <span className="ac-json-punct">: </span>
          </>
        )}
        <span className="ac-json-punct">
          {openChar}
          {closeChar}
          {comma}
        </span>
      </div>
    );
  }

  return (
    <div className="ac-json-node">
      <div className="ac-json-line">
        <button
          type="button"
          className="ac-json-toggle"
          onClick={() => setCollapsed((c) => !c)}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand" : "Collapse"}
        >
          {collapsed ? (
            <ChevronRight size={12} aria-hidden="true" />
          ) : (
            <ChevronDown size={12} aria-hidden="true" />
          )}
        </button>
        {label !== undefined && (
          <>
            <span className="ac-json-key">
              &quot;{highlightSearchText(label, searchQuery)}&quot;
            </span>
            <span className="ac-json-punct">: </span>
          </>
        )}
        <span className="ac-json-punct">{openChar}</span>
        {collapsed && (
          <>
            <button
              type="button"
              className="ac-json-summary"
              onClick={() => setCollapsed(false)}
            >
              {isArray ? `${entries.length} items` : `${entries.length} keys`}
            </button>
            <span className="ac-json-punct">
              {closeChar}
              {comma}
            </span>
          </>
        )}
      </div>

      {!collapsed && (
        <>
          <div className="ac-json-children">
            {entries.map(([childKey, childVal], index) => (
              <JsonTreeNode
                key={childKey}
                label={isArray ? undefined : childKey}
                value={childVal}
                depth={depth + 1}
                collapseSignal={collapseSignal}
                searchQuery={searchQuery}
                isLast={index === entries.length - 1}
              />
            ))}
          </div>
          <div className="ac-json-line">
            <span className="ac-json-punct">
              {closeChar}
              {comma}
            </span>
          </div>
        </>
      )}
    </div>
  );
}

/**
 * Lightweight syntax highlighter for formatted XML / HTML markup with search highlight support.
 */
function renderHighlightedMarkup(
  source: string,
  searchQuery: string,
): ReactNode {
  const parts = source.split(/(<\/?[\w:-]+(?:\s[^>]*)?\/?>|<!--[\s\S]*?-->)/g);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith("<!--")) {
      return (
        <span key={idx} className="ac-markup-comment">
          {highlightSearchText(part, searchQuery)}
        </span>
      );
    }
    if (part.startsWith("<") && part.endsWith(">")) {
      return (
        <span key={idx} className="ac-markup-tag">
          {highlightSearchText(part, searchQuery)}
        </span>
      );
    }
    return <span key={idx}>{highlightSearchText(part, searchQuery)}</span>;
  });
}

export default function ResponseViewer({
  response,
  isSending,
  onCopyBody,
  onCopyHeader,
  onDownloadRaw,
  onOpenReportExport,
  onOpenCurlExport,
}: ResponseViewerProps) {
  const { t } = useApiClientTranslation();
  const [activeTab, setActiveTab] = useState<ResponseTab>("body");
  const [bodyViewState, setBodyViewState] = useState<{
    forResponse: ApiResponseData | null;
    view: ResponseBodyView;
  }>({ forResponse: null, view: "pretty" });
  const [searchQuery, setSearchQuery] = useState("");
  const [collapseSignal, setCollapseSignal] = useState<{
    mode: "none" | "expand" | "collapse";
    version: number;
  }>({ mode: "none", version: 0 });

  const bodyView: ResponseBodyView =
    bodyViewState.forResponse === response
      ? bodyViewState.view
      : response?.bodyKind === "image"
        ? "preview"
        : "pretty";

  const setBodyView = (view: ResponseBodyView) => {
    setBodyViewState({ forResponse: response, view });
  };

  // Manage object URL lifecycle for image/* responses cleanly in memory
  const imageObjectUrl = useMemo(() => {
    if (response?.bodyKind === "image" && response.bodyBlob) {
      return URL.createObjectURL(response.bodyBlob);
    }
    return null;
  }, [response]);

  useEffect(() => {
    if (!imageObjectUrl) return undefined;
    return () => {
      URL.revokeObjectURL(imageObjectUrl);
    };
  }, [imageObjectUrl]);

  const parsedJson = useMemo<
    { ok: true; data: unknown } | { ok: false }
  >(() => {
    if (
      !response ||
      response.bodyKind !== "json" ||
      !response.bodyText.trim()
    ) {
      return { ok: false };
    }
    try {
      return { ok: true, data: JSON.parse(response.bodyText) as unknown };
    } catch {
      return { ok: false };
    }
  }, [response]);

  const prettyText = useMemo(() => {
    if (!response) return "";
    if (response.bodyKind === "json" && parsedJson.ok) {
      return JSON.stringify(parsedJson.data, null, 2);
    }
    if (response.bodyKind === "xml" || response.bodyKind === "html") {
      return formatXmlOrHtml(response.bodyText);
    }
    return response.bodyText;
  }, [response, parsedJson]);

  const searchableText =
    bodyView === "raw" ? (response?.bodyText ?? "") : prettyText;
  const searchMatchCount = useMemo(
    () => countOccurrences(searchableText, searchQuery),
    [searchableText, searchQuery],
  );

  if (isSending && !response) {
    return (
      <section
        className="ac-response-pane ac-response-pane--empty"
        aria-label="Response Viewer"
      >
        <div className="ac-response-placeholder">
          <Loader2 size={24} className="ac-spin" aria-hidden="true" />
          <p>{t("responseLoading")}</p>
        </div>
      </section>
    );
  }

  if (!response) {
    return (
      <section
        className="ac-response-pane ac-response-pane--empty"
        aria-label="Response Viewer"
      >
        <div className="ac-response-placeholder">
          <p className="ac-response-placeholder-title">
            {t("responseEmptyTitle")}
          </p>
          <p className="ac-response-placeholder-hint">
            {t("responseEmptyHint")}
          </p>
        </div>
      </section>
    );
  }

  if (response.error) {
    const err = response.error;
    const title =
      err.kind === "cors-or-network"
        ? t("errorCorsTitle")
        : err.kind === "timeout"
          ? t("errorTimeoutTitle")
          : err.kind === "aborted"
            ? t("errorAbortedTitle")
            : err.kind === "invalid-url"
              ? t("errorInvalidUrlTitle")
              : t("errorUnknownTitle");

    return (
      <section className="ac-response-pane" aria-label="Response Viewer">
        <div className="ac-response-summary">
          <span className="ac-status-pill ac-status--err">
            {response.statusText}
          </span>
          <span className="ac-metric-item">
            {formatDuration(response.durationMs)}
          </span>
          <div className="ac-top-bar-spacer" />
          <button
            type="button"
            className="ac-btn ac-btn--ghost ac-btn--xs"
            onClick={onOpenCurlExport}
          >
            <Terminal size={13} aria-hidden="true" />
            <span>{t("exportTabCurl")}</span>
          </button>
          <button
            type="button"
            className="ac-btn ac-btn--ghost ac-btn--xs"
            onClick={onOpenReportExport}
          >
            <FileText size={13} aria-hidden="true" />
            <span>{t("exportReport")}</span>
          </button>
        </div>

        <div className="ac-response-error-card" role="alert">
          <div className="ac-response-error-head">
            <AlertTriangle size={18} aria-hidden="true" />
            <h3>{title}</h3>
          </div>
          {err.kind === "cors-or-network" && (
            <p className="ac-response-error-desc">{t("errorCorsBody")}</p>
          )}
          {err.isMixedContent && (
            <p className="ac-response-error-warn">{t("mixedContentWarning")}</p>
          )}
          {err.message && (
            <pre className="ac-response-error-detail">{err.message}</pre>
          )}
          {err.kind === "cors-or-network" && (
            <div className="ac-response-error-actions">
              <span className="ac-muted-note">{t("errorCorsTipCurl")}</span>
              <button
                type="button"
                className="ac-btn ac-btn--ghost ac-btn--sm"
                onClick={onOpenCurlExport}
              >
                <Terminal size={14} aria-hidden="true" />
                <span>{t("exportTabCurl")}</span>
              </button>
            </div>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="ac-response-pane" aria-label="Response Viewer">
      {/* Status Summary Bar */}
      <div className="ac-response-summary">
        <span
          className={`ac-status-pill ${getStatusBadgeClass(response.status)}`}
        >
          {response.status} {response.statusText}
        </span>
        <span className="ac-metric-item">
          {formatDuration(response.durationMs)}
        </span>
        <span className="ac-metric-item">
          {formatBytes(response.sizeBytes)}
        </span>
        {response.contentType && (
          <span className="ac-metric-mime" title={response.contentType}>
            {response.contentType.split(";")[0]}
          </span>
        )}
        <div className="ac-top-bar-spacer" />
        <button
          type="button"
          className="ac-btn ac-btn--ghost ac-btn--xs"
          onClick={() =>
            onCopyBody(bodyView === "pretty" ? prettyText : response.bodyText)
          }
          disabled={!response.bodyText}
        >
          <Copy size={13} aria-hidden="true" />
          <span>{t("copyBody")}</span>
        </button>
        <button
          type="button"
          className="ac-btn ac-btn--ghost ac-btn--xs"
          onClick={onDownloadRaw}
        >
          <Download size={13} aria-hidden="true" />
          <span>{t("downloadRaw")}</span>
        </button>
        <button
          type="button"
          className="ac-btn ac-btn--ghost ac-btn--xs"
          onClick={onOpenReportExport}
        >
          <FileText size={13} aria-hidden="true" />
          <span>{t("exportReport")}</span>
        </button>
      </div>

      {/* Response Tabs + View Mode + Search */}
      <div className="ac-tabs-row ac-response-tabs-row">
        <div className="ac-tabs-group" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "body"}
            className={`ac-tab${activeTab === "body" ? " is-active" : ""}`}
            onClick={() => setActiveTab("body")}
          >
            {t("responseTabBody")}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "headers"}
            className={`ac-tab${activeTab === "headers" ? " is-active" : ""}`}
            onClick={() => setActiveTab("headers")}
          >
            <span>{t("responseTabHeaders")}</span>
            <span className="ac-count-pill">{response.headers.length}</span>
          </button>
        </div>

        {activeTab === "body" && (
          <div className="ac-response-controls">
            <div className="ac-seg-group">
              {(
                [
                  ["pretty", t("viewPretty")],
                  ["raw", t("viewRaw")],
                  ["preview", t("viewPreview")],
                ] as const
              ).map(([view, label]) => (
                <button
                  key={view}
                  type="button"
                  className={`ac-seg-btn${bodyView === view ? " is-active" : ""}`}
                  onClick={() => setBodyView(view)}
                >
                  {label}
                </button>
              ))}
            </div>

            {bodyView === "pretty" && parsedJson.ok && (
              <div className="ac-json-fold-btns">
                <button
                  type="button"
                  className="ac-btn ac-btn--ghost ac-btn--xs"
                  onClick={() =>
                    setCollapseSignal((s) => ({
                      mode: "expand",
                      version: s.version + 1,
                    }))
                  }
                >
                  {t("expandAll")}
                </button>
                <button
                  type="button"
                  className="ac-btn ac-btn--ghost ac-btn--xs"
                  onClick={() =>
                    setCollapseSignal((s) => ({
                      mode: "collapse",
                      version: s.version + 1,
                    }))
                  }
                >
                  {t("collapseAll")}
                </button>
              </div>
            )}

            {bodyView !== "preview" && response.bodyText && (
              <div className="ac-resp-search">
                <Search
                  size={12}
                  aria-hidden="true"
                  className="ac-search-icon"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t("responseSearchPlaceholder")}
                  aria-label={t("responseSearchPlaceholder")}
                />
                {searchQuery && (
                  <>
                    <span className="ac-resp-search-count">
                      {t("responseSearchMatches", { count: searchMatchCount })}
                    </span>
                    <button
                      type="button"
                      className="ac-search-clear"
                      onClick={() => setSearchQuery("")}
                      aria-label={t("clearHistory")}
                    >
                      <X size={12} aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Response Body / Headers Content */}
      <div className="ac-response-body">
        {activeTab === "body" ? (
          bodyView === "preview" ? (
            response.bodyKind === "image" && imageObjectUrl ? (
              <div className="ac-preview-image-wrap">
                <img
                  src={imageObjectUrl}
                  alt={response.contentType || "Response image"}
                  className="ac-preview-image"
                />
              </div>
            ) : response.bodyKind === "html" ? (
              <iframe
                title="HTML Response Preview"
                className="ac-preview-iframe"
                sandbox=""
                srcDoc={response.bodyText}
              />
            ) : (
              <div className="ac-response-placeholder">
                <p className="ac-muted-note">{t("previewUnavailable")}</p>
              </div>
            )
          ) : bodyView === "pretty" && parsedJson.ok ? (
            <div className="ac-json-tree">
              <JsonTreeNode
                key={`${response.timestamp}-${collapseSignal.version}`}
                value={parsedJson.data}
                depth={0}
                collapseSignal={collapseSignal}
                searchQuery={searchQuery}
                isLast
              />
            </div>
          ) : bodyView === "pretty" &&
            (response.bodyKind === "xml" || response.bodyKind === "html") ? (
            <pre className="ac-response-pre">
              <code>{renderHighlightedMarkup(prettyText, searchQuery)}</code>
            </pre>
          ) : (
            <pre className="ac-response-pre">
              <code>
                {highlightSearchText(
                  bodyView === "raw" ? response.bodyText : prettyText,
                  searchQuery,
                ) || "(empty)"}
              </code>
            </pre>
          )
        ) : response.headers.length === 0 ? (
          <div className="ac-response-placeholder">
            <p className="ac-muted-note">{t("responseHeadersEmpty")}</p>
          </div>
        ) : (
          <div className="ac-resp-headers-wrap">
            <table className="ac-resp-headers-table">
              <thead>
                <tr>
                  <th>{t("kvKey")}</th>
                  <th>{t("kvValue")}</th>
                  <th className="ac-kv-col-act" aria-label={t("copyHeader")} />
                </tr>
              </thead>
              <tbody>
                {response.headers.map((h, idx) => (
                  <tr key={`${h.key}-${idx}`}>
                    <td className="ac-resp-header-key">{h.key}</td>
                    <td className="ac-resp-header-val">{h.value}</td>
                    <td className="ac-kv-col-act">
                      <button
                        type="button"
                        className="ac-icon-btn"
                        onClick={() => onCopyHeader(h.key, h.value)}
                        title={t("copyHeader")}
                        aria-label={t("copyHeader")}
                      >
                        <Copy size={13} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
