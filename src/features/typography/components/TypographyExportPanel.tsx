/**
 * @file Fixed-height Zero Layout Shift Quick Export panel for Typography Lab.
 * Switches cleanly across CSS Variables, Fluid clamp(), Tailwind, and DESIGN.md
 * with automatic scroll reset (scrollTop = 0, scrollLeft = 0) and Copy for AI.
 *
 * 固定高度零抖动快捷导出区：支持 CSS Variables / Fluid clamp() / Tailwind / DESIGN.md 切换与 Copy for AI。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Sparkles } from "lucide-react";
import { toast } from "sonner";
import type {
  TypographyExportFormat,
  TypographyState,
} from "../../../types/typography";
import {
  exportCopyForAi,
  exportTypographyByFormat,
} from "../../../utils/typography/codeExporter";
import { copyTextToClipboard } from "../../../utils/browser/clipboard";
import { useTypographyTranslation } from "../i18n";

interface TypographyExportPanelProps {
  state: TypographyState;
}

const FORMAT_TABS: readonly {
  id: TypographyExportFormat;
  labelKey: string;
}[] = [
  { id: "css-vars", labelKey: "tabCssVars" },
  { id: "fluid-clamp", labelKey: "tabFluidClamp" },
  { id: "tailwind", labelKey: "tabTailwind" },
  { id: "design-md", labelKey: "tabDesignMd" },
];

export default function TypographyExportPanel({
  state,
}: TypographyExportPanelProps) {
  const { t } = useTypographyTranslation();
  const [format, setFormat] = useState<TypographyExportFormat>("css-vars");
  const codeBoxRef = useRef<HTMLPreElement>(null);

  const code = useMemo(
    () => exportTypographyByFormat(state, format),
    [state, format],
  );

  // Zero Layout Shift: reset scroll position when switching export format tabs
  useEffect(() => {
    const el = codeBoxRef.current;
    if (el) {
      el.scrollTop = 0;
      el.scrollLeft = 0;
    }
  }, [format]);

  async function handleCopyCode() {
    const ok = await copyTextToClipboard(code);
    const activeTab = FORMAT_TABS.find((tab) => tab.id === format);
    if (ok) {
      toast.success(
        t("copiedCode", { format: activeTab ? t(activeTab.labelKey) : format }),
      );
    } else {
      toast.error(t("copyFailed"));
    }
  }

  async function handleCopyForAi() {
    const ok = await copyTextToClipboard(exportCopyForAi(state));
    if (ok) toast.success(t("copiedForAi"));
    else toast.error(t("copyFailed"));
  }

  return (
    <section className="tp-export-shell" aria-label={t("exportTabsAria")}>
      <div className="tp-export-head">
        <div
          className="tp-export-tabs"
          role="tablist"
          aria-label={t("exportTabsAria")}
        >
          {FORMAT_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={format === tab.id}
              className={`tp-export-tab${format === tab.id ? " is-active" : ""}`}
              onClick={() => setFormat(tab.id)}
            >
              {t(tab.labelKey)}
            </button>
          ))}
        </div>

        <div className="tp-export-actions">
          <button
            type="button"
            className="tp-btn tp-btn--sm"
            onClick={() => void handleCopyCode()}
          >
            <Copy size={13} aria-hidden="true" />
            {t("copyCode")}
          </button>
          <button
            type="button"
            className="tp-btn tp-btn--sm tp-btn--accent"
            onClick={() => void handleCopyForAi()}
          >
            <Sparkles size={13} aria-hidden="true" />
            {t("copyForAi")}
          </button>
        </div>
      </div>

      <pre ref={codeBoxRef} className="tp-export-code" tabIndex={0}>
        <code>{code}</code>
      </pre>
    </section>
  );
}
