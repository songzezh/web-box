/**
 * @file Fixed-height Zero Layout Shift Compact Quick Export block sitting directly
 * beneath ColorSwatchRail in the right column:
 * - Fixed 36px header with CSS / Tailwind / SCSS / JSON format tabs (constant font-weight
 *   and transparent borders), one-click Copy button, and "More Export" button jumping
 *   straight to the reused ClassicPaletteDetailModal Export tab.
 * - Fixed-height code box (152px desktop, 120px mobile) with `overflow: auto` and
 *   `scrollbar-gutter: stable`, automatically resetting scrollTop/scrollLeft on format switch.
 *
 * 缩略快捷导出区（严格锁定尺寸零抖动）：紧邻极简色盘正下方，提供定高 36px 头部栏（CSS / Tailwind / SCSS / JSON 切换 + 一键复制 + 「更多导出」直达详情模态框导出 Tab）与明确固定高度代码框（切换格式自动归顶/归左，长代码仅框内滚动不撑宽页面）。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy } from "lucide-react";
import { formatPaletteExport } from "../exporters.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { ExportFormat, HarmonyRule } from "../types.ts";

export interface CompactQuickExportProps {
  colors: readonly string[];
  harmony: HarmonyRule;
  baseColor: string;
  paletteName?: string;
  onCopyCode: (code: string, formatLabel: string) => void;
  onOpenFullExport: () => void;
}

const QUICK_EXPORT_FORMATS: readonly ExportFormat[] = [
  "css",
  "tailwind",
  "tailwind-v4",
  "tokens",
  "json",
] as const;

const SHORT_FORMAT_LABELS: Record<ExportFormat, string> = {
  css: "CSS",
  "tailwind-v4": "TW v4",
  tailwind: "TW v3",
  tokens: "Tokens",
  scss: "SCSS",
  json: "JSON",
  svg: "SVG",
};

export default function CompactQuickExport({
  colors,
  harmony,
  baseColor,
  paletteName,
  onCopyCode,
  onOpenFullExport,
}: CompactQuickExportProps) {
  const { label } = useColorPaletteTranslation();
  const [format, setFormat] = useState<ExportFormat>("css");
  const [copied, setCopied] = useState<boolean>(false);
  const preRef = useRef<HTMLPreElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  // Reset scroll offsets whenever format switches
  useEffect(() => {
    if (preRef.current) {
      preRef.current.scrollTop = 0;
      preRef.current.scrollLeft = 0;
    }
  }, [format]);

  const code = useMemo(
    () =>
      formatPaletteExport(
        {
          name: paletteName,
          harmony,
          baseColor,
          colors: [...colors],
        },
        format,
      ),
    [paletteName, harmony, baseColor, colors, format],
  );

  const handleCopy = () => {
    onCopyCode(code, label(`export.${format}`));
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
    <section className="cp-quick-export" aria-label={label("exportSection")}>
      <div className="cp-qe-header">
        <div
          className="cp-qe-tabs"
          role="tablist"
          aria-label={label("exportSection")}
        >
          {QUICK_EXPORT_FORMATS.map((fmt) => (
            <button
              key={fmt}
              type="button"
              role="tab"
              aria-selected={format === fmt}
              data-qe-format={fmt}
              className={`cp-qe-tab${format === fmt ? " is-active" : ""}`}
              onClick={() => setFormat(fmt)}
            >
              {SHORT_FORMAT_LABELS[fmt]}
            </button>
          ))}
        </div>

        <div className="cp-qe-actions">
          <button type="button" className="cp-qe-btn" onClick={handleCopy}>
            {copied ? (
              <Check size={13} aria-hidden="true" />
            ) : (
              <Copy size={13} aria-hidden="true" />
            )}
            <span>{label("copyCode")}</span>
          </button>

          <button
            type="button"
            className="cp-qe-btn cp-qe-more-btn"
            onClick={onOpenFullExport}
          >
            <span>{label("quickExportMore")}</span>
            <ArrowUpRight size={13} aria-hidden="true" />
          </button>
        </div>
      </div>

      <pre ref={preRef} className="cp-qe-code cp-code-block cp-mono">
        <code>{code}</code>
      </pre>
    </section>
  );
}
