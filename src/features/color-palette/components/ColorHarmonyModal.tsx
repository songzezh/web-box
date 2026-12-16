/**
 * @file Fixed-dimension visual Color Harmony selector & learning modal:
 * renders all 9 harmony modes (Custom + 8 classical/extended harmony rules) in a WAI-ARIA
 * radiogroup grid with inline SVG geometric wheel diagrams, bilingual descriptions, and
 * live 5-color preview bars computed from the active wheel base color. Includes a sticky
 * footer with an enlarged 5-color swatch strip, aria-live summary, and Apply button.
 *
 * 色彩和谐规则可视化对比与选择弹窗：固定视口尺寸 + Flex 内部滚动零抖动；内置全部 9 种规则（自由自定义 + 8 种色彩理论）卡片网格（内联 SVG 几何示意图、双语说明与基于当前基准色的实时 5 色预览条），支持 WAI-ARIA radiogroup 漫游焦点与方向键导航，底部常驻放大色带条与「应用规则」按钮。
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Check, X } from "lucide-react";
import { ModalWindowControls } from "../../../components/ui/ModalWindowControls.tsx";
import { getRelativeLuminance } from "../colorMath.ts";
import {
  ALL_HARMONY_MODAL_RULES,
  getHarmonyModalPreviewColors,
  type FreePickPoint,
  type WheelHarmonyModalRule,
} from "../colorWheelHarmony.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { HslColor } from "../types.ts";

export interface ColorHarmonyModalProps {
  baseHsl: HslColor;
  currentRule: WheelHarmonyModalRule;
  analogousSpread: number;
  customPoints?: readonly FreePickPoint[];
  onApply: (rule: WheelHarmonyModalRule) => void;
  onClose: () => void;
}

interface GlyphNode {
  angleDeg: number;
  radiusRatio: number;
  colorIndex: number;
}

const RULE_GLYPH_NODES: Record<WheelHarmonyModalRule, readonly GlyphNode[]> = {
  custom: [
    { angleDeg: 0, radiusRatio: 0.85, colorIndex: 0 },
    { angleDeg: 62, radiusRatio: 0.62, colorIndex: 1 },
    { angleDeg: 145, radiusRatio: 0.84, colorIndex: 2 },
    { angleDeg: 255, radiusRatio: 0.72, colorIndex: 3 },
  ],
  analogous: [
    { angleDeg: 330, radiusRatio: 0.85, colorIndex: 0 },
    { angleDeg: 0, radiusRatio: 0.85, colorIndex: 2 },
    { angleDeg: 30, radiusRatio: 0.85, colorIndex: 4 },
  ],
  complementary: [
    { angleDeg: 0, radiusRatio: 0.85, colorIndex: 0 },
    { angleDeg: 180, radiusRatio: 0.85, colorIndex: 2 },
  ],
  "split-complementary": [
    { angleDeg: 0, radiusRatio: 0.85, colorIndex: 0 },
    { angleDeg: 150, radiusRatio: 0.85, colorIndex: 1 },
    { angleDeg: 210, radiusRatio: 0.85, colorIndex: 2 },
  ],
  triadic: [
    { angleDeg: 0, radiusRatio: 0.85, colorIndex: 0 },
    { angleDeg: 120, radiusRatio: 0.85, colorIndex: 1 },
    { angleDeg: 240, radiusRatio: 0.85, colorIndex: 2 },
  ],
  tetradic: [
    { angleDeg: 0, radiusRatio: 0.85, colorIndex: 0 },
    { angleDeg: 90, radiusRatio: 0.85, colorIndex: 1 },
    { angleDeg: 180, radiusRatio: 0.85, colorIndex: 2 },
    { angleDeg: 270, radiusRatio: 0.85, colorIndex: 3 },
  ],
  compound: [
    { angleDeg: 0, radiusRatio: 0.85, colorIndex: 0 },
    { angleDeg: 32, radiusRatio: 0.82, colorIndex: 1 },
    { angleDeg: 150, radiusRatio: 0.84, colorIndex: 2 },
    { angleDeg: 196, radiusRatio: 0.84, colorIndex: 3 },
  ],
  shades: [
    { angleDeg: 0, radiusRatio: 0.88, colorIndex: 0 },
    { angleDeg: 0, radiusRatio: 0.62, colorIndex: 2 },
    { angleDeg: 0, radiusRatio: 0.36, colorIndex: 4 },
  ],
  monochromatic: [
    { angleDeg: 0, radiusRatio: 0.88, colorIndex: 0 },
    { angleDeg: 0, radiusRatio: 0.66, colorIndex: 1 },
    { angleDeg: 0, radiusRatio: 0.44, colorIndex: 2 },
    { angleDeg: 0, radiusRatio: 0.22, colorIndex: 4 },
  ],
};

function HarmonyWheelGlyph({
  rule,
  colors,
  size = 36,
}: {
  rule: WheelHarmonyModalRule;
  colors: readonly string[];
  size?: number;
}) {
  const cx = 18;
  const cy = 18;
  const ringR = 14.5;
  const nodes = RULE_GLYPH_NODES[rule].map((node) => {
    const rad = ((node.angleDeg - 90) * Math.PI) / 180;
    const dist = ringR * node.radiusRatio;
    return {
      x: cx + dist * Math.cos(rad),
      y: cy + dist * Math.sin(rad),
      fill: colors[node.colorIndex] ?? colors[0] ?? "#3B82F6",
    };
  });

  const showPolygon =
    rule === "split-complementary" ||
    rule === "triadic" ||
    rule === "tetradic" ||
    rule === "compound";
  const showLine =
    rule === "complementary" ||
    rule === "analogous" ||
    rule === "shades" ||
    rule === "monochromatic";

  const polygonStr = showPolygon
    ? nodes.map((n) => `${n.x.toFixed(1)},${n.y.toFixed(1)}`).join(" ")
    : "";

  return (
    <svg
      className="cp-hm-glyph"
      width={size}
      height={size}
      viewBox="0 0 36 36"
      aria-hidden="true"
    >
      {/* Subtle wheel ring */}
      <circle cx={cx} cy={cy} r={ringR} className="cp-hm-glyph-ring" />
      <circle cx={cx} cy={cy} r={1.6} className="cp-hm-glyph-center" />

      {/* Geometric connector */}
      {showPolygon && (
        <polygon points={polygonStr} className="cp-hm-glyph-shape" />
      )}
      {showLine && nodes.length >= 2 && (
        <polyline
          points={nodes
            .map((n) => `${n.x.toFixed(1)},${n.y.toFixed(1)}`)
            .join(" ")}
          className="cp-hm-glyph-shape"
        />
      )}

      {/* Color nodes */}
      {nodes.map((node, idx) => (
        <circle
          key={idx}
          cx={node.x}
          cy={node.y}
          r={idx === 0 ? 3.4 : 2.7}
          fill={node.fill}
          className="cp-hm-glyph-dot"
        />
      ))}
    </svg>
  );
}

