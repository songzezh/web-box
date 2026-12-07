/**
 * @file Data access layer for JSON-backed typical single colors: dynamic Vite JSON chunk
 * loading, read-only in-memory cache, runtime validation, and React hook state.
 *
 * 典型单色数据访问层：动态按需加载 `data/single-colors.json`，提供只读内存缓存、运行时校验与 React Hook 封装（不写入 localStorage）。
 */
import { useCallback, useEffect, useState } from "react";
import { buildSingleColorCatalog } from "./singleColorCatalog.ts";
import type { SingleColorCatalog } from "./types.ts";

interface JsonModule {
  default: unknown;
}

let cachedCatalog: SingleColorCatalog | null = null;
let inflightLoad: Promise<SingleColorCatalog> | null = null;

export function getCachedSingleColorCatalog(): SingleColorCatalog | null {
  return cachedCatalog;
}

export function clearSingleColorCatalogCache(): void {
  cachedCatalog = null;
  inflightLoad = null;
}

export async function loadSingleColorCatalog(): Promise<SingleColorCatalog> {
  if (cachedCatalog) return cachedCatalog;
  if (inflightLoad) return inflightLoad;

  inflightLoad = (async () => {
    const mod = (await import("./data/single-colors.json")) as JsonModule;
    const catalog = buildSingleColorCatalog(mod.default);
    cachedCatalog = catalog;
    return catalog;
  })().finally(() => {
    inflightLoad = null;
  });

  return inflightLoad;
}

export type SingleColorLoadStatus = "loading" | "ready" | "error";

interface UseSingleColorsState {
  status: SingleColorLoadStatus;
  catalog: SingleColorCatalog | null;
}

export function useSingleColors() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<UseSingleColorsState>(() => {
    const cached = getCachedSingleColorCatalog();
    return cached
      ? { status: "ready", catalog: cached }
      : { status: "loading", catalog: null };
  });

  useEffect(() => {
    if (state.status !== "loading") return;
    let cancelled = false;
    loadSingleColorCatalog()
      .then((catalog) => {
        if (!cancelled) {
          setState({ status: "ready", catalog });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({ status: "error", catalog: null });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [state.status, attempt]);

  const retry = useCallback(() => {
    clearSingleColorCatalogCache();
    setState({ status: "loading", catalog: null });
    setAttempt((n) => n + 1);
  }, []);

  return {
    status: state.status,
    groups: state.catalog?.groups ?? [],
    colors: state.catalog?.colors ?? [],
    retry,
  };
}
