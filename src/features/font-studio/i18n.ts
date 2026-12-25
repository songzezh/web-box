/**
 * @file Route-local bilingual dictionary for Font Studio (/design/font-studio).
 *
 * 字体工坊路由级双语词典。
 */
import i18n from "../../i18n";
import { useTranslation } from "react-i18next";

export const en = {
  // Toolbar
  openFolder: "Open Folder",
  openFonts: "Open Files",
  exportMetadata: "Export Metadata",
  exportMetadataDiffHint:
    "Directory changes detected — click to download updated font-studio.meta.json",
  tryInTypography: "Try in Typography",
  removeFont: "Remove {{name}}",
  loadedCount: "{{count}} loaded",
  variableBadge: "VF",
  syncVerifiedBadge: "Verified {{count}} fonts",
  syncVerifyingBadge: "Verifying {{scanned}}/{{total}}…",
  syncCollectingBadge: "Scanning {{count}}…",
  syncDiffBadge: "{{count}} fonts (+{{added}} / ~{{modified}} / -{{missing}})",
  singleFilesRoot: "Selected Files",

  // Sidebar dual-tab & tree
  sidebarAria: "Font Studio sidebar",
  tabFiles: "Files",
  tabSidebarInspector: "Inspector",
  searchTreePlaceholder: "Filter files, folders, or families…",
  expandAll: "Expand all folders",
  collapseAll: "Collapse all folders",
  treeNavHint: "↑ / ↓",
  noTreeMatches: "No matching font files.",
  selectFontFromTree:
    "Select a font from the Files tree to inspect its metadata, metrics, and axes.",
  scanningCount: "Scanning {{count}} fonts…",
  verifyingProgress: "Verifying {{scanned}} / {{total}}…",
  cancelScan: "Cancel scan",
  statusAdded: "New font file",
  statusModified: "Modified since metadata export",
  statusMissing: "Missing from directory",
  statusMissingHint: "{{path}} no longer exists in this folder",
  loadingFontTitle: "Parsing font file…",
  errorPanelTitle: "Unable to load or parse font",
  errorInspectorHint:
    "Font failed to load — see details on the right or retry.",
  retryLoad: "Retry Load",
  nodeErrorTooltip: "Load failed: {{reason}}",

  // Dropzone / empty state
  dropTitle: "Drop a font folder or local font files here",
  dropSubtitle:
    "Supports .ttf, .otf, .woff, and .woff2 — open an entire font directory with instant font-studio.meta.json indexing or pick individual files",
  dropPrivacy: "100% browser-local parsing · Zero upload · Zero persistence",
  dropActionFolder: "Open Folder",
  dropAction: "Open Font Files",
  dropActiveOverlay: "Release to load font folder or files into memory",

  // Toasts
  loadedSuccess: "Loaded {{count}} font(s)",
  loadedFolderMetaInstant:
    "Instant-loaded {{count}} fonts from font-studio.meta.json; verifying in background…",
  folderVerifiedClean: "Verified {{count}} fonts — directory matches metadata",
  folderVerifiedDiff:
    "Verified {{total}} fonts (+{{added}} new, ~{{modified}} changed, -{{missing}} missing). You can export updated metadata.",
  folderScannedDone:
    "Indexed {{count}} fonts. Export font-studio.meta.json for instant loading next time.",
  folderNoFonts:
    "No supported font files (.ttf/.otf/.woff/.woff2) found in this folder.",
  exportedMetadataToast: "Downloaded font-studio.meta.json ({{count}} fonts)",
  loadedPartialError: "Failed to load {{name}}: {{reason}}",
  removedFont: "Removed {{name}} from memory",
  copiedSvgPath: "Copied SVG path d attribute",
  downloadedSvg: "Downloaded {{name}}",
  copiedTablesJson: "Copied font metadata JSON",
  copyFailed: "Copy failed. Please copy manually.",
  resetAxesDone: "Variable axes reset to defaults",

  // Left panel
  sectionMetadata: "Font Metadata",
  family: "Family",
  subfamily: "Style",
  version: "Version",
  upm: "UPM",
  glyphs: "Glyphs",
  fileSize: "Size",
  moreMetadata: "Copyright, License & Designer",
  hideMetadata: "Hide Details",
  designer: "Designer",
  manufacturer: "Foundry",
  copyright: "Copyright",
  license: "License",
  postScriptName: "PostScript",

  sectionMetrics: "Vertical Metrics (UPM)",
  ascender: "Ascender",
  capHeight: "Cap Height",
  xHeight: "x-Height",
  descender: "Descender",
  lineGap: "Line Gap",
  weightClass: "Weight Class",
  widthClass: "Width Class",

  sectionAxes: "Variable Axes",
  resetAxes: "Reset",

  sectionFeatures: "OpenType Features",
  noFeatures: "No GSUB/GPOS features detected",
  featuresHint: "Toggle OpenType features for the live preview",

  // Stage tabs & theme
  viewsAria: "Font Studio views",
  tabTester: "Live Tester",
  tabGlyphs: "Glyphs",
  tabInspector: "Inspector",
  tabTables: "Tables",
  themeLight: "Light",
  themeDark: "Dark",

  // Live Tester & Waterfall
  fontSize: "Size",
  lineHeight: "Line",
  letterSpacing: "Tracking",
  alignLeft: "Left",
  alignCenter: "Center",
  alignRight: "Right",
  presetMixed: "Mixed CJK/Latin",
  presetZh: "Chinese",
  presetEn: "Pangram",
  presetNums: "Numbers & Symbols",
  samplePlaceholder: "Type or paste any text to test this font…",
  waterfallTitle: "Size Waterfall",
  waterfallToggleShow: "Show Waterfall",
  waterfallToggleHide: "Hide Waterfall",
  defaultSampleMixed:
    "白日依山尽，黄河入海流。The quick brown fox jumps over the lazy dog 0123456789 fi fl -> != <==",
  defaultSampleZh:
    "永和九年，岁在癸丑，暮春之初，会于会稽山阴之兰亭，修禊事也。排版与字体设计注重字怀、中宫与笔画平衡。",
  defaultSampleEn:
    "Sphinx of black quartz, judge my vow. Pack my box with five dozen liquor jugs! 0123456789 fi fl ff ffi",
  defaultSampleNums:
    "0123456789 1/2 3/4 $1,234.56 €98.70 ¥4,096 #0F62FE -> => !== >= <= (a+b)*c [0..9]",

  // Glyph Map
  allBlocks: "All Unicode Blocks",
  searchGlyphsPlaceholder: "Search char, U+XXXX, or glyph name…",
  glyphCountSummary: "{{total}} glyphs · Page {{page}} / {{pages}}",
  prevPage: "Prev",
  nextPage: "Next",
  noGlyphMatches: "No glyphs match the current filter.",
  vectorUnavailableTitle: "Vector outline parsing unavailable for this format",
  vectorUnavailableDesc:
    "WOFF2 uses Brotli compression and is currently rendered via the browser native FontFace API. Use Live Tester or Try in Typography normally, or open a .ttf / .otf / .woff file to inspect glyph tables and vector paths.",

  // Vector Inspector (GlyphCanvas)
  zoomFit: "Fit",
  zoomIn: "Zoom in",
  zoomOut: "Zoom out",
  toggleGuides: "Guides",
  toggleAnchors: "Anchors",
  toggleWireframe: "Wireframe",
  copySvgPath: "Copy SVG Path",
  downloadSvg: "Download SVG",
  selectGlyphHint:
    "Select a glyph from the Glyphs tab to inspect its vector outline.",
  legendOnCurve: "On-curve",
  legendOffCurve: "Off-curve",
  metricIndex: "GID",
  metricName: "Name",
  metricUnicode: "Unicode",
  metricAdvance: "Advance",
  metricLsb: "LSB",
  metricRsb: "RSB",
  metricBbox: "BBox",
  emptyOutlineNote:
    "This glyph has no vector contours (e.g. whitespace or empty slot).",

  // Tables view
  copyJson: "Copy JSON",
  tableName: "name — Naming Table",
  tableOs2: "OS/2 — OS/2 & Windows Metrics",
  tableHead: "head — Font Header",
  tableHhea: "hhea — Horizontal Header",
  noTableData: "No parsed entries available for this table.",
};

