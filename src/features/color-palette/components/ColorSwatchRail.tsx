/**
 * @file Minimalist responsive Color Swatch Rail shared by Palette Mode and Color Wheel Mode:
 * - Wide screens: vertical color columns arranged left-to-right (fixed height) + trailing `+` column.
 * - Narrow screens: horizontal color strips stacked top-to-bottom + trailing `+` strip.
 * - Strictly minimal content per swatch: 1 single-line formatted value (HEX/RGB/HSL/HSV) +
 *   compact 4-icon group (Copy, Lock/Unlock, Remove, Drag-to-Reorder) revealed cleanly via
 *   opacity on hover/focus without shifting layout geometry.
 *
 * 极简响应式色盘组件（色板模式与色轮模式共享）：宽屏纵向色柱从左到右并排、窄屏横向色条从上到下堆叠；每色块仅保留单行色值（HEX/RGB/HSL/HSV）与最多 4 个精简图标（复制、锁定、删除、拖拽排序），宽屏悬停/聚焦渐显零位移。
 */
import { useState, type DragEvent } from "react";
import {
  Blend,
  BookmarkPlus,
  Copy,
  Eye,
  GripVertical,
  Lock,
  Plus,
  Shuffle,
  Unlock,
  X,
} from "lucide-react";
import {
  formatColorBySpace,
  getReadableTextColor,
  getRelativeLuminance,
} from "../colorMath.ts";
import { MAX_PALETTE_BARS, MIN_PALETTE_BARS } from "../colorWheelHarmony.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type {
  ColorFormat,
  PaletteDisplayFormat,
  PaletteSwatch,
} from "../types.ts";

const DISPLAY_FORMATS: readonly PaletteDisplayFormat[] = [
  "hex",
  "rgb",
  "hsl",
  "hsv",
] as const;

export interface ColorSwatchRailProps {
  swatches: readonly PaletteSwatch[];
  activeIndex: number;
  displayFormat: PaletteDisplayFormat;
  onChangeDisplayFormat: (format: PaletteDisplayFormat) => void;
  onSelectIndex: (index: number) => void;
  onCopyValue: (value: string, format: ColorFormat) => void;
  onToggleLock: (index: number) => void;
  onRemoveIndex: (index: number) => void;
  onAddColor: () => void;
  onReorderSwatches: (fromIndex: number, toIndex: number) => void;
  onOpenDetailModal: () => void;
  onOpenInGradientStudio?: () => void;
  onSaveAllToTray: () => void;
  onRandomize: () => void;
}

