/**
 * @file Individual swatch card with lock/unlock control, HSL editor trigger, WCAG quick
 * indicator, and one-click HEX/RGB/HSL copy buttons.
 *
 * 单个色块卡片：支持锁定/解锁、选中微调、可读性速览与一键复制 HEX/RGB/HSL。
 */
import {
  BookmarkCheck,
  BookmarkPlus,
  Copy,
  Lock,
  SlidersHorizontal,
  Unlock,
} from "lucide-react";
import {
  evaluateWcag,
  formatHsl,
  formatRgb,
  getReadableTextColor,
} from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { ColorFormat, PaletteSwatch } from "../types.ts";

const ROLE_KEYS = [
  "swatchRolePrimary",
  "swatchRoleSecondary",
  "swatchRoleAccent",
  "swatchRoleSurface",
  "swatchRoleMuted",
  "swatchRoleHighlight",
] as const;

interface SwatchCardProps {
  swatch: PaletteSwatch;
  index: number;
  selected: boolean;
  savedInTray?: boolean;
  onSelect: () => void;
  onToggleLock: () => void;
  onCopy: (value: string, format: ColorFormat) => void;
  onSaveToTray?: (hex: string) => void;
}

export default function SwatchCard({
  swatch,
  index,
  selected,
  savedInTray = false,
  onSelect,
  onToggleLock,
  onCopy,
  onSaveToTray,
}: SwatchCardProps) {
  const { label } = useColorPaletteTranslation();
  const inkColor = getReadableTextColor(swatch.hex);
  const rgbText = formatRgb(swatch.hex);
  const hslText = formatHsl(swatch.hex);
  const contrastOnInk = evaluateWcag(inkColor, swatch.hex);
  const roleKey = ROLE_KEYS[index] ?? "swatchRoleHighlight";

  return (
    <article
      className={`cp-swatch-card${selected ? " is-selected" : ""}${swatch.locked ? " is-locked" : ""}`}
      data-swatch-index={index}
    >
      <div
        className="cp-swatch-preview"
        style={{ backgroundColor: swatch.hex, color: inkColor }}
      >
        <div className="cp-swatch-top">
          <span className="cp-swatch-role">
            {index + 1} · {label(roleKey)}
          </span>
          <div className="cp-swatch-actions">
            {onSaveToTray && (
              <button
                type="button"
                className="cp-swatch-icon-btn"
                onClick={() => onSaveToTray(swatch.hex)}
                aria-pressed={savedInTray}
                aria-label={`${savedInTray ? label("traySavedBtn") : label("traySaveBtn")} ${swatch.hex}`}
                title={savedInTray ? label("traySavedBtn") : label("traySaveBtn")}
                style={{ color: inkColor }}
              >
                {savedInTray ? (
                  <BookmarkCheck size={15} aria-hidden="true" />
                ) : (
                  <BookmarkPlus size={15} aria-hidden="true" />
                )}
              </button>
            )}
            <button
              type="button"
              className="cp-swatch-icon-btn"
              onClick={onSelect}
              aria-pressed={selected}
              aria-label={`${label("editSwatch")} #${index + 1}`}
              title={label("editSwatch")}
              style={{ color: inkColor }}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="cp-swatch-icon-btn"
              onClick={onToggleLock}
              aria-pressed={swatch.locked}
              aria-label={
                swatch.locked ? label("unlockColor") : label("lockColor")
              }
              title={swatch.locked ? label("unlockColor") : label("lockColor")}
              style={{ color: inkColor }}
            >
              {swatch.locked ? (
                <Lock size={15} aria-hidden="true" />
              ) : (
                <Unlock size={15} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        <button
          type="button"
          className="cp-swatch-hit"
          onClick={onSelect}
          style={{ color: inkColor }}
          aria-label={`${label("editSwatch")} ${swatch.hex}`}
        >
          <span className="cp-swatch-hex-hero">{swatch.hex}</span>
          <span className="cp-swatch-contrast-pill">
            {contrastOnInk.level} · {contrastOnInk.ratio.toFixed(2)}:1
          </span>
        </button>
      </div>

      <div className="cp-swatch-meta">
        <button
          type="button"
          className="cp-copy-row"
          onClick={() => onCopy(swatch.hex, "hex")}
          aria-label={`${label("copyHex")} ${swatch.hex}`}
        >
          <span className="cp-copy-tag">HEX</span>
          <span className="cp-copy-value">{swatch.hex}</span>
          <Copy size={13} aria-hidden="true" className="cp-copy-icon" />
        </button>
        <button
          type="button"
          className="cp-copy-row"
          onClick={() => onCopy(rgbText, "rgb")}
          aria-label={`${label("copyRgb")} ${rgbText}`}
        >
          <span className="cp-copy-tag">RGB</span>
          <span className="cp-copy-value">{rgbText}</span>
          <Copy size={13} aria-hidden="true" className="cp-copy-icon" />
        </button>
        <button
          type="button"
          className="cp-copy-row"
          onClick={() => onCopy(hslText, "hsl")}
          aria-label={`${label("copyHsl")} ${hslText}`}
        >
          <span className="cp-copy-tag">HSL</span>
          <span className="cp-copy-value">{hslText}</span>
          <Copy size={13} aria-hidden="true" className="cp-copy-icon" />
        </button>
      </div>
    </article>
  );
}
