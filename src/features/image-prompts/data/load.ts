import type { ImagePrompt } from "../types";
/** All task chunks load only inside this lazy route. Full text stays searchable.
 * 仅进入懒加载路由后加载任务分包，确保全文搜索覆盖所有内置内容。 */
const loaders = import.meta.glob<{
  default: ImagePrompt[];
}>("./prompts/*.json");
export async function loadPrompts(): Promise<ImagePrompt[]> {
  return (
    await Promise.all(Object.values(loaders).map((load) => load()))
  ).flatMap((m) => m.default);
}
