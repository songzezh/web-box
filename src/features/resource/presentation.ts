/**
 * @file Shared resource-type options and localized category breadcrumbs; callers provide
 * a validated, acyclic library.
 *
 * 共享资源类型选项和本地化分类路径；调用方应提供经过校验且无环的资源库。
 */
import type {
  Library,
  Resource,
  ResourceAccessMode,
  ResourceType,
} from "./types.ts";
/**
 * Supported resource access modes in canonical display order.
 * 按规范展示顺序排列的资源使用形态列表。
 */
export const resourceAccessModes: readonly ResourceAccessMode[] = [
  "browser",
  "download",
  "installation",
  "command-line",
  "package-manager",
  "api",
] as const;
/**
 * Single source of truth for resource type labels and default access modes.
 * 资源类型显示名称与默认使用形态的统一定义，避免在组件中重复维护。
 */
export const resourceTypeMetadata = {
  documentation: ["Documentation", "文档", "browser"],
  tutorial: ["Tutorial", "教程", "browser"],
  article: ["Article", "文章", "browser"],
  platform: ["Platform", "在线平台", "browser"],
  "web-app": ["Web App", "在线应用", "browser"],
  "desktop-app": ["Desktop App", "桌面应用", "installation"],
  "mobile-app": ["Mobile App", "移动应用", "installation"],
  "cli-tool": ["CLI Tool", "命令行工具", "command-line"],
  library: ["Library", "软件库", "package-manager"],
  repository: ["Repository", "代码仓库", "browser"],
  extension: ["Extension", "扩展插件", "installation"],
  asset: ["Asset", "素材", "download"],
  dataset: ["Dataset", "数据集", "download"],
  community: ["Community", "社区", "browser"],
  directory: ["Directory", "资源索引", "browser"],
  reference: ["Reference", "参考资料", "browser"],
  website: ["Website", "网站", "browser"],
  "online-tool": ["Online Tool", "在线工具", "browser"],
  file: ["File", "文件", "download"],
  font: ["Font File", "字体文件", "download"],
  other: ["Other", "其他", "browser"],
} as const satisfies Record<
  ResourceType,
  readonly [string, string, ResourceAccessMode]
>;
export const resourceTypes = Object.keys(
  resourceTypeMetadata,
) as ResourceType[];
export function resourceTypeLabel(type: ResourceType, zh = false) {
  return resourceTypeMetadata[type][zh ? 1 : 0];
}
/**
 * Return explicit access modes when recorded on the resource, or fall back to the
 * primary ResourceType default mode.
 * 优先返回资源记录的显式使用形态，未单独指定时回退至主类型默认形态。
 */
export function resourceAccessModesFor(
  resource: Pick<Resource, "type" | "accessModes">,
): readonly ResourceAccessMode[] {
  return resource.accessModes?.length
    ? resource.accessModes
    : [resourceTypeMetadata[resource.type][2]];
}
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
