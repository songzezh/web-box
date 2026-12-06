# Resource Library

A personal library for bookmarks, references, files and digital resources.

Resource manages external references and files. Tools remain browser utilities; knowledge documents belong in Wiki (there is no Wiki implementation in this checkout). The global navigation is unchanged. Open `#/resource` or the compatible `#/resources` entry.

## Maintainer guide

- [Architecture](RESOURCE_ARCHITECTURE.md)
- [Data model](RESOURCE_DATA_MODEL.md)
- [Maintenance](RESOURCE_MAINTENANCE.md)
- [Import, export and backup](BOOKMARK_IMPORT_EXPORT.md)
- [Migration and recovery](RESOURCE_MIGRATION.md)
- [Implementation report and verification](DELIVERY.md)
- [Resource overview entry and navigation](OVERVIEW.md)
- [Software and architectural design patterns import](SOFTWARE_PATTERNS_IMPORT.md)
- [Design systems and UI resource import](DESIGN_SYSTEMS_IMPORT.md)

Seed revision 4 refines oversized categories (`Frontend`, `Design & Images`, and `Design Patterns`) into purpose-oriented subcategories, renames five ambiguous categories (such as `Documentation` → `Languages & References`), classifies all bundled resources with explicit `ResourceType` values and optional `accessModes`, removes the mismatched `Pocket / Mozilla` bookmark, and merges the three semantically duplicate pairs (`MDN Web Docs`, `Todoist`, `Google Maps`) while preserving every category membership, tag, collection, source record, user edit, custom resource, and bookmarked parent route (639 → 635 unique resources) without adding any Resource Type filter controls.

Seed revision 3 adds 158 design/UI references after the revision 2 software batch.
Entering Resource loads only missing revisions, deduplicates the entire stored library,
and preserves existing records and organization. Related repositories and source-table
capabilities use existing description text; the Resource schema and UI are unchanged.
No new categories are registered. See the report for retained links and exceptions.

Seed revision 2 adds 111 software/design/architecture references when Resource is opened.
The batch loads dynamically and merges against the entire stored library, preserving
existing entities and user edits. Successful upgrades persist once; later refreshes do
not restore user-deleted entries. See the import report for exact counts and link exceptions.
Category IDs and the current tree win over seed path hints: missing children fall back
to an existing ancestor, and entries without a suitable destination wait for a later
upgrade. No category or space is recreated. Equivalent topic tags reuse existing IDs;
previously upgraded resources keep all of their existing memberships.

The library is functional local data management, not a mock catalog. It includes list/grid/table views, tree navigation, combined search/filtering, CRUD, read-later/archive, tag and collection management, bulk actions, import preview and backup/restore. All import parsing and file storage happen locally. No remote favicon, preview, link-checking or upload service is used.

Browser data is origin-specific. Switching between localhost and GitHub Pages, clearing site storage, or using another browser creates a different library. Export JSON backups before clearing storage or changing origin.

### Directory navigation and auxiliary filters / 目录导航与辅助筛选

The sidebar route is the only directory scope. Space/category query links are replaced
with canonical `/resource/spaces/:space/:category` links (an existing directory route
wins conflicts); category membership and descendant semantics are unchanged. Sidebar
navigation preserves search, auxiliary conditions and sorting. The Resource Library title
links to `/resource`, clears all query conditions and selection, and restores A–Z sorting
without changing tree expansion or the list/grid/table preference. No pagination exists.
The root route displays Resource Library Overview; `/resource/all` retains the complete
resource list without a default category or status predicate. Root search/filter bookmarks
replace-navigate to `/resource/all` while preserving their query parameters.
Tags start collapsed; their multi-selection and AND/OR matching remain URL-backed.
Reset Filters clears auxiliary attributes and tags; search, directory and sorting remain independent.

The retired `/resource/favorites`, `/resource/recent`, `/resource/read-later` and
`/resource/archive` routes replace-navigate to `/resource` without query conditions.
Legacy `favorite` queries are removed while retaining other supported conditions.
Resource favorites have no UI, filter, export column/scope or write API. At storage and
backup input boundaries, legacy resource favorite references are discarded; resource records,
files, organization data and shared tool favorites are retained. Cleanup reaches storage on the
next normal commit; no storage is cleared. Workflow status and visit metadata remain usable
through existing resource actions, filters and sorting.

目录切换保留搜索、辅助条件与排序。点击 Resource Library 标题返回首页，清除全部查询条件及
选择并恢复 A–Z 排序，保留资源树展开状态和展示方式；当前没有分页。首页显示资源库概览，
`/resource/all` 展示全部资源，保留旧根路径搜索和筛选书签。Tags 默认折叠，多选与 AND/OR 仍由 URL 管理。
旧收藏、最近访问、稍后阅读和归档快捷路由通过 replace 返回无筛选首页。
资源收藏 UI、筛选、导出列及范围和写入 API 已删除；读取历史存储或备份时仅丢弃资源收藏引用，
下次正常提交保存清理结果，不清空存储、不删除资源、文件或工具收藏。
稍后阅读、归档及访问记录仍服务于生命周期操作、筛选与排序。

Collection browsing/filtering has been retired: the sidebar and Filter contain no
collection controls, active chips or counts. Old `collection` query parameters are
removed with replace navigation; `/resource/collections/:id` falls back to All Resources
while preserving supported query conditions. No collection filter is persisted locally.
Collection metadata/memberships remain in the repository schema, existing editing/bulk
management, validation and import/export for lossless historical-data compatibility.
Existing text search across collection names remains supported.

集合浏览与筛选已停用：侧栏与 Filter 不再包含集合控件、条件标签或计数。
旧 collection 查询参数通过 replace 清理；旧集合路由返回全部资源，保留其他有效查询条件。
当前项目不在本地持久化集合筛选。集合元数据与归属仍用于既有编辑、批量管理、数据校验和
导入导出，避免丢失历史数据；搜索集合名称的既有文本检索能力保留。

The main resource toolbar combines sidebar access, search, Filters, sorting, view mode,
import/export and Add Resource. Directory context appears in the compact breadcrumb above the toolbar; the separate heading/description block has been removed. Filters opens a
nonmodal fixed-position portal, dismisses on outside pointer interaction or Escape,
and restores trigger focus on Escape. Viewport clamping and content-width container
queries keep controls usable on narrow layouts without shifting the resource list.

统一工具栏整合侧栏开关、搜索、筛选、排序、视图、导入导出与添加资源。目录信息显示在工具栏上方的紧凑面包屑中，原独立标题与介绍块已移除。筛选使用非模态 fixed Portal
浮层，点击外部或 Escape 关闭，Escape 恢复触发按钮焦点；视口坐标约束及按内容宽度
生效的容器查询处理窄屏布局，展开筛选不推动资源列表。
