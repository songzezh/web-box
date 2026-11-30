/**
 * @file Convert ordered bookmark data between canonical trees, flat parser records and
 * transient Netscape HTML; preserve source metadata without retaining external HTML
 * files.
 *
 * 在规范树、解析器扁平记录和临时 Netscape HTML 之间转换有序书签数据；保留来源元数据但不保存外部 HTML 文件。
 */
import { normalizeUrl } from '../../src/features/resource/bookmarkParser.ts';

/**
 * Canonical, ordered folder/bookmark tree. Original HTML is not retained.
 *
 * 规范化有序文件夹与书签树，不保留原始 HTML。
 */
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

/**
 * Validate canonical nodes, dates and safe URLs while flattening folder paths in
 * traversal order. Reject malformed children and depths beyond 100; output matches the
 * parser contract.
 *
 * 按遍历顺序展开文件夹路径，同时验证规范节点、日期及安全 URL。拒绝非法子节点及超过 100 的深度，输出符合解析器契约。
 */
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

/**
 * Generate transient Netscape markup so the full parser remains tested.
 *
 * 生成临时 Netscape 标记，以持续验证完整解析器。
 */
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
