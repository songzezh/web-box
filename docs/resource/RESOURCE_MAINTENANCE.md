# Maintenance

## Ordinary changes

Use Add Resource or a row's More Actions → Edit Resource. Choose a resource type, multiple spaces/categories, comma-separated tags, any collections, favorite state and status. Duplicate URLs are rejected by the editor; edit the existing entity to add associations. The editor replaces the selected association sets, allowing category/tag/collection removal without deleting the entity.

Select rows in any view for bulk favorites, statuses, tags, collection add/remove, category add/move/remove or confirmed deletion. Move to Category replaces existing category associations; Add to Category preserves them. Entity deletion has a separate confirmation. Category deletion includes descendants but keeps resources.

Manage Resources provides category creation/rename/reparent/delete, tag creation/rename/delete/merge/search, and collection creation/rename/delete/reordering. Renaming a tag to an existing normalized name merges its associations. Names are trimmed, repeated spaces collapse, and comparisons are case-insensitive. Use short topic labels; do not create Favorite/Read Later/Archive as substitutes for system state.

View mode, sidebar expansion and sort preferences persist. Manual order starts from seed/import order; row menus move resources up/down, and collection management reorders collections. Table column headers select name/added/visited sorting; the toolbar offers all seven sort orders. Search covers title, URL/domain, description, category names in both languages, tag names and collection names. Multi-tag filtering defaults to AND and can switch to OR.

## Updating seeds

Run from the repository root:

```powershell
npm run resource:seed
```

Edit the ordered folder/bookmark trees in `src/features/resource/data/source/bookmarks.source.json`. The converter validates 150/138/120 bookmark counts, reconstructs Netscape HTML only in memory to exercise the parser, and produces `bookmarks.json` and `import-report.json`. The original HTML files are not retained or required; only their filenames remain as provenance metadata. To convert replacement external HTML files into the structured source, run `node --experimental-strip-types scripts/convert-bookmarks.mjs software.html photography.html daily.html`; it never copies those files into the repository. For a replacement taxonomy or different expected dataset, update the converter's explicit expected counts and source metadata, then review the generated diff. Never silently change counts to hide missing input.

Existing libraries are not reseeded. To add new seed content to an existing library, import the source HTML with merge strategy. For a new default space, add its localized metadata to `createLibrary()` and provide its seed or categories. For a schema change, add a version migration and fixtures before changing the supported version. Ordinary resource additions require UI or data changes only, not page-component changes.

## Classification and taxonomy guidelines / 分类维护规范

### 1. Assigning new resources / 新资源的归类原则

- Classify by **primary domain and actual purpose**, not by URL domain, vendor name, or whether the resource is online vs. local.
- Reuse existing Spaces, Categories, and Subcategories first. Only introduce a new top-level Category when no existing domain can reasonably hold the resource.
- A resource that genuinely serves multiple domains may hold multiple `categoryRelations` while keeping a single canonical `Resource` entity and ID.
- Use Tags for cross-cutting attributes (e.g., `Open Source`, `AI`, `UK`), never as a substitute for a proper category location.

### 2. Adding subcategories / 新增子分类的条件

Consider splitting a category into subcategories when:
- Direct membership grows large (as a guideline, roughly **15–20+ resources**) and scanning becomes slow.
- The category mixes clearly distinct sub-disciplines or user purposes that form stable subsets.
- The parent name can no longer accurately summarize its contents.

Avoid:
- Creating single-resource or 1–2-item subcategories merely for visual symmetry.
- Splitting small, cohesive categories unnecessarily.
- Creating overly deep trees (prefer 2–3 levels under a Space) or empty scaffolding categories.
- Catch-all names such as `Others`, `Miscellaneous`, or `General`.
- Creating top-level categories named after resource forms (`Documentation`, `Desktop Apps`, `Web Apps`).

### 3. Selecting Resource Type / Resource Type 的定义及选择规则

Choose `type` strictly from the resource's actual content and primary purpose—never mechanically from its hostname (e.g., do not classify every `github.com` link as `repository`, or every link with a download page as `desktop-app`):

