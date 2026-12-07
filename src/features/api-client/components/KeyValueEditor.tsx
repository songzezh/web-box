/**
 * @file Reusable Key-Value table editor for Params, Headers, and x-www-form-urlencoded.
 * Supports enable/disable toggles, autocomplete suggestions, browser-forbidden header warnings,
 * and inline {{var}} resolution status tooltips.
 *
 * 通用键值对表格编辑器：用于 Params、Headers 与 x-www-form-urlencoded，支持受限头提示与 {{var}} 状态反馈。
 */
import { useId } from "react";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import type { KeyValueRow } from "../types";
import { useApiClientTranslation } from "../i18n";
import { createEmptyKeyValueRow } from "../utils/id";
import {
  findForbiddenHeaders,
  isBrowserForbiddenHeader,
} from "../utils/urlParams";
import { resolveVariables, type VariableScope } from "../utils/variables";

export interface KeyValueEditorProps {
  rows: KeyValueRow[];
  onChange: (nextRows: KeyValueRow[]) => void;
  scope: VariableScope;
  emptyText: string;
  keySuggestions?: readonly string[];
  valueSuggestions?: readonly string[];
  checkForbiddenHeaders?: boolean;
}

export default function KeyValueEditor({
  rows,
  onChange,
  scope,
  emptyText,
  keySuggestions,
  valueSuggestions,
  checkForbiddenHeaders = false,
}: KeyValueEditorProps) {
  const { t } = useApiClientTranslation();
  const keyListId = useId();
  const valListId = useId();

  const forbiddenList = checkForbiddenHeaders ? findForbiddenHeaders(rows) : [];

  const updateRow = (id: string, patch: Partial<KeyValueRow>) => {
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeRow = (id: string) => {
    onChange(rows.filter((r) => r.id !== id));
  };

  const addRow = () => {
    onChange([...rows, createEmptyKeyValueRow()]);
  };

  return (
    <div className="ac-kv-editor">
      {forbiddenList.length > 0 && (
        <div className="ac-inline-banner ac-inline-banner--warn" role="status">
          <AlertTriangle size={14} aria-hidden="true" />
          <span>
            {t("forbiddenHeadersWarning", {
              headers: forbiddenList.join(", "),
            })}
          </span>
        </div>
      )}

      {rows.length === 0 ? (
        <div className="ac-kv-empty">
          <span>{emptyText}</span>
        </div>
      ) : (
        <div className="ac-kv-table-wrap">
          <table className="ac-kv-table">
            <thead>
              <tr>
                <th className="ac-kv-col-check" aria-label="Enabled" />
                <th>{t("kvKey")}</th>
                <th>{t("kvValue")}</th>
                <th className="ac-kv-col-act" aria-label={t("deleteItem")} />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const isForbidden =
                  checkForbiddenHeaders &&
                  row.enabled &&
                  isBrowserForbiddenHeader(row.key);
                const valRes = resolveVariables(row.value, scope);
                const keyRes = resolveVariables(row.key, scope);
                const allTokens = [...keyRes.tokens, ...valRes.tokens];
                const hasUnresolved = allTokens.some((tok) => !tok.resolved);

                return (
                  <tr
                    key={row.id}
                    className={!row.enabled ? "ac-kv-row--disabled" : undefined}
                  >
                    <td className="ac-kv-col-check">
                      <input
                        type="checkbox"
                        checked={row.enabled}
                        onChange={(e) =>
                          updateRow(row.id, { enabled: e.target.checked })
                        }
                        aria-label={row.key || t("kvKey")}
                      />
                    </td>
                    <td>
                      <div className="ac-kv-cell-wrap">
                        <input
                          type="text"
                          className={`ac-kv-input${isForbidden ? " ac-kv-input--warn" : ""}`}
                          value={row.key}
                          list={keySuggestions ? keyListId : undefined}
                          placeholder={t("kvKey")}
                          onChange={(e) =>
                            updateRow(row.id, { key: e.target.value })
                          }
                        />
                        {isForbidden && (
                          <span
                            className="ac-kv-flag ac-kv-flag--warn"
                            title={t("forbiddenHeadersWarning", {
                              headers: row.key,
                            })}
                          >
                            <AlertTriangle size={12} aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="ac-kv-cell-wrap">
                        <input
                          type="text"
                          className="ac-kv-input"
                          value={row.value}
                          list={valueSuggestions ? valListId : undefined}
                          placeholder={t("kvValue")}
                          onChange={(e) =>
                            updateRow(row.id, { value: e.target.value })
                          }
                        />
                        {allTokens.length > 0 && (
                          <span
                            className={`ac-var-dot${hasUnresolved ? " ac-var-dot--unresolved" : ""}`}
                            title={allTokens
                              .map((tok) =>
                                tok.resolved
                                  ? `${tok.raw} → ${tok.isSecret ? "***" : tok.value} (${tok.source === "environment" ? t("varSourceEnv") : t("varSourceCollection")})`
                                  : `${tok.raw} (${t("unresolvedVarHint")})`,
                              )
                              .join("\n")}
                          >
                            {hasUnresolved ? "!var" : "var"}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="ac-kv-col-act">
                      <button
                        type="button"
                        className="ac-icon-btn ac-icon-btn--danger"
                        onClick={() => removeRow(row.id)}
                        aria-label={t("deleteItem")}
                        title={t("deleteItem")}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="ac-kv-footer">
        <button
          type="button"
          className="ac-btn ac-btn--ghost ac-btn--sm"
          onClick={addRow}
        >
          <Plus size={14} aria-hidden="true" />
          <span>{t("kvAddRow")}</span>
        </button>
      </div>

      {keySuggestions && (
        <datalist id={keyListId}>
          {keySuggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
      {valueSuggestions && (
        <datalist id={valListId}>
          {valueSuggestions.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </div>
  );
}
