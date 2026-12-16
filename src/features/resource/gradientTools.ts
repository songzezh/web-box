import seed from "./data/gradient-tools.json";
import { applyResourceSeed, type IncrementalResourceSeed } from "./seedIntegration.ts";
import type { Library } from "./types.ts";

export const GRADIENT_TOOLS_SOURCE_PREFIX = "source:gradient-tools:";

export interface LocalizedSeedEntry {
  readonly sourceId: string;
  readonly i18nKey: string;
  readonly title: string;
  readonly description: string;
}

/** Untouched built-in Talizen gradient tool metadata for bilingual UI rendering. */
export const gradientToolI18nEntries: readonly LocalizedSeedEntry[] =
  seed.resources.map((entry) => ({
    sourceId: GRADIENT_TOOLS_SOURCE_PREFIX + encodeURIComponent(entry.originalUrl),
    i18nKey: entry.i18nKey,
    title: entry.title,
    description: entry.description,
  }));

/** Revision 5 appends the 10 curated Talizen gradient design & frontend tools. */
export function addGradientTools(db: Library) {
  return applyResourceSeed(
    db,
    seed as IncrementalResourceSeed,
    5,
    "Talizen Gradient Tools",
    GRADIENT_TOOLS_SOURCE_PREFIX,
  );
}
