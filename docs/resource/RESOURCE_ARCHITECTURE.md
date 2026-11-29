# Architecture

## Before and after

Previously, `ResourcesPage` rendered eight registry categories or static link cards. Ten external links lived in `src/registry/index.ts`; tools stored favorite IDs separately in `web-box:favorites`. There was no bookmark parser, resource editor, file catalog, independent tags, collections or resource persistence.

The same page adapter now renders the Resource Library feature. The existing registry is retained as a migration source and compatibility API. Main navigation, HashRouter, i18next, IBM/Carbon tokens and theme controls are reused. Native dialog behavior follows the existing command details and shortcut drawer patterns. The unused `@/components/ui` source copies are outside the actual `src` alias and are not introduced as another UI framework.

## Responsibilities

| File | Responsibility |
| --- | --- |
| `types.ts` | Domain entities and relationships |
| `domain.ts` | Import merge, filtering, tag normalization and association cleanup |
| `bookmarkParser.ts` | Inert DOM parsing, URL validation, category localization |
| `repository.ts` | Seed initialization, legacy migration, validation, persistence, subscriptions, IndexedDB files |
| `backup.ts` | Versioned JSON envelope, binary embedding and staged restore |
| `exporter.ts` | JSON scope, HTML escaping, bookmark tree export, CSV escaping |
| `ResourceLibrary.tsx` | Route/filter coordination, selection, editor/dialog orchestration |
| `components/` | Navigation, views, editor, managers, transfer dialogs and accessible modal |
| `presentation.ts`, `files.ts` | Category labels and file access |
| `data/`, `scripts/convert-bookmarks.mjs` | Canonical source trees, reproducible seeds and audit report |

## Storage decision

Metadata uses one versioned localStorage snapshot, extending the existing project's persistence approach without introducing a state framework. This is appropriate for the initial 370 entities and allows a synchronous, validated single-write commit. An unsuccessful write does not publish a new in-memory snapshot. Preferences use separate small localStorage keys. File bytes use IndexedDB (`web-box-resource-files`, object store `files`). Objects URLs are only temporary access handles, never durable references.

Shared favorite references are stored in the same committed snapshot. `useToolActivity` and Resource Library subscribe to this one repository; there are no separate current tool/resource favorite databases. A `storage` event refreshes other tabs. As with the old store, concurrent edits in different tabs use last-write-wins; this is not a collaborative database.

## Routes and accessibility

Supported hash paths: `/resource`, `/resource/favorites`, `/resource/recent`, `/resource/read-later`, `/resource/archive`, `/resource/spaces/:spaceId`, `/resource/spaces/:spaceId/:categoryId`, `/resource/collections/:collectionId`, `/resource/tags/:tagId`, `/resource/manage`. Category IDs are encoded, never translated into routing labels. Legacy `/resources` and `/resources/ext-*` still render the same feature. Filters use URL search parameters inside the hash route.

Desktop navigation scrolls independently and persists expansion/collapse. Mobile uses a modal drawer. Native dialogs trap modal focus, support Escape and restore trigger focus. Buttons have accessible names and focus styles. All colors use existing `--cds-*` tokens. No global theme or language selector was added.

## Upgrade policy

`version` describes the schema; `seedVersion` describes initialization data. Version 1 is the only supported schema. Unknown future versions are rejected and retained unchanged. Seeds run only for an absent library. Updating bundled seeds does not overwrite or resurrect user-edited/deleted resources. Future schema changes must introduce and test an explicit migration before accepting that version.
