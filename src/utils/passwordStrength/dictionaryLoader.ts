/**
 * @file Lazy loader for the self-hosted weak password dictionary chunk.
 *
 * Uses static dynamic `import("./dictionaryData.ts")` so Vite emits a separate
 * local chunk that is only fetched on demand when T-42 evaluates a password.
 * Zero external network calls.
 */

import type { LoadedWeakDictionary } from "./types.ts";

let cachedDictionary: LoadedWeakDictionary | null = null;
let inflightPromise: Promise<LoadedWeakDictionary> | null = null;

export function isWeakDictionaryLoaded(): boolean {
  return cachedDictionary !== null;
}

export function getCachedWeakDictionary(): LoadedWeakDictionary | null {
  return cachedDictionary;
}

export async function loadWeakDictionary(): Promise<LoadedWeakDictionary> {
  if (cachedDictionary) {
    return cachedDictionary;
  }
  if (!inflightPromise) {
    inflightPromise = import("./dictionaryData.ts")
      .then((mod) => {
        const entries = mod.buildWeakDictionaryMap();
        const loaded: LoadedWeakDictionary = {
          version: mod.WEAK_DICTIONARY_VERSION,
          entries,
          size: entries.size,
        };
        cachedDictionary = loaded;
        return loaded;
      })
      .finally(() => {
        inflightPromise = null;
      });
  }
  return inflightPromise;
}
