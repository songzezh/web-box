import type { PromptMedia as Media } from "../types";
import { usePromptSkillTranslation } from "../i18n";
import { PromptImage } from "./PromptImage";
/** Detail media retains every role and caption; cards select just one cover.
 * 详情保留全部媒体角色与说明；卡片仅选择一张封面。 */
export function PromptMedia({ media }: { media?: Media[] }) {
  const { label } = usePromptSkillTranslation();
  if (!media?.length) return null;
  return (
    <div className="ip-media">
      {media.map((m) => (
        <figure key={m.id}>
          <PromptImage key={m.src} media={m} />
          <figcaption>
            {label(m.role)}
            {m.caption ? ` · ${m.caption}` : ""}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
