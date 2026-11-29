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

## Fonts and files

Bundled IBM Plex Light/Regular WOFF2 files and `public/fonts/OFL.txt` are retained. Fonts in General Resources open the preview, allow custom preview text, file access and favorites. User font files are selected through the resource editor and saved as bytes in IndexedDB. Specify family/style/weight/license there. Website font services should use type Website. Never save Object URLs as file references or upload files to populate metadata.

Use complete JSON export for backups, especially before browser cleanup, origin changes or migrations. Export does not contact linked sites. Browser quota failures are reported; free storage or export before retrying. There is no cloud recovery service.
