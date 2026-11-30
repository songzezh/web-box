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
Filter retains independent type, workflow status, provenance,
and favorite attributes. Tags and their unchanged AND/OR mode are controlled only in
the sidebar. The shared desktop/drawer Tags disclosure starts collapsed on reload;
its selected count reflects URL-backed tags, independently of disclosure visibility. Favorites remains combinable inside a directory; its checkbox
is hidden in the dedicated Favorites view. View routes (archive,
read later, favorites, recent) remain navigation scopes, not removable Filter chips.
Legacy tag routes remain readable; editing/resetting their tags moves to the all-resources
route with the effective tags in query state, preserving other query conditions.
Reset Filters clears auxiliary query fields and tag matching mode; Clear
Search is separate. Neither changes the route, expansion preferences or sorting.

侧栏路由是唯一目录来源。历史 space/category 查询链接使用 replace 转为标准目录路由，
已有目录路由优先；分类归属及后代目录语义不变。目录切换（含全部资源）保留搜索、
辅助筛选和排序。类型、工作流状态、来源、标签 AND/OR、收藏是独立属性。
标签多选与 AND/OR 仅在侧栏操作，桌面与抽屉共享展开状态，刷新后折叠。
折叠与 URL 标签条件相互独立，标题仅显示已选数量。收藏可与目录组合，
收藏视图内隐藏重复复选框。系统视图路由仍表示浏览范围，
不计入 Filter 标签或计数。重置仅清除显式辅助参数及标签匹配模式；清除搜索单独操作，
目录视图下均不改变路由、展开状态和排序。历史标签路由仍可访问；编辑或重置时
转换为查询标签，并保留搜索及其他查询条件。所有资源、收藏及组织数据仍存储在原有仓库中。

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
