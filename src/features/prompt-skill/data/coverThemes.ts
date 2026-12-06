import {
  Crop,
  FileCode,
  Layers,
  Scan,
  Shapes,
  Sparkles,
  Sun,
  WandSparkles,
} from "lucide-react";
import type { PromptSkillTask } from "../types";

/** Stable presentation mapping; taxonomy and prompt records remain unchanged.
 * 稳定的展示层主题映射，不改变任务分类或提示词数据。
 * Subcategory accents reuse the same geometry instead of shipping individual artwork.
 * 二级分类只选择共享图形主题，不为每条记录维护独立插画。 */
export const coverThemes = {
  generation: { scene: "landscape", icon: Sparkles },
  understanding: { scene: "analysis", icon: Scan },
  editing: { scene: "layers", icon: Layers },
  transformation: { scene: "transfer", icon: WandSparkles },
  enhancement: { scene: "light", icon: Sun },
  "asset-generation": { scene: "assets", icon: Shapes },
  preparation: { scene: "crop", icon: Crop },
} satisfies Record<PromptSkillTask, { scene: string; icon: typeof Shapes }>;

export function getCoverTheme(task: string, categoryId: string) {
  if (task === "design-md") return { scene: "design", icon: FileCode };
  const theme = Object.hasOwn(coverThemes, task)
    ? coverThemes[task as PromptSkillTask]
    : { scene: "abstract", icon: Shapes };
  if (task === "enhancement" && categoryId.endsWith("/image-restoration"))
    return { ...theme, scene: "restoration" };
  if (task === "transformation" && categoryId.endsWith("/sketch-to-image"))
    return { ...theme, scene: "illustration" };
  if (task === "editing" && categoryId.endsWith("/image-composition"))
    return { ...theme, scene: "composition" };
  return theme;
}
