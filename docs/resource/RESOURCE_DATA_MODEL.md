# Data model

The TypeScript definitions are in `src/features/resource/types.ts`.

| Entity | Purpose |
| --- | --- |
| Space | Usage scenario; localized name and manual order |
| Category | Long-lived tree with `spaceId`, `parentId`, localized name and order |
| Resource | Unique URL or durable file reference; title, description, type, status, dates, visits and optional font metadata |
| Tag | Independent normalized label; not a status or category |
| Collection | Task-oriented named resource group with order |
| FavoriteReference | `{ entityType: 'tool' \| 'resource', entityId, createdAt }` |
| Source | Original filename/title/URL/path/date/icon plus source type |

Three independent relationship tables associate resources with categories, tags and collections. Category and collection relationships have an order value. Space membership is derived through categories. Selecting a space without selecting one of its categories creates an Inbox category for that association. Unclassified resources remain accessible in All Resources.

Resource types: website, documentation, article, repository, online-tool, file, font, other. A font website is a website; an actual bundled or user font is a font resource. Status is an independent enum: active, read-later, archived. Favorite changes never move or delete a resource.

URL identity uses the browser URL parser: protocol/hostname case, default ports and the root slash are normalized; path case, query, fragment and HTTP/HTTPS distinctions remain. Matching hosts alone do not imply matching resources. The original URL remains in the resource/source records. No network availability check affects identity.

Seed/import identity uses full encoded identities rather than truncated hashes. Category identities encode space and path as a JSON tuple to distinguish a slash inside a folder name from a path separator. User-created entities use UUIDs. Source identity includes filename, original path/title/URL and date, making repeated imports idempotent while retaining distinct source paths.

Validation rejects duplicate IDs/URLs/associations, unsafe URLs, credential-bearing URLs, dangling associations, invalid types/dates, malformed localized names, duplicate normalized tags, cross-space category parents and category cycles. Resource deletion cleans source, category, tag, collection and favorite references. Category deletion removes its descendant categories and associations, preserving resource entities. Collection/tag deletion also preserves resources.

Fonts keep family, style, weight, format and license metadata. `builtin:IBMPlexSans-*.woff2` references resolve through `import.meta.env.BASE_URL`; `idb:<uuid>` references resolve from IndexedDB. User files are never uploaded. Unreferenced file cleanup follows a successful metadata commit and is best-effort.
