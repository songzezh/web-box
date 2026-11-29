# Resource Library

A personal library for bookmarks, references, files and digital resources.

Resource manages external references and files. Tools remain browser utilities; knowledge documents belong in Wiki (there is no Wiki implementation in this checkout). The global navigation is unchanged. Open `#/resource` or the compatible `#/resources` entry.

## Maintainer guide

- [Architecture](RESOURCE_ARCHITECTURE.md)
- [Taxonomy and import totals](RESOURCE_TAXONOMY.md)
- [Data model](RESOURCE_DATA_MODEL.md)
- [Maintenance](RESOURCE_MAINTENANCE.md)
- [Import, export and backup](BOOKMARK_IMPORT_EXPORT.md)
- [Migration and recovery](RESOURCE_MIGRATION.md)
- [Implementation report and verification](DELIVERY.md)

The library is functional local data management, not a mock catalog. It includes list/grid/table views, tree navigation, combined search/filtering, CRUD, favorites, read-later/archive, tag and collection management, bulk actions, import preview and backup/restore. All import parsing and file storage happen locally. No remote favicon, preview, link-checking or upload service is used.

Browser data is origin-specific. Switching between localhost and GitHub Pages, clearing site storage, or using another browser creates a different library. Export JSON backups before clearing storage or changing origin.
