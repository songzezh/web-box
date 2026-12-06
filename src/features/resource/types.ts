/**
 * @file Resource-library schema and import contracts. Entities have stable IDs; relation
 * arrays express many-to-many membership. File bytes live outside metadata in IndexedDB.
 *
 * 资源库结构与导入契约。实体使用稳定 ID，关系数组表达多对多归属；文件二进制内容独立于元数据存放在 IndexedDB。
 */
/**
 * Text stored with data rather than translation keys; missing zh falls back to en.
 * 随数据存储的文本而非翻译键，zh 缺失时回退 en。
 */
export type LocalizedText = {
  /**
   * Required English label and localization fallback.
   * 必需的英文标签及本地化回退值。
   */
  en: string;
  /**
   * Optional Simplified Chinese label; omission falls back to English.
   * 可选简体中文标签，省略时回退英文。
   */
  zh?: string;
};
/**
 * Resource-kind labels describing what a resource is, independent of category hierarchy.
 * 描述资源实际形态的资源类型标签，独立于目录分类层级。
 */
export type ResourceType =
  | "documentation"
  | "tutorial"
  | "article"
  | "platform"
  | "web-app"
  | "desktop-app"
  | "mobile-app"
  | "cli-tool"
  | "library"
  | "repository"
  | "extension"
  | "asset"
  | "dataset"
  | "community"
  | "directory"
  | "reference"
  // Retained for lossless legacy/custom backups, institutional websites, and generic local files.
  | "website"
  | "online-tool"
  | "file"
  | "font"
  | "other";
/**
 * Practical ways a resource can be used or accessed; optional on Resource when a single
 * entry supports multiple modes beyond its primary ResourceType default.
 * 资源的实际使用或访问形态；当单个条目除主类型默认形态外支持多种使用方式时可补充记录。
 */
export type ResourceAccessMode =
  | "browser"
  | "download"
  | "installation"
  | "command-line"
  | "package-manager"
  | "api";
/**
 * Workflow state independent of category membership.
 * 独立于分类归属的工作流状态。
 */
export type ResourceStatus = "active" | "read-later" | "archived";
/**
 * Top-level resource domain; resources belong to spaces through category relations.
 * 顶层资源领域；资源通过分类关系归属空间。
 */
export interface Space {
  /**
   * Stable entity identity used by relation tables and React keys.
   * 关系表及 React key 使用的稳定实体标识。
   */
  id: string;
  /**
   * Display name; category/space names retain optional bilingual data.
   * 展示名称；分类及空间名称保留可选双语数据。
   */
  name: LocalizedText;
  /**
   * Display ordering within the owning organization context.
   * 所属组织上下文中的展示顺序。
   */
  order: number;
}
/**
 * Node in one space category tree; null parent identifies a root and order sorts siblings.
 * 单个空间分类树节点；null 父级表示根节点，order 排列同级节点。
 */
export interface Category {
  /**
   * Stable entity identity used by relation tables and React keys.
   * 关系表及 React key 使用的稳定实体标识。
   */
  id: string;
  /**
   * Owning space ID; ancestors must remain in that same space.
   * 所属空间 ID，祖先分类必须处于同一空间。
   */
  spaceId: string;
  /**
   * Parent category ID, or null for a root; validation rejects cycles.
   * 父分类 ID，根分类为 null；验证会拒绝环。
   */
  parentId: string | null;
  /**
   * Display name; category/space names retain optional bilingual data.
   * 展示名称；分类及空间名称保留可选双语数据。
   */
  name: LocalizedText;
  /**
   * Display ordering within the owning organization context.
   * 所属组织上下文中的展示顺序。
   */
  order: number;
  /**
   * Optional original folder modification timestamp from bookmark import.
   * 书签导入保留的可选原始文件夹修改时间。
   */
  modifiedAt?: string;
  /**
   * ISO creation/import timestamp stored with this entity.
   * 随此实体保存的 ISO 创建或导入时间戳。
   */
  createdAt?: string;
}
/**
 * Canonical resource entity reused across categories/tags/collections; URL or durable
 * file reference is required by repository validation.
 * 跨分类、标签及集合复用的规范资源实体；仓库要求 URL 或持久文件引用。
 */
