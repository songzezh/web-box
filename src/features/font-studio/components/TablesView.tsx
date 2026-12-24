/**
 * @file Metadata Tables view for Font Studio.
 * Renders structured key-value tables for name, OS/2, head, and hhea binary tables
 * with one-click JSON summary copy.
 *
 * 元数据表视图：结构化展示 name、OS/2、head、hhea 原始数值，支持一键复制为 JSON 摘要。
 */
import { Copy } from "lucide-react";
import { toast } from "sonner";
import type { FontDocument, FontTableRow } from "../../../types/fontStudio";
import { exportFontSummaryJson } from "../../../utils/fontStudio/glyphSvgExporter";
import { copyTextToClipboard } from "../../../utils/browser/clipboard";
import { useFontStudioTranslation } from "../i18n";

interface TablesViewProps {
  doc: FontDocument;
}

export default function TablesView({ doc }: TablesViewProps) {
  const { t } = useFontStudioTranslation();

  const sections: Array<{ id: string; title: string; rows: FontTableRow[] }> = [
    { id: "name", title: t("tableName"), rows: doc.tables.name },
    { id: "os2", title: t("tableOs2"), rows: doc.tables.os2 },
    { id: "head", title: t("tableHead"), rows: doc.tables.head },
    { id: "hhea", title: t("tableHhea"), rows: doc.tables.hhea },
  ];

  async function handleCopyJson() {
    const json = exportFontSummaryJson(doc);
    const ok = await copyTextToClipboard(json);
    if (ok) {
      toast.success(t("copiedTablesJson"));
    } else {
      toast.error(t("copyFailed"));
    }
  }

  return (
    <div className="fs-stage-body">
      <div className="fs-tables-toolbar">
        <span className="fs-kv-label fs-mono">
          {doc.fileName} · {doc.format.toUpperCase()}
        </span>
        <button
          type="button"
          className="fs-btn fs-btn--sm"
          onClick={handleCopyJson}
        >
          <Copy size={12} aria-hidden="true" />
          {t("copyJson")}
        </button>
      </div>

      <div className="fs-stage-scroll">
        {sections.map((section) => (
          <div key={section.id} className="fs-table-section">
            <div className="fs-table-heading">{section.title}</div>
            {section.rows.length === 0 ? (
              <div className="fs-kv-label">{t("noTableData")}</div>
            ) : (
              <table className="fs-kv-table">
                <tbody>
                  {section.rows.map((row) => (
                    <tr key={row.key}>
                      <th scope="row">{row.key}</th>
                      <td>{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
