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

### Directory navigation and auxiliary filters / 目录导航与辅助筛选

The sidebar route is the only directory scope. Space/category query links are replaced
with canonical `/resource/spaces/:space/:category` links (an existing directory route
wins conflicts); category membership and descendant semantics are unchanged. Sidebar
navigation preserves search, auxiliary conditions and sorting, including All Resources.
Filter retains independent type, workflow status, collection, provenance, tag AND/OR,
and favorite attributes. Favorites remains combinable inside a directory; its checkbox
is hidden in the dedicated Favorites view. View routes (tags, collections, archive,
read later, favorites, recent) remain navigation scopes, not removable Filter chips.
Reset Filters clears explicit auxiliary query fields and tag matching mode only; Clear
Search is separate. Neither changes the route, expansion preferences or sorting.

侧栏路由是唯一目录来源。历史 space/category 查询链接使用 replace 转为标准目录路由，
已有目录路由优先；分类归属及后代目录语义不变。目录切换（含全部资源）保留搜索、
辅助筛选和排序。类型、工作流状态、集合、来源、标签 AND/OR、收藏是独立属性。
收藏可与目录组合，收藏视图内隐藏重复复选框。标签、集合及系统视图路由仍表示浏览范围，
不计入 Filter 标签或计数。重置仅清除显式辅助参数及标签匹配模式；清除搜索单独操作，
均不改变路由、展开偏好和排序。所有资源、收藏及组织数据仍存储在原有仓库中。
