/**
 * @file Unified vertical color-bar palette list shared by both Palette Mode and
 * Color Wheel Mode (Single Source of Truth). Displays full-width vertically stacked
 * color strips with adaptive high-contrast text, instant HEX/RGB/HSL/HSV format
 * switching, one-click copy in the active format, lock/unlock, tune, Color Tray save,
 * Pantone card preview, and add/remove controls.
 *
 * 统一竖向颜色条色盘组件（色板模式与色轮模式共用单一数据源）：自上而下竖向排列纯色条带，支持 HEX/RGB/HSL/HSV 参数格式一键切换与复制、高对比度自适应文字、极浅/极深防融合边框、单色锁定、微调、记录单色盘、潘通色卡预览及增删色条。
 */
import {
  BookmarkCheck,
  BookmarkPlus,
  Copy,
  CreditCard,
  Lock,
  Plus,
  SlidersHorizontal,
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

export interface VerticalPaletteBarsProps {
  swatches: readonly PaletteSwatch[];
  activeIndex: number;
  displayFormat: PaletteDisplayFormat;
  isSavedInTray: (hex: string) => boolean;
  showTuneButton?: boolean;
  compact?: boolean;
  onChangeDisplayFormat: (format: PaletteDisplayFormat) => void;
  onSelectIndex: (index: number) => void;
  onCopyValue: (value: string, format: ColorFormat) => void;
  onToggleLock: (index: number) => void;
  onTuneIndex?: (index: number) => void;
  onSaveToTray: (hex: string, name?: string) => void;
  onOpenPantone: (swatch: PaletteSwatch, index: number) => void;
  onRemoveIndex: (index: number) => void;
  onAddColor: () => void;
}

export default function VerticalPaletteBars({
  swatches,
  activeIndex,
  displayFormat,
  isSavedInTray,
  showTuneButton = false,
  compact = false,
  onChangeDisplayFormat,
  onSelectIndex,
  onCopyValue,
  onToggleLock,
  onTuneIndex,
  onSaveToTray,
  onOpenPantone,
  onRemoveIndex,
  onAddColor,
}: VerticalPaletteBarsProps) {
  const { label } = useColorPaletteTranslation();
  const canRemove = swatches.length > MIN_PALETTE_BARS;
  const canAdd = swatches.length < MAX_PALETTE_BARS;

  return (
    <div
      className={`cp-vbars-wrap${compact ? " is-compact" : ""}`}
      aria-label={label("swatchSection")}
    >
      {/* Compact header: count + HEX/RGB/HSL/HSV format toggle + Add color */}
      <div className="cp-vbars-head">
        <span className="cp-vbars-title">
          {label("vbarsHeading")} ({swatches.length}/{MAX_PALETTE_BARS})
        </span>

        <div className="cp-vbars-head-right">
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

          <button
            type="button"
            className="cp-vbars-add-btn"
            disabled={!canAdd}
            onClick={onAddColor}
            aria-label={label("vbarsAddColor")}
            title={label("vbarsAddColor")}
          >
            <Plus size={14} aria-hidden="true" />
            <span>{label("vbarsAddColor")}</span>
          </button>
        </div>
      </div>

      {/* Vertically stacked full-width color bars */}
      <div className="cp-vbars-list">
        {swatches.map((swatch, index) => {
          const isSelected = index === activeIndex;
          const ink = getReadableTextColor(swatch.hex);
          const lum = getRelativeLuminance(swatch.hex);
          const edgeClass =
            lum > 0.85 ? " is-light-edge" : lum < 0.08 ? " is-dark-edge" : "";
          const formattedValue = formatColorBySpace(swatch.hex, displayFormat);
          const saved = isSavedInTray(swatch.hex);
          const lockLabel = swatch.locked
            ? label("unlockColor")
            : label("lockColor");
          const removeDisabled = !canRemove || swatch.locked;

          return (
            <div
              key={swatch.id}
              className={`cp-vbar cp-swatch-card${edgeClass}${isSelected ? " is-selected" : ""}${swatch.locked ? " is-locked" : ""}`}
              data-swatch-index={index}
              data-swatch-hex={swatch.hex}
              style={{ backgroundColor: swatch.hex, color: ink }}
              onClick={() => onSelectIndex(index)}
            >
              <div className="cp-vbar-left">
                <span className="cp-vbar-index cp-mono" aria-hidden="true">
                  #{index + 1}
                </span>

                <button
                  type="button"
                  className="cp-vbar-value cp-copy-row cp-mono"
                  style={{ color: ink }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCopyValue(formattedValue, displayFormat);
                  }}
                  title={`${label("vbarsCopyActive", { value: formattedValue })}`}
                >
                  <span className="cp-swatch-hex-hero">{formattedValue}</span>
                  <Copy
                    size={13}
                    className="cp-vbar-copy-ico"
                    aria-hidden="true"
                  />
                </button>

                {swatch.name && (
                  <span className="cp-vbar-name">{swatch.name}</span>
                )}

                {swatch.locked && (
                  <span className="cp-vbar-lock-badge">
                    <Lock size={11} aria-hidden="true" />
                    <span>{label("lockedBadge")}</span>
                  </span>
                )}
              </div>

              <div className="cp-vbar-actions cp-swatch-actions">
                <button
                  type="button"
                  className={`cp-vbar-btn${saved ? " is-active" : ""}`}
                  style={{ color: ink }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSaveToTray(swatch.hex, swatch.name);
                  }}
                  title={saved ? label("traySavedBtn") : label("traySaveBtn")}
                  aria-label={`${saved ? label("traySavedBtn") : label("traySaveBtn")} ${swatch.hex}`}
                >
                  {saved ? (
                    <BookmarkCheck size={14} aria-hidden="true" />
                  ) : (
                    <BookmarkPlus size={14} aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  className="cp-vbar-btn"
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
                  <Copy size={14} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  className={`cp-vbar-btn${swatch.locked ? " is-active" : ""}`}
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
                    <Lock size={14} aria-hidden="true" />
                  ) : (
                    <Unlock size={14} aria-hidden="true" />
                  )}
                </button>

                {showTuneButton && onTuneIndex && (
                  <button
                    type="button"
                    className={`cp-vbar-btn${isSelected ? " is-active" : ""}`}
                    style={{ color: ink }}
                    aria-label={label("editSwatch")}
                    title={label("editSwatch")}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTuneIndex(index);
                    }}
                  >
                    <SlidersHorizontal size={14} aria-hidden="true" />
                  </button>
                )}

                <button
                  type="button"
                  className="cp-vbar-btn"
                  style={{ color: ink }}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenPantone(swatch, index);
                  }}
                  title={label("wheelPantoneBtn")}
                  aria-label={`${label("wheelPantoneBtn")} ${swatch.hex}`}
                >
                  <CreditCard size={14} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  className="cp-vbar-btn cp-vbar-remove"
                  style={{ color: ink }}
                  disabled={removeDisabled}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemoveIndex(index);
                  }}
                  title={label("wheelFreeRemoveBtn", { index: index + 1 })}
                  aria-label={label("wheelFreeRemoveBtn", { index: index + 1 })}
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
