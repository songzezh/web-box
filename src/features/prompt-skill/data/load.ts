import { validateResource } from "../domain";
import type { PromptSkillDomain, PromptSkillResource } from "../types";
/** All task chunks load only inside this lazy route. Full text stays searchable.
 * 仅进入懒加载路由后加载任务分包，确保全文搜索覆盖所有内置内容。 */
const designLoaders = import.meta.glob<{
  default: PromptSkillResource[];
}>(["./prompts/*.json", "./skills/*.json"]);
const developmentLoaders = import.meta.glob<{
  default: PromptSkillResource[];
}>(["./development/prompts/*.json", "./development/skills/*.json"]);
export async function loadResources(
  domain: PromptSkillDomain = "design",
): Promise<PromptSkillResource[]> {
  const loaders = domain === "development" ? developmentLoaders : designLoaders;
  return (await Promise.all(Object.values(loaders).map((load) => load())))
    .flatMap((m) => m.default)
    .map((p) => validateResource(p, domain));
}
