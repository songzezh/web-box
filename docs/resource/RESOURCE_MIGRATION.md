# Migration and recovery

## First upgrade

1. If `web-box:resource-library:v1` exists, validate and load it without applying seeds again.
2. Otherwise initialize four spaces, the complete 408-bookmark dataset and default tags.
3. Merge the ten registry links by normalized URL and attach every legacy `ext-*` category.
4. Register the existing two local IBM Plex WOFF2 files without moving or replacing them.
5. Read unique string IDs from `web-box:favorites` and convert them into typed tool favorite references.
6. Save the complete schema-v1 snapshot once.

The original favorite key is retained as a migration artifact; current code reads/writes only the unified favorite references. Tools' recent-use key `web-box:recent-tools` is unchanged. Resource visits use per-resource visit counts and last-visited timestamps. No legacy resource favorites or independent font-manager records existed in the inspected checkout. No Wiki source existed to migrate.

`/resources` and all eight `/resources/ext-*` URLs are preserved. They select the same new view and compatibility category IDs. `src/registry/index.ts` remains available to existing catalog consumers and tests. Existing font paths and license remain intact. There are no schema-v0 resource snapshots in this project; future unsupported versions are rejected rather than guessed.

## Incremental seed revisions

After initial creation (`seedVersion: 1`), entering the Resource module runs ordered, idempotent upgrades via `upgradeResourceLibrary()`:

1. **Revision 2** (`softwarePatterns.ts`): merges 111 software/architecture design pattern references without modifying existing entities.
2. **Revision 3** (`designSystems.ts`): merges 158 design system and UI implementation references without modifying existing entities.
3. **Revision 4** (`taxonomy.ts` + `data/taxonomy-review.json`):
   - Runs strictly when `seedVersion === 3`, advancing to `seedVersion: 4` in a single validated `localStorage` commit.
   - Splits oversized categories (`Frontend`, `Design & Images`, `Design Patterns`) into purpose-focused subcategories created on demand only for matching migrated entries; original parent category IDs remain intact for bookmarked routes.
   - Applies explicit reviewed `ResourceType` values (and optional `accessModes` for multi-modal resources) across bundled resources, including migrating bundled IBM Plex Sans font entries from `font` to `asset` while retaining their `font` preview metadata.
   - Merges three confirmed semantic duplicate pairs (`MDN Web Docs`, `Todoist`, `Google Maps`) into a single canonical entity per service—transferring and deduplicating category/tag/collection memberships, provenance records, descriptions, and visit counts—and removes the mismatched `Pocket / Mozilla` seed bookmark (639 → 635 unique resources).
   - Guards against overwriting user changes: any resource whose title, URL, description, type, or category relations were modified by the user—or any custom resource (`sourceType: "custom"`), user-tagged/collected entry, or deleted entry—is left untouched. Similarly, renamed or reparented categories are skipped rather than forced.
   - Re-running `applyTaxonomyRevision` after completion is a strict no-op (idempotent).

## Failure behavior

The repository validates backups and mutations before writing. localStorage writes are atomic for this snapshot. On quota failure, the prior committed in-memory and stored library remains unchanged. When initialization encounters corrupt/unsupported storage, the original bytes remain untouched and ordinary writes are blocked. A banner exposes raw data export for recovery; restore from a known-good JSON backup is the explicit replacement path. The displayed builtin fallback is not silently written over damaged data.

The old storage keys are not deleted. Browser-wide clear-site-data removes both metadata and file bytes and cannot be undone by Web Box. JSON backups are the recovery mechanism. Data is local to the origin; there is no authentication, backend, telemetry, automatic upload or sync service.

Seed changes do not replace user edits. Cross-tab refresh uses `storage`; concurrent conflicting writes are last-write-wins. Avoid using an older deployed Web Box version concurrently with the new version, since old versions only know the legacy tool favorite key.
