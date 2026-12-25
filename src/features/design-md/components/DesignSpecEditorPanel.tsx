/**
 * @file Left-column structured editor panel for Design.md Generator.
 * Edits DesignSystemSpec fields across Basics, Semantic Colors, Typography & CJK,
 * Layout & Elevation, and Components / Do's & Don'ts.
 * Built-in presets are strictly read-only with a one-click Fork trigger.
 *
 * Design.md 生成工具左栏结构化编辑面板：涵盖基础定位、语义色板、CJK 排版（含一键跳转排版实验室）、
 * 布局圆角阴影与组件/红线规范；内置预设强制只读保护，一键 Fork 后即可自由编辑。
 */
import { useRef, useState } from "react";
import { CopyPlus, Lock, Palette, Plus, Trash2, Type } from "lucide-react";
import { normalizeHex } from "../../color-palette/colorMath";
import { useColorBridge } from "../../color-palette/colorBridge";
import { useColorTray } from "../../color-palette/useColorTray";
import type {
  DesignColorRole,
  DesignMdDensity,
  DesignMdStyleCategory,
  DesignSystemSpec,
} from "../../../types/designMd";
import { useDesignMdTranslation } from "../i18n";

type EditorSection = "basics" | "colors" | "typography" | "layout" | "rules";

const CATEGORY_OPTIONS: readonly DesignMdStyleCategory[] = [
  "editorial",
  "saas",
  "enterprise",
  "academic",
  "reading",
  "developer",
  "custom",
];

const DENSITY_OPTIONS: readonly DesignMdDensity[] = [
  "compact",
  "comfortable",
  "spacious",
];

export interface DesignSpecEditorPanelProps {
  spec: DesignSystemSpec;
  onChange: (updater: (prev: DesignSystemSpec) => DesignSystemSpec) => void;
  onFork: () => void;
  onTuneInTypography: () => void;
  onImportColors?: (hexColors: readonly string[]) => void;
}