export interface Resource {
  /**
   * Stable entity identity used by relation tables and React keys.
   * 关系表及 React key 使用的稳定实体标识。
   */
  id: string;
  /**
   * User-visible resource title retained independently of URL identity.
   * 独立于 URL 标识保存的资源展示标题。
   */
  title: string;
  /**
   * Optional absolute HTTP/HTTPS address without credentials; normalized for duplicate
   * detection.
   * 可选且不含凭据的绝对 HTTP/HTTPS 地址，规范化后用于去重。
   */
  url?: string;
  /**
   * Durable builtin: font path or idb: file key; never persist temporary object URLs here.
   * 持久 builtin: 字体路径或 idb: 文件键，不能在此保存临时对象 URL。
   */
  fileRef?: string;
  /**
   * Plain-text resource notes; imported/custom content is not parsed as markup.
   * 纯文本资源说明；导入及自建内容不作为标记解析。
   */
  description: string;
  /**
   * Resource presentation kind describing what the entry is, independent of category and workflow status.
   * 描述资源形态的类型标识，独立于目录分类及工作流状态。
   */
  type: ResourceType;
  /**
   * Optional explicit access modes for multi-modal resources; falls back to the primary type's default mode.
   * 可选显式使用形态列表，适用于多形态资源；省略时回退至主类型默认形态。
   */
  accessModes?: ResourceAccessMode[];
  /**
   * Active/read-later/archived workflow state; not a deletion marker.
   * 使用中、稍后阅读或归档工作流状态，不表示删除。
   */
  status: ResourceStatus;
  /**
   * ISO creation/import timestamp stored with this entity.
   * 随此实体保存的 ISO 创建或导入时间戳。
   */
  createdAt: string;
  /**
   * ISO timestamp of the latest recorded metadata edit.
   * 最近一次已记录元数据编辑的 ISO 时间戳。
   */
  updatedAt: string;
  /**
   * Optional ISO timestamp recorded when the resource is opened through the view.
   * 通过视图打开资源时记录的可选 ISO 时间戳。
   */
  lastVisitedAt?: string;
  /**
   * Nonnegative recorded-open count used by visit-frequency sorting.
   * 按访问频率排序使用的非负打开计数。
   */
  visitCount: number;
  /**
   * Optional font-preview metadata supplied by built-ins or the resource editor.
   * 内置数据或资源编辑器提供的可选字体预览元数据。
   */
  font?: {
    /**
     * Font family shown in metadata; preview uses its own registered family alias.
     * 元数据中展示的字体族，预览使用独立注册的字体族别名。
     */
    family: string;
    /**
     * Font style label supplied with metadata.
     * 随元数据提供的字体样式标签。
     */
    style: string;
    /**
     * Numeric font-weight metadata; validation requires a finite number.
     * 数值字重元数据，验证要求有限数值。
     */
    weight: number;
    /**
     * File format label used in font details.
     * 字体详情使用的文件格式标签。
     */
    format: string;
    /**
     * User-provided or bundled font license description, not a license verification result.
     * 用户提供或内置的字体许可证说明，不表示许可证已核验。
     */
    license: string;
  };
}
/**
 * Global case-insensitive topic identity separate from category hierarchy.
 * 独立于分类层级且不区分大小写的全局主题标识。
 */
export interface Tag {
  /**
   * Stable entity identity used by relation tables and React keys.
   * 关系表及 React key 使用的稳定实体标识。
   */
  id: string;
  /**
   * Display name; category/space names retain optional bilingual data.
   * 展示名称；分类及空间名称保留可选双语数据。
   */
  name: string;
  /**
   * Trimmed, whitespace-collapsed lowercase identity; must match name normalization.
   * 去除首尾并合并空白的小写标识，必须与 name 规范化结果一致。
   */
  normalizedName: string;
  /**
   * ISO creation/import timestamp stored with this entity.
   * 随此实体保存的 ISO 创建或导入时间戳。
   */
  createdAt: string;
}
/**
 * User-managed named grouping with its own display order and memberships.
 * 用户维护的命名分组，具有独立展示顺序及归属关系。
 */
