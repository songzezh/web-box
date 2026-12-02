import { ExternalLink } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { download } from "../../resource/exporter";
import { typeConfig } from "../config";
const SkillMarkdown = lazy(() => import("./SkillMarkdown"));
import { Modal } from "../../resource/components/Modal";
import type { PromptResource } from "../types";
import { categories } from "../data/categories";
import { useCases } from "../data/useCases";
import { styles } from "../data/styles";
import { models } from "../data/models";
import { inputTypes } from "../data/inputTypes";
import { outputTypes } from "../data/outputTypes";
import { extractVariables, renderTemplate } from "../domain";
import { usePromptSkillTranslation } from "../i18n";
import { isValidSourceUrl } from "../utils/sourceUrl";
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
  const [preview, setPreview] = useState(false);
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
  const cat = categories.find((c) => c.id === p.task)!;
  const vocab = { useCases, styles, models, inputTypes, outputTypes };
  return (
    <Modal title={zh ? p.titleZh || p.title : p.title} close={close}>
      <div className="ip-detail">
        {/* Management lives in details so the gallery has only one compact copy action.
            管理操作移入详情，画廊卡片只保留紧凑的复制入口。 */}
        <div className="ip-detail-actions" aria-label={label("more")}>
          <button type="button" disabled={!canManage} onClick={edit}>
            {label("edit")}
          </button>
          <button type="button" disabled={!canManage} onClick={duplicate}>
            {label("duplicate")}
          </button>
          <button type="button" disabled={!canManage} onClick={remove}>
            {label("delete")}
          </button>
        </div>
        {section(
          "description",
          zh ? p.descriptionZh || p.description : p.description,
        )}
        {section("task", localized(cat))}
        {section(
          "category",
          localized(cat.children.find((c) => c.id === p.categoryId)!),
        )}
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
        {section("tags", p.tags.join(", "))}
        {section("inputInstructions", p.inputInstructions)}
        {section("outputInstructions", p.outputInstructions)}
        <div className="ip-row">
          <button aria-pressed={preview} onClick={() => setPreview(true)}>
            {label("preview")}
          </button>
          <button aria-pressed={!preview} onClick={() => setPreview(false)}>
            {label("raw")}
          </button>
          <button
            onClick={() =>
              download(
                p.prompt,
                p.fileName || typeConfig.prompt.defaultFileName,
                "text/markdown;charset=utf-8",
              )
            }
          >
            Download {p.fileName || typeConfig.prompt.defaultFileName}
          </button>
        </div>
        {section("fileName", p.fileName)}
        {preview ? (
          <Suspense fallback={<p>{label("loading")}</p>}>
            <SkillMarkdown content={p.prompt} />
          </Suspense>
        ) : (
          code("prompt", p.prompt)
        )}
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
        {isValidSourceUrl(p.sourceUrl) && (
          <section className="ip-source">
            <h3>{label("source")}</h3>
            <a
              className="ip-source-link"
              href={p.sourceUrl.trim()}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`${label("openSource")}: ${p.sourceUrl.trim()}`}
            >
              <span>{p.sourceUrl.trim()}</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </section>
        )}
      </div>
    </Modal>
  );
}
