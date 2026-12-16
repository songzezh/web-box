/**
 * @file Fixed-height Zero Layout Shift Quick Export panel sitting directly beneath
 * the preview canvas in Gradient Studio:
 * - Fixed 36px header with CSS / Tailwind / React format tabs (Phase 2 GLSL extensible),
 *   one-click Copy Code, and Download Wallpaper PNG buttons.
 * - Fixed-height code box (160px desktop, 130px mobile) with overflow: auto and
 *   scrollbar-gutter: stable, resetting scrollTop/scrollLeft on format switch.
 *
 * 渐变实验室定高零抖动快捷导出区：固定 36px 头部栏（CSS / Tailwind / React 切换 + 复制代码 + 下载壁纸 PNG）与明确固定高度代码框（切换格式自动归顶/归左，零位移）。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import type {
  GradientExportFormat,
  GradientStudioState,
} from "../../../types/gradientStudio.ts";
import {
  GRADIENT_EXPORT_FORMATS,
  generateGradientCode,
} from "../../../utils/gradientStudio/codeGenerator.ts";
import { useGradientStudioTranslation } from "../i18n.ts";

export interface GradientQuickExportProps {
  state: GradientStudioState;
  onCopyCode: (code: string, formatLabel: string) => void;
  onDownloadWallpaper: () => void;
}

export default function GradientQuickExport({
  state,
  onCopyCode,
  onDownloadWallpaper,
}: GradientQuickExportProps) {
  const { label } = useGradientStudioTranslation();
  const [format, setFormat] = useState<GradientExportFormat>("css");
  const [copied, setCopied] = useState(false);
  const preRef = useRef<HTMLPreElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  // Reset scroll offsets whenever format switches to guarantee 0px shift
  useEffect(() => {
    if (preRef.current) {
      preRef.current.scrollTop = 0;
      preRef.current.scrollLeft = 0;
    }
  }, [format]);

  const code = useMemo(
    () => generateGradientCode(state, format),
    [state, format],
  );

  const handleCopy = () => {
    const fmtLabel =
      GRADIENT_EXPORT_FORMATS.find((f) => f.id === format)?.label ??
      format.toUpperCase();
    onCopyCode(code, fmtLabel);
    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 1500);
  };

  return (
    <section
      className="gs-quick-export"
      aria-label={label("exportSectionLabel")}
    >
      <div className="gs-qe-header">
        <div
          className="gs-qe-tabs"
          role="tablist"
          aria-label={label("exportSectionLabel")}
        >
          {GRADIENT_EXPORT_FORMATS.map((fmt) => (
            <button
              key={fmt.id}
              type="button"
              role="tab"
              aria-selected={format === fmt.id}
              data-gs-export-format={fmt.id}
              className={`gs-qe-tab${format === fmt.id ? " is-active" : ""}`}
              onClick={() => setFormat(fmt.id)}
            >
              {fmt.label}
            </button>
          ))}
        </div>

        <div className="gs-qe-actions">
          <button type="button" className="gs-qe-btn" onClick={handleCopy}>
            {copied ? (
              <Check size={13} aria-hidden="true" />
            ) : (
              <Copy size={13} aria-hidden="true" />
            )}
            <span>{label("copyCode")}</span>
          </button>

          <button
            type="button"
            className="gs-qe-btn gs-qe-btn-primary"
            onClick={onDownloadWallpaper}
          >
            <Download size={13} aria-hidden="true" />
            <span>{label("downloadPng")}</span>
          </button>
        </div>
      </div>

      <pre ref={preRef} className="gs-qe-code gs-mono">
        <code>{code}</code>
      </pre>
    </section>
  );
}
