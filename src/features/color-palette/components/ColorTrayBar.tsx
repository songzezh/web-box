/**
 * @file Global compact Single Color Tray bar positioned directly beneath the Color Palette
 * top tab bar. Maintains a strictly fixed single-row height (Zero Layout Shift across all
 * tabs and empty/populated states), supports manual color addition, horizontal swatch
 * scrolling, light/dark anti-blend borders, a lightweight floating Popover action menu,
 * and one-click "Build Palette" synthesis into the main editor. Purely in-memory.
 *
 * 全局紧凑单色暂存条（Color Tray）：固定单行高度（切换 Tab 与空/有色态零布局抖动），支持手动录入色值、横向滚动色块、极浅/极深色防融合内描边、点击弹出轻量操作菜单（复制 HEX / 设为画板主色 / 在色彩转换中打开 / 潘通色卡预览 / 排序 / 移除）及一键「合成配色」载入主画板（纯内存无持久化）。
 */
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Copy,
  CreditCard,
  Layers,
  Plus,
  Trash2,
} from "lucide-react";
import {
  DEFAULT_BASE_COLOR,
  getRelativeLuminance,
  parseColorInput,
} from "../colorMath.ts";
import { MIN_SYNTH_PALETTE_COLORS } from "../colorTray.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { ColorFormat, SavedSingleColor } from "../types.ts";

export interface ColorTrayBarProps {
  colors: SavedSingleColor[];
  highlightedId: string | null;
  maxColors: number;
  onAddManualColor: (hex: string) => void;
  onCopyColor: (value: string, format?: ColorFormat) => void;
  onApplyToEditor: (hex: string, name?: string) => void;
  onOpenInConverter: (hex: string) => void;
  onPreviewPantone: (color: SavedSingleColor) => void;
  onRemoveColor: (id: string) => void;
  onReorderColors: (fromIndex: number, toIndex: number) => void;
  onSynthesizePalette: () => void;
  onClearColors: () => void;
}

interface PopoverAnchor {
  top: number;
  left: number;
}

function computeFixedAnchor(
  trigger: HTMLElement,
  popoverWidth: number,
): PopoverAnchor {
  const rect = trigger.getBoundingClientRect();
  const viewportWidth =
    typeof window !== "undefined" ? window.innerWidth : 1024;
  const rawLeft = rect.left + rect.width / 2 - popoverWidth / 2;
  const clampedLeft = Math.max(
    12,
    Math.min(rawLeft, viewportWidth - popoverWidth - 12),
  );
  return {
    top: rect.bottom + 8,
    left: clampedLeft,
  };
}

