import type { Library, Resource } from "./types.ts";
import { normalizeUrl } from "./bookmarkParser.ts";
export const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        ch
      ]!,
  );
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
