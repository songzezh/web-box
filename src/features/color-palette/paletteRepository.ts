/**
 * @file Data access layer for JSON-backed classic color palettes: Vite dynamic glob
 * loading, in-memory static catalog caching, runtime validation, and React hook state.
 *
 * 配色数据访问层：通过 Vite `import.meta.glob` 自动发现并按需加载 `data/palettes/*.json` 与 `data/categories.json`，提供只读内存缓存、运行时校验与 React Hook 封装。
 */
import { useCallback, useEffect, useState } from "react";
import {
  buildPaletteCatalog,
  filterClassicPalettes,
  resolveLocalizedText,
} from "./paletteCatalog.ts";
import type { PaletteCatalog } from "./types.ts";

export { filterClassicPalettes, resolveLocalizedText };

interface JsonModule {
  default: unknown;
}

// Auto-discover every palette JSON collection at build time; adding a new JSON file under
// data/palettes/ automatically registers it without changing TypeScript code.
const paletteCollectionLoaders = import.meta.glob<JsonModule>(
  "./data/palettes/*.json",
);

let cachedCatalog: PaletteCatalog | null = null;
let inflightLoad: Promise<PaletteCatalog> | null = null;

export function getCachedPaletteCatalog(): PaletteCatalog | null {
  return cachedCatalog;
}

export function clearPaletteCatalogCache(): void {
  cachedCatalog = null;
  inflightLoad = null;
}

/**
 * Load, validate, aggregate, and cache the classic palette catalog on demand.
 *
 * 按需加载、校验并聚合经典色卡目录，成功后写入只读内存缓存（不涉及任何持久化存储）。
 */
export async function loadClassicPaletteCatalog(): Promise<PaletteCatalog> {
  if (cachedCatalog) return cachedCatalog;
  if (inflightLoad) return inflightLoad;

  inflightLoad = (async () => {
    const [categoriesMod, ...collectionMods] = await Promise.all([
      import("./data/categories.json") as Promise<JsonModule>,
      ...Object.keys(paletteCollectionLoaders)
        .sort()
        .map((key) => paletteCollectionLoaders[key]()),
    ]);

    const catalog = buildPaletteCatalog(
      categoriesMod.default,
      collectionMods.map((mod) => mod.default),
    );
    cachedCatalog = catalog;
    return catalog;
  })().finally(() => {
    inflightLoad = null;
  });

  return inflightLoad;
}

export type PaletteCatalogLoadStatus = "loading" | "ready" | "error";

interface UseClassicPalettesState {
  status: PaletteCatalogLoadStatus;
  catalog: PaletteCatalog | null;
}

/**
 * React hook for consuming the classic palette catalog with loading, error, and retry states.
 *
 * 面向 UI 组件的数据读取 Hook：屏蔽底层 JSON 文件路径与分包加载细节，提供加载态与重试能力。
 */
export function useClassicPalettes() {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<UseClassicPalettesState>(() => {
    const cached = getCachedPaletteCatalog();
    return cached
      ? { status: "ready", catalog: cached }
      : { status: "loading", catalog: null };
  });

  useEffect(() => {
    if (state.status !== "loading") return;
    let cancelled = false;
    loadClassicPaletteCatalog()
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
    clearPaletteCatalogCache();
    setState({ status: "loading", catalog: null });
    setAttempt((n) => n + 1);
  }, []);

  return {
    status: state.status,
    categories: state.catalog?.categories ?? [],
    palettes: state.catalog?.palettes ?? [],
    retry,
  };
}
