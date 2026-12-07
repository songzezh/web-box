/**
 * @file Fixed-dimension Environment & Collection Variables Manager Modal.
 * Follows DESIGN.md Zero-Layout-Shift modal constraints (locked dimensions, internal scroll,
 * scrollTop reset on tab switch). Supports creating/renaming/deleting/exporting environments,
 * toggling variable enabled state, and secret masking.
 *
 * 固定尺寸环境变量与集合变量管理弹窗：遵循防抖动规范，支持环境增删改导、变量启停与 secret 掩码。
 */
import { useEffect, useId, useRef, useState } from "react";
import { Download, Eye, EyeOff, Lock, Plus, Trash2, X } from "lucide-react";
import { ModalWindowControls } from "../../../components/ui/ModalWindowControls";
import "../../../components/ui/modal.css";
import type {
  ApiCollection,
  ApiEnvironment,
  VariableItem,
  VariableType,
} from "../types";
import { useApiClientTranslation } from "../i18n";
import { createEmptyVariable } from "../utils/id";

export interface EnvironmentModalProps {
  initialTab?: "environments" | "collection";
  environments: ApiEnvironment[];
  activeEnvId: string | null;
  activeCollection: ApiCollection | null;
  onSelectEnvironment: (envId: string | null) => void;
  onCreateEnvironment: () => string;
  onUpdateEnvironment: (
    envId: string,
    updater: (env: ApiEnvironment) => ApiEnvironment,
  ) => void;
  onDeleteEnvironment: (envId: string) => void;
  onExportEnvironment: (envId: string) => void;
  onUpdateCollectionVariables: (
    collectionId: string,
    nextVars: VariableItem[],
  ) => void;
  onClose: () => void;
}