export default function ColorHarmonyModal({
  baseHsl,
  currentRule,
  analogousSpread,
  customPoints,
  onApply,
  onClose,
}: ColorHarmonyModalProps) {
  const { label } = useColorPaletteTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const radioRefs = useRef<
    Partial<Record<WheelHarmonyModalRule, HTMLButtonElement | null>>
  >({});
  const [selectedRule, setSelectedRule] =
    useState<WheelHarmonyModalRule>(currentRule);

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
  }, []);

  const previewMap = useMemo(() => {
    const map = {} as Record<WheelHarmonyModalRule, string[]>;
    for (const rule of ALL_HARMONY_MODAL_RULES) {
      map[rule] = getHarmonyModalPreviewColors(baseHsl, rule, {
        analogousSpread,
        customPoints,
      });
    }
    return map;
  }, [baseHsl, analogousSpread, customPoints]);

  const activeColors = previewMap[selectedRule] ?? [];

  const getRuleTitle = (rule: WheelHarmonyModalRule): string => {
    if (rule === "custom") return label("harmony.custom");
    return label(`harmony.${rule}`);
  };

  const getRuleDesc = (rule: WheelHarmonyModalRule): string => {
    return label(`harmonyDesc.${rule}`);
  };

  const handleRadioKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    const total = ALL_HARMONY_MODAL_RULES.length;
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % total;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + total) % total;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = total - 1;
    }

    if (nextIndex !== null) {
      event.preventDefault();
      const nextRule = ALL_HARMONY_MODAL_RULES[nextIndex];
      setSelectedRule(nextRule);
      radioRefs.current[nextRule]?.focus();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-window modal-window-fixed modal-window-lg cp-hm-dialog"
      aria-labelledby="cp-hm-title"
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
      {/* Fixed Header */}
      <div className="modal-window-header cp-hm-header">
        <ModalWindowControls />
        <h2 id="cp-hm-title">{label("harmonyModalTitle")}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={label("classicsCloseDialog")}
          title={label("classicsCloseDialog")}
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Body: 9-rule radiogroup grid */}
      <div className="cp-hm-body">
        <p className="cp-hm-subtitle">{label("harmonyModalSubtitle")}</p>
        <div
          className="cp-hm-grid"
          role="radiogroup"
          aria-label={label("harmonyModalTitle")}
        >
          {ALL_HARMONY_MODAL_RULES.map((rule, index) => {
            const isSelected = selectedRule === rule;
            const colors = previewMap[rule];
            return (
              <button
                key={rule}
                ref={(el) => {
                  radioRefs.current[rule] = el;
                }}
                type="button"
                role="radio"
                aria-checked={isSelected}
                tabIndex={isSelected ? 0 : -1}
                data-harmony-option={rule}
                className={`cp-hm-card${isSelected ? " is-selected" : ""}`}
                onClick={() => setSelectedRule(rule)}
                onDoubleClick={() => {
                  onApply(rule);
                  onClose();
                }}
                onKeyDown={(e) => handleRadioKeyDown(e, index)}
              >
                <div className="cp-hm-card-top">
                  <HarmonyWheelGlyph rule={rule} colors={colors} size={36} />
                  <div className="cp-hm-card-text">
                    <span className="cp-hm-card-title">
                      {getRuleTitle(rule)}
                    </span>
                    <span className="cp-hm-card-desc">{getRuleDesc(rule)}</span>
                  </div>
                </div>

                <div className="cp-hm-card-preview" aria-hidden="true">
                  {colors.map((hex, cIdx) => {
                    const lum = getRelativeLuminance(hex);
                    const edge =
                      lum > 0.85
                        ? " is-light-edge"
                        : lum < 0.08
                          ? " is-dark-edge"
                          : "";
                    return (
                      <span
                        key={`${rule}-${cIdx}`}
                        className={`cp-hm-card-swatch${edge}`}
                        style={{ backgroundColor: hex }}
                      />
                    );
                  })}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Sticky Footer: Enlarged 5-color strip + live summary + Apply button */}
      <div className="cp-hm-footer">
        <div className="cp-hm-footer-strip">
          {activeColors.map((hex, idx) => (
            <div
              key={`${selectedRule}-bar-${idx}`}
              className="cp-hm-footer-swatch"
              style={{ backgroundColor: hex }}
              aria-label={label("harmonyModalSwatchAria", {
                index: idx + 1,
                hex,
              })}
              title={hex}
            />
          ))}
        </div>

        <div className="cp-hm-footer-row">
          <div
            className="cp-hm-footer-summary"
            aria-live="polite"
            aria-atomic="true"
          >
            <HarmonyWheelGlyph
              rule={selectedRule}
              colors={activeColors}
              size={26}
            />
            <div className="cp-hm-footer-meta">
              <span className="cp-hm-footer-name">
                {getRuleTitle(selectedRule)}
              </span>
              <span className="cp-hm-footer-hexes cp-mono">
                {activeColors.join(" · ")}
              </span>
            </div>
          </div>

          <div className="cp-hm-footer-actions">
            <button
              type="button"
              className="cp-btn cp-btn-secondary cp-hm-btn"
              onClick={onClose}
            >
              {label("harmonyModalCancel")}
            </button>
            <button
              type="button"
              className="cp-btn cp-btn-primary cp-hm-btn"
              onClick={() => {
                onApply(selectedRule);
                onClose();
              }}
            >
              <Check size={15} aria-hidden="true" />
              <span>{label("harmonyModalApply")}</span>
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
