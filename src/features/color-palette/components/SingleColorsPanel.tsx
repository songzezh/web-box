/**
 * @file Typical Single Colors reference panel featuring Uiverse.io-inspired Dock wave
 * hover magnification (`scale(1.5)` + adjacent `1.3` / `1.15` cascade), readable
 * light/dark adaptive tooltips, auto-resetting copy feedback, group filtering, local
 * search, and one-click "Set as Base Color" linkage to the main generator.
 *
 * 典型单色库面板：基于独立 JSON 数据按分组渲染波浪式放大色条（Dock 动效），支持关键词搜索、分组筛选、亮/暗自适应悬浮气泡、点击复制自动复位及一键设为画板主色（纯内存无持久化）。
 */
import {
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import {
  AlertCircle,
  ArrowUpRight,
  BookmarkCheck,
  BookmarkPlus,
  Copy,
  RefreshCw,
  Search,
  X,
} from "lucide-react";
import { getRelativeLuminance } from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import { resolveLocalizedText } from "../paletteRepository.ts";
import {
  filterSingleColors,
  groupSingleColors,
} from "../singleColorCatalog.ts";
import { useSingleColors } from "../singleColorRepository.ts";
import type { ColorFormat, SingleColorItem } from "../types.ts";
import SingleColorPantoneModal from "./SingleColorPantoneModal.tsx";

interface SingleColorsPanelProps {
  onCopyColor: (value: string, format?: ColorFormat) => void;
  onUseAsBaseColor: (hex: string, displayName: string) => void;
  isSavedInTray?: (hex: string) => boolean;
  onSaveToTray?: (hex: string, name?: string) => void;
}

function getEdgeHint(hex: string): "light" | "dark" | undefined {
  const lum = getRelativeLuminance(hex);
  if (lum > 0.78) return "light";
  if (lum < 0.04) return "dark";
  return undefined;
}

export default function SingleColorsPanel({
  onCopyColor,
  onUseAsBaseColor,
  isSavedInTray,
  onSaveToTray,
}: SingleColorsPanelProps) {
  const { isZh, label } = useColorPaletteTranslation();
  const { status, groups, colors, retry } = useSingleColors();
  const [groupId, setGroupId] = useState<string>("all");
  const [query, setQuery] = useState<string>("");
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<{
    item: SingleColorItem;
    groupLabel: string;
  } | null>(null);

  const filteredColors = useMemo(
    () => filterSingleColors(colors, groupId, query),
    [colors, groupId, query],
  );

  const groupedRows = useMemo(
    () => groupSingleColors(groups, filteredColors),
    [groups, filteredColors],
  );

  const inspectedColor: SingleColorItem | null = useMemo(() => {
    if (filteredColors.length === 0) return null;
    if (activeKey) {
      const found = filteredColors.find(
        (item) => `${item.group}:${item.hex}` === activeKey,
      );
      if (found) return found;
    }
    return filteredColors[0] ?? null;
  }, [filteredColors, activeKey]);

  const formatDisplayName = (item: SingleColorItem) =>
    isZh ? item.name : (item.enName ?? item.name);

  const handleOpenPantoneCard = (item: SingleColorItem, groupLabel: string) => {
    const key = `${item.group}:${item.hex}`;
    setActiveKey(key);
    setSelectedColor({ item, groupLabel });
  };

  return (
    <section className="cp-singles" aria-label={label("tabSingles")}>
      <div className="cp-classics-controls">
        <div className="cp-search-wrap">
          <Search size={15} className="cp-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="cp-search-input"
            value={query}
            placeholder={label("singlesSearchPlaceholder")}
            aria-label={label("singlesSearchPlaceholder")}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="cp-search-clear"
              onClick={() => setQuery("")}
              aria-label={label("classicsSearchClear")}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="cp-classics-filter-row">
          <div
            className="cp-category-pills"
            role="group"
            aria-label={label("tabSingles")}
          >
            <button
              type="button"
              className={`cp-pill-btn${groupId === "all" ? " is-active" : ""}`}
              aria-pressed={groupId === "all"}
              onClick={() => setGroupId("all")}
            >
              {label("singlesAllGroups")}
            </button>
            {groups.map((grp) => (
              <button
                key={grp.id}
                type="button"
                className={`cp-pill-btn${groupId === grp.id ? " is-active" : ""}`}
                aria-pressed={groupId === grp.id}
                onClick={() => setGroupId(grp.id)}
              >
                {resolveLocalizedText(grp.name, isZh)}
              </button>
            ))}
          </div>
          <span className="cp-classics-total">
            {label("singlesCount", { count: filteredColors.length })}
          </span>
        </div>
      </div>

      {inspectedColor && status === "ready" && (
        <div className="cp-singles-inspector" aria-live="polite">
          <div className="cp-singles-inspector-info">
            <span
              className="cp-singles-inspector-dot"
              style={{ backgroundColor: inspectedColor.hex }}
              data-edge={getEdgeHint(inspectedColor.hex)}
              aria-hidden="true"
            />
            <strong className="cp-singles-inspector-name">
              {formatDisplayName(inspectedColor)}
            </strong>
            {isZh && inspectedColor.enName && (
              <span className="cp-singles-inspector-sub">
                {inspectedColor.enName}
              </span>
            )}
            <code className="cp-singles-inspector-hex cp-mono">
              {inspectedColor.hex}
            </code>
            {inspectedColor.note && (
              <span className="cp-singles-inspector-note">
                {inspectedColor.note}
              </span>
            )}
          </div>
          <div className="cp-singles-inspector-actions">
            {onSaveToTray && (
              <button
                type="button"
                className="cp-btn cp-btn-secondary cp-btn-sm"
                onClick={() =>
                  onSaveToTray(
                    inspectedColor.hex,
                    formatDisplayName(inspectedColor),
                  )
                }
              >
                {isSavedInTray?.(inspectedColor.hex) ? (
                  <BookmarkCheck size={13} aria-hidden="true" />
                ) : (
                  <BookmarkPlus size={13} aria-hidden="true" />
                )}
                <span>
                  {isSavedInTray?.(inspectedColor.hex)
                    ? label("traySavedBtn")
                    : label("traySaveBtn")}
                </span>
              </button>
            )}
            <button
              type="button"
              className="cp-btn cp-btn-secondary cp-btn-sm"
              onClick={() => onCopyColor(inspectedColor.hex, "hex")}
            >
              <Copy size={13} aria-hidden="true" />
              <span>{label("copyHex")}</span>
            </button>
            <button
              type="button"
              className="cp-btn cp-btn-primary cp-btn-sm"
              onClick={() =>
                onUseAsBaseColor(
                  inspectedColor.hex,
                  formatDisplayName(inspectedColor),
                )
              }
            >
              <ArrowUpRight size={13} aria-hidden="true" />
              <span>{label("singlesUseAsBase")}</span>
            </button>
          </div>
        </div>
      )}

      {status === "loading" ? (
        <div
          className="cp-dock-groups"
          role="status"
          aria-label={label("singlesLoading")}
        >
          {Array.from({ length: 3 }, (_, idx) => (
            <div key={idx} className="cp-dock-group cp-dock-skeleton">
              <div className="cp-skeleton-line cp-skeleton-title" />
              <div className="cp-dock-skeleton-bar" />
            </div>
          ))}
        </div>
      ) : status === "error" ? (
        <div className="cp-classics-empty" role="alert">
          <AlertCircle size={20} aria-hidden="true" />
          <p className="cp-classics-empty-title">
            {label("singlesLoadErrorTitle")}
          </p>
          <p className="cp-classics-empty-body">
            {label("singlesLoadErrorBody")}
          </p>
          <button
            type="button"
            className="cp-btn cp-btn-secondary"
            onClick={retry}
          >
            <RefreshCw size={14} aria-hidden="true" />
            <span>{label("classicsRetry")}</span>
          </button>
        </div>
      ) : groupedRows.length === 0 ? (
        <div className="cp-classics-empty" role="status">
          <p className="cp-classics-empty-title">
            {label("singlesEmptyTitle")}
          </p>
          <p className="cp-classics-empty-body">{label("singlesEmptyBody")}</p>
          <button
            type="button"
            className="cp-btn cp-btn-secondary"
            onClick={() => {
              setGroupId("all");
              setQuery("");
            }}
          >
            {label("classicsResetFilters")}
          </button>
        </div>
      ) : (
        <>
          <div className="cp-dock-groups">
            {groupedRows.map(({ group, items }) => {
              const groupName = resolveLocalizedText(group.name, isZh);
              return (
                <div
                  key={group.id}
                  className="cp-dock-group"
                  data-single-group={group.id}
                >
                  <div className="cp-dock-group-head">
                    <span className="cp-dock-group-label">{groupName}</span>
                    <span className="cp-dock-group-count">
                      {label("singlesCount", { count: items.length })}
                    </span>
                  </div>

                  <div className="cp-dock-scroll">
                    <div
                      className="cp-dock-items"
                      role="list"
                      aria-label={groupName}
                    >
                      {items.map((item) => {
                        const key = `${item.group}:${item.hex}`;
                        const displayName = formatDisplayName(item);
                        const edgeHint = getEdgeHint(item.hex);

                        return (
                          <button
                            key={key}
                            type="button"
                            role="listitem"
                            className="cp-dock-color"
                            style={
                              {
                                "--swatch-color": item.hex,
                              } as CSSProperties
                            }
                            data-color={item.hex}
                            data-edge={edgeHint}
                            aria-label={`${displayName} ${item.hex} — ${label("pantoneViewCard")}`}
                            onMouseEnter={() => setActiveKey(key)}
                            onFocus={() => setActiveKey(key)}
                            onClick={() =>
                              handleOpenPantoneCard(item, groupName)
                            }
                            onContextMenu={(e) => {
                              e.preventDefault();
                              setActiveKey(key);
                              onUseAsBaseColor(item.hex, displayName);
                            }}
                          >
                            <span
                              className="cp-dock-tooltip"
                              aria-hidden="true"
                            >
                              <span className="cp-dock-tooltip-name">
                                {displayName}
                              </span>
                              <span className="cp-dock-tooltip-hex cp-mono">
                                {item.hex}
                              </span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="cp-singles-hint">{label("singlesTipHint")}</p>
        </>
      )}

      {selectedColor && (
        <SingleColorPantoneModal
          color={selectedColor.item}
          groupLabel={selectedColor.groupLabel}
          savedInTray={isSavedInTray?.(selectedColor.item.hex)}
          onClose={() => setSelectedColor(null)}
          onCopyColor={onCopyColor}
          onUseAsBaseColor={onUseAsBaseColor}
          onSaveToTray={onSaveToTray}
        />
      )}
    </section>
  );
}
