import type { ImagePrompt } from "./types";
import { categories } from "./data/categories";
/** Create a text-first record without requiring reference media.
 * 默认创建纯文本输入记录，不强制参考图。 */
export function newPrompt(): ImagePrompt {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    title: "",
    description: "",
    task: "generation",
    categoryId: categories[0].children[0].id,
    useCases: [],
    styles: [],
    tags: [],
    inputTypes: ["text"],
    outputTypes: ["image"],
    prompt: "",
    models: ["Model Agnostic"],
    language: "en",
    createdAt: now,
    updatedAt: now,
  };
}
