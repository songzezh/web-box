/**
 * @file Collapsible left workbench sidebar with prominent Import button (and drag-drop support),
 * Collections tree & Session History tabs, keyword/method filtering, and collection actions.
 *
 * 左侧可折叠工作台侧边栏：提供显著导入入口与拖拽导入、集合树/会话历史双 Tab 及关键词与 Method 过滤。
 */
import { useMemo, useState, type DragEvent } from "react";
import {
  ChevronDown,
  ChevronRight,
  Clock,
  Download,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  History,
  Layers,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  HTTP_METHODS,
  type ActiveRequestRef,
  type ApiCollection,
  type CollectionNode,
  type HttpMethod,
  type SessionHistoryItem,
  type SidebarTab,
} from "../types";
import { useApiClientTranslation } from "../i18n";
import {
  countRequestsInNodes,
  filterCollectionNodes,
} from "../utils/collectionTree";
import { formatDuration } from "../utils/formatters";

export interface WorkbenchSidebarProps {
  collections: ApiCollection[];
  history: SessionHistoryItem[];
  activeRef: ActiveRequestRef | null;
  onOpenImport: () => void;
  onDropFiles: (files: FileList) => void;
  onCreateCollection: () => void;
  onRemoveCollection: (collectionId: string) => void;
  onExportCollection: (collectionId: string) => void;
  onOpenCollectionVars: (collectionId: string) => void;
  onAddRequest: (collectionId: string, folderId: string | null) => void;
  onAddFolder: (collectionId: string, parentFolderId: string | null) => void;
  onDeleteNode: (collectionId: string, nodeId: string) => void;
  onSelectRequest: (collectionId: string, itemId: string) => void;
  onNewScratchRequest: () => void;
  onSelectHistory: (item: SessionHistoryItem) => void;
  onDeleteHistory: (historyId: string) => void;
  onClearHistory: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

function getStatusClass(status: number, hasError: boolean): string {
  if (hasError || status === 0) return "ac-status--err";
  if (status >= 200 && status < 300) return "ac-status--2xx";
  if (status >= 300 && status < 400) return "ac-status--3xx";
  if (status >= 400 && status < 500) return "ac-status--4xx";
  return "ac-status--5xx";
}

function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  } catch {
    return "";
  }
}

