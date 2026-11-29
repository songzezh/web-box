import type { Library, ResourceType } from "./types";
export const resourceTypes: ResourceType[] = [
  "website",
  "documentation",
  "article",
  "repository",
  "online-tool",
  "file",
  "font",
  "other",
];
export function categoryPath(db: Library, id: string, zh = false): string {
  const c = db.categories.find((c) => c.id === id);
  return c
    ? (c.parentId ? categoryPath(db, c.parentId, zh) + " / " : "") +
        (zh ? (c.name.zh ?? c.name.en) : c.name.en)
    : "";
}