export default function ColorSwatchRail({
  swatches,
  activeIndex,
  displayFormat,
  onChangeDisplayFormat,
  onSelectIndex,
  onCopyValue,
  onToggleLock,
  onRemoveIndex,
  onAddColor,
  onReorderSwatches,
  onOpenDetailModal,
  onOpenInGradientStudio,
  onSaveAllToTray,
  onRandomize,
}: ColorSwatchRailProps) {
  const { label } = useColorPaletteTranslation();
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const canRemove = swatches.length > MIN_PALETTE_BARS;
  const canAdd = swatches.length < MAX_PALETTE_BARS;

  const handleDragStart = (event: DragEvent<HTMLDivElement>, index: number) => {
    setDragIndex(index);
    event.dataTransfer.effectAllowed = "move";
    try {
      event.dataTransfer.setData("text/plain", String(index));
    } catch {
      /* Ignore synthetic DragEvent dataTransfer errors. */
    }
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>, index: number) => {
    event.preventDefault();
    if (dragIndex !== null && dragIndex !== index) {
      setDragOverIndex(index);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>, toIndex: number) => {
    event.preventDefault();
    if (dragIndex !== null && dragIndex !== toIndex) {
      onReorderSwatches(dragIndex, toIndex);
    }
    setDragIndex(null);
    setDragOverIndex(null);
  };

  const handleDragEnd = () => {
    setDragIndex(null);
    setDragOverIndex(null);
  };

  return (
    <div className="cp-rail-card" aria-label={label("swatchSection")}>
      {/* Compact single-row toolbar: Left format switch, Right Detail / Save / Randomize */}
      <div className="cp-rail-toolbar">
        <div
          className="cp-fmt-switch"
          role="group"
          aria-label={label("vbarsFormatLabel")}
        >
          {DISPLAY_FORMATS.map((fmt) => (
            <button
              key={fmt}
              type="button"
              className={`cp-fmt-btn${displayFormat === fmt ? " is-active" : ""}`}
              aria-pressed={displayFormat === fmt}
              data-display-format={fmt}
              onClick={() => onChangeDisplayFormat(fmt)}
            >
              {fmt.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="cp-rail-toolbar-actions">
          <button
            type="button"
            className="cp-rail-tool-btn is-primary"
            onClick={onOpenDetailModal}
          >
            <Eye size={14} aria-hidden="true" />
            <span>{label("railDetailBtn")}</span>
          </button>

          {onOpenInGradientStudio && (
            <button
              type="button"
              className="cp-rail-tool-btn"
              onClick={onOpenInGradientStudio}
              title={label("railCreateGradientTitle")}
              aria-label={label("railCreateGradientTitle")}
            >
              <Blend size={14} aria-hidden="true" />
              <span className="cp-rail-tool-label">
                {label("railCreateGradient")}
              </span>
            </button>
          )}

          <button
            type="button"
            className="cp-rail-tool-btn"
            onClick={onSaveAllToTray}
            title={label("wheelSaveAllTray")}
            aria-label={label("wheelSaveAllTray")}
          >
            <BookmarkPlus size={14} aria-hidden="true" />
            <span className="cp-rail-tool-label">
              {label("railSaveTrayShort")}
            </span>
          </button>

          <button
            type="button"
            className="cp-rail-tool-btn"
            onClick={onRandomize}
            title={label("randomize")}
            aria-label={label("randomize")}
          >
            <Shuffle size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Minimalist responsive swatch rail (vertical columns on wide, horizontal strips on narrow) */}
      <div className="cp-rail-track">
        {swatches.map((swatch, index) => {
          const isSelected = index === activeIndex;
          const isDragging = dragIndex === index;
          const isDragOver = dragOverIndex === index;
          const ink = getReadableTextColor(swatch.hex);
          const lum = getRelativeLuminance(swatch.hex);
          const edgeClass =
            lum > 0.85 ? " is-light-edge" : lum < 0.08 ? " is-dark-edge" : "";
          const formattedValue = formatColorBySpace(swatch.hex, displayFormat);
          const lockLabel = swatch.locked
            ? label("unlockColor")
            : label("lockColor");
          const removeDisabled = !canRemove || swatch.locked;

          return (
            <div
              key={swatch.id}
              draggable
              className={`cp-rail-swatch cp-swatch-card${edgeClass}${isSelected ? " is-selected" : ""}${swatch.locked ? " is-locked" : ""}${isDragging ? " is-dragging" : ""}${isDragOver ? " is-drag-over" : ""}`}
              data-swatch-index={index}
              data-swatch-hex={swatch.hex}
              style={{ backgroundColor: swatch.hex, color: ink }}
              onClick={() => onSelectIndex(index)}
              onDragStart={(e) => handleDragStart(e, index)}
              onDragOver={(e) => handleDragOver(e, index)}
              onDrop={(e) => handleDrop(e, index)}
              onDragEnd={handleDragEnd}
            >
              {/* Compact 4-icon group: Copy, Lock/Unlock, Remove, Drag handle */}
              <div className="cp-rail-icons cp-swatch-actions">
                <button
                  type="button"
                  className="cp-rail-icon-btn"
                  style={{ color: ink }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCopyValue(formattedValue, displayFormat);
                  }}
                  title={label("vbarsCopyActive", { value: formattedValue })}
                  aria-label={label("vbarsCopyActive", {
                    value: formattedValue,
                  })}
                >
                  <Copy size={13} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  className={`cp-rail-icon-btn${swatch.locked ? " is-always-visible" : ""}`}
                  style={{ color: ink }}
                  aria-label={lockLabel}
                  aria-pressed={swatch.locked}
                  title={lockLabel}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleLock(index);
                  }}
                >
                  {swatch.locked ? (
                    <Lock size={13} aria-hidden="true" />
                  ) : (
                    <Unlock size={13} aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  className="cp-rail-icon-btn cp-vbar-remove"
                  style={{ color: ink }}
                  disabled={removeDisabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveIndex(index);
                  }}
                  title={label("wheelFreeRemoveBtn", { index: index + 1 })}
                  aria-label={label("wheelFreeRemoveBtn", { index: index + 1 })}
                >
                  <X size={13} aria-hidden="true" />
                </button>

                <span
                  className="cp-rail-icon-btn cp-rail-drag-handle"
                  style={{ color: ink }}
                  title={label("railDragReorder")}
                  aria-hidden="true"
                >
                  <GripVertical size={13} />
                </span>
              </div>

              {/* Single-line formatted color value */}
              <button
                type="button"
                className="cp-rail-value cp-copy-row cp-mono"
                style={{ color: ink }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectIndex(index);
                  onCopyValue(formattedValue, displayFormat);
                }}
                title={label("vbarsCopyActive", { value: formattedValue })}
              >
                <span className="cp-swatch-hex-hero">{formattedValue}</span>
              </button>
            </div>
          );
        })}

        {canAdd && (
          <button
            type="button"
            className="cp-rail-add-slot cp-vbars-add-btn"
            onClick={onAddColor}
            aria-label={label("vbarsAddColor")}
            title={label("vbarsAddColor")}
          >
            <Plus size={16} aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
