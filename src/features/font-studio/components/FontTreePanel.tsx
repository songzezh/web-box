/**
 * @file Recursive directory tree panel (Files tab) for Font Studio.
 * Supports real-time search with auto-expand, expand/collapse all,
 * chunked background scan/verify progress bar with cancel, sync status badges,
 * and ↑/↓ keyboard navigation for rapid lazy font browsing.
 *
 * 字体目录树面板：支持实时搜索自动展开、全部展开/折叠、分段校验进度条、同步状态标识与键盘上下快速切换。
 */
import { useMemo, useState, type KeyboardEvent } from "react";
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  FileType,
  Folder,
  FolderOpen,
  X,
} from "lucide-react";
import type {
  DirectoryScanProgress,
  FontTreeNode,
} from "../../../types/fontStudio";
import {
  collectAllDirectoryIds,
  filterFontTree,
  flattenVisibleFontNodes,
} from "../../../utils/fontStudio/directoryScanner";
import { useFontStudioTranslation } from "../i18n";

interface FontTreePanelProps {
  rootName: string;
  tree: FontTreeNode[];
  selectedPath: string | null;
  loadingPath: string | null;
  scanProgress: DirectoryScanProgress | null;
  onSelectFontNode: (node: FontTreeNode) => void;
  onCancelScan?: () => void;
}

