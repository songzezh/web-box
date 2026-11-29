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

## Failure behavior

The repository validates backups and mutations before writing. localStorage writes are atomic for this snapshot. On quota failure, the prior committed in-memory and stored library remains unchanged. When initialization encounters corrupt/unsupported storage, the original bytes remain untouched and ordinary writes are blocked. A banner exposes raw data export for recovery; restore from a known-good JSON backup is the explicit replacement path. The displayed builtin fallback is not silently written over damaged data.

The old storage keys are not deleted. Browser-wide clear-site-data removes both metadata and file bytes and cannot be undone by Web Box. JSON backups are the recovery mechanism. Data is local to the origin; there is no authentication, backend, telemetry, automatic upload or sync service.

Seed changes do not replace user edits. Cross-tab refresh uses `storage`; concurrent conflicting writes are last-write-wins. Avoid using an older deployed Web Box version concurrently with the new version, since old versions only know the legacy tool favorite key.
