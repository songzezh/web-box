/**
 * @file Pantone-inspired physical swatch card detail modal for inspecting a single color:
 * portrait paper-stock proportion (60% pure color swatch + 40% crisp typography panel),
 * ultra-light anti-blend hairline border, one-click HEX/RGB/HSL/CMYK copy, optional note,
 * and quick "Set as Base Color" linkage. Strictly in-memory with zero persistence.
 *
 * 潘通（Pantone）实体色卡风格单色详情模态框：经典竖版纸质比例（上 60% 纯色块 + 下 40% 白底印刷排版区），支持极浅色防融合描边、HEX/RGB/HSL/CMYK 一键复制、备注展示及一键设为画板主色（纯内存无持久化）。
 */
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  X,
} from "lucide-react";
import {
  DEFAULT_BASE_COLOR,
  formatCmyk,
  formatHsl,
  formatRgb,
  getReadableTextColor,
  getRelativeLuminance,
  normalizeHex,
} from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { ColorFormat, SingleColorCardData } from "../types.ts";

export interface SingleColorPantoneModalProps {
  color: SingleColorCardData;
  groupLabel?: string;
  savedInTray?: boolean;
  onClose: () => void;
  onCopyColor: (value: string, format?: ColorFormat) => void;
  onUseAsBaseColor?: (hex: string, displayName: string) => void;
  onSaveToTray?: (hex: string, displayName?: string) => void;
}

export default function SingleColorPantoneModal({
  color,
  groupLabel,
  savedInTray = false,
  onClose,
  onCopyColor,
  onUseAsBaseColor,
  onSaveToTray,
}: SingleColorPantoneModalProps) {
  const { isZh, label } = useColorPaletteTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [copiedFormat, setCopiedFormat] = useState<ColorFormat | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  const normalizedHex = normalizeHex(color.hex) ?? DEFAULT_BASE_COLOR;
  const rgbValue = formatRgb(normalizedHex);
  const hslValue = formatHsl(normalizedHex);
  const cmykValue = formatCmyk(normalizedHex);

  const primaryTitle = isZh
    ? color.name?.trim() || color.enName?.trim() || normalizedHex
    : color.enName?.trim() || color.name?.trim() || normalizedHex;

  const secondarySubtitle = isZh
    ? color.enName?.trim() && color.enName.trim() !== primaryTitle
      ? color.enName.trim()
      : undefined
    : color.name?.trim() && color.name.trim() !== primaryTitle
      ? color.name.trim()
      : undefined;

  const resolvedGroup = groupLabel?.trim() || color.group?.trim();
  const swatchInk = getReadableTextColor(normalizedHex);
  const isUltraLight = getRelativeLuminance(normalizedHex) > 0.78;
  const isLightInk = swatchInk === "#FFFFFF";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
      if (typeof dialog.close === "function" && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    };
  }, [normalizedHex]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = (value: string, format: ColorFormat) => {
    onCopyColor(value, format);
    setCopiedFormat(format);
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setCopiedFormat((current) => (current === format ? null : current));
      copyTimerRef.current = null;
    }, 1400);
  };

  const valueRows: readonly {
    format: ColorFormat;
    tag: string;
    value: string;
    ariaLabel: string;
  }[] = [
    {
      format: "hex",
      tag: "HEX",
      value: normalizedHex,
      ariaLabel: `${label("copyHex")}: ${normalizedHex}`,
    },
    {
      format: "rgb",
      tag: "RGB",
      value: rgbValue,
      ariaLabel: `${label("copyRgb")}: ${rgbValue}`,
    },
    {
      format: "hsl",
      tag: "HSL",
      value: hslValue,
      ariaLabel: `${label("copyHsl")}: ${hslValue}`,
    },
    {
      format: "cmyk",
      tag: "CMYK",
      value: cmykValue,
      ariaLabel: `${label("copyCmyk")}: ${cmykValue}`,
    },
  ];

  return (
    <dialog
      ref={dialogRef}
      className="cp-pantone-dialog"
      aria-labelledby="cp-pantone-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="cp-pantone-card">
        <div
          className={`cp-pantone-swatch${isUltraLight ? " is-ultra-light" : ""}`}
          style={{ backgroundColor: normalizedHex }}
          data-edge={isUltraLight ? "light" : undefined}
        >
          <button
            type="button"
            className={`cp-pantone-close${isLightInk ? " is-on-dark" : " is-on-light"}`}
            style={{ color: swatchInk }}
            onClick={onClose}
            aria-label={label("pantoneClose")}
            title={label("pantoneClose")}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="cp-pantone-body">
          <div className="cp-pantone-header">
            <h2 id="cp-pantone-title" className="cp-pantone-title">
              {primaryTitle}
            </h2>
            {(secondarySubtitle || resolvedGroup) && (
              <div className="cp-pantone-meta">
                {secondarySubtitle && (
                  <span className="cp-pantone-sub">{secondarySubtitle}</span>
                )}
                {resolvedGroup && (
                  <span className="cp-pantone-group">{resolvedGroup}</span>
                )}
              </div>
            )}
          </div>

          <div className="cp-pantone-values">
            {valueRows.map((row) => {
              const isCopied = copiedFormat === row.format;
              return (
                <button
                  key={row.format}
                  type="button"
                  className={`cp-pantone-value-row${isCopied ? " is-copied" : ""}`}
                  data-format={row.format}
                  onClick={() => handleCopy(row.value, row.format)}
                  aria-label={row.ariaLabel}
                >
                  <span className="cp-pantone-value-tag">{row.tag}</span>
                  <span className="cp-pantone-value-text cp-mono">
                    {row.value}
                  </span>
                  <span className="cp-pantone-value-icon" aria-hidden="true">
                    {isCopied ? <Check size={13} /> : <Copy size={13} />}
                  </span>
                </button>
              );
            })}
          </div>

          {color.note && <p className="cp-pantone-note">{color.note}</p>}

          <div className="cp-pantone-actions">
            {onSaveToTray && (
              <button
                type="button"
                className={`cp-pantone-btn cp-pantone-btn-secondary${savedInTray ? " is-saved" : ""}`}
                onClick={() =>
                  onSaveToTray(
                    normalizedHex,
                    primaryTitle !== normalizedHex ? primaryTitle : undefined,
                  )
                }
              >
                {savedInTray ? (
                  <BookmarkCheck size={13} aria-hidden="true" />
                ) : (
                  <BookmarkPlus size={13} aria-hidden="true" />
                )}
                <span>
                  {savedInTray ? label("traySavedBtn") : label("traySaveBtn")}
                </span>
              </button>
            )}
            <button
              type="button"
              className="cp-pantone-btn cp-pantone-btn-secondary"
              onClick={() => handleCopy(normalizedHex, "hex")}
            >
              <Copy size={13} aria-hidden="true" />
              <span>{label("copyHex")}</span>
            </button>
            {onUseAsBaseColor && (
              <button
                type="button"
                className="cp-pantone-btn cp-pantone-btn-primary"
                onClick={() => {
                  onUseAsBaseColor(normalizedHex, primaryTitle);
                  onClose();
                }}
              >
                <ArrowUpRight size={13} aria-hidden="true" />
                <span>{label("singlesUseAsBase")}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
