/**
 * @file Static command catalog contracts; localized zh fields differ from i18next zh-CN IDs.
 *
 * 静态命令目录契约；本地化 zh 字段与 i18next 的 zh-CN 标识不同。
 */
/**
 * Command-catalog bilingual text; components map zh to i18next zh-CN explicitly.
 *
 * 命令目录专用的双语文本；zh 与 i18next 的 zh-CN 由组件显式对应。
 */
export interface LocalizedText {
  /**
   * English text, also used outside the Simplified Chinese branch.
   *
   * 英文文本，也是非简体中文界面的显示分支。
   */
  en: string;
  /**
   * Simplified Chinese text.
   *
   * 简体中文文本。
   */
  zh: string;
}
/**
 * Static risk labels: safe hides notices, caution/danger select headings without
 * executing/blocking commands.
 *
 * 静态风险级别：safe 不展示提示，caution 与 danger 决定提示标题；不据此执行或阻止命令。
 */
export type CommandRisk = "safe" | "caution" | "danger";
/**
 * Platform labels for details, without OS detection.
 *
 * 命令适用平台标签，用于详情说明，不用于检测当前操作系统。
 */
export type CommandPlatform = "linux" | "macos" | "windows";
/**
 * Copyable example and bilingual description sharing the entry highlighting language.
 *
 * 示例由可复制命令和双语说明组成，共用所属条目的高亮语言。
 */
export interface CommandExample {
  /**
   * Raw command without a UI-added terminal prompt.
   *
   * 展示和复制的原始命令；不包含 UI 添加的终端提示符。
   */
  command: string;
  /**
   * Bilingual example description; current filtering excludes examples.
   *
   * 示例用途的双语说明；当前筛选不搜索示例。
   */
  description: LocalizedText;
}
/**
 * Optional functional subcategory grouping within a top-level command category.
 *
 * 顶层命令分类内部的可选功能子分类。
 */
export interface CommandSubcategory {
  /**
   * Stable subcategory ID referenced by CommandEntry.subcategory.
   *
   * 稳定的子分类 ID，由 CommandEntry.subcategory 引用。
   */
  id: string;
  /**
   * Bilingual subcategory label.
   *
   * 子分类双语名称。
   */
  name: LocalizedText;
}
/**
 * Display/search contract; category links to the category catalog by ID.
 *
 * 单条命令的展示与搜索契约；category 通过 ID 关联分类目录。
 */
export interface CommandEntry {
  /**
   * Unique command ID for React keys/details selection.
   *
   * 命令唯一标识，用于 React key 和详情选择。
   */
  id: string;
  /**
   * Category ID from commandCategories.
   *
   * 所属 commandCategories 的分类 ID。
   */
  category: string;
  /**
   * Optional functional subcategory ID within the category.
   *
   * 分类内可选的功能子分类 ID。
   */
  subcategory?: string;
  /**
   * Bilingual command title.
   *
   * 命令标题的双语文案。
   */
  name: LocalizedText;
  command: string;
  description: LocalizedText;
  /**
   * Extra search keywords.
   *
   * 额外的检索关键词。
   */
  keywords: string[];
  /**
   * Searchable tags.
   *
   * 参与搜索的标签集合。
   */
  tags: string[];
  /**
   * Operating systems displayed in details.
   *
   * 详情显示的适用操作系统。
   */
  platforms: CommandPlatform[];
  /**
   * Controls risk-notice heading/visibility.
   *
   * 控制风险提示标题与是否显示。
   */
  risk: CommandRisk;
  /**
   * Optional parameters; absent/empty arrays hide the section.
   *
   * 可选参数说明；缺省或空数组时隐藏参数区域。
   */
  parameters?: { name: string; description: LocalizedText }[];
  /**
   * Optional examples; absent/empty arrays hide the section.
   *
   * 可选示例；缺省或空数组时隐藏示例区域。
   */
  examples?: CommandExample[];
  /**
   * Optional bilingual warning; non-safe entries without it use generic text.
   *
   * 可选双语风险说明；非 safe 且缺省时使用通用提示。
   */
  warning?: LocalizedText;
}
