/**
 * @file Small localStorage-backed UI preferences independent of library entities.
 * Validation is shallow and hook instances do not subscribe to each other or other tabs.
 *
 * 独立于资源实体的小型 localStorage 展示偏好。仅执行浅层校验，Hook 实例之间及跨标签页不互相订阅。
 */
import { useState } from "react";
/**
 * Initialize once from localStorage using shallow fallback-type checks; array fallbacks
 * accept only string arrays. The setter updates local state first and tolerates
 * persistence errors. Changing key does not reinitialize state or synchronize other
 * instances.
 * @typeParam T - Caller-owned preference shape, not deeply validated. / 调用方偏好结构，不做深层验证。
 *
 * 通过回退值类型的浅层检查从 localStorage 初始化一次；数组回退仅接受字符串数组。设置器先更新本地状态并容忍持久化错误。key 改变不会重建状态，也不与其他实例同步。
 */
export function usePreference<T>(
  key: string,
  fallback: T,
): [T, (value: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "null");
      if (Array.isArray(fallback))
        return Array.isArray(parsed) &&
          parsed.every((x) => typeof x === "string")
          ? (parsed as T)
          : fallback;
      return typeof parsed === typeof fallback && parsed !== null
        ? (parsed as T)
        : fallback;
    } catch {
      return fallback;
    }
  });
  return [
    value,
    (next) => {
      setValue(next);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        /*
         * Preferences remain usable in memory. 偏好在内存中仍可使用。
         */
      }
    },
  ];
}
