# Import, export and backup

## Bookmark import

1. Select Chrome/compatible Netscape HTML, or Web Box JSON.
2. Parse locally in an inert DOM. No imported HTML is injected or executed.
3. Preview filename, folder hierarchy, original/new/duplicate/invalid counts and target space.
4. Choose Merge category associations (default) or Skip duplicate URLs.
5. Confirm, or cancel without saving.
6. Read the import summary.

Recognized single roots map Software Engineer/Engineering, Photographer/Photography and Daily Life to the corresponding default space. The target can be changed. Other root folders are retained under the selected space. Multiple roots remain categories under the target space; HTML is a browser interchange format rather than a complete multi-space backup.

H3/DL/DT/A document order determines hierarchy, including omitted Netscape DT closing tags. HTML entities are decoded by DOMParser. Valid ADD_DATE/LAST_MODIFIED timestamps are retained. ICON values are retained only as original source metadata and never automatically fetched/rendered. Non-HTTP(S), relative and credential-bearing URLs are counted as invalid. A malformed/non-bookmark file is rejected. HTML input is capped at 20 MB; JSON backup files may be larger to accommodate embedded file data.

Merge does not overwrite existing title, description, tags, favorites or statuses. Exact repeated imports do not create new resources, categories, associations or provenance records. A fully prepared clone is validated before the single metadata write; failed validation or storage write publishes nothing.

## Export

Choose All, Current Results (including selected space/category and active filters), Favorites or Selected Resources.

| Format | Preserves |
| --- | --- |
| Web Box JSON | Version, entities, category/tag/collection relations, typed favorites, source history and embedded local file contents |
| Bookmark HTML | Space/folder hierarchy and HTTP(S) links; a link may appear in several folders to preserve associations |
| CSV | Resource fields and flattened category/tag/collection names for external analysis |

HTML and CSV cannot fully preserve tags, collection semantics, statuses, file bytes or favorite identities. HTML excludes local files; use JSON for lossless backup. Text and attributes are HTML-escaped. CSV values are quoted, quotes doubled, and cells beginning with whitespace plus formula characters are prefixed with an apostrophe. External links always use `noopener noreferrer`.

## JSON restore

The envelope is `{ format: 'web-box-resource-library', version: 1, library, files }`. Binary file entries use base64. Metadata-only schema-v1 library objects are also accepted if they have no IndexedDB file references. The entire graph and referenced file payloads are validated before restore is enabled.

Restore explicitly replaces the current library, including shared tool/resource favorites. Back up first and check the replacement confirmation. File bytes are staged under fresh IndexedDB keys, then the metadata is committed. A metadata failure removes staged files and leaves the prior library intact. Shared file references are remapped together. Files absent from a metadata-only backup are never silently treated as restored.

Bundled font bytes are already in the application, so their stable builtin references are sufficient in backups. User file contents are embedded. Backup generation fails visibly if a referenced file has been removed from browser storage. Large binary backups temporarily require extra memory for base64 encoding.