export interface Collection {
  /**
   * Stable entity identity used by relation tables and React keys.
   * 关系表及 React key 使用的稳定实体标识。
   */
  id: string;
  /**
   * Display name; category/space names retain optional bilingual data.
   * 展示名称；分类及空间名称保留可选双语数据。
   */
  name: string;
  /**
   * Display ordering within the owning organization context.
   * 所属组织上下文中的展示顺序。
   */
  order: number;
  /**
   * ISO creation/import timestamp stored with this entity.
   * 随此实体保存的 ISO 创建或导入时间戳。
   */
  createdAt: string;
  /**
   * ISO timestamp of the latest recorded metadata edit.
   * 最近一次已记录元数据编辑的 ISO 时间戳。
   */
  updatedAt: string;
}
/**
 * Shared favorite identity: entityType and entityId form the lookup pair for
 * tools.
 * 共享工具收藏标识：entityType 与 entityId 组成查询对。
 */
export interface FavoriteReference {
  /**
   * Identifies tool registry IDs.
   * 标识工具注册表 ID。
   */
  entityType: "tool";
  /**
   * Target identity interpreted according to entityType.
   * 根据 entityType 解释的目标标识。
   */
  entityId: string;
  /**
   * ISO creation/import timestamp stored with this entity.
   * 随此实体保存的 ISO 创建或导入时间戳。
   */
  createdAt: string;
}
/**
 * Preserved provenance for built-in/imported/custom resources; original import values are
 * not live HTML or image sources.
 * 内置、导入及自建资源的来源记录；原始导入值不作为实际 HTML 或图片源。
 */
export interface Source {
  /**
   * Stable entity identity used by relation tables and React keys.
   * 关系表及 React key 使用的稳定实体标识。
   */
  id: string;
  /**
   * Canonical resource ID referenced by this relation or provenance record.
   * 该关系或来源记录引用的规范资源 ID。
   */
  resourceId: string;
  /**
   * Provenance origin used by filters, distinct from resource type.
   * 筛选使用的来源种类，区别于资源类型。
   */
  sourceType: "builtin" | "imported" | "custom";
  /**
   * Original import filename retained for provenance, not a local access path.
   * 为溯源保留的原始导入文件名，不是本地访问路径。
   */
  sourceFile?: string;
  /**
   * Unmodified title retained from the source record.
   * 来源记录保留的原始标题。
   */
  originalTitle?: string;
  /**
   * Original imported address retained separately from normalized identity.
   * 独立于规范化标识保留的原始导入地址。
   */
  originalUrl?: string;
  /**
   * Original ordered folder-name segments, preserving import hierarchy.
   * 按顺序保存的原始文件夹名称片段，保留导入层级。
   */
  originalPath?: string[];
  /**
   * Optional original bookmark creation time converted to ISO.
   * 转换为 ISO 的可选原始书签创建时间。
   */
  originalAddedAt?: string;
  /**
   * Optional inert source icon string; never rendered or fetched as an image.
   * 可选惰性来源图标字符串，不作为图片渲染或加载。
   */
  originalIcon?: string;
}
/**
 * Version-1 metadata snapshot committed as a whole; entities and relation tables must
 * pass repository validation before persistence.
 * 整体提交的版本 1 元数据快照；实体及关系表在持久化前须通过仓库验证。
 */
