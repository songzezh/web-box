/**
 * @file Route-local bilingual dictionary for the Design.md Generator tool.
 *
 * Design.md 生成工具的路由级双语词典。
 */
import i18n from "../../i18n";
import { useTranslation } from "react-i18next";

export const en = {
  title: "Design.md Generator",
  subtitle: "Record, manage, and generate standardized Design.md specifications.",
  categories: "Categories",
  allCategories: "All categories",
  modes: "Modes",
  all: "All",
  "mode.record": "Record Design.md",
  "mode.recordDescription":
    "Record, import, preview, and manage existing Design.md design system documents.",
  search: "Search Design.md documents…",
  add: "Add Design.md",
  sort: "Sort",
  more: "More actions",
  updated: "Recently updated",
  az: "Title A–Z",
  created: "Newest created",
  import: "Import backup",
  export: "Export backup",
  importHelp:
    "Supports Design.md v1 JSON and legacy Prompt & Skill v2 JSON exports. Merges by ID.",
  count: "{{count}} documents",
  empty: "No matching Design.md documents.",
  emptyLibrary:
    "No Design.md documents yet. Record your first design system specification or import a Markdown file.",
  reset: "Reset filters",
  loadMore: "Load more",
  viewDetails: "View Details",
  copy: "Copy",
  copyContent: "Copy Design.md",
  copied: "Copied",
  download: "Download",
  verifyInSpecs: "Verify in Frontend Specs",
  preview: "Markdown Preview",
  raw: "Raw Markdown",
  edit: "Edit",
  createTitle: "New Design.md",
  editTitle: "Edit Design.md",
  duplicate: "Duplicate",
  delete: "Delete",
  close: "Close",
  save: "Save",
  cancel: "Cancel",
  confirmDelete: "Delete this Design.md document?",
  tags: "Tags",
  clearTags: "Clear tags",
  category: "Category",
  selectCategory: "Select a category",
  modeLabel: "Type",
  titleField: "Title",
  description: "Description",
  fileName: "File Name",
  source: "Source",
  sourceUrl: "Source URL",
  sourceUrlHint: "Original design system or reference link (optional).",
  invalidSourceUrl: "Please enter a valid HTTP or HTTPS URL.",
  openSource: "Open source",
  content: "DESIGN.md Content",
  contentPlaceholder: "Paste or import the DESIGN.md content here…",
  importMarkdown: "Import Markdown",
  useTemplate: "Insert Starter Template",
  replaceContent: "Replace the current content with the starter DESIGN.md template?",
  notes: "Notes",
  updatedAt: "Updated",
  contentView: "Content view",
  loading: "Loading…",
  error: "Operation failed. Check data and browser storage availability.",
  invalid: "Please check required fields, category, and source URL.",
  storageError:
    "Stored data could not be read. Existing storage was preserved; reload after repairing or backing it up.",
};

export const zh = {
  title: "Design.md 生成工具",
  subtitle: "记录、管理并生成规范的 Design.md 设计系统文档。",
  categories: "分类",
  allCategories: "全部分类",
  modes: "文档类型",
  all: "全部",
  "mode.record": "记录 Design.md",
  "mode.recordDescription":
    "记录、导入、预览与管理现有的 Design.md 设计系统规范文档。",
  search: "搜索 Design.md 文档…",
  add: "添加 Design.md",
  sort: "排序",
  more: "更多操作",
  updated: "最近更新",
  az: "标题排序",
  created: "最近创建",
  import: "导入备份",
  export: "导出备份",
  importHelp:
    "支持 Design.md v1 及旧版 Prompt & Skill v2 JSON 备份，按 ID 合并。",
  count: "{{count}} 篇文档",
  empty: "没有匹配的 Design.md 文档。",
  emptyLibrary:
    "暂无 Design.md 文档，记录第一份设计系统规范或直接导入 Markdown 文件。",
  reset: "重置筛选",
  loadMore: "加载更多",
  viewDetails: "查看详情",
  copy: "复制",
  copyContent: "复制 Design.md",
  copied: "已复制",
  download: "下载",
  verifyInSpecs: "在组件库中验证",
  preview: "Markdown 预览",
  raw: "Markdown 源文",
  edit: "编辑",
  createTitle: "新建 Design.md",
  editTitle: "编辑 Design.md",
  duplicate: "创建副本",
  delete: "删除",
  close: "关闭",
  save: "保存",
  cancel: "取消",
  confirmDelete: "确认删除此 Design.md 文档？",
  tags: "标签",
  clearTags: "清除标签",
  category: "分类",
  selectCategory: "请选择分类",
  modeLabel: "文档类型",
  titleField: "标题",
  description: "描述",
  fileName: "文件名",
  source: "来源",
  sourceUrl: "来源链接",
  sourceUrlHint: "原始设计系统或参考链接（选填）。",
  invalidSourceUrl: "请输入有效的 HTTP 或 HTTPS 链接。",
  openSource: "打开来源",
  content: "DESIGN.md 内容",
  contentPlaceholder: "在此粘贴或导入 DESIGN.md 内容…",
  importMarkdown: "导入 Markdown",
  useTemplate: "填充基础模板",
  replaceContent: "使用基础模板替换当前 DESIGN.md 内容？",
  notes: "备注",
  updatedAt: "更新于",
  contentView: "内容视图",
  loading: "加载中…",
  error: "操作失败，请检查数据及浏览器存储是否可用。",
  invalid: "请检查必填项、分类及来源链接。",
  storageError:
    "无法读取存储数据。原数据已保留，请备份或修复后重新加载。",
};

i18n.addResourceBundle("en", "designMd", en);
i18n.addResourceBundle("zh-CN", "designMd", zh);

export function useDesignMdTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    zh: isZh,
    label: (key: string, options?: Record<string, unknown>) =>
      String(
        instance.t(key, { ns: "designMd", defaultValue: key, ...options }),
      ),
    localized: (value: { en: string; zh: string }) =>
      isZh ? value.zh : value.en,
  };
}
