/**
 * @file Pure command filtering and search-shortcut predicates.
 *
 * 纯命令筛选与搜索快捷键判断。
 */
import type { CommandEntry } from "./types.ts";
/**
 * Filter category and case-insensitive substrings across command, bilingual
 * names/descriptions, keywords/tags, excluding parameters/examples. Do not mutate
 * entries; trim query, match all on empty, default category to all and retain input
 * order.
 *
 * 先按分类限制，再匹配命令、中英文名称和说明、keywords 与 tags；不搜索参数或示例。
 * @param entries - Original command entries, never mutated.
 *
 * 原始命令集合，不会被修改
 * @param query - Trimmed case-insensitive query; empty matches all.
 *
 * 查询文本，去首尾空白并忽略大小写；空串匹配全部
 * @param category - Defaults to all; otherwise match the exact category ID.
 *
 * 默认 all 表示所有分类，否则精确匹配分类 ID
 * @returns Filtered entries preserving input order.
 *
 * 保留原有顺序的筛选结果
 */
export function filterCommands(
  entries: readonly CommandEntry[],
  query: string,
  category = "all",
) {
  const needle = query.trim().toLowerCase();
  return entries.filter(
    (entry) =>
      (category === "all" || entry.category === category) &&
      [
        entry.command,
        entry.name.en,
        entry.name.zh,
        entry.description.en,
        entry.description.zh,
        ...entry.keywords,
        ...entry.tags,
      ].some((value) => value.toLowerCase().includes(needle)),
  );
}
/**
 * Decide whether slash may focus search without disrupting editable controls/IME;
 * Ctrl/Meta/Alt suppress interception and target may be null. This predicate does not
 * prevent events or move focus.
 *
 * 判断斜杠键是否应聚焦搜索，避免打断输入框、可编辑区域及 IME 输入。
 * @param event - Keyboard fields; Ctrl, Meta and Alt combinations do not trigger.
 *
 * 键盘事件所需字段；Ctrl、Meta 或 Alt 组合不会触发
 * @param target - Event target element; null is allowed.
 *
 * 事件目标元素，允许 null
 * @returns Whether interception is allowed; this function does not prevent events or focus.
 *
 * 是否可由页面接管；函数本身不调用 preventDefault 或 focus
 */
export function shouldFocusSearch(
  event: Pick<
    KeyboardEvent,
    "key" | "ctrlKey" | "metaKey" | "altKey" | "isComposing"
  >,
  target: Element | null,
) {
  return (
    event.key === "/" &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.altKey &&
    !event.isComposing &&
    !target?.closest(
      'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"]',
    )
  );
}
