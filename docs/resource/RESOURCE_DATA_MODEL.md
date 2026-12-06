# Data model

The TypeScript definitions are in `src/features/resource/types.ts`.

| Entity | Purpose |
| --- | --- |
| Space | Usage scenario; localized name and manual order |
| Category | Long-lived tree with `spaceId`, `parentId`, localized name and order |
| Resource | Unique URL or durable file reference; title, description, `type`, optional `accessModes`, status, dates, visits and optional font metadata |
| Tag | Independent normalized label; not a status or category |
| Collection | Historical named resource group retained in schema/backups for lossless compatibility |
| FavoriteReference | `{ entityType: 'tool', entityId, createdAt }` (shared tool favorites; legacy resource favorites are discarded at input boundaries) |
| Source | Original filename/title/URL/path/date/icon plus source type |

Three independent relationship tables associate resources with categories, tags and collections. Category and collection relationships have an order value. Space membership is derived through categories. Selecting a space without selecting one of its categories creates an Inbox category for that association. Unclassified resources remain accessible in All Resources.

### Resource Type and Access Modes

Unified metadata lives in `src/features/resource/presentation.ts` (`resourceTypeMetadata`, `resourceAccessModes`, `resourceTypeLabel`, `resourceAccessModesFor`).

- **Canonical `ResourceType` values**: `documentation`, `tutorial`, `article`, `platform`, `web-app`, `desktop-app`, `mobile-app`, `cli-tool`, `library`, `repository`, `extension`, `asset`, `dataset`, `community`, `directory`, `reference`.
- **Legacy compatibility `ResourceType` values**: `website`, `online-tool`, `file`, `font`, `other` (retained for lossless legacy/custom backups, institutional websites, and generic local files).
- **Optional `accessModes?: ResourceAccessMode[]`**: `browser`, `download`, `installation`, `command-line`, `package-manager`, `api`. Records secondary usage modes on multi-modal resources without duplicating entities; when omitted, presentation falls back to the primary `ResourceType`'s default access mode.
- **Bundled / local fonts**: Bundled IBM Plex Sans WOFF2 files are classified as `asset` in Revision 4 while preserving their `font` preview metadata (`family`, `style`, `weight`, `format`, `license`) and `fileRef`. Font websites (e.g., Google Fonts) are classified as `platform`.
- Status is an independent enum: `active`, `read-later`, `archived`.

URL identity uses the browser URL parser: protocol/hostname case, default ports and the root slash are normalized; path case, query, fragment and HTTP/HTTPS distinctions remain. Matching hosts alone do not imply matching resources. The original URL remains in the resource/source records. No network availability check affects identity.

Seed/import identity uses full encoded identities rather than truncated hashes. Category identities encode space and path as a JSON tuple to distinguish a slash inside a folder name from a path separator. User-created entities use UUIDs. Source identity includes filename, original path/title/URL and date, making repeated imports idempotent while retaining distinct source paths.

Validation rejects duplicate IDs/URLs/associations, unsafe URLs, credential-bearing URLs, dangling associations, invalid types/accessModes/dates, malformed localized names, duplicate normalized tags, cross-space category parents and category cycles. Resource deletion cleans source, category, tag and collection references. Category deletion removes its descendant categories and associations, preserving resource entities. Collection/tag deletion also preserves resources.

Fonts keep family, style, weight, format and license metadata. `builtin:IBMPlexSans-*.woff2` references resolve through `import.meta.env.BASE_URL`; `idb:<uuid>` references resolve from IndexedDB. User files are never uploaded. Unreferenced file cleanup follows a successful metadata commit and is best-effort.
