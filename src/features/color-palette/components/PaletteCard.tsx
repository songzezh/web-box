/**
 * @file Shared compact color-dominant PaletteCard component (Uiverse-inspired with 8px
 * radius, flex 1->2 swatch hover expansion, one-click HEX copy, and bottom stats bar).
 *
 * 公共经典色卡卡片组件：高占比色带 + 小圆角 + 悬停展开复制 HEX + 底部精简信息栏，供经典色卡网格与数据生成实时预览共同复用。
 */
import { MoreHorizontal } from "lucide-react";
import { getReadableTextColor } from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import { resolveLocalizedText } from "../paletteRepository.ts";
import type { ClassicPalette } from "../types.ts";

interface PaletteCardProps {
  palette: ClassicPalette;
  categoryLabel: string;
  onCopyHex: (hex: string) => void;
  onOpenDetail?: (palette: ClassicPalette, categoryLabel: string) => void;
}

export default function PaletteCard({
  palette,
  categoryLabel,
  onCopyHex,
  onOpenDetail,
}: PaletteCardProps) {
  const { isZh, label } = useColorPaletteTranslation();
  const title = resolveLocalizedText(palette.name, isZh);

  return (
    <article className="cp-classic-card" data-classic-id={palette.id}>
      <div className="cp-classic-strip">
        {palette.colors.map((swatch, idx) => {
          const ink = getReadableTextColor(swatch.hex);
          const swatchName = resolveLocalizedText(swatch.name, isZh);
          return (
            <button
              key={`${palette.id}-${swatch.hex}-${idx}`}
              type="button"
              className="cp-classic-swatch"
              style={{ backgroundColor: swatch.hex, color: ink }}
              onClick={() => onCopyHex(swatch.hex)}
              title={
                swatchName
                  ? `${swatchName} ${swatch.hex}`
                  : label("classicsClickSwatchHint", {
                      hex: swatch.hex,
                    })
              }
              aria-label={
                swatchName
                  ? `${swatchName} ${swatch.hex} — ${label("copyHex")}`
                  : `${swatch.hex} — ${label("copyHex")}`
              }
            >
              <span className="cp-classic-swatch-info">
                <span className="cp-classic-swatch-hex">{swatch.hex}</span>
                {swatchName && (
                  <span className="cp-classic-swatch-name">{swatchName}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="cp-classic-stats">
        {onOpenDetail ? (
          <>
            <button
              type="button"
              className="cp-classic-stats-trigger"
              onClick={() => onOpenDetail(palette, categoryLabel)}
            >
              <span className="cp-classic-title">{title}</span>
              <span className="cp-classic-category-inline">
                {categoryLabel}
              </span>
            </button>
            <button
              type="button"
              className="cp-classic-more-btn"
              onClick={() => onOpenDetail(palette, categoryLabel)}
              aria-label={`${label("classicsViewDetails")} ${title}`}
              title={label("classicsViewDetails")}
            >
              <MoreHorizontal size={18} aria-hidden="true" />
            </button>
          </>
        ) : (
          <div className="cp-classic-stats-static">
            <span className="cp-classic-title">{title}</span>
            <span className="cp-classic-category-inline">{categoryLabel}</span>
          </div>
        )}
      </div>
    </article>
  );
}