export default function WorkbenchSidebar({
  collections,
  history,
  activeRef,
  onOpenImport,
  onDropFiles,
  onCreateCollection,
  onRemoveCollection,
  onExportCollection,
  onOpenCollectionVars,
  onAddRequest,
  onAddFolder,
  onDeleteNode,
  onSelectRequest,
  onNewScratchRequest,
  onSelectHistory,
  onDeleteHistory,
  onClearHistory,
  mobileOpen,
  onCloseMobile,
}: WorkbenchSidebarProps) {
  const { t } = useApiClientTranslation();
  const [activeTab, setActiveTab] = useState<SidebarTab>("collections");
  const [keyword, setKeyword] = useState("");
  const [methodFilter, setMethodFilter] = useState<HttpMethod | "ALL">("ALL");
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [dragOver, setDragOver] = useState(false);

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const filteredCollections = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    if (!q && methodFilter === "ALL") return collections;
    return collections
      .map((col) => {
        const colNameMatches = !q || col.name.toLowerCase().includes(q);
        const filteredItems = filterCollectionNodes(
          col.items,
          colNameMatches && methodFilter === "ALL" ? "" : keyword,
          methodFilter,
        );
        if (
          filteredItems.length === 0 &&
          !(colNameMatches && methodFilter === "ALL")
        ) {
          return null;
        }
        return { ...col, items: filteredItems };
      })
      .filter((c): c is ApiCollection => c !== null);
  }, [collections, keyword, methodFilter]);

  const filteredHistory = useMemo(() => {
    const q = keyword.trim().toLowerCase();
    return history.filter((item) => {
      const matchesMethod =
        methodFilter === "ALL" || item.executed.method === methodFilter;
      const matchesKeyword =
        !q ||
        item.requestSnapshot.name.toLowerCase().includes(q) ||
        item.executed.url.toLowerCase().includes(q) ||
        String(item.response.status).includes(q);
      return matchesMethod && matchesKeyword;
    });
  }, [history, keyword, methodFilter]);

  const handleDragOver = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    if (!dragOver) setDragOver(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragOver(false);
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFiles(e.dataTransfer.files);
    }
  };

  const renderNodes = (
    collectionId: string,
    nodes: CollectionNode[],
    depth: number,
  ) => {
    return nodes.map((node) => {
      if (node.kind === "folder") {
        const isCollapsed = Boolean(collapsedIds[node.id]);
        return (
          <div key={node.id} className="ac-tree-group">
            <div
              className="ac-tree-row ac-tree-folder"
              style={{ paddingLeft: `${8 + depth * 14}px` }}
            >
              <button
                type="button"
                className="ac-tree-label-btn"
                onClick={() => toggleCollapse(node.id)}
                aria-expanded={!isCollapsed}
              >
                {isCollapsed ? (
                  <ChevronRight size={14} aria-hidden="true" />
                ) : (
                  <ChevronDown size={14} aria-hidden="true" />
                )}
                {isCollapsed ? (
                  <Folder size={14} aria-hidden="true" />
                ) : (
                  <FolderOpen size={14} aria-hidden="true" />
                )}
                <span className="ac-tree-name">{node.name}</span>
              </button>
              <div className="ac-tree-actions">
                <button
                  type="button"
                  className="ac-icon-btn"
                  onClick={() => onAddRequest(collectionId, node.id)}
                  title={t("addRequestToCollection")}
                  aria-label={t("addRequestToCollection")}
                >
                  <Plus size={12} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="ac-icon-btn ac-icon-btn--danger"
                  onClick={() => onDeleteNode(collectionId, node.id)}
                  title={t("deleteItem")}
                  aria-label={t("deleteItem")}
                >
                  <Trash2 size={12} aria-hidden="true" />
                </button>
              </div>
            </div>
            {!isCollapsed && (
              <div className="ac-tree-children">
                {renderNodes(collectionId, node.items, depth + 1)}
              </div>
            )}
          </div>
        );
      }

      const isActive =
        activeRef?.collectionId === collectionId &&
        activeRef?.itemId === node.id;

      return (
        <div
          key={node.id}
          className={`ac-tree-row ac-tree-request${isActive ? " is-active" : ""}`}
          style={{ paddingLeft: `${12 + depth * 14}px` }}
        >
          <button
            type="button"
            className="ac-tree-label-btn"
            onClick={() => {
              onSelectRequest(collectionId, node.id);
              onCloseMobile();
            }}
            title={`${node.request.method} ${node.request.url || node.request.name}`}
          >
            <span
              className={`ac-method-badge ac-method--${node.request.method.toLowerCase()}`}
            >
              {node.request.method}
            </span>
            <span className="ac-tree-name">{node.request.name}</span>
          </button>
          <div className="ac-tree-actions">
            <button
              type="button"
              className="ac-icon-btn ac-icon-btn--danger"
              onClick={() => onDeleteNode(collectionId, node.id)}
              title={t("deleteItem")}
              aria-label={t("deleteItem")}
            >
              <Trash2 size={12} aria-hidden="true" />
            </button>
          </div>
        </div>
      );
    });
  };

  return (
    <aside
      className={`ac-sidebar${mobileOpen ? " is-mobile-open" : ""}${dragOver ? " is-drag-over" : ""}`}
      aria-label={t("tabCollections")}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {/* Prominent Import CTA + quick creation actions */}
      <div className="ac-sidebar-top">
        <button
          type="button"
          className="ac-btn ac-btn--primary ac-sidebar-import-btn"
          onClick={onOpenImport}
        >
          <Upload size={14} aria-hidden="true" />
          <span>{t("importBtn")}</span>
        </button>
        <button
          type="button"
          className="ac-icon-btn"
          onClick={onNewScratchRequest}
          title={t("newRequest")}
          aria-label={t("newRequest")}
        >
          <FilePlus2 size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="ac-icon-btn"
          onClick={onCreateCollection}
          title={t("newCollection")}
          aria-label={t("newCollection")}
        >
          <FolderPlus size={15} aria-hidden="true" />
        </button>
        {mobileOpen && (
          <button
            type="button"
            className="ac-icon-btn ac-sidebar-mobile-close"
            onClick={onCloseMobile}
            aria-label={t("collapseSidebar")}
          >
            <X size={16} aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Collections / History Tabs */}
      <div className="ac-sidebar-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "collections"}
          className={`ac-sidebar-tab${activeTab === "collections" ? " is-active" : ""}`}
          onClick={() => setActiveTab("collections")}
        >
          <Layers size={13} aria-hidden="true" />
          <span>{t("tabCollections")}</span>
          {collections.length > 0 && (
            <span className="ac-count-pill">{collections.length}</span>
          )}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "history"}
          className={`ac-sidebar-tab${activeTab === "history" ? " is-active" : ""}`}
          onClick={() => setActiveTab("history")}
        >
          <History size={13} aria-hidden="true" />
          <span>{t("tabHistory")}</span>
          {history.length > 0 && (
            <span className="ac-count-pill">{history.length}</span>
          )}
        </button>
      </div>

      {/* Filter Bar */}
      <div className="ac-sidebar-filters">
        <div className="ac-search-box">
          <Search size={13} aria-hidden="true" className="ac-search-icon" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchPlaceholder")}
          />
          {keyword && (
            <button
              type="button"
              className="ac-search-clear"
              onClick={() => setKeyword("")}
              aria-label={t("clearHistory")}
            >
              <X size={12} aria-hidden="true" />
            </button>
          )}
        </div>
        <select
          className="ac-method-filter"
          value={methodFilter}
          onChange={(e) =>
            setMethodFilter(e.target.value as HttpMethod | "ALL")
          }
          aria-label="HTTP Method"
        >
          <option value="ALL">{t("filterAllMethods")}</option>
          {HTTP_METHODS.map((m) => (
            <option key={m} value={m}>
              {m}
            </option>
          ))}
        </select>
      </div>

      {/* Scrollable Body */}
      <div className="ac-sidebar-scroll">
        {dragOver && (
          <div className="ac-sidebar-drop-overlay">{t("dropHint")}</div>
        )}

        {activeTab === "collections" ? (
          filteredCollections.length === 0 ? (
            <div className="ac-sidebar-empty">
              <p className="ac-sidebar-empty-title">
                {t("collectionsEmptyTitle")}
              </p>
              <p className="ac-sidebar-empty-hint">
                {t("collectionsEmptyHint")}
              </p>
              <button
                type="button"
                className="ac-btn ac-btn--ghost ac-btn--sm"
                onClick={onCreateCollection}
              >
                <Plus size={13} aria-hidden="true" />
                <span>{t("newCollection")}</span>
              </button>
            </div>
          ) : (
            <div className="ac-collection-list">
              {filteredCollections.map((col) => {
                const isCollapsed = Boolean(collapsedIds[col.id]);
                const totalCount = countRequestsInNodes(col.items);
                return (
                  <div key={col.id} className="ac-collection-root">
                    <div className="ac-tree-row ac-collection-header">
                      <button
                        type="button"
                        className="ac-tree-label-btn"
                        onClick={() => toggleCollapse(col.id)}
                        aria-expanded={!isCollapsed}
                      >
                        {isCollapsed ? (
                          <ChevronRight size={14} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={14} aria-hidden="true" />
                        )}
                        <span className="ac-collection-title">{col.name}</span>
                        <span className="ac-collection-count">
                          {totalCount}
                        </span>
                      </button>
                      <div className="ac-tree-actions">
                        <button
                          type="button"
                          className="ac-icon-btn"
                          onClick={() => onAddRequest(col.id, null)}
                          title={t("addRequestToCollection")}
                          aria-label={t("addRequestToCollection")}
                        >
                          <Plus size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="ac-icon-btn"
                          onClick={() => onAddFolder(col.id, null)}
                          title={t("addFolderToCollection")}
                          aria-label={t("addFolderToCollection")}
                        >
                          <FolderPlus size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="ac-icon-btn"
                          onClick={() => onOpenCollectionVars(col.id)}
                          title={t("collectionVarsAction")}
                          aria-label={t("collectionVarsAction")}
                        >
                          <SlidersHorizontal size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="ac-icon-btn"
                          onClick={() => onExportCollection(col.id)}
                          title={t("exportCollectionAction")}
                          aria-label={t("exportCollectionAction")}
                        >
                          <Download size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="ac-icon-btn ac-icon-btn--danger"
                          onClick={() => onRemoveCollection(col.id)}
                          title={t("removeCollection")}
                          aria-label={t("removeCollection")}
                        >
                          <Trash2 size={12} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    {!isCollapsed && (
                      <div className="ac-tree-children">
                        {renderNodes(col.id, col.items, 1)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )
        ) : filteredHistory.length === 0 ? (
          <div className="ac-sidebar-empty">
            <p className="ac-sidebar-empty-title">{t("historyEmptyTitle")}</p>
            <p className="ac-sidebar-empty-hint">{t("historyEmptyHint")}</p>
          </div>
        ) : (
          <div className="ac-history-list">
            <div className="ac-history-toolbar">
              <span className="ac-history-count">
                {filteredHistory.length} / {history.length}
              </span>
              <button
                type="button"
                className="ac-btn ac-btn--ghost ac-btn--xs"
                onClick={onClearHistory}
              >
                <Trash2 size={12} aria-hidden="true" />
                <span>{t("clearHistory")}</span>
              </button>
            </div>
            {filteredHistory.map((item) => (
              <div key={item.id} className="ac-history-row">
                <button
                  type="button"
                  className="ac-history-main"
                  onClick={() => {
                    onSelectHistory(item);
                    onCloseMobile();
                  }}
                >
                  <div className="ac-history-top">
                    <span
                      className={`ac-method-badge ac-method--${item.executed.method.toLowerCase()}`}
                    >
                      {item.executed.method}
                    </span>
                    <span
                      className={`ac-status-chip ${getStatusClass(item.response.status, Boolean(item.response.error))}`}
                    >
                      {item.response.error ? "ERR" : item.response.status}
                    </span>
                    <span className="ac-history-meta">
                      {formatDuration(item.response.durationMs)}
                    </span>
                    <span className="ac-history-time">
                      <Clock size={10} aria-hidden="true" />
                      {formatShortTime(item.timestamp)}
                    </span>
                  </div>
                  <div className="ac-history-url" title={item.executed.url}>
                    {item.executed.url || item.requestSnapshot.name}
                  </div>
                </button>
                <button
                  type="button"
                  className="ac-icon-btn ac-icon-btn--danger ac-history-del"
                  onClick={() => onDeleteHistory(item.id)}
                  title={t("deleteItem")}
                  aria-label={t("deleteItem")}
                >
                  <Trash2 size={12} aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
