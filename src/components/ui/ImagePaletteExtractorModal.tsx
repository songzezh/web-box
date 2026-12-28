/**
 * @file Shared zero-dependency Image Color Palette Extractor modal used by both
 * Color Palette and Gradient Studio. Supports file upload, drag-and-drop, and
 * clipboard image paste (Ctrl+V), with 3..8 color count slider and instant preview.
 *
 * 跨工具复用纯前端「图片取色」弹窗：支持选择图片、拖拽上传与 Ctrl+V 粘贴截图，零外部依赖离线聚类提取 3～8 个主色并一键应用至配色工具或渐变实验室。
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Sparkles, Upload, X } from "lucide-react";
import { extractPaletteFromImageFile } from "../../utils/color/imageColorExtractor.ts";
import { getReadableTextColor } from "../../features/color-palette/colorMath.ts";
import "./modal.css";

export interface ImagePaletteExtractorModalProps {
  isZh: boolean;
  applyLabel?: string;
  initialCount?: number;
  onApplyColors: (colors: string[], sourceName?: string) => void;
  onClose: () => void;
}

const COUNT_OPTIONS = [3, 4, 5, 6, 7, 8] as const;

export default function ImagePaletteExtractorModal({
  isZh,
  applyLabel,
  initialCount = 5,
  onApplyColors,
  onClose,
}: ImagePaletteExtractorModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [count, setCount] = useState<number>(initialCount);
  const [sourceFile, setSourceFile] = useState<Blob | null>(null);
  const [sourceName, setSourceName] = useState<string>("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [colors, setColors] = useState<string[]>([]);
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<boolean>(false);

  const previewUrlRef = useRef<string | null>(null);

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      if (typeof dialog.close === "function" && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
      revokePreview();
    };
  }, [revokePreview]);

  const runExtraction = useCallback(
    async (file: Blob, targetCount: number, nameHint?: string) => {
      setBusy(true);
      setError(null);
      try {
        const result = await extractPaletteFromImageFile(file, targetCount);
        revokePreview();
        previewUrlRef.current = result.previewUrl;
        setPreviewUrl(result.previewUrl);
        setColors(result.colors);
        setSourceFile(file);
        if (nameHint !== undefined) {
          setSourceName(nameHint);
        }
      } catch {
        setError(
          isZh
            ? "无法解析该图片，请尝试 PNG / JPG / WebP 格式。"
            : "Failed to decode image. Please try PNG, JPG, or WebP.",
        );
      } finally {
        setBusy(false);
      }
    },
    [isZh, revokePreview],
  );

  // Re-extract when user changes target swatch count
  const handleCountChange = (nextCount: number) => {
    setCount(nextCount);
    if (sourceFile) {
      void runExtraction(sourceFile, nextCount);
    }
  };

  // Support Ctrl+V image paste while modal is open
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            event.preventDefault();
            void runExtraction(
              blob,
              count,
              isZh ? "剪贴板图片" : "Clipboard Image",
            );
            return;
          }
        }
      }
    };
    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, [count, isZh, runExtraction]);

  const handleFileChange = (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError(isZh ? "请选择图片文件。" : "Please select an image file.");
      return;
    }
    const baseName = file.name.replace(/\.[^.]+$/, "").slice(0, 48);
    void runExtraction(file, count, baseName);
  };

  const title = isZh ? "从图片提取配色" : "Extract Palette from Image";
  const ctaLabel = applyLabel ?? (isZh ? "应用到画板" : "Apply to Palette");

  return (
    <dialog
      ref={dialogRef}
      className="modal-window modal-window-fixed"
      style={{
        width: "min(620px, 92vw)",
        height: "min(560px, 86dvh)",
        padding: 0,
      }}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          height: "100%",
          background: "var(--color-surface)",
          color: "var(--color-text-primary)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "14px 18px",
            borderBottom: "1px solid var(--color-border)",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <ImagePlus size={16} aria-hidden="true" />
            <strong style={{ fontSize: 15 }}>{title}</strong>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isZh ? "关闭" : "Close"}
            style={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              width: 30,
              height: 30,
              borderRadius: 6,
              border: "1px solid var(--color-border)",
              background: "transparent",
              color: "var(--color-text-secondary)",
              cursor: "pointer",
            }}
          >
            <X size={15} aria-hidden="true" />
          </button>
        </div>

        <div
          style={{
            flex: "1 1 0",
            minHeight: 0,
            overflowY: "auto",
            scrollbarGutter: "stable",
            padding: "16px 18px",
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            style={{ display: "none" }}
            onChange={(e) => handleFileChange(e.target.files)}
          />

          <div
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              handleFileChange(e.dataTransfer.files);
            }}
            style={{
              border: `1.5px dashed ${dragOver ? "var(--color-accent)" : "var(--color-border-strong)"}`,
              borderRadius: 10,
              padding: previewUrl ? 10 : "28px 16px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
              cursor: "pointer",
              background: "var(--color-background-subtle)",
              minHeight: 168,
            }}
          >
            {previewUrl ? (
              <img
                src={previewUrl}
                alt={sourceName || title}
                style={{
                  maxHeight: 190,
                  maxWidth: "100%",
                  objectFit: "contain",
                  borderRadius: 6,
                }}
              />
            ) : (
              <>
                <Upload size={22} aria-hidden="true" />
                <div style={{ fontSize: 13.5, fontWeight: 500 }}>
                  {isZh
                    ? "点击选择图片、拖拽到此处，或直接按 Ctrl+V 粘贴截图"
                    : "Click to upload, drop an image here, or press Ctrl+V to paste"}
                </div>
                <div style={{ fontSize: 12, color: "var(--color-text-muted)" }}>
                  {isZh
                    ? "纯本地浏览器聚类分析，图片不上传至任何服务器"
                    : "100% local in-browser clustering — your image never leaves this device"}
                </div>
              </>
            )}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              flexWrap: "wrap",
            }}
          >
            <span
              style={{ fontSize: 12.5, color: "var(--color-text-secondary)" }}
            >
              {isZh ? "提取主色数量" : "Colors to extract"}
            </span>
            <div style={{ display: "inline-flex", gap: 4 }}>
              {COUNT_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => handleCountChange(n)}
                  aria-pressed={count === n}
                  style={{
                    minWidth: 30,
                    height: 28,
                    borderRadius: 6,
                    fontSize: 12,
                    fontWeight: 600,
                    border: "1px solid var(--color-border)",
                    background:
                      count === n
                        ? "var(--color-surface-active)"
                        : "var(--color-surface)",
                    color:
                      count === n
                        ? "var(--color-accent-foreground)"
                        : "var(--color-text-secondary)",
                    cursor: "pointer",
                  }}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {error && (
            <div
              role="alert"
              style={{ fontSize: 12.5, color: "var(--color-danger, #da1e28)" }}
            >
              {error}
            </div>
          )}

          {colors.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div
                style={{
                  display: "flex",
                  height: 76,
                  borderRadius: 8,
                  overflow: "hidden",
                  border: "1px solid var(--color-border)",
                }}
              >
                {colors.map((hex, idx) => (
                  <div
                    key={`${hex}-${idx}`}
                    style={{
                      flex: 1,
                      backgroundColor: hex,
                      color: getReadableTextColor(hex),
                      display: "flex",
                      alignItems: "flex-end",
                      justifyContent: "center",
                      padding: "6px 2px",
                      fontSize: 11,
                      fontFamily: "var(--font-mono)",
                      fontWeight: 600,
                    }}
                  >
                    {hex}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: 8,
            padding: "12px 18px",
            borderTop: "1px solid var(--color-border)",
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              height: 34,
              padding: "0 14px",
              borderRadius: 8,
              border: "1px solid var(--color-border)",
              background: "transparent",
              color: "var(--color-text-secondary)",
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            {isZh ? "取消" : "Cancel"}
          </button>
          <button
            type="button"
            disabled={colors.length < 2 || busy}
            onClick={() => {
              onApplyColors(colors, sourceName || undefined);
              onClose();
            }}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              height: 34,
              padding: "0 16px",
              borderRadius: 8,
              border: "none",
              background: "var(--color-accent)",
              color: "var(--color-on-cta)",
              fontSize: 13,
              fontWeight: 600,
              cursor: colors.length < 2 || busy ? "not-allowed" : "pointer",
              opacity: colors.length < 2 || busy ? 0.5 : 1,
            }}
          >
            <Sparkles size={14} aria-hidden="true" />
            <span>{ctaLabel}</span>
          </button>
        </div>
      </div>
    </dialog>
  );
}