export const zh = {
  // Toolbar
  openFolder: "打开文件夹",
  openFonts: "打开文件",
  exportMetadata: "导出元数据",
  exportMetadataDiffHint:
    "检测到目录变更 — 点击下载更新后的 font-studio.meta.json",
  tryInTypography: "在 Typography 中试用",
  removeFont: "移除 {{name}}",
  loadedCount: "已加载 {{count}} 款",
  variableBadge: "VF",
  syncVerifiedBadge: "已校验 {{count}} 字体",
  syncVerifyingBadge: "校验中 {{scanned}}/{{total}}…",
  syncCollectingBadge: "扫描中 {{count}}…",
  syncDiffBadge: "{{count}} 字体 (+{{added}} / ~{{modified}} / -{{missing}})",
  singleFilesRoot: "单文件列表",

  // Sidebar dual-tab & tree
  sidebarAria: "字体工坊侧边栏",
  tabFiles: "文件树",
  tabSidebarInspector: "属性与轴",
  searchTreePlaceholder: "搜索文件名、目录或字体家族…",
  expandAll: "全部展开",
  collapseAll: "全部折叠",
  treeNavHint: "↑ / ↓",
  noTreeMatches: "没有匹配的字体文件。",
  selectFontFromTree:
    "请在「文件树」中点击任意字体节点以查看元数据、度量与可变轴。",
  scanningCount: "正在扫描 {{count}} 个字体…",
  verifyingProgress: "后台校验 {{scanned}} / {{total}}…",
  cancelScan: "取消扫描",
  statusAdded: "目录新增字体",
  statusModified: "文件已变更",
  statusMissing: "文件已不存在",
  statusMissingHint: "{{path}} 在真实目录中已不存在",
  loadingFontTitle: "正在按需解析字体文件…",
  errorPanelTitle: "无法加载或解析该字体文件",
  errorInspectorHint: "当前字体加载失败，请查看右侧原因或点击重试。",
  retryLoad: "重试加载",
  nodeErrorTooltip: "无法解析：{{reason}}",

  // Dropzone / empty state
  dropTitle: "拖拽字体文件夹或本地字体文件到此处",
  dropSubtitle:
    "支持 .ttf / .otf / .woff / .woff2，支持打开整个字体目录（优先读取 font-studio.meta.json 秒开并后台校验）或直接多选单文件",
  dropPrivacy: "纯浏览器本地解析 · 零上传 · 零持久化",
  dropActionFolder: "打开文件夹",
  dropAction: "打开字体文件",
  dropActiveOverlay: "松开鼠标以载入字体目录或文件到内存",

  // Toasts
  loadedSuccess: "已加载 {{count}} 款本地字体",
  loadedFolderMetaInstant:
    "已从 font-studio.meta.json 秒开 {{count}} 款字体，正在后台分段校验…",
  folderVerifiedClean: "已校验 {{count}} 款字体，目录与元数据完全一致",
  folderVerifiedDiff:
    "校验完成（共 {{total}} 款：新增 {{added}} / 变更 {{modified}} / 缺失 {{missing}}），可点击「导出元数据」更新索引",
  folderScannedDone:
    "已扫描索引 {{count}} 款字体，可导出 font-studio.meta.json 放回根目录供下次秒开",
  folderNoFonts:
    "该目录中未找到支持的字体文件（.ttf / .otf / .woff / .woff2）。",
  exportedMetadataToast: "已下载 font-studio.meta.json（共 {{count}} 款字体）",
  loadedPartialError: "加载 {{name}} 失败：{{reason}}",
  removedFont: "已从内存释放 {{name}}",
  copiedSvgPath: "已复制单字 SVG Path d 属性",
  downloadedSvg: "已下载 {{name}}",
  copiedTablesJson: "已复制字体元数据 JSON 摘要",
  copyFailed: "复制失败，请手动选中复制。",
  resetAxesDone: "已将可变字体轴重置为默认值",

  // Left panel
  sectionMetadata: "基础元数据",
  family: "字体家族",
  subfamily: "样式/字重",
  version: "版本号",
  upm: "UPM",
  glyphs: "字形总数",
  fileSize: "文件大小",
  moreMetadata: "版权、开源协议与设计师",
  hideMetadata: "收起详情",
  designer: "设计师",
  manufacturer: "厂商/字库",
  copyright: "版权声明",
  license: "开源协议",
  postScriptName: "PostScript 名",

  sectionMetrics: "核心垂直度量 (UPM)",
  ascender: "Ascender",
  capHeight: "Cap Height",
  xHeight: "x-Height",
  descender: "Descender",
  lineGap: "Line Gap",
  weightClass: "字重等级",
  widthClass: "字宽等级",

  sectionAxes: "可变字体轴",
  resetAxes: "重置默认",

  sectionFeatures: "OpenType 特性",
  noFeatures: "未检测到 GSUB / GPOS 特性",
  featuresHint: "点击胶囊即时在右侧测试台开关特性",

  // Stage tabs & theme
  viewsAria: "字体工坊主视图",
  tabTester: "实时测试",
  tabGlyphs: "字形表",
  tabInspector: "矢量检视",
  tabTables: "元数据表",
  themeLight: "亮底",
  themeDark: "暗底",

  // Live Tester & Waterfall
  fontSize: "字号",
  lineHeight: "行高",
  letterSpacing: "字距",
  alignLeft: "左对齐",
  alignCenter: "居中",
  alignRight: "右对齐",
  presetMixed: "中英混排",
  presetZh: "纯中文",
  presetEn: "英文 Pangram",
  presetNums: "数字与符号",
  samplePlaceholder: "输入或粘贴任意测试文案以实时预览字体效果…",
  waterfallTitle: "字号瀑布流",
  waterfallToggleShow: "展开瀑布流",
  waterfallToggleHide: "收起瀑布流",
  defaultSampleMixed:
    "白日依山尽，黄河入海流。The quick brown fox jumps over the lazy dog 0123456789 fi fl -> != <==",
  defaultSampleZh:
    "永和九年，岁在癸丑，暮春之初，会于会稽山阴之兰亭，修禊事也。排版与字体设计注重字怀、中宫与笔画平衡。",
  defaultSampleEn:
    "Sphinx of black quartz, judge my vow. Pack my box with five dozen liquor jugs! 0123456789 fi fl ff ffi",
  defaultSampleNums:
    "0123456789 1/2 3/4 ¥4,096 $1,234.56 €98.70 #0F62FE -> => !== >= <= (a+b)*c [0..9]",

  // Glyph Map
  allBlocks: "全部 Unicode 区块",
  searchGlyphsPlaceholder: "输入字符、U+XXXX 编码或字形名搜索…",
  glyphCountSummary: "共 {{total}} 个字形 · 第 {{page}} / {{pages}} 页",
  prevPage: "上一页",
  nextPage: "下一页",
  noGlyphMatches: "当前筛选条件下没有匹配的字形。",
  vectorUnavailableTitle: "当前格式未解析底层矢量表",
  vectorUnavailableDesc:
    "WOFF2 采用 Brotli 压缩，当前已通过浏览器原生 FontFace API 加载，可正常使用「实时测试」与「在 Typography 中试用」；如需检视二进制表、字形网格与单字矢量锚点，请拖入 .ttf / .otf / .woff 字体文件。",

  // Vector Inspector (GlyphCanvas)
  zoomFit: "适应画布",
  zoomIn: "放大",
  zoomOut: "缩小",
  toggleGuides: "基准线",
  toggleAnchors: "锚点与手柄",
  toggleWireframe: "线框模式",
  copySvgPath: "复制 SVG Path",
  downloadSvg: "下载单字 SVG",
  selectGlyphHint: "请在「字形表」中点击任意字形以在此检视矢量轮廓与锚点。",
  legendOnCurve: "曲线上点 (On-curve)",
  legendOffCurve: "控制点 (Off-curve)",
  metricIndex: "GID",
  metricName: "字形名",
  metricUnicode: "Unicode",
  metricAdvance: "步进宽度",
  metricLsb: "左侧边距 (LSB)",
  metricRsb: "右侧边距 (RSB)",
  metricBbox: "边界框 (BBox)",
  emptyOutlineNote: "该字形不含矢量轮廓（如空格或空槽位）。",

  // Tables view
  copyJson: "复制 JSON 摘要",
  tableName: "name — 字体命名表",
  tableOs2: "OS/2 — 度量与字重表",
  tableHead: "head — 字体头信息表",
  tableHhea: "hhea — 水平排版度量表",
  noTableData: "当前表暂无可展示的解析字段。",
};

i18n.addResourceBundle("en", "fontStudio", en);
i18n.addResourceBundle("zh-CN", "fontStudio", zh);

export function useFontStudioTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: string, options?: Record<string, unknown>) =>
      String(
        instance.t(key, { ns: "fontStudio", defaultValue: key, ...options }),
      ),
  };
}
