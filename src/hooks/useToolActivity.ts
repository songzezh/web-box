/**
 * @file Reuse unified library favorites while retaining recent-tool storage.
 *
 * 工具活动记录：复用资源库的统一收藏引用，保留既有最近使用记录。
 */
import { useEffect, useState } from "react";
import { useLibrary, setFavorite } from "../features/resource/repository";
const RECENT = "web-box:recent-tools";
/**
 * Read unique string IDs in original order without registry validation; invalid JSON or
 * unavailable storage yields an empty array for the key.
 *
 * 读取去重后的工具 ID，保留原始顺序；仅检查字符串类型，不验证 ID 是否存在于 registry。
 * @param key - localStorage key for favorites or recent visits.
 *
 * 收藏或最近使用的 localStorage 键
 * @returns Valid string IDs; parse/storage failures yield an empty array.
 *
 * 有效字符串数组；解析失败或存储不可访问时返回空数组
 */
export function readToolIds(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(value)
      ? [...new Set(value.filter((id): id is string => typeof id === "string"))]
      : [];
  } catch {
    return [];
  }
}
/**
 * Attempt persistence and broadcast a same-window event even when writing fails.
 *
 * 尝试持久化 ID 列表，并在当前窗口广播同步事件；写入失败也会发送事件。
 */
function save(key: string, ids: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    /*
     * Storage failures are tolerated; event subscribers re-read storage and may receive an empty recent list. 容忍存储失败；事件订阅者重新读取存储，最近列表可能为空。
     */
  }
  window.dispatchEvent(new window.Event("web-box:tool-activity"));
}
/**
 * Return favorite/recent state and a favorite toggle for a tool ID. visited defaults to
 * false; when true, the effect moves it to the front of a list capped at 20.
 *
 * 读取指定工具的收藏和最近访问状态。
 * @param id - Tool registry ID.
 *
 * 工具 registry ID
 * @param visited - Defaults to false; when true, the effect moves this tool to the front,
 * capped at 20.
 *
 * 默认 false；为 true 时在副作用执行时将工具移到最近列表首位，最多保留 20 项
 * @returns Favorite state, recent-membership flag and favorite toggle.
 *
 * 收藏状态、是否存在最近记录及收藏切换函数
 */
export function useToolActivity(id: string, visited = false) {
  const { db } = useLibrary();
  const favorites = db.favorites.filter(f => f.entityType === 'tool').map(f => f.entityId);
  const [recent, setRecent] = useState(() => readToolIds(RECENT));
  const [favoriteError, setFavoriteError] = useState('');
  /*
   * Use storage events across documents and custom events within this window; replace and
   * clean up listeners when dependencies change.
   *
   * storage 处理其他文档的变更，自定义事件处理同一窗口内的变更；依赖变化时重新订阅并清理旧监听。
   */
  useEffect(() => {
    /*
     * Re-read storage on sync; unavailable storage yields an empty list, so other instances
     * cannot rely on in-memory retention.
     *
     * 同步时重新读取存储；若存储不可用，则列表回退为空，无法保证其他 Hook 实例保留内存状态。
     */
    const sync = () => {
      setRecent(readToolIds(RECENT));
    };
    window.addEventListener("storage", sync);
    window.addEventListener("web-box:tool-activity", sync);
    if (visited)
      save(
        RECENT,
        [id, ...readToolIds(RECENT).filter((value) => value !== id)].slice(
          0,
          20,
        ),
      );
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("web-box:tool-activity", sync);
    };
  }, [id, visited]);
  const toggleFavorite = () => {
    try { setFavorite('tool', id); setFavoriteError(''); }
    catch (error) { setFavoriteError(String(error)); }
  };
  return {
    favorite: favorites.includes(id),
    recent: recent.includes(id),
    toggleFavorite,
    error: favoriteError,
  };
}