| Resource Type | Choose when the entry's primary purpose is… |
| --- | --- |
| `documentation` | Official docs, technical manuals, API docs, design system guidelines, or online engineering guides |
| `tutorial` | Structured courses, workshops, interactive lessons, or step-by-step teaching guides |
| `article` | Blog posts, editorial publications, technical essays, reviews, or news outlets |
| `platform` | Multi-capability online services, ecosystems, marketplaces, hosting, or collaboration platforms |
| `web-app` | Task-focused browser applications used directly online (e.g., Photopea, Regex101, Coolors, Excalidraw) |
| `desktop-app` | Software whose primary functionality requires local desktop installation (e.g., Obsidian, Cursor, Capture One, darktable, Apache JMeter) |
| `mobile-app` | Applications installed primarily on phones or tablets (e.g., PhotoPills, Nike Training Club) |
| `cli-tool` | Tools operated primarily via terminal / command line (e.g., ExifTool, Ollama, k6, SQLCheck) |
| `library` | Frameworks, SDKs, or packages integrated into software projects (e.g., Spring Framework, Tauri, Playwright, SAP Fundamental) |
| `repository` | A code repository or open-source example/pattern collection itself (e.g., System Design Primer, language pattern repos) |
| `extension` | Browser extensions, editor plugins, or host-application plugins (e.g., GitHub Copilot, Dehancer) |
| `asset` | Reusable materials: font files, UI/Figma kits, LUTs, presets, icons, templates |
| `dataset` | Structured datasets intended for analysis, training, or direct data use |
| `community` | Forums, Q&A networks, and discussion communities (e.g., Stack Overflow, DEV Community, Reddit) |
| `directory` | Resource indexes, catalogs, newsletters, or curated awesome lists used to discover other resources |
| `reference` | Specifications, standards, books, cheat sheets, catalogs, and authoritative reference lookups |
| `website` *(legacy/compat)* | Institutional, manufacturer, hardware brand, conference, or event homepages that do not fit a more specific functional type |

### 4. Handling multi-modal resources / 多用途资源的处理方式

- Assign **one primary `type`** matching the actual destination URL and primary use case of the entry (for example, `https://code.visualstudio.com/docs` is `documentation`, while `https://cursor.com/` is `desktop-app`, and `https://lightroom.adobe.com/` is `web-app`).
- When a single resource genuinely supports multiple usage modes (e.g., Postman supports browser, desktop installation, and API; Ollama supports CLI, local installation, and API; Apache JMeter supports desktop installation and CLI), record them in the optional `accessModes` array (`browser`, `download`, `installation`, `command-line`, `package-manager`, `api`).
- **Never** create duplicate resource entries for different client forms of the same entry, and **never** replace an official website URL with an unverified direct download link.

### 5. Duplicate checking / 重复资源检查规则

- Exact URL duplicates are rejected automatically using normalized URL identity (`normalizeUrl` / `resourceUrlKey`).
- Before adding a new seed or custom resource, check for semantic duplicates: same service reachable via different host/path variants (e.g., `example.com/` vs `www.example.com/` or localized `/en-US/`).
- When auditing existing libraries, do **not** silently delete or merge existing resource IDs during automatic migrations if doing so would break user references or provenance records; document semantic duplicates explicitly for owner review.

### 6. Taxonomy changes and data migration / 分类调整及数据迁移规范

- Apply bundled taxonomy or type changes as an explicit, ordered `seedVersion` revision (see `src/features/resource/taxonomy.ts` for Revision 4) backed by a reviewed data manifest (`taxonomy-review.json`)—never guess types or moves dynamically at runtime.
- Preserve every existing `Resource.id`, `url`, `fileRef`, `description`, `tags`, `sources`, and valid metadata.
- Never overwrite user-edited fields, never restore user-deleted resources or categories, and never modify custom (`sourceType: "custom"`) resources.
- Keep existing parent category IDs intact so bookmarked `/resource/spaces/:space/:category` and legacy `/resources/ext-*` routes remain valid.
- Create new subcategories only when migrating actual matching resources; never emit empty scaffolding categories.
- Migrations must be **idempotent** and pass `validateLibrary`, `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`.

## Fonts and files

Bundled IBM Plex Light/Regular WOFF2 files and `public/fonts/OFL.txt` are retained. Fonts in General Resources open the preview, allow custom preview text, file access and favorites. User font files are selected through the resource editor and saved as bytes in IndexedDB. Specify family/style/weight/license there. Website font services should use type Website. Never save Object URLs as file references or upload files to populate metadata.

Use complete JSON export for backups, especially before browser cleanup, origin changes or migrations. Export does not contact linked sites. Browser quota failures are reported; free storage or export before retrying. There is no cloud recovery service.
