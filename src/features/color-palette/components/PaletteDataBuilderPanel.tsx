/**
 * @file Visual Classic Palette Data Builder panel: viewport-first compact two-column
 * workspace with schema-aligned metadata/color editor, import-from-editor, batch HEX
 * extraction, existing JSON import/append queue, real-time PaletteCard preview, and
 * 2-space formatted JSON copy/download. Purely in-memory (no localStorage writes).
 *
 * 色卡数据生成面板：遵循内容优先原则（无大号标题），采用桌面双栏（左表单 / 右吸顶预览与 JSON）及移动单栏布局，支持画板导入、批量粘贴 HEX、已有 JSON 导入追加、实时 PaletteCard 预览与规范 `.json` 导出。
 */
import { useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  Download,
  FileUp,
  HelpCircle,
  ListPlus,
  Pipette,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { normalizeHex } from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import {
  CLASSIC_PALETTE_MAX_COLORS,
  CLASSIC_PALETTE_MIN_COLORS,
  CUSTOM_CATEGORY_VALUE,
  buildPreviewPaletteFromDraft,
  createColorDraftKey,
  createInitialBuilderDraft,
  draftFromClassicPalette,
  extractHexColorsFromText,
  getBuilderDownloadFileName,
  parseImportedPaletteFile,
  resolveDraftCategory,
  serializePaletteExportJson,
  slugifyPaletteId,
  validateBuilderDraft,
  type BuilderExportMode,
  type PaletteBuilderDraft,
} from "../paletteBuilder.ts";
import {
  resolveLocalizedText,
  useClassicPalettes,
} from "../paletteRepository.ts";
import type { ClassicPalette } from "../types.ts";
import PaletteCard from "./PaletteCard.tsx";

interface PaletteDataBuilderPanelProps {
  editorColors: string[];
  onCopyHex: (hex: string) => void;
  onCopyJson: (json: string, toastMessage: string) => void;
  onDownloadJson: (json: string, fileName: string, mimeType: string) => void;
  onOpenDetail: (palette: ClassicPalette, categoryLabel: string) => void;
}

export default function PaletteDataBuilderPanel({
  editorColors,
  onCopyHex,
  onCopyJson,
  onDownloadJson,
  onOpenDetail,
}: PaletteDataBuilderPanelProps) {
  const { isZh, label } = useColorPaletteTranslation();
  const { categories, palettes: catalogPalettes } = useClassicPalettes();

  const [draft, setDraft] = useState<PaletteBuilderDraft>(() =>
    createInitialBuilderDraft(
      categories[0]?.id ?? "chinese-traditional",
      editorColors,
    ),
  );
  const [tagInput, setTagInput] = useState("");
  const [showBatchPaste, setShowBatchPaste] = useState(false);
  const [batchText, setBatchText] = useState("");
  const [showErrors, setShowErrors] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [exportMode, setExportMode] = useState<BuilderExportMode>("collection");
  const [stagedPalettes, setStagedPalettes] = useState<ClassicPalette[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const knownCategoryIds = useMemo(
    () => new Set(categories.map((c) => c.id)),
    [categories],
  );

  const existingIds = useMemo(() => {
    const ids = new Set<string>(catalogPalettes.map((p) => p.id));
    for (const staged of stagedPalettes) {
      ids.add(staged.id);
    }
    return ids;
  }, [catalogPalettes, stagedPalettes]);

  const validation = useMemo(
    () => validateBuilderDraft(draft, existingIds),
    [draft, existingIds],
  );

  const previewPalette = useMemo(
    () =>
      buildPreviewPaletteFromDraft(draft, {
        zh: "未命名色卡",
        en: "Untitled Palette",
      }),
    [draft],
  );

  const resolvedCategoryId = resolveDraftCategory(draft);
  const categoryLabel = useMemo(() => {
    const match = categories.find((c) => c.id === resolvedCategoryId);
    return match
      ? resolveLocalizedText(match.name, isZh)
      : resolvedCategoryId || "custom";
  }, [categories, resolvedCategoryId, isZh]);

  const previewJson = useMemo(() => {
    const target = validation.palette ?? previewPalette;
    return serializePaletteExportJson(exportMode, target, stagedPalettes);
  }, [exportMode, validation.palette, previewPalette, stagedPalettes]);

  const canExport =
    exportMode === "collection"
      ? Boolean(validation.palette || stagedPalettes.length > 0)
      : Boolean(validation.palette);

  const handleImportFromEditor = () => {
    const usable = editorColors
      .map((h) => normalizeHex(h))
      .filter((h): h is string => Boolean(h))
      .slice(0, CLASSIC_PALETTE_MAX_COLORS);
    if (usable.length === 0) return;
    setDraft((prev) => ({
      ...prev,
      colors: usable.map((hex) => ({
        key: createColorDraftKey(),
        hex,
        nameZh: "",
        nameEn: "",
      })),
    }));
    toast.success(label("builderImportedEditor", { count: usable.length }));
  };

  const handleExtractBatch = () => {
    const extracted = extractHexColorsFromText(batchText);
    if (extracted.length === 0) {
      toast.error(label("builderBatchNone"));
      return;
    }
    setDraft((prev) => ({
      ...prev,
      colors: extracted.map((hex) => ({
        key: createColorDraftKey(),
        hex,
        nameZh: "",
        nameEn: "",
      })),
    }));
    setBatchText("");
    setShowBatchPaste(false);
    toast.success(label("builderBatchExtracted", { count: extracted.length }));
  };

  const handleImportJsonFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      const result = parseImportedPaletteFile(text);
      if (result.error) {
        toast.error(label("builderImportJsonError"));
        return;
      }
      setStagedPalettes((prev) => {
        const merged = [...prev];
        for (const item of result.palettes) {
          const idx = merged.findIndex((p) => p.id === item.id);
          if (idx >= 0) merged[idx] = item;
          else merged.push(item);
        }
        return merged;
      });
      setExportMode("collection");
      toast.success(
        label("builderImportedJson", { count: result.palettes.length }),
      );
    } catch {
      toast.error(label("builderImportJsonError"));
    }
  };

  const commitTags = (raw: string) => {
    const pieces = raw
      .split(/[,，\n]/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (pieces.length === 0) return;
    setDraft((prev) => ({
      ...prev,
      tags: [...new Set([...prev.tags, ...pieces])],
    }));
    setTagInput("");
  };

  const handleRemoveTag = (tag: string) => {
    setDraft((prev) => ({
      ...prev,
      tags: prev.tags.filter((t) => t !== tag),
    }));
  };

  const handleUpdateColor = (
    key: string,
    patch: Partial<{ hex: string; nameZh: string; nameEn: string }>,
  ) => {
    setDraft((prev) => ({
      ...prev,
      colors: prev.colors.map((c) => (c.key === key ? { ...c, ...patch } : c)),
    }));
  };

  const handleNormalizeColorOnBlur = (key: string, rawHex: string) => {
    const normalized = normalizeHex(rawHex);
    if (normalized) {
      handleUpdateColor(key, { hex: normalized });
    }
  };

  const handleAddColor = () => {
    if (draft.colors.length >= CLASSIC_PALETTE_MAX_COLORS) return;
    setDraft((prev) => ({
      ...prev,
      colors: [
        ...prev.colors,
        { key: createColorDraftKey(), hex: "#64748B", nameZh: "", nameEn: "" },
      ],
    }));
  };

  const handleRemoveColor = (key: string) => {
    if (draft.colors.length <= CLASSIC_PALETTE_MIN_COLORS) return;
    setDraft((prev) => ({
      ...prev,
      colors: prev.colors.filter((c) => c.key !== key),
    }));
  };

  const handleMoveColor = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= draft.colors.length) return;
    setDraft((prev) => {
      const next = [...prev.colors];
      const [moved] = next.splice(index, 1);
      next.splice(target, 0, moved);
      return { ...prev, colors: next };
    });
  };

  const handleAddToQueue = () => {
    if (!validation.palette) {
      setShowErrors(true);
      toast.error(label("builderValidationBanner"));
      return;
    }
    const entry = validation.palette;
    setStagedPalettes((prev) => {
      const idx = prev.findIndex((p) => p.id === entry.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = entry;
        return next;
      }
      return [...prev, entry];
    });
    const displayName = resolveLocalizedText(entry.name, isZh);
    setDraft(createInitialBuilderDraft(draft.category, editorColors));
    setTagInput("");
    setShowErrors(false);
    setExportMode("collection");
    toast.success(label("builderAddedToQueue", { name: displayName }));
  };

  const handleReset = () => {
    setDraft(
      createInitialBuilderDraft(
        categories[0]?.id ?? "chinese-traditional",
        editorColors,
      ),
    );
    setTagInput("");
    setShowErrors(false);
  };

  const handleCopyOutput = () => {
    if (!canExport) {
      setShowErrors(true);
      toast.error(label("builderValidationBanner"));
      return;
    }
    const output = serializePaletteExportJson(
      exportMode,
      validation.palette,
      stagedPalettes,
    );
    onCopyJson(output, label("builderCopiedJson"));
  };

  const handleDownloadOutput = () => {
    if (!canExport) {
      setShowErrors(true);
      toast.error(label("builderValidationBanner"));
      return;
    }
    const output = serializePaletteExportJson(
      exportMode,
      validation.palette,
      stagedPalettes,
    );
    const fileName = getBuilderDownloadFileName(
      exportMode,
      draft,
      stagedPalettes,
    );
    onDownloadJson(output, fileName, "application/json;charset=utf-8");
  };

  const invalidColorSet = new Set(validation.errors.invalidColorKeys);

  return (
    <section className="cp-builder" aria-label={label("tabBuilder")}>
      <div className="cp-builder-toolbar">
        <div className="cp-builder-quick-actions">
          <button
            type="button"
            className="cp-btn cp-btn-secondary cp-btn-sm"
            onClick={handleImportFromEditor}
          >
            <Pipette size={13} aria-hidden="true" />
            <span>{label("builderImportEditor")}</span>
          </button>
          <button
            type="button"
            className={`cp-btn cp-btn-secondary cp-btn-sm${showBatchPaste ? " is-active-btn" : ""}`}
            aria-expanded={showBatchPaste}
            onClick={() => setShowBatchPaste((prev) => !prev)}
          >
            <ClipboardPaste size={13} aria-hidden="true" />
            <span>{label("builderBatchPaste")}</span>
          </button>
          <button
            type="button"
            className="cp-btn cp-btn-secondary cp-btn-sm"
            onClick={() => fileInputRef.current?.click()}
          >
            <FileUp size={13} aria-hidden="true" />
            <span>{label("builderImportJson")}</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            className="sr-only"
            aria-label={label("builderImportJson")}
            onChange={handleImportJsonFile}
          />
          <button
            type="button"
            className="cp-btn cp-btn-secondary cp-btn-sm"
            onClick={handleReset}
          >
            <RotateCcw size={13} aria-hidden="true" />
            <span>{label("builderReset")}</span>
          </button>
        </div>

        <div className="cp-builder-help-wrap">
          <button
            type="button"
            className="cp-help-icon-btn"
            aria-label={label("builderHelpTip")}
            aria-expanded={showHelp}
            title={label("builderHelpTip")}
            onClick={() => setShowHelp((prev) => !prev)}
          >
            <HelpCircle size={16} aria-hidden="true" />
          </button>
          {showHelp && (
            <div className="cp-help-popover" role="tooltip">
              {label("builderHelpTip")}
            </div>
          )}
        </div>
      </div>

      {showBatchPaste && (
        <div className="cp-batch-box">
          <input
            type="text"
            className="cp-text-input cp-mono"
            value={batchText}
            placeholder={label("builderBatchPlaceholder")}
            aria-label={label("builderBatchPlaceholder")}
            onChange={(e) => setBatchText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleExtractBatch();
              }
            }}
          />
          <button
            type="button"
            className="cp-btn cp-btn-primary cp-btn-sm"
            onClick={handleExtractBatch}
          >
            {label("builderBatchApply")}
          </button>
        </div>
      )}

      <div className="cp-builder-grid">
        <div className="cp-builder-form">
          <div className="cp-builder-block">
            <span className="cp-builder-block-label">
              {label("builderMetaSection")}
            </span>

            <div className="cp-builder-row-2">
              <label className="cp-control-group">
                <span className="cp-field-label">{label("builderNameZh")}</span>
                <input
                  type="text"
                  className={`cp-text-input${showErrors && validation.errors.nameZh ? " is-invalid" : ""}`}
                  value={draft.nameZh}
                  placeholder="如：故宫红墙"
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, nameZh: e.target.value }))
                  }
                />
                {showErrors && validation.errors.nameZh && (
                  <span className="cp-error-text" role="alert">
                    {label("builderErrRequired")}
                  </span>
                )}
              </label>

              <label className="cp-control-group">
                <span className="cp-field-label">{label("builderNameEn")}</span>
                <input
                  type="text"
                  className={`cp-text-input${showErrors && validation.errors.nameEn ? " is-invalid" : ""}`}
                  value={draft.nameEn}
                  placeholder="e.g. Forbidden City Crimson"
                  onChange={(e) => {
                    const nextEn = e.target.value;
                    setDraft((prev) => ({
                      ...prev,
                      nameEn: nextEn,
                      id: prev.idTouched ? prev.id : slugifyPaletteId(nextEn),
                    }));
                  }}
                />
                {showErrors && validation.errors.nameEn && (
                  <span className="cp-error-text" role="alert">
                    {label("builderErrRequired")}
                  </span>
                )}
              </label>
            </div>

            <div className="cp-builder-row-2">
              <label className="cp-control-group">
                <span className="cp-field-label">
                  {label("builderIdLabel")}
                </span>
                <input
                  type="text"
                  className={`cp-text-input cp-mono${showErrors && validation.errors.id ? " is-invalid" : ""}`}
                  value={draft.id}
                  placeholder={label("builderIdAutoHint")}
                  spellCheck={false}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      id: e.target.value,
                      idTouched: true,
                    }))
                  }
                />
                {validation.isDuplicateId && (
                  <span className="cp-warn-text" role="status">
                    <AlertTriangle size={12} aria-hidden="true" />
                    <span>{label("builderIdDuplicateWarn")}</span>
                  </span>
                )}
                {showErrors && validation.errors.id && (
                  <span className="cp-error-text" role="alert">
                    {validation.errors.id === "format"
                      ? label("builderErrKebab")
                      : label("builderErrRequired")}
                  </span>
                )}
              </label>

              <div className="cp-control-group">
                <label className="cp-field-label" htmlFor="cp-builder-category">
                  {label("builderCategory")}
                </label>
                <select
                  id="cp-builder-category"
                  className={`cp-select-input${showErrors && validation.errors.category ? " is-invalid" : ""}`}
                  value={draft.category}
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, category: e.target.value }))
                  }
                >
                  {categories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {resolveLocalizedText(cat.name, isZh)} ({cat.id})
                    </option>
                  ))}
                  <option value={CUSTOM_CATEGORY_VALUE}>
                    {label("builderCustomCategoryOption")}
                  </option>
                </select>
                {draft.category === CUSTOM_CATEGORY_VALUE && (
                  <input
                    type="text"
                    className={`cp-text-input cp-mono${showErrors && validation.errors.category ? " is-invalid" : ""}`}
                    value={draft.customCategory}
                    placeholder={label("builderCustomCategoryPlaceholder")}
                    spellCheck={false}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        customCategory: e.target.value,
                      }))
                    }
                  />
                )}
                {showErrors && validation.errors.category && (
                  <span className="cp-error-text" role="alert">
                    {validation.errors.category === "format"
                      ? label("builderErrKebab")
                      : label("builderErrRequired")}
                  </span>
                )}
              </div>
            </div>

            <div className="cp-control-group">
              <label className="cp-field-label" htmlFor="cp-builder-tags">
                {label("builderTags")}
              </label>
              <div
                className={`cp-tag-editor${showErrors && validation.errors.tags ? " is-invalid" : ""}`}
              >
                {draft.tags.map((tag) => (
                  <span key={tag} className="cp-tag-chip">
                    <span>{tag}</span>
                    <button
                      type="button"
                      className="cp-tag-chip-remove"
                      onClick={() => handleRemoveTag(tag)}
                      aria-label={label("builderRemoveTag", { tag })}
                    >
                      <X size={11} aria-hidden="true" />
                    </button>
                  </span>
                ))}
                <input
                  id="cp-builder-tags"
                  type="text"
                  className="cp-tag-input"
                  value={tagInput}
                  placeholder={label("builderTagsPlaceholder")}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (/[,，]$/.test(val)) {
                      commitTags(val);
                    } else {
                      setTagInput(val);
                    }
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === ",") {
                      e.preventDefault();
                      commitTags(tagInput);
                    } else if (
                      e.key === "Backspace" &&
                      !tagInput &&
                      draft.tags.length > 0
                    ) {
                      handleRemoveTag(draft.tags[draft.tags.length - 1]);
                    }
                  }}
                  onBlur={() => commitTags(tagInput)}
                />
              </div>
              {showErrors && validation.errors.tags && (
                <span className="cp-error-text" role="alert">
                  {label("builderErrRequired")}
                </span>
              )}
            </div>

            <div className="cp-builder-row-2">
              <label className="cp-control-group">
                <span className="cp-field-label">{label("builderDescZh")}</span>
                <input
                  type="text"
                  className={`cp-text-input${showErrors && validation.errors.descriptionZh ? " is-invalid" : ""}`}
                  value={draft.descriptionZh}
                  placeholder="简短中文风格说明"
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      descriptionZh: e.target.value,
                    }))
                  }
                />
                {showErrors && validation.errors.descriptionZh && (
                  <span className="cp-error-text" role="alert">
                    {label("builderErrRequired")}
                  </span>
                )}
              </label>

              <label className="cp-control-group">
                <span className="cp-field-label">{label("builderDescEn")}</span>
                <input
                  type="text"
                  className={`cp-text-input${showErrors && validation.errors.descriptionEn ? " is-invalid" : ""}`}
                  value={draft.descriptionEn}
                  placeholder="Short English style description"
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      descriptionEn: e.target.value,
                    }))
                  }
                />
                {showErrors && validation.errors.descriptionEn && (
                  <span className="cp-error-text" role="alert">
                    {label("builderErrRequired")}
                  </span>
                )}
              </label>
            </div>

            <div className="cp-builder-row-2">
              <label className="cp-control-group">
                <span className="cp-field-label">{label("builderSource")}</span>
                <input
                  type="text"
                  className="cp-text-input"
                  value={draft.source}
                  placeholder="e.g. 北宋·王希孟《千里江山图》"
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, source: e.target.value }))
                  }
                />
              </label>

              <label className="cp-control-group">
                <span className="cp-field-label">{label("builderAuthor")}</span>
                <input
                  type="text"
                  className="cp-text-input"
                  value={draft.author}
                  placeholder="Optional contributor"
                  onChange={(e) =>
                    setDraft((prev) => ({ ...prev, author: e.target.value }))
                  }
                />
              </label>
            </div>
          </div>

          <div className="cp-builder-block">
            <div className="cp-builder-block-head">
              <span className="cp-builder-block-label">
                {label("builderColorsSection")} ({draft.colors.length}/
                {CLASSIC_PALETTE_MAX_COLORS})
              </span>
              <button
                type="button"
                className="cp-btn cp-btn-secondary cp-btn-sm"
                onClick={handleAddColor}
                disabled={draft.colors.length >= CLASSIC_PALETTE_MAX_COLORS}
              >
                <Plus size={13} aria-hidden="true" />
                <span>{label("builderAddColor")}</span>
              </button>
            </div>

            <ul className="cp-builder-color-list">
              {draft.colors.map((item, idx) => {
                const safePickerHex = normalizeHex(item.hex) ?? "#64748B";
                const isHexInvalid =
                  showErrors && invalidColorSet.has(item.key);
                return (
                  <li key={item.key} className="cp-builder-color-row">
                    <div className="cp-builder-color-order">
                      <button
                        type="button"
                        className="cp-icon-mini-btn"
                        disabled={idx === 0}
                        onClick={() => handleMoveColor(idx, -1)}
                        aria-label={`${label("builderMoveUp")} #${idx + 1}`}
                        title={label("builderMoveUp")}
                      >
                        <ArrowUp size={13} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="cp-icon-mini-btn"
                        disabled={idx === draft.colors.length - 1}
                        onClick={() => handleMoveColor(idx, 1)}
                        aria-label={`${label("builderMoveDown")} #${idx + 1}`}
                        title={label("builderMoveDown")}
                      >
                        <ArrowDown size={13} aria-hidden="true" />
                      </button>
                    </div>

                    <input
                      type="color"
                      className="cp-color-input cp-color-input-sm"
                      aria-label={`#${idx + 1}`}
                      value={safePickerHex}
                      onChange={(e) =>
                        handleUpdateColor(item.key, {
                          hex: e.target.value.toUpperCase(),
                        })
                      }
                    />

                    <input
                      type="text"
                      className={`cp-text-input cp-text-input-sm cp-mono cp-hex-cell${isHexInvalid ? " is-invalid" : ""}`}
                      value={item.hex}
                      aria-label={`HEX #${idx + 1}`}
                      spellCheck={false}
                      onChange={(e) =>
                        handleUpdateColor(item.key, { hex: e.target.value })
                      }
                      onBlur={(e) =>
                        handleNormalizeColorOnBlur(item.key, e.target.value)
                      }
                    />

                    <input
                      type="text"
                      className="cp-text-input cp-text-input-sm"
                      value={item.nameZh}
                      placeholder={label("builderSwatchNameZhPlaceholder")}
                      aria-label={`${label("builderSwatchNameZhPlaceholder")} #${idx + 1}`}
                      onChange={(e) =>
                        handleUpdateColor(item.key, { nameZh: e.target.value })
                      }
                    />

                    <input
                      type="text"
                      className="cp-text-input cp-text-input-sm"
                      value={item.nameEn}
                      placeholder={label("builderSwatchNameEnPlaceholder")}
                      aria-label={`${label("builderSwatchNameEnPlaceholder")} #${idx + 1}`}
                      onChange={(e) =>
                        handleUpdateColor(item.key, { nameEn: e.target.value })
                      }
                    />

                    <button
                      type="button"
                      className="cp-icon-mini-btn cp-icon-danger"
                      disabled={draft.colors.length <= CLASSIC_PALETTE_MIN_COLORS}
                      onClick={() => handleRemoveColor(item.key)}
                      aria-label={`${label("builderRemoveColor")} #${idx + 1}`}
                      title={label("builderRemoveColor")}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>

            {showErrors && validation.errors.colors && (
              <p className="cp-error-text" role="alert">
                {validation.errors.colors === "count"
                  ? label("builderErrColorsCount")
                  : label("builderErrColorsHex")}
              </p>
            )}

            <div className="cp-builder-queue-bar">
              <button
                type="button"
                className="cp-btn cp-btn-secondary cp-btn-sm"
                onClick={handleAddToQueue}
              >
                <ListPlus size={14} aria-hidden="true" />
                <span>{label("builderAddToQueue")}</span>
              </button>
              {stagedPalettes.length > 0 && (
                <span className="cp-classics-total">
                  {label("builderQueueLabel", { count: stagedPalettes.length })}
                </span>
              )}
            </div>

            {stagedPalettes.length > 0 && (
              <ul className="cp-builder-staged-list">
                {stagedPalettes.map((entry) => {
                  const title = resolveLocalizedText(entry.name, isZh);
                  return (
                    <li key={entry.id} className="cp-builder-staged-item">
                      <span
                        className="cp-builder-staged-dots"
                        aria-hidden="true"
                      >
                        {entry.colors.map((c, idx) => (
                          <span
                            key={`${entry.id}-${idx}`}
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                      </span>
                      <span className="cp-builder-staged-name">
                        <strong>{title}</strong>
                        <code className="cp-mono-sub">{entry.id}</code>
                      </span>
                      <div className="cp-builder-staged-actions">
                        <button
                          type="button"
                          className="cp-pill-btn cp-pill-sm"
                          onClick={() => {
                            setDraft(
                              draftFromClassicPalette(entry, knownCategoryIds),
                            );
                            setShowErrors(false);
                          }}
                        >
                          {label("builderQueueEdit")}
                        </button>
                        <button
                          type="button"
                          className="cp-icon-mini-btn cp-icon-danger"
                          onClick={() =>
                            setStagedPalettes((prev) =>
                              prev.filter((p) => p.id !== entry.id),
                            )
                          }
                          aria-label={`${label("builderQueueRemove")} ${title}`}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <aside className="cp-builder-preview-col">
          <div className="cp-builder-block">
            <span className="cp-builder-block-label">
              {label("builderPreviewLabel")}
            </span>
            <PaletteCard
              palette={previewPalette}
              categoryLabel={categoryLabel}
              onCopyHex={onCopyHex}
              onOpenDetail={onOpenDetail}
            />
          </div>

          <div className="cp-builder-block">
            <div className="cp-builder-block-head">
              <span className="cp-builder-block-label">
                {label("builderJsonLabel")}
              </span>
              <div className="cp-segmented" role="group">
                <button
                  type="button"
                  className={`cp-seg-btn${exportMode === "collection" ? " is-active" : ""}`}
                  aria-pressed={exportMode === "collection"}
                  onClick={() => setExportMode("collection")}
                >
                  {label("builderModeCollection")}
                </button>
                <button
                  type="button"
                  className={`cp-seg-btn${exportMode === "single" ? " is-active" : ""}`}
                  aria-pressed={exportMode === "single"}
                  onClick={() => setExportMode("single")}
                >
                  {label("builderModeSingle")}
                </button>
              </div>
            </div>

            {canExport && !validation.hasErrors ? (
              <p className="cp-builder-ready-status">
                <CheckCircle2 size={13} aria-hidden="true" />
                <span>{label("builderReadyStatus")}</span>
              </p>
            ) : (
              showErrors &&
              !canExport && (
                <p className="cp-error-text" role="alert">
                  {label("builderValidationBanner")}
                </p>
              )
            )}

            <pre className="cp-code-block cp-builder-json-preview">
              <code>{previewJson}</code>
            </pre>

            <div className="cp-builder-export-actions">
              <button
                type="button"
                className="cp-btn cp-btn-primary"
                onClick={handleDownloadOutput}
              >
                <Download size={14} aria-hidden="true" />
                <span>{label("builderDownloadJson")}</span>
              </button>
              <button
                type="button"
                className="cp-btn cp-btn-secondary"
                onClick={handleCopyOutput}
              >
                <Copy size={14} aria-hidden="true" />
                <span>{label("builderCopyJson")}</span>
              </button>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
