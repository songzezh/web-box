/**
 * @file Shared resource-type options and localized category breadcrumbs; callers provide
 * a validated, acyclic library.
 *
 * 共享资源类型选项和本地化分类路径；调用方应提供经过校验且无环的资源库。
 */
import type { Library, ResourceType } from "./types";
/**
 * Supported editor/filter type options in display order; labels come from the resources
 * namespace.
 *
 * 按展示顺序排列的编辑器及筛选类型选项，标签来自 resources 命名空间。
 */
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
/**
 * Recursively format category ancestors; unknown IDs yield an empty string and missing
 * Chinese labels fall back to English. Requires a validated acyclic tree.
 *
 * 递归格式化分类祖先路径；未知 ID 返回空字符串，中文缺失时回退英文。要求已验证无环的分类树。
 */
export function categoryPath(db: Library, id: string, zh = false): string {
  const c = db.categories.find((c) => c.id === id);
  return c
    ? (c.parentId ? categoryPath(db, c.parentId, zh) + " / " : "") +
        (zh ? (c.name.zh ?? c.name.en) : c.name.en)
    : "";
}