export default function ColorTrayBar({
  colors,
  highlightedId,
  maxColors,
  onAddManualColor,
  onCopyColor,
  onApplyToEditor,
  onOpenInConverter,
  onPreviewPantone,
  onRemoveColor,
  onReorderColors,
  onSynthesizePalette,
  onClearColors,
}: ColorTrayBarProps) {
  const { label } = useColorPaletteTranslation();
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [menuAnchor, setMenuAnchor] = useState<PopoverAnchor | null>(null);
  const [manualOpen, setManualOpen] = useState<boolean>(false);
  const [manualAnchor, setManualAnchor] = useState<PopoverAnchor | null>(null);
  const [manualInput, setManualInput] = useState<string>("");
  const [manualPickerHex, setManualPickerHex] =
    useState<string>(DEFAULT_BASE_COLOR);
  const [manualInvalid, setManualInvalid] = useState<boolean>(false);

  const popoverRef = useRef<HTMLDivElement>(null);
  const manualPopoverRef = useRef<HTMLDivElement>(null);

  const activeItemIndex = openMenuId
    ? colors.findIndex((item) => item.id === openMenuId)
    : -1;
  const activeItem = activeItemIndex >= 0 ? colors[activeItemIndex] : null;

  useEffect(() => {
    if (!openMenuId && !manualOpen) return;

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (openMenuId && popoverRef.current?.contains(target)) return;
      if (manualOpen && manualPopoverRef.current?.contains(target)) return;
      if (
        target instanceof HTMLElement &&
        target.closest(".cp-tray-swatch-btn, .cp-tray-manual-trigger")
      ) {
        return;
      }
      setOpenMenuId(null);
      setManualOpen(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenuId(null);
        setManualOpen(false);
      }
    };

    const handleScrollOrResize = () => {
      setOpenMenuId(null);
      setManualOpen(false);
    };

    document.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, {
      passive: true,
      capture: true,
    });
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [openMenuId, manualOpen]);

  const handleToggleSwatchMenu = (
    item: SavedSingleColor,
    trigger: HTMLButtonElement,
  ) => {
    setManualOpen(false);
    if (openMenuId === item.id) {
      setOpenMenuId(null);
      return;
    }
    setMenuAnchor(computeFixedAnchor(trigger, 214));
    setOpenMenuId(item.id);
  };

  const handleToggleManual = (trigger: HTMLButtonElement) => {
    setOpenMenuId(null);
    if (manualOpen) {
      setManualOpen(false);
      return;
    }
    setManualInvalid(false);
    setManualAnchor(computeFixedAnchor(trigger, 256));
    setManualOpen(true);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const candidate = manualInput.trim() || manualPickerHex;
    const parsed = parseColorInput(candidate);
    if (!parsed) {
      setManualInvalid(true);
      return;
    }
    onAddManualColor(parsed);
    setManualInput("");
    setManualInvalid(false);
    setManualOpen(false);
  };

  const canSynthesize = colors.length >= MIN_SYNTH_PALETTE_COLORS;
  const isFull = colors.length >= maxColors;

  return (
    <div
      className={`cp-tray-bar${colors.length === 0 ? " is-empty" : ""}`}
      role="region"
      aria-label={label("trayLabel")}
    >
      {colors.length === 0 ? (
        <>
          <div className="cp-tray-empty-copy">
            <span className="cp-tray-dot-placeholder" aria-hidden="true" />
            <span className="cp-tray-empty-text">
              {label("trayEmptyGuide")}
            </span>
          </div>
          <div className="cp-tray-actions">
            <button
              type="button"
              className="cp-tray-btn cp-tray-manual-trigger"
              onClick={(e) => handleToggleManual(e.currentTarget)}
            >
              <Plus size={13} aria-hidden="true" />
              <span>{label("trayAddManual")}</span>
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="cp-tray-left">
            <span className="cp-tray-badge">
              {label("trayCountLabel", { count: colors.length })}
            </span>
            <button
              type="button"
              className="cp-tray-icon-btn cp-tray-manual-trigger"
              onClick={(e) => handleToggleManual(e.currentTarget)}
              disabled={isFull}
              aria-label={label("trayAddManual")}
              title={label("trayAddManual")}
            >
              <Plus size={13} aria-hidden="true" />
            </button>
          </div>

          <div
            className="cp-tray-swatches"
            role="list"
            aria-label={label("trayLabel")}
          >
            {colors.map((item) => {
              const lum = getRelativeLuminance(item.hex);
              const edgeHint =
                lum > 0.82 ? "light" : lum < 0.08 ? "dark" : undefined;
              const isOpen = openMenuId === item.id;
              const isHighlighted = highlightedId === item.id;
              const tooltipText = item.name
                ? `${item.name} · ${item.hex}`
                : item.hex;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="listitem"
                  className={`cp-tray-swatch-btn${isOpen ? " is-open" : ""}${isHighlighted ? " is-highlighted" : ""}`}
                  style={{ backgroundColor: item.hex }}
                  data-tray-hex={item.hex}
                  data-edge={edgeHint}
                  aria-label={tooltipText}
                  aria-expanded={isOpen}
                  aria-haspopup="menu"
                  title={tooltipText}
                  onClick={(e) => handleToggleSwatchMenu(item, e.currentTarget)}
                />
              );
            })}
          </div>

          <div className="cp-tray-actions">
            <button
              type="button"
              className="cp-tray-btn cp-tray-btn-primary"
              disabled={!canSynthesize}
              title={label("traySynthesizeTitle")}
              onClick={() => {
                setOpenMenuId(null);
                onSynthesizePalette();
              }}
            >
              <Layers size={13} aria-hidden="true" />
              <span>{label("traySynthesize")}</span>
            </button>
            <button
              type="button"
              className="cp-tray-btn cp-tray-btn-ghost"
              onClick={() => {
                setOpenMenuId(null);
                onClearColors();
              }}
            >
              <Trash2 size={13} aria-hidden="true" />
              <span>{label("trayClear")}</span>
            </button>
          </div>
        </>
      )}

      {/* Lightweight swatch action Popover */}
      {activeItem && menuAnchor && (
        <div
          ref={popoverRef}
          className="cp-tray-popover"
          role="menu"
          aria-label={activeItem.name || activeItem.hex}
          style={{ top: `${menuAnchor.top}px`, left: `${menuAnchor.left}px` }}
        >
          <div className="cp-tray-popover-head">
            <span
              className="cp-tray-popover-dot"
              style={{ backgroundColor: activeItem.hex }}
              aria-hidden="true"
            />
            <div className="cp-tray-popover-meta">
              {activeItem.name && (
                <span className="cp-tray-popover-name">{activeItem.name}</span>
              )}
              <span className="cp-tray-popover-hex cp-mono">
                {activeItem.hex}
              </span>
            </div>
          </div>

          <button
            type="button"
            role="menuitem"
            className="cp-tray-popover-item"
            onClick={() => {
              onCopyColor(activeItem.hex, "hex");
              setOpenMenuId(null);
            }}
          >
            <Copy size={13} aria-hidden="true" />
            <span>{label("trayActionCopyHex")}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="cp-tray-popover-item"
            onClick={() => {
              onApplyToEditor(activeItem.hex, activeItem.name);
              setOpenMenuId(null);
            }}
          >
            <ArrowUpRight size={13} aria-hidden="true" />
            <span>{label("trayActionSetBase")}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="cp-tray-popover-item"
            onClick={() => {
              onOpenInConverter(activeItem.hex);
              setOpenMenuId(null);
            }}
          >
            <ArrowLeftRight size={13} aria-hidden="true" />
            <span>{label("trayActionOpenConverter")}</span>
          </button>

          <button
            type="button"
            role="menuitem"
            className="cp-tray-popover-item"
            onClick={() => {
              onPreviewPantone(activeItem);
              setOpenMenuId(null);
            }}
          >
            <CreditCard size={13} aria-hidden="true" />
            <span>{label("trayActionPantone")}</span>
          </button>

          {colors.length > 1 && (
            <div className="cp-tray-popover-reorder">
              <button
                type="button"
                role="menuitem"
                className="cp-tray-popover-mini"
                disabled={activeItemIndex <= 0}
                onClick={() =>
                  onReorderColors(activeItemIndex, activeItemIndex - 1)
                }
              >
                <ArrowLeft size={12} aria-hidden="true" />
                <span>{label("trayActionMoveLeft")}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="cp-tray-popover-mini"
                disabled={activeItemIndex >= colors.length - 1}
                onClick={() =>
                  onReorderColors(activeItemIndex, activeItemIndex + 1)
                }
              >
                <span>{label("trayActionMoveRight")}</span>
                <ArrowRight size={12} aria-hidden="true" />
              </button>
            </div>
          )}

          <button
            type="button"
            role="menuitem"
            className="cp-tray-popover-item is-danger"
            onClick={() => {
              onRemoveColor(activeItem.id);
              setOpenMenuId(null);
            }}
          >
            <Trash2 size={13} aria-hidden="true" />
            <span>{label("trayActionRemove")}</span>
          </button>
        </div>
      )}

      {/* Lightweight manual add color Popover */}
      {manualOpen && manualAnchor && (
        <div
          ref={manualPopoverRef}
          className="cp-tray-popover cp-tray-manual-popover"
          role="dialog"
          aria-label={label("trayAddManual")}
          style={{
            top: `${manualAnchor.top}px`,
            left: `${manualAnchor.left}px`,
          }}
        >
          <form className="cp-tray-manual-form" onSubmit={handleManualSubmit}>
            <div className="cp-tray-manual-row">
              <input
                type="color"
                className="cp-tray-manual-color"
                aria-label={label("trayAddManual")}
                value={manualPickerHex}
                onChange={(e) => {
                  const next = e.target.value.toUpperCase();
                  setManualPickerHex(next);
                  setManualInput(next);
                  setManualInvalid(false);
                }}
              />
              <input
                type="text"
                className={`cp-text-input cp-mono cp-tray-manual-input${manualInvalid ? " is-invalid" : ""}`}
                value={manualInput}
                placeholder={label("trayManualPlaceholder")}
                aria-label={label("trayManualPlaceholder")}
                onChange={(e) => {
                  setManualInput(e.target.value);
                  setManualInvalid(false);
                }}
                autoFocus
                spellCheck={false}
              />
            </div>
            {manualInvalid && (
              <span className="cp-error-text" role="alert">
                {label("trayManualInvalid")}
              </span>
            )}
            <button
              type="submit"
              className="cp-tray-btn cp-tray-btn-primary cp-tray-manual-submit"
            >
              <Plus size={13} aria-hidden="true" />
              <span>{label("trayManualConfirm")}</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
