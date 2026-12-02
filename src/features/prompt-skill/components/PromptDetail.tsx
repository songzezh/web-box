import { useState } from "react";
import { DocumentDetail } from "./DocumentDetail";
import type { PromptResource } from "../types";
import { useCases } from "../data/useCases";
import { styles } from "../data/styles";
import { models } from "../data/models";
import { inputTypes } from "../data/inputTypes";
import { outputTypes } from "../data/outputTypes";
import { extractVariables, renderTemplate } from "../domain";
import { usePromptSkillTranslation } from "../i18n";
import { PromptMedia } from "./PromptMedia";
/** Optional sections follow actual data, not a photography-specific layout.
 * 可选区域按实际数据渲染，不假设摄影或前后对比结构。 */
export function PromptDetail({
  prompt: p,
  close,
  copy,
  edit,
  duplicate,
  remove,
  canManage,
}: {
  prompt: PromptResource;
  close: () => void;
  copy: (text: string) => void;
  edit: () => void;
  duplicate: () => void;
  remove: () => void;
  canManage: boolean;
}) {
  const { zh, label, localized } = usePromptSkillTranslation();
  const variables = extractVariables(p.prompt, p.variables);
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(variables.map((v) => [v.key, v.defaultValue ?? ""])),
  );
  const missing = variables.some((v) => v.required && !values[v.key]?.trim());
  const section = (key: string, value?: string) =>
    value ? (
      <section className="ip-section" key={key}>
        <h3>{label(key)}</h3>
        <p className="ip-preserve">{value}</p>
      </section>
    ) : null;
  const code = (key: string, value?: string) =>
    value ? (
      <section className="ip-section">
        <div className="ip-row">
          <h3>{label(key)}</h3>
          <button onClick={() => copy(value)}>{label("copy")}</button>
        </div>
        <pre>{value}</pre>
      </section>
    ) : null;
  const vocab = { useCases, styles, models, inputTypes, outputTypes };
  return (
    <DocumentDetail
      prompt={p}
      close={close}
      copy={copy}
      edit={edit}
      duplicate={duplicate}
      remove={remove}
      canManage={canManage}
    >
      {Object.entries(vocab).map(([key, options]) =>
        section(
          key,
          (p[key as keyof typeof vocab] ?? [])
            .map((id) => {
              const option = options.find((o) => o.id === id);
              return option ? localized(option) : id;
            })
            .join(", ") || (p[key as keyof typeof vocab] ?? []).join(", "),
        ),
      )}
      {section("inputInstructions", p.inputInstructions)}
      {section("outputInstructions", p.outputInstructions)}
      {code("negativePrompt", p.negativePrompt)}
      <PromptMedia media={p.media} />
      {code("exampleOutput", p.exampleOutput)}
      {variables.length > 0 && (
        <section className="ip-section">
          <h3>{label("variables")}</h3>
          {variables.map((v) => (
            <label className="ip-field" key={v.key}>
              {v.label}
              {v.required ? ` · ${label("required")}` : ""}
              {v.description && <small>{v.description}</small>}
              <input
                required={v.required}
                value={values[v.key] ?? ""}
                onChange={(e) =>
                  setValues({ ...values, [v.key]: e.target.value })
                }
              />
            </label>
          ))}
          <div className="ip-row">
            <h3>{label("rendered")}</h3>
            <button
              disabled={missing}
              onClick={() => copy(renderTemplate(p.prompt, values))}
            >
              {label("copy")}
            </button>
          </div>
          <pre aria-live="polite">{renderTemplate(p.prompt, values)}</pre>
        </section>
      )}
      {code(
        "parameters",
        p.parameters ? JSON.stringify(p.parameters, null, 2) : undefined,
      )}
      {section("usage", p.usage)}
      {section("notes", zh ? p.notesZh || p.notes : p.notes)}
    </DocumentDetail>
  );
}
