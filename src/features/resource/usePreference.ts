import { useState } from "react";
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
        /* Preferences remain usable in memory. */
      }
    },
  ];
}