export default function FontTreePanel({
  rootName,
  tree,
  selectedPath,
  loadingPath,
  scanProgress,
  onSelectFontNode,
  onCancelScan,
}: FontTreePanelProps) {
  const { t } = useFontStudioTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedDirs, setExpandedDirs] = useState<Set<string>>(
    () => new Set(collectAllDirectoryIds(tree)),
  );

  // Keep newly discovered directories expanded when tree updates
  const allDirIds = useMemo(() => collectAllDirectoryIds(tree), [tree]);

  const { filtered, autoExpandIds } = useMemo(
    () => filterFontTree(tree, searchQuery),
    [tree, searchQuery],
  );

  const effectiveExpanded = useMemo(() => {
    if (searchQuery.trim()) return autoExpandIds;
    return expandedDirs;
  }, [searchQuery, autoExpandIds, expandedDirs]);

  const visibleFonts = useMemo(
    () => flattenVisibleFontNodes(filtered, effectiveExpanded),
    [filtered, effectiveExpanded],
  );

  function toggleDir(dirId: string) {
    setExpandedDirs((prev) => {
      const next = new Set(prev);
      if (next.has(dirId)) {
        next.delete(dirId);
      } else {
        next.add(dirId);
      }
      return next;
    });
  }

  function handleExpandAll() {
    setExpandedDirs(new Set(allDirIds));
  }

  function handleCollapseAll() {
    setExpandedDirs(new Set());
  }

  function handleTreeKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (visibleFonts.length === 0) return;
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const currentIdx = visibleFonts.findIndex(
      (node) => node.relativePath === selectedPath,
    );
    const delta = e.key === "ArrowDown" ? 1 : -1;
    const nextIdx =
      currentIdx < 0
        ? 0
        : (currentIdx + delta + visibleFonts.length) % visibleFonts.length;
    const target = visibleFonts[nextIdx];
    if (target && target.syncStatus !== "missing") {
      onSelectFontNode(target);
    }
  }

  const isScanning =
    scanProgress &&
    (scanProgress.phase === "collecting" || scanProgress.phase === "verifying");

  const progressPct =
    scanProgress && scanProgress.total > 0
      ? Math.min(
          100,
          Math.round((scanProgress.scanned / scanProgress.total) * 100),
        )
      : 0;

  function renderNodes(nodes: FontTreeNode[], depth: number) {
    return nodes.map((node) => {
      if (node.type === "directory") {
        const isOpen = effectiveExpanded.has(node.id);
        return (
          <div key={node.id} className="fs-tree-branch">
            <button
              type="button"
              className="fs-tree-row fs-tree-row--dir"
              style={{ paddingLeft: `${8 + depth * 14}px` }}
              aria-expanded={isOpen}
              onClick={() => toggleDir(node.id)}
            >
              {isOpen ? (
                <ChevronDown
                  size={13}
                  className="fs-tree-chevron"
                  aria-hidden="true"
                />
              ) : (
                <ChevronRight
                  size={13}
                  className="fs-tree-chevron"
                  aria-hidden="true"
                />
              )}
              {isOpen ? (
                <FolderOpen
                  size={14}
                  className="fs-tree-icon"
                  aria-hidden="true"
                />
              ) : (
                <Folder size={14} className="fs-tree-icon" aria-hidden="true" />
              )}
              <span className="fs-tree-label" title={node.relativePath}>
                {node.name}
              </span>
              <span className="fs-tree-count fs-mono">
                {node.fontCount ?? 0}
              </span>
            </button>
            {isOpen && node.children && node.children.length > 0 && (
              <div className="fs-tree-children">
                {renderNodes(node.children, depth + 1)}
              </div>
            )}
          </div>
        );
      }

      const isSelected = selectedPath === node.relativePath;
      const isLoading = loadingPath === node.relativePath;
      const isMissing = node.syncStatus === "missing";
      const formatLabel = (node.entry?.format ?? "unknown").toUpperCase();
      const subtitle =
        node.entry?.familyName &&
        node.entry.familyName.toLowerCase() !==
          node.name.replace(/\.(ttf|otf|woff2?)$/i, "").toLowerCase()
          ? node.entry.familyName
          : null;

      return (
        <button
          key={node.id}
          type="button"
          className={`fs-tree-row fs-tree-row--font${isSelected ? " is-active" : ""}${isMissing ? " is-missing" : ""}`}
          style={{ paddingLeft: `${22 + depth * 14}px` }}
          disabled={isMissing}
          aria-current={isSelected ? "true" : undefined}
          title={
            isMissing
              ? t("statusMissingHint", { path: node.relativePath })
              : node.relativePath
          }
          onClick={() => onSelectFontNode(node)}
        >
          <FileType size={13} className="fs-tree-icon" aria-hidden="true" />
          <span className="fs-tree-font-meta">
            <span className="fs-tree-label">{node.name}</span>
            {subtitle && <span className="fs-tree-sub">{subtitle}</span>}
          </span>
          <span className="fs-tree-badges">
            {isLoading && <span className="fs-sync-dot fs-sync-dot--loading" />}
            {node.entry?.isVariable && (
              <span className="fs-format-badge fs-format-badge--vf">VF</span>
            )}
            <span className="fs-format-badge">{formatLabel}</span>
            {node.syncStatus === "added" && (
              <span
                className="fs-sync-pill fs-sync-pill--added"
                title={t("statusAdded")}
              >
                +
              </span>
            )}
            {node.syncStatus === "modified" && (
              <span
                className="fs-sync-pill fs-sync-pill--modified"
                title={t("statusModified")}
              >
                M
              </span>
            )}
            {node.syncStatus === "missing" && (
              <span
                className="fs-sync-pill fs-sync-pill--missing"
                title={t("statusMissing")}
              >
                !
              </span>
            )}
          </span>
        </button>
      );
    });
  }

  return (
    <div className="fs-tree-panel">
      {/* Tree Search & Expand/Collapse Header */}
      <div className="fs-tree-header">
        <input
          type="search"
          className="fs-tree-search"
          aria-label={t("searchTreePlaceholder")}
          placeholder={t("searchTreePlaceholder")}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
        <button
          type="button"
          className="fs-icon-btn"
          title={t("expandAll")}
          aria-label={t("expandAll")}
          disabled={allDirIds.length === 0}
          onClick={handleExpandAll}
        >
          <ChevronsUpDown size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          className="fs-icon-btn"
          title={t("collapseAll")}
          aria-label={t("collapseAll")}
          disabled={allDirIds.length === 0}
          onClick={handleCollapseAll}
        >
          <ChevronsDownUp size={14} aria-hidden="true" />
        </button>
      </div>

      {/* Live Chunked Scan/Verify Progress Bar */}
      {isScanning && (
        <div className="fs-scan-bar" role="status">
          <div className="fs-scan-bar-row">
            <span className="fs-scan-bar-text fs-mono">
              {scanProgress.phase === "collecting"
                ? t("scanningCount", { count: scanProgress.scanned })
                : t("verifyingProgress", {
                    scanned: scanProgress.scanned,
                    total: scanProgress.total,
                  })}
            </span>
            {onCancelScan && (
              <button
                type="button"
                className="fs-scan-cancel"
                aria-label={t("cancelScan")}
                title={t("cancelScan")}
                onClick={onCancelScan}
              >
                <X size={12} aria-hidden="true" />
              </button>
            )}
          </div>
          <div className="fs-scan-track">
            <div
              className={`fs-scan-fill${scanProgress.phase === "collecting" ? " is-indeterminate" : ""}`}
              style={
                scanProgress.phase === "verifying"
                  ? { width: `${progressPct}%` }
                  : undefined
              }
            />
          </div>
        </div>
      )}

      {/* Root Folder Caption */}
      {rootName && (
        <div className="fs-tree-root-bar">
          <span className="fs-tree-root-name" title={rootName}>
            {rootName}
          </span>
          <span className="fs-kv-label fs-mono">{t("treeNavHint")}</span>
        </div>
      )}

      {/* Scrollable Tree Container (Keyboard ↑/↓ Enabled) */}
      <div
        className="fs-tree-scroll"
        tabIndex={0}
        role="tree"
        aria-label={t("tabFiles")}
        onKeyDown={handleTreeKeyDown}
      >
        {filtered.length === 0 ? (
          <div className="fs-tree-empty">{t("noTreeMatches")}</div>
        ) : (
          renderNodes(filtered, 0)
        )}
      </div>
    </div>
  );
}
