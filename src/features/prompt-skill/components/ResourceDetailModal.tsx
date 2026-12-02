import { DocumentDetail, type DetailProps } from "./DocumentDetail";
import { PromptDetail } from "./PromptDetail";
import { usePromptSkillTranslation } from "../i18n";
import { isValidSourceUrl } from "../utils/sourceUrl";
export default function ResourceDetailModal(props: DetailProps) {
  const { label, zh } = usePromptSkillTranslation();
  const p = props.prompt;
  if (p.type === "prompt") return <PromptDetail {...props} prompt={p} />;
  const fields = {
    skillName: p.skillName,
    platforms: p.platforms?.join(", "),
    dependencies: p.dependencies?.join(", "),
    version: p.version,
    notes: zh ? p.notesZh || p.notes : p.notes,
  };
  return (
    <DocumentDetail {...props}>
      <dl className="ip-document-properties">
        {Object.entries(fields)
          .filter(([, value]) => value)
          .map(([key, value]) => (
            <div key={key}>
              <dt>{label(key)}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      {!!p.references?.length && (
        <section>
          <h3>{label("references")}</h3>
          <ul>
            {p.references
              .filter((r) => isValidSourceUrl(r.url))
              .map((r, i) => (
                <li key={i}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer">
                    {r.name || new URL(r.url).host}
                  </a>
                </li>
              ))}
          </ul>
        </section>
      )}
    </DocumentDetail>
  );
}
