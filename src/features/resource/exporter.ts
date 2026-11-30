/**
 * @file Local export serialization and downloads. JSON subsets retain reference tables;
 * Netscape HTML and CSV are lossy interchange formats, not complete backups.
 *
 * 本地导出序列化与下载。JSON 子集保留关联表；Netscape HTML 和 CSV 属于有损交换格式，不能替代完整备份。
 */
import type { Library, Resource } from "./types.ts";
import { normalizeUrl } from "./bookmarkParser.ts";
/**
 * Escape text and quoted-attribute delimiters before assembling downloadable HTML; not a
 * general-purpose HTML sanitizer.
 *
 * 组装下载 HTML 前转义文本及引号属性分隔符，不是通用 HTML 净化器。
 */
export const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ]!,
  );
/**
 * Serialize selected website resources into ordered space/category folders.
 * Multi-category resources may appear in multiple folders; unassociated links are
 * appended at root, local-file bytes and library-only metadata are omitted.
 *
 * 将选中网站资源序列化为有序空间分类文件夹。多分类资源可能出现在多个文件夹，未关联链接追加到根目录；省略本地文件内容和资源库专有元数据。
 */
export function exportHtml(db: Library, resources: Resource[]) {
  const ids = new Set(resources.map((r) => r.id));
  const exported = new Set<string>();
  const link = (r: Resource) => {
    exported.add(r.id);
    return r.url && normalizeUrl(r.url)
      ? `<DT><A HREF="${escapeHtml(r.url)}" ADD_DATE="${Math.floor(Date.parse(r.createdAt) / 1000)}">${escapeHtml(r.title)}</A>`
      : "";
  };
  const tree = (space: string, parent: string | null): string =>
    db.categories
      .filter((c) => c.spaceId === space && c.parentId === parent)
      .sort((a, b) => a.order - b.order)
      .map((c) => {
        const children = tree(space, c.id);
        const links = db.categoryRelations
          .filter((x) => x.categoryId === c.id && ids.has(x.resourceId))
          .sort((a, b) => a.order - b.order)
          .map((x) => link(resources.find((r) => r.id === x.resourceId)!))
          .join("\n");
        return `<DT><H3>${escapeHtml(c.name.zh ? c.name.zh + " " + c.name.en : c.name.en)}</H3>\n<DL><p>\n${links}\n${children}\n</DL><p>`;
      })
      .join("\n");
  const content = db.spaces
    .slice()
    .sort((a, b) => a.order - b.order)
    .map(
      (s) =>
        `<DT><H3>${escapeHtml(s.name.en)}</H3>\n<DL><p>\n${tree(s.id, null)}\n</DL><p>`,
    )
    .join("\n");
  return (
    '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Web Box</TITLE>\n<H1>Web Box</H1>\n<DL><p>\n' +
    content +
    "\n" +
    resources
      .filter((r) => !exported.has(r.id))
      .map(link)
      .join("\n") +
    "\n</DL><p>"
  );
}
/**
 * Quote a CSV cell, double embedded quotes and prefix formula-like values with an
 * apostrophe to reduce spreadsheet interpretation.
 *
 * 为 CSV 单元格加引号并双写内部引号，为疑似公式值增加单引号前缀以减少电子表格解释。
 */
export function csvCell(value: string) {
  return (
    '"' +
    (/^[\s]*[=+\-@\t\r\n]/.test(value) ? "'" + value : value).replaceAll(
      '"',
      '""',
    ) +
    '"'
  );
}
/**
 * Create BOM-prefixed CSV with CRLF rows and flattened category/tag/collection labels.
 * This is a reporting format, not a restorable library backup.
 *
 * 生成含 BOM、CRLF 行及扁平分类标签集合名称的 CSV；这是报表格式，不能用于完整资源库恢复。
 */
export function exportCsv(db: Library, resources: Resource[]) {
  return (
    "\uFEFF" +
    [
      [
        "Title",
        "URL",
        "Type",
        "Status",
        "Categories",
        "Tags",
        "Collections",
        "Favorite",
        "Added",
        "Last visited",
      ],
      ...resources.map((r) => [
        r.title,
        r.url ?? r.fileRef ?? "",
        r.type,
        r.status,
        db.categoryRelations
          .filter((x) => x.resourceId === r.id)
          .map((x) => db.categories.find((c) => c.id === x.categoryId)?.name.en)
          .join("; "),
        db.tagRelations
          .filter((x) => x.resourceId === r.id)
          .map((x) => db.tags.find((t) => t.id === x.tagId)?.name)
          .join("; "),
        db.collectionRelations
          .filter((x) => x.resourceId === r.id)
          .map((x) => db.collections.find((c) => c.id === x.collectionId)?.name)
          .join("; "),
        String(
          db.favorites.some(
            (f) => f.entityType === "resource" && f.entityId === r.id,
          ),
        ),
        r.createdAt,
        r.lastVisitedAt ?? "",
      ]),
    ]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n")
  );
}
/**
 * Return a shallow library subset with resource-linked relations/provenance/favorites
 * filtered; retain all organization tables and tool favorites. Does not deep-clone
 * resource objects.
 *
 * 返回浅层资源库子集，筛选资源关联、来源及收藏；保留所有组织表和工具收藏，不深拷贝资源对象。
 */
export function subsetLibrary(db: Library, resources: Resource[]): Library {
  const ids = new Set(resources.map((r) => r.id));
  return {
    ...db,
    resources,
    categoryRelations: db.categoryRelations.filter((x) =>
      ids.has(x.resourceId),
    ),
    tagRelations: db.tagRelations.filter((x) => ids.has(x.resourceId)),
    collectionRelations: db.collectionRelations.filter((x) =>
      ids.has(x.resourceId),
    ),
    sources: db.sources.filter((x) => ids.has(x.resourceId)),
    favorites: db.favorites.filter(
      (x) => x.entityType === "tool" || ids.has(x.entityId),
    ),
  };
}
/**
 * Trigger a browser download of text/Blob through an object URL and revoke it after one
 * second. Requires document/URL APIs; does not upload content.
 *
 * 通过对象 URL 触发文本或 Blob 的浏览器下载，一秒后释放引用。依赖 document 与 URL API，不上传内容。
 */
export function download(
  content: Blob | string,
  name: string,
  type = "application/json",
) {
  const url = URL.createObjectURL(
    typeof content === "string" ? new Blob([content], { type }) : content,
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