export interface Library {
  /**
   * Supported library schema version; future versions require explicit migration.
   * 支持的资源库结构版本；未来版本需显式迁移。
   */
  version: 1;
  /**
   * Seed-data revision, separate from schema; Resource applies incremental upgrades
   * without replacing existing records.
   * 独立于结构版本的种子数据版本；Resource 以增量升级保留已有记录。
   */
  seedVersion: number;
  /**
   * Top-level domains containing category trees.
   * 包含分类树的顶层领域。
   */
  spaces: Space[];
  /**
   * Space-owned hierarchy nodes; parent references must be valid and acyclic.
   * 归属空间的层级节点；父引用须有效且无环。
   */
  categories: Category[];
  /**
   * Deduplicated canonical entities shared by all memberships.
   * 所有归属共用的去重规范实体。
   */
  resources: Resource[];
  /**
   * Global normalized topic labels.
   * 全局规范化主题标签。
   */
  tags: Tag[];
  /**
   * Independent user groupings retained even in scoped JSON exports.
   * 独立用户分组，在限定范围的 JSON 导出中仍保留。
   */
  collections: Collection[];
  /**
   * Resource/category memberships with category-scoped manual order.
   * 具有分类范围内手动顺序的资源分类归属。
   */
  categoryRelations: {
    /**
     * Canonical resource ID referenced by this relation or provenance record.
     * 该关系或来源记录引用的规范资源 ID。
     */
    resourceId: string;
    /**
     * Existing category identity associated with a resource.
     * 与资源关联的已存在分类标识。
     */
    categoryId: string;
    /**
     * Display ordering within the owning organization context.
     * 所属组织上下文中的展示顺序。
     */
    order: number;
  }[];
  /**
   * Unique resource/tag pairs; multiple selected tags support AND/OR matching.
   * 唯一资源标签对；多标签筛选支持 AND/OR。
   */
  tagRelations: {
    /**
     * Canonical resource ID referenced by this relation or provenance record.
     * 该关系或来源记录引用的规范资源 ID。
     */
    resourceId: string;
    /**
     * Existing normalized tag identity associated with a resource.
     * 与资源关联的已存在规范化标签标识。
     */
    tagId: string;
  }[];
  /**
   * Resource/collection memberships with stored ordering metadata.
   * 具有已存排序元数据的资源集合归属。
   */
  collectionRelations: {
    /**
     * Canonical resource ID referenced by this relation or provenance record.
     * 该关系或来源记录引用的规范资源 ID。
     */
    resourceId: string;
    /**
     * Existing collection identity associated with a resource.
     * 与资源关联的已存在集合标识。
     */
    collectionId: string;
    /**
     * Display ordering within the owning organization context.
     * 所属组织上下文中的展示顺序。
     */
    order: number;
  }[];
  /**
   * Shared tool favorite references.
   * 共享工具收藏引用。
   */
  favorites: FavoriteReference[];
  /**
   * Original provenance records, including multiple imports for one entity.
   * 原始来源记录，允许单个实体保留多次导入。
   */
  sources: Source[];
}
/**
 * Intermediate import data retaining folder paths/source timestamps; total counts all
 * anchors, invalid counts rejected URLs.
 * 保留文件夹路径和来源时间戳的中间导入数据；total 统计所有链接，invalid 统计被拒绝 URL。
 */
export interface ParsedBookmarks {
  /**
   * Folder paths preserved independently so empty directories survive import.
   * 独立保留的文件夹路径，使空目录可在导入后保留。
   */
  folders: {
    /**
     * Ordered folder-name segments from root to the containing folder.
     * 从根目录到所属文件夹的有序名称片段。
     */
    path: string[];
    /**
     * Optional original folder modification timestamp from bookmark import.
     * 书签导入保留的可选原始文件夹修改时间。
     */
    modifiedAt?: string;
    /**
     * Optional source Unix time converted to an ISO timestamp.
     * 从来源 Unix 时间转换的可选 ISO 时间戳。
     */
    addedAt?: string;
  }[];
  /**
   * Accepted bookmark records before global URL deduplication.
   * 全局 URL 去重前已接受的书签记录。
   */
  bookmarks: {
    /**
     * User-visible resource title retained independently of URL identity.
     * 独立于 URL 标识保存的资源展示标题。
     */
    title: string;
    /**
     * Optional absolute HTTP/HTTPS address without credentials; normalized for duplicate
     * detection.
     * 可选且不含凭据的绝对 HTTP/HTTPS 地址，规范化后用于去重。
     */
    url: string;
    /**
     * Ordered folder-name segments from root to the containing folder.
     * 从根目录到所属文件夹的有序名称片段。
     */
    path: string[];
    /**
     * Optional source Unix time converted to an ISO timestamp.
     * 从来源 Unix 时间转换的可选 ISO 时间戳。
     */
    addedAt?: string;
    /**
     * Optional raw source icon metadata; kept inert.
     * 可选原始来源图标元数据，保持惰性。
     */
    icon?: string;
  }[];
  /**
   * Number of rejected anchor URLs during parsing.
   * 解析时被拒绝的链接 URL 数量。
   */
  invalid: number;
  /**
   * All encountered anchor records, including invalid URLs.
   * 遇到的全部链接记录数量，包含非法 URL。
   */
  total: number;
}
