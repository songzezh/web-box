import { normalizeUrl } from '../../src/features/resource/bookmarkParser.ts';

/** Canonical, ordered folder/bookmark tree. Original HTML is not retained. */
export function sourceFromParsed(spaceId, file, parsed) {
  const source = { spaceId, file, children: [] };
  const folders = new Map([[JSON.stringify([]), source]]);
  for (const folder of parsed.folders) {
    const parent = folders.get(JSON.stringify(folder.path.slice(0, -1)));
    if (!parent) throw new Error('Missing parent folder');
    const node = { kind: 'folder', name: folder.path.at(-1), addedAt: folder.addedAt, modifiedAt: folder.modifiedAt, children: [] };
    parent.children.push(node);
    folders.set(JSON.stringify(folder.path), node);
  }
  for (const bookmark of parsed.bookmarks) {
    const parent = folders.get(JSON.stringify(bookmark.path));
    if (!parent) throw new Error('Missing bookmark folder');
    const { path: _path, ...fields } = bookmark;
    parent.children.push({ kind: 'bookmark', ...fields });
  }
  return source;
}

export function flattenSource(source) {
  const result = { folders: [], bookmarks: [], invalid: 0, total: 0 };
  const validDate = value => value === undefined || typeof value === 'string' && Number.isFinite(Date.parse(value));
  function walk(nodes, path) {
    if (!Array.isArray(nodes) || path.length > 100) throw new Error('Invalid bookmark source tree');
    for (const node of nodes) {
      if (!node || typeof node !== 'object' || !validDate(node.addedAt)) throw new Error('Invalid source node');
      if (node.kind === 'folder') {
        if (typeof node.name !== 'string' || !node.name.trim() || !validDate(node.modifiedAt)) throw new Error('Invalid source folder');
        const next = [...path, node.name];
        result.folders.push({ path: next, modifiedAt: node.modifiedAt, addedAt: node.addedAt });
        walk(node.children, next);
      } else if (node.kind === 'bookmark') {
        if (typeof node.title !== 'string' || typeof node.url !== 'string' || !normalizeUrl(node.url) || node.icon !== undefined && typeof node.icon !== 'string') throw new Error('Invalid source bookmark');
        result.total++;
        result.bookmarks.push({ title: node.title, url: node.url, path: [...path], addedAt: node.addedAt, icon: node.icon });
      } else throw new Error('Unknown source node kind');
    }
  }
  walk(source.children, []);
  return result;
}

/** Generate transient Netscape markup so the full parser remains tested. */
export function renderSourceHtml(source) {
  flattenSource(source);
  const escape = value => value.replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  const attr = (key, value) => value === undefined ? '' : ` ${key}="${escape(value)}"`;
  const date = value => value === undefined ? undefined : String(Date.parse(value) / 1000);
  const tree = nodes => nodes.map(node => node.kind === 'folder'
    ? `<DT><H3${attr('ADD_DATE', date(node.addedAt))}${attr('LAST_MODIFIED', date(node.modifiedAt))}>${escape(node.name)}</H3>\n<DL><p>\n${tree(node.children)}\n</DL><p>`
    : `<DT><A${attr('HREF', node.url)}${attr('ADD_DATE', date(node.addedAt))}${attr('ICON', node.icon)}>${escape(node.title)}</A>`).join('\n');
  return '<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<DL><p>\n' + tree(source.children) + '\n</DL><p>';
}