export default function EnvironmentModal({
  initialTab = "environments",
  environments,
  activeEnvId,
  activeCollection,
  onSelectEnvironment,
  onCreateEnvironment,
  onUpdateEnvironment,
  onDeleteEnvironment,
  onExportEnvironment,
  onUpdateCollectionVariables,
  onClose,
}: EnvironmentModalProps) {
  const { t } = useApiClientTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const [tab, setTab] = useState<"environments" | "collection">(initialTab);
  const [selectedEnvId, setSelectedEnvId] = useState<string | null>(
    activeEnvId ?? environments[0]?.id ?? null,
  );
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const prevOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = prevOverflow;
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);

  // Reset modal body scrollTop on tab or selected environment change
  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [tab, selectedEnvId]);

  const currentEnv =
    environments.find((e) => e.id === selectedEnvId) ?? environments[0] ?? null;

  const toggleReveal = (varId: string) => {
    setRevealedIds((prev) => ({ ...prev, [varId]: !prev[varId] }));
  };

  const handleCreate = () => {
    const newId = onCreateEnvironment();
    setSelectedEnvId(newId);
    setTab("environments");
  };

  const handleDeleteCurrent = () => {
    if (!currentEnv) return;
    const nextFallback =
      environments.find((e) => e.id !== currentEnv.id)?.id ?? null;
    onDeleteEnvironment(currentEnv.id);
    setSelectedEnvId(nextFallback);
  };

  const renderVariableTable = (
    items: VariableItem[],
    onChangeItems: (next: VariableItem[]) => void,
  ) => {
    const updateItem = (id: string, patch: Partial<VariableItem>) => {
      onChangeItems(items.map((v) => (v.id === id ? { ...v, ...patch } : v)));
    };
    const removeItem = (id: string) => {
      onChangeItems(items.filter((v) => v.id !== id));
    };
    const addItem = () => {
      onChangeItems([...items, createEmptyVariable()]);
    };

    return (
      <div className="ac-kv-editor">
        <div className="ac-kv-table-wrap">
          <table className="ac-kv-table">
            <thead>
              <tr>
                <th className="ac-kv-col-check" aria-label="Enabled" />
                <th>{t("kvKey")}</th>
                <th className="ac-kv-col-type">{t("kvType")}</th>
                <th>{t("kvValue")}</th>
                <th className="ac-kv-col-act" aria-label={t("deleteItem")} />
              </tr>
            </thead>
            <tbody>
              {items.map((item) => {
                const isSecret = item.type === "secret";
                const isRevealed = Boolean(revealedIds[item.id]);
                return (
                  <tr
                    key={item.id}
                    className={
                      !item.enabled ? "ac-kv-row--disabled" : undefined
                    }
                  >
                    <td className="ac-kv-col-check">
                      <input
                        type="checkbox"
                        checked={item.enabled}
                        onChange={(e) =>
                          updateItem(item.id, { enabled: e.target.checked })
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="ac-kv-input"
                        value={item.key}
                        placeholder={t("envVarKeyPlaceholder")}
                        onChange={(e) =>
                          updateItem(item.id, { key: e.target.value })
                        }
                      />
                    </td>
                    <td className="ac-kv-col-type">
                      <select
                        className="ac-select ac-select--xs"
                        value={item.type}
                        onChange={(e) =>
                          updateItem(item.id, {
                            type: e.target.value as VariableType,
                          })
                        }
                      >
                        <option value="default">{t("envVarDefault")}</option>
                        <option value="secret">{t("envVarSecret")}</option>
                      </select>
                    </td>
                    <td>
                      <div className="ac-kv-cell-wrap">
                        <input
                          type={isSecret && !isRevealed ? "password" : "text"}
                          className="ac-kv-input"
                          value={item.value}
                          placeholder={t("envVarValuePlaceholder")}
                          onChange={(e) =>
                            updateItem(item.id, { value: e.target.value })
                          }
                        />
                        {isSecret && (
                          <button
                            type="button"
                            className="ac-icon-btn"
                            onClick={() => toggleReveal(item.id)}
                            title={t("envToggleReveal")}
                            aria-label={t("envToggleReveal")}
                          >
                            {isRevealed ? (
                              <EyeOff size={13} aria-hidden="true" />
                            ) : (
                              <Eye size={13} aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="ac-kv-col-act">
                      <button
                        type="button"
                        className="ac-icon-btn ac-icon-btn--danger"
                        onClick={() => removeItem(item.id)}
                        title={t("deleteItem")}
                        aria-label={t("deleteItem")}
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
        <div className="ac-kv-footer">
          <button
            type="button"
            className="ac-btn ac-btn--ghost ac-btn--sm"
            onClick={addItem}
          >
            <Plus size={14} aria-hidden="true" />
            <span>{t("kvAddRow")}</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-window modal-window-fixed modal-window-lg ac-modal"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside) onClose();
      }}
    >
      <header className="modal-window-header">
        <ModalWindowControls />
        <h2 id={titleId}>{t("envModalTitle")}</h2>
        <button type="button" onClick={onClose} aria-label={t("envClose")}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="modal-window-subheader ac-modal-subbar">
        <div className="ac-tabs-group" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "environments"}
            className={`ac-tab${tab === "environments" ? " is-active" : ""}`}
            onClick={() => setTab("environments")}
          >
            <span>{t("envTabEnvironments")}</span>
            <span className="ac-count-pill">{environments.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "collection"}
            className={`ac-tab${tab === "collection" ? " is-active" : ""}`}
            onClick={() => setTab("collection")}
          >
            <span>{t("envTabCollectionVars")}</span>
            {activeCollection && (
              <span className="ac-count-pill">
                {activeCollection.variables.length}
              </span>
            )}
          </button>
        </div>
        <span className="ac-modal-hint">
          <Lock size={12} aria-hidden="true" />
          <span>{t("envPrecedenceHint")}</span>
        </span>
      </div>

      <div ref={bodyRef} className="modal-window-body ac-env-modal-body">
        {tab === "environments" ? (
          <div className="ac-env-layout">
            <div className="ac-env-list-col">
              <div className="ac-env-list-head">
                <button
                  type="button"
                  className="ac-btn ac-btn--primary ac-btn--sm ac-env-create-btn"
                  onClick={handleCreate}
                >
                  <Plus size={14} aria-hidden="true" />
                  <span>{t("envCreateBtn")}</span>
                </button>
              </div>
              {environments.length === 0 ? (
                <p className="ac-muted-note">{t("envEmptyList")}</p>
              ) : (
                <ul className="ac-env-list">
                  {environments.map((env) => {
                    const isSelected = currentEnv?.id === env.id;
                    const isActive = activeEnvId === env.id;
                    return (
                      <li key={env.id}>
                        <button
                          type="button"
                          className={`ac-env-list-item${isSelected ? " is-selected" : ""}`}
                          onClick={() => setSelectedEnvId(env.id)}
                        >
                          <span className="ac-env-item-name">{env.name}</span>
                          {isActive && (
                            <span
                              className="ac-active-dot"
                              aria-label="Active"
                            />
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="ac-env-editor-col">
              {currentEnv ? (
                <>
                  <div className="ac-env-editor-head">
                    <input
                      type="text"
                      className="ac-input ac-env-name-input"
                      value={currentEnv.name}
                      aria-label={t("envNameLabel")}
                      onChange={(e) =>
                        onUpdateEnvironment(currentEnv.id, (prev) => ({
                          ...prev,
                          name: e.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      className={`ac-btn ac-btn--sm ${activeEnvId === currentEnv.id ? "ac-btn--primary" : "ac-btn--ghost"}`}
                      onClick={() =>
                        onSelectEnvironment(
                          activeEnvId === currentEnv.id ? null : currentEnv.id,
                        )
                      }
                    >
                      {activeEnvId === currentEnv.id
                        ? t("envActiveBtn")
                        : t("envActivateBtn")}
                    </button>
                    <button
                      type="button"
                      className="ac-btn ac-btn--ghost ac-btn--sm"
                      onClick={() => onExportEnvironment(currentEnv.id)}
                      title={t("envExportBtn")}
                    >
                      <Download size={14} aria-hidden="true" />
                      <span>{t("envExportBtn")}</span>
                    </button>
                    <button
                      type="button"
                      className="ac-icon-btn ac-icon-btn--danger"
                      onClick={handleDeleteCurrent}
                      title={t("envDeleteBtn")}
                      aria-label={t("envDeleteBtn")}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>

                  {renderVariableTable(currentEnv.values, (nextValues) =>
                    onUpdateEnvironment(currentEnv.id, (prev) => ({
                      ...prev,
                      values: nextValues,
                    })),
                  )}
                </>
              ) : (
                <div className="ac-kv-empty">
                  <span>{t("envEmptyList")}</span>
                </div>
              )}
            </div>
          </div>
        ) : activeCollection ? (
          <div className="ac-col-vars-panel">
            <p className="ac-col-vars-title">
              {t("envCollectionVarsTitle", { name: activeCollection.name })}
            </p>
            {renderVariableTable(activeCollection.variables, (nextVars) =>
              onUpdateCollectionVariables(activeCollection.id, nextVars),
            )}
          </div>
        ) : (
          <div className="ac-kv-empty">
            <span>{t("envNoActiveCollection")}</span>
          </div>
        )}
      </div>

      <footer className="ac-modal-footer">
        <button
          type="button"
          className="ac-btn ac-btn--primary"
          onClick={onClose}
        >
          {t("envClose")}
        </button>
      </footer>
    </dialog>
  );
}
