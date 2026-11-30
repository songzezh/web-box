/**
 * @file Resolve bundled font URLs using Vite base and download IndexedDB files with
 * temporary object URLs; ordinary website links are handled by the view.
 *
 * 根据 Vite base 解析内置字体 URL，并通过临时对象 URL 下载 IndexedDB 文件；普通网站链接由视图处理。
 */
import type { Resource } from "./types";
import { loadFile } from "./repository";
/**
 * Resolve a builtin: font reference below Vite BASE_URL/fonts; callers must provide a
 * validated builtin reference.
 *
 * 在 Vite BASE_URL/fonts 下解析 builtin: 字体引用；调用方须提供已校验的内置引用。
 */
export function fileUrl(ref: string) {
  return import.meta.env.BASE_URL + "fonts/" + ref.slice("builtin:".length);
}
/**
 * Open a bundled font in an isolated new tab or download local IndexedDB bytes.
 * Website-only resources are no-ops because views own anchors; missing references/files
 * reject and object URLs expire after one second.
 *
 * 在隔离的新标签页打开内置字体或下载本地 IndexedDB 内容。仅网站资源不处理，由视图链接负责；引用或文件缺失时拒绝，对象 URL 一秒后释放。
 */
export async function openResource(resource: Resource) {
  if (resource.url && !resource.fileRef) return;
  if (!resource.fileRef) throw new Error("Missing file");
  if (resource.fileRef.startsWith("builtin:")) {
    window.open(fileUrl(resource.fileRef), "_blank", "noopener,noreferrer");
    return;
  }
  const blob = await loadFile(resource.fileRef.slice(4));
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = resource.title;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