export default function DesignSpecEditorPanel({
  spec,
  onChange,
  onFork,
  onTuneInTypography,
  onImportColors,
}: DesignSpecEditorPanelProps) {
  const { zh, label } = useDesignMdTranslation();
  const [section, setSection] = useState<EditorSection>("basics");
  const scrollRef = useRef<HTMLDivElement>(null);
  const { recentPalette } = useColorBridge();
  const { colors: trayColors } = useColorTray();
  const readOnly = spec.isPreset;

  const handleSelectSection = (next: EditorSection) => {
    setSection(next);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  };

  const updateColor = (index: number, patch: Partial<DesignColorRole>) => {
    if (readOnly) return;
    onChange((prev) => ({
      ...prev,
      colors: prev.colors.map((item, idx) =>
        idx === index ? { ...item, ...patch } : item,
      ),
      updatedAt: new Date().toISOString(),
    }));
  };

  const addCustomColor = () => {
    if (readOnly) return;
    onChange((prev) => ({
      ...prev,
      colors: [
        ...prev.colors,
        {
          role: `accent${prev.colors.length + 1}`,
          name: `Accent ${prev.colors.length + 1}`,
          nameZh: `扩展色 ${prev.colors.length + 1}`,
          hex: "#0EA5E9",
          usage: "Custom semantic accent token.",
          usageZh: "自定义语义色令牌。",
        },
      ],
      updatedAt: new Date().toISOString(),
    }));
  };

  const removeColor = (index: number) => {
    if (readOnly) return;
    onChange((prev) => ({
      ...prev,
      colors: prev.colors.filter((_, idx) => idx !== index),
      updatedAt: new Date().toISOString(),
    }));
  };

  const linesToList = (raw: string) =>
    raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

  return (
    <aside className="dm-editor-panel" aria-label={label("editorAria")}>
      {readOnly && (
        <div className="dm-readonly-banner" role="status">
          <div className="dm-readonly-info">
            <Lock size={14} aria-hidden="true" />
            <span>{label("presetReadOnlyNotice")}</span>
          </div>
          <button
            type="button"
            className="dm-btn dm-btn--accent dm-btn--sm"
            onClick={onFork}
          >
            <CopyPlus size={13} aria-hidden="true" />
            {label("forkToEdit")}
          </button>
        </div>
      )}

      <div
        className="dm-section-tabs"
        role="tablist"
        aria-label={label("editorSectionsAria")}
      >
        {(["basics", "colors", "typography", "layout", "rules"] as const).map(
          (tab) => (
            <button
              key={tab}
              type="button"
              role="tab"
              className={`dm-section-tab${section === tab ? " is-active" : ""}`}
              aria-selected={section === tab}
              onClick={() => handleSelectSection(tab)}
            >
              {label(`section.${tab}`)}
            </button>
          ),
        )}
      </div>

      <div ref={scrollRef} className="dm-editor-scroll">
        {section === "basics" && (
          <div className="dm-field-group">
            <label className="dm-field">
              <span>{label("field.name")}</span>
              <input
                type="text"
                disabled={readOnly}
                value={spec.name}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    name: e.target.value,
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>

            <label className="dm-field">
              <span>{label("field.nameZh")}</span>
              <input
                type="text"
                disabled={readOnly}
                value={spec.nameZh ?? ""}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    nameZh: e.target.value || undefined,
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>

            <div className="dm-field-row">
              <label className="dm-field">
                <span>{label("field.colorMode")}</span>
                <select
                  disabled={readOnly}
                  value={spec.colorMode}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      colorMode: e.target.value as "light" | "dark",
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                >
                  <option value="light">{label("mode.light")}</option>
                  <option value="dark">{label("mode.dark")}</option>
                </select>
              </label>

              <label className="dm-field">
                <span>{label("field.category")}</span>
                <select
                  disabled={readOnly}
                  value={spec.category}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      category: e.target.value as DesignMdStyleCategory,
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                >
                  {CATEGORY_OPTIONS.map((cat) => (
                    <option key={cat} value={cat}>
                      {label(`category.${cat}`)}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <label className="dm-field">
              <span>{label("field.positioning")}</span>
              <textarea
                rows={4}
                disabled={readOnly}
                value={
                  zh
                    ? (spec.positioningZh ?? spec.positioning)
                    : spec.positioning
                }
                onChange={(e) => {
                  const val = e.target.value;
                  onChange((prev) => ({
                    ...prev,
                    ...(zh ? { positioningZh: val } : { positioning: val }),
                    updatedAt: new Date().toISOString(),
                  }));
                }}
              />
            </label>

            <label className="dm-field">
              <span>{label("field.tags")}</span>
              <input
                type="text"
                disabled={readOnly}
                value={spec.tags.join(", ")}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    tags: e.target.value
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean),
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>
          </div>
        )}

        {section === "colors" && (
          <div className="dm-field-group">
            {(recentPalette || trayColors.length > 0) && onImportColors && (
              <div className="dm-typo-callout">
                <span>
                  <Palette
                    size={13}
                    aria-hidden="true"
                    style={{ verticalAlign: "-2px", marginRight: "5px" }}
                  />
                  {label("colorBridgeHint")}
                </span>
                <div className="dm-inline-actions">
                  {recentPalette && (
                    <button
                      type="button"
                      className="dm-btn dm-btn--sm"
                      onClick={() => onImportColors(recentPalette.colors)}
                    >
                      {label("importRecentPalette", {
                        count: recentPalette.colors.length,
                      })}
                    </button>
                  )}
                  {trayColors.length > 0 && (
                    <button
                      type="button"
                      className="dm-btn dm-btn--sm"
                      onClick={() =>
                        onImportColors(trayColors.map((c) => c.hex))
                      }
                    >
                      {label("importColorTray", { count: trayColors.length })}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="dm-section-head">
              <span>{label("colorsHint")}</span>
              {!readOnly && (
                <button
                  type="button"
                  className="dm-btn dm-btn--sm"
                  onClick={addCustomColor}
                >
                  <Plus size={12} aria-hidden="true" />
                  {label("addColorRole")}
                </button>
              )}
            </div>

            <div className="dm-color-list">
              {spec.colors.map((color, idx) => (
                <div key={`${color.role}-${idx}`} className="dm-color-row">
                  <input
                    type="color"
                    className="dm-color-picker"
                    aria-label={`${color.name} color`}
                    disabled={readOnly}
                    value={
                      /^#[0-9a-fA-F]{6}$/.test(color.hex)
                        ? color.hex
                        : "#2563EB"
                    }
                    onChange={(e) =>
                      updateColor(idx, { hex: e.target.value.toUpperCase() })
                    }
                  />
                  <div className="dm-color-meta">
                    <div className="dm-color-top">
                      <span className="dm-color-role-name">
                        {zh ? color.nameZh || color.name : color.name}
                      </span>
                      <code className="dm-mono dm-color-role-key">
                        {color.role}
                      </code>
                    </div>
                    <input
                      type="text"
                      className="dm-mono dm-color-hex-input"
                      aria-label={`${color.role} hex`}
                      aria-invalid={
                        !readOnly && !normalizeHex(color.hex) ? true : undefined
                      }
                      disabled={readOnly}
                      value={color.hex}
                      onChange={(e) =>
                        updateColor(idx, { hex: e.target.value })
                      }
                      onBlur={(e) => {
                        const normalized = normalizeHex(e.target.value);
                        if (normalized && normalized !== color.hex) {
                          updateColor(idx, { hex: normalized });
                        }
                      }}
                    />
                  </div>
                  {!readOnly && idx >= 8 && (
                    <button
                      type="button"
                      className="dm-icon-btn"
                      aria-label={label("removeColorRole")}
                      onClick={() => removeColor(idx)}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {section === "typography" && (
          <div className="dm-field-group">
            <div className="dm-typo-callout">
              <span>{label("typographyBridgeHint")}</span>
              <button
                type="button"
                className="dm-btn dm-btn--accent dm-btn--sm"
                onClick={onTuneInTypography}
              >
                <Type size={13} aria-hidden="true" />
                {label("tuneInTypography")}
              </button>
            </div>

            <label className="dm-field">
              <span>{label("field.headingFont")}</span>
              <input
                type="text"
                className="dm-mono"
                disabled={readOnly}
                value={spec.typography.headingFontStack}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    typography: {
                      ...prev.typography,
                      headingFontStack: e.target.value,
                    },
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>

            <label className="dm-field">
              <span>{label("field.bodyFont")}</span>
              <input
                type="text"
                className="dm-mono"
                disabled={readOnly}
                value={spec.typography.bodyFontStack}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    typography: {
                      ...prev.typography,
                      bodyFontStack: e.target.value,
                    },
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>

            <label className="dm-field">
              <span>{label("field.monoFont")}</span>
              <input
                type="text"
                className="dm-mono"
                disabled={readOnly}
                value={spec.typography.monoFontStack}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    typography: {
                      ...prev.typography,
                      monoFontStack: e.target.value,
                    },
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>

            <div className="dm-field-row dm-field-row--3">
              <label className="dm-field">
                <span>{label("field.baseSizePx")}</span>
                <input
                  type="number"
                  min={12}
                  max={22}
                  disabled={readOnly}
                  value={spec.typography.baseSizePx}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      typography: {
                        ...prev.typography,
                        baseSizePx: Number(e.target.value) || 14,
                      },
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                />
              </label>

              <label className="dm-field">
                <span>{label("field.lineHeight")}</span>
                <input
                  type="number"
                  step={0.05}
                  min={1.2}
                  max={2.2}
                  disabled={readOnly}
                  value={spec.typography.lineHeight}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      typography: {
                        ...prev.typography,
                        lineHeight: Number(e.target.value) || 1.6,
                      },
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                />
              </label>

              <label className="dm-field">
                <span>{label("field.letterSpacing")}</span>
                <input
                  type="text"
                  className="dm-mono"
                  disabled={readOnly}
                  value={spec.typography.letterSpacing}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      typography: {
                        ...prev.typography,
                        letterSpacing: e.target.value,
                      },
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                />
              </label>
            </div>

            <label className="dm-field">
              <span>{label("field.cjkRules")}</span>
              <textarea
                rows={5}
                disabled={readOnly}
                value={spec.typography.cjkRules.join("\n")}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    typography: {
                      ...prev.typography,
                      cjkRules: linesToList(e.target.value),
                    },
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>
          </div>
        )}

        {section === "layout" && (
          <div className="dm-field-group">
            <div className="dm-field-row dm-field-row--3">
              <label className="dm-field">
                <span>{label("field.density")}</span>
                <select
                  disabled={readOnly}
                  value={spec.layout.density}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      layout: {
                        ...prev.layout,
                        density: e.target.value as DesignMdDensity,
                      },
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                >
                  {DENSITY_OPTIONS.map((d) => (
                    <option key={d} value={d}>
                      {label(`density.${d}`)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="dm-field">
                <span>{label("field.spacingUnit")}</span>
                <input
                  type="number"
                  min={2}
                  max={16}
                  disabled={readOnly}
                  value={spec.layout.spacingUnitPx}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      layout: {
                        ...prev.layout,
                        spacingUnitPx: Number(e.target.value) || 4,
                      },
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                />
              </label>

              <label className="dm-field">
                <span>{label("field.maxWidth")}</span>
                <input
                  type="number"
                  min={640}
                  max={2000}
                  step={16}
                  disabled={readOnly}
                  value={spec.layout.maxWidthPx}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      layout: {
                        ...prev.layout,
                        maxWidthPx: Number(e.target.value) || 1280,
                      },
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                />
              </label>
            </div>

            <div className="dm-field-row dm-field-row--3">
              <label className="dm-field">
                <span>{label("field.radiusSm")}</span>
                <input
                  type="text"
                  className="dm-mono"
                  disabled={readOnly}
                  value={spec.layout.radiusSm}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      layout: { ...prev.layout, radiusSm: e.target.value },
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                />
              </label>

              <label className="dm-field">
                <span>{label("field.radiusMd")}</span>
                <input
                  type="text"
                  className="dm-mono"
                  disabled={readOnly}
                  value={spec.layout.radiusMd}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      layout: { ...prev.layout, radiusMd: e.target.value },
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                />
              </label>

              <label className="dm-field">
                <span>{label("field.radiusLg")}</span>
                <input
                  type="text"
                  className="dm-mono"
                  disabled={readOnly}
                  value={spec.layout.radiusLg}
                  onChange={(e) =>
                    onChange((prev) => ({
                      ...prev,
                      layout: { ...prev.layout, radiusLg: e.target.value },
                      updatedAt: new Date().toISOString(),
                    }))
                  }
                />
              </label>
            </div>

            <label className="dm-field">
              <span>{label("field.shadowSm")}</span>
              <input
                type="text"
                className="dm-mono"
                disabled={readOnly}
                value={spec.layout.shadowSm}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    layout: { ...prev.layout, shadowSm: e.target.value },
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>

            <label className="dm-field">
              <span>{label("field.shadowMd")}</span>
              <input
                type="text"
                className="dm-mono"
                disabled={readOnly}
                value={spec.layout.shadowMd}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    layout: { ...prev.layout, shadowMd: e.target.value },
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>
          </div>
        )}

        {section === "rules" && (
          <div className="dm-field-group">
            <label className="dm-field">
              <span>{label("field.buttonsRule")}</span>
              <textarea
                rows={2}
                disabled={readOnly}
                value={spec.components.buttons}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    components: { ...prev.components, buttons: e.target.value },
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>

            <label className="dm-field">
              <span>{label("field.cardsRule")}</span>
              <textarea
                rows={2}
                disabled={readOnly}
                value={spec.components.cards}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    components: { ...prev.components, cards: e.target.value },
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>

            <label className="dm-field">
              <span>{label("field.inputsRule")}</span>
              <textarea
                rows={2}
                disabled={readOnly}
                value={spec.components.inputs}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    components: { ...prev.components, inputs: e.target.value },
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>

            <label className="dm-field">
              <span>{label("field.navigationRule")}</span>
              <textarea
                rows={2}
                disabled={readOnly}
                value={spec.components.navigation}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    components: {
                      ...prev.components,
                      navigation: e.target.value,
                    },
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>

            <label className="dm-field">
              <span>{label("field.dos")}</span>
              <textarea
                rows={4}
                disabled={readOnly}
                value={spec.dos.join("\n")}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    dos: linesToList(e.target.value),
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>

            <label className="dm-field">
              <span>{label("field.donts")}</span>
              <textarea
                rows={4}
                disabled={readOnly}
                value={spec.donts.join("\n")}
                onChange={(e) =>
                  onChange((prev) => ({
                    ...prev,
                    donts: linesToList(e.target.value),
                    updatedAt: new Date().toISOString(),
                  }))
                }
              />
            </label>
          </div>
        )}
      </div>
    </aside>
  );
}
