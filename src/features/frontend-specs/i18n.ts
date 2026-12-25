/**
 * @file Route-local bilingual dictionary for Frontend Specs workbench.
 *
 * 前端规范与组件库的路由级双语词典。
 */
import i18n from "../../i18n";
import { useTranslation } from "react-i18next";

export const en = {
  all: "All",
  allPlatforms: "All Scenarios",
  platformAria: "Filter by target scenario",
  searchPlaceholder: "Search term, title, alias, tag…",
  searchAria: "Search frontend specs",
  themeLabel: "Theme",
  themeBuiltinGroup: "Built-in Presets",
  themeDesignMdGroup: "Design.md Presets",
  themeCustomPrefix: "From Design.md",
  viewportDesktop: "Desktop",
  viewportTablet: "Tablet",
  viewportMobile: "Mobile",
  viewportAria: "Preview viewport width",
  scenarioSwitcherAria: "Switch real-world system scenario",
  catalogAria: "Frontend specs directory",
  emptyCatalog: "No matching frontend specs.",
  resetFilters: "Reset filters",
  pureCss: "Pure CSS",
  vanillaJs: "Vanilla JS",
  liveSandbox: "Live Sandbox",
  resetDemo: "Reset Demo",
  specsToggle: "Interaction & A11y Spec",
  specStates: "Interaction States",
  specA11y: "ARIA & Keyboard",
  specAntiPatterns: "Anti-Patterns (Don'ts)",
  codeTabsAria: "Source code tabs",
  tabHtml: "HTML",
  tabCss: "CSS",
  tabJs: "JS",
  tabVars: "CSS Vars",
  tabSpec: "Spec & A11y",
  openInspector: "Code & Spec",
  enterFullscreen: "Fullscreen preview",
  exitFullscreen: "Exit fullscreen",
  includeVars: "Include CSS vars",
  copyCode: "Copy Code",
  copyDesignMd: "Copy DESIGN.md",
  sendToDesignMd: "Send to Design.md ↗",
  copyForAi: "Copy for AI",
  copiedCode: "Code copied to clipboard",
  copiedDesignMd: "DESIGN.md spec snippet copied",
  copiedForAi: "AI prompt with tokens & spec copied",
  copyFailed: "Copy failed, please copy manually",
  customBanner: "Loaded live tokens from Design.md: {{name}}",
  clearCustomTheme: "Reset to Default Light",
  countSummary: "{{count}} specs",
  mobileMenu: "Specs",
  collapseSidebar: "Collapse sidebar",
  expandSidebar: "Expand sidebar",
};

export const zh = {
  all: "全部",
  allPlatforms: "全部场景",
  platformAria: "按适用场景筛选",
  searchPlaceholder: "搜索术语、中文名、别名、标签…",
  searchAria: "搜索前端规范与组件",
  themeLabel: "样式主题",
  themeBuiltinGroup: "内置样式预设",
  themeDesignMdGroup: "Design.md 精选预设",
  themeCustomPrefix: "当前来自 Design.md",
  viewportDesktop: "桌面",
  viewportTablet: "平板",
  viewportMobile: "移动端",
  viewportAria: "切换预览视口宽度",
  scenarioSwitcherAria: "快速切换真实系统场景",
  catalogAria: "前端规范目录",
  emptyCatalog: "未找到匹配的前端规范条目。",
  resetFilters: "重置筛选",
  pureCss: "纯 CSS",
  vanillaJs: "原生 JS",
  liveSandbox: "沙盒活体预览",
  resetDemo: "重置 Demo",
  specsToggle: "交互与无障碍规范",
  specStates: "状态规范",
  specA11y: "ARIA 与键盘导航",
  specAntiPatterns: "防坑指南（Don'ts）",
  codeTabsAria: "源码标签页",
  tabHtml: "HTML",
  tabCss: "CSS",
  tabJs: "JS",
  tabVars: "CSS 变量",
  tabSpec: "交互规范",
  openInspector: "代码与规范",
  enterFullscreen: "全屏模拟页面",
  exitFullscreen: "退出全屏",
  includeVars: "附带当前 CSS 变量",
  copyCode: "复制当前代码",
  copyDesignMd: "复制为 DESIGN.md 规范",
  sendToDesignMd: "发送到 Design.md ↗",
  copyForAi: "Copy for AI",
  copiedCode: "已复制源码到剪贴板",
  copiedDesignMd: "已复制 DESIGN.md 规范片段",
  copiedForAi: "已复制 AI 集成提示词（含当前样式变量与规范）",
  copyFailed: "复制失败，请手动选中复制",
  customBanner: "已注入来自 Design.md 的实时令牌：{{name}}",
  clearCustomTheme: "切回默认浅色",
  countSummary: "共 {{count}} 项",
  mobileMenu: "目录",
  collapseSidebar: "收起侧边栏",
  expandSidebar: "展开侧边栏",
};

i18n.addResourceBundle("en", "frontendSpecs", en);
i18n.addResourceBundle("zh-CN", "frontendSpecs", zh);

export function useFrontendSpecsTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: string, options?: Record<string, unknown>) =>
      String(
        instance.t(key, {
          ns: "frontendSpecs",
          defaultValue: key,
          ...options,
        }),
      ),
  };
}
