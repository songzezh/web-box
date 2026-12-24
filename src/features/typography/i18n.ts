/**
 * @file Route-local bilingual dictionary for Typography Lab (/design/typography).
 *
 * 字体排版实验室路由级双语词典。
 */
import i18n from "../../i18n";
import { useTranslation } from "react-i18next";

export const en = {
  presetLabel: "Preset",
  modeAria: "Type scale mode",
  modeStatic: "Static Scale",
  modeFluid: "Fluid clamp()",
  linkingBadge: "Tuning: {{name}}",
  unlinkContext: "Unlink from Design.md",
  unlinkedNotice: "Switched to standalone mode",
  writebackToSpec: "Write Back to Spec",
  writebackPresetHint: "Read-only preset: will automatically fork a copy and apply typography",
  sendToDesignMd: "Send to Design.md",
  verifyInSpecs: "Verify in Frontend Specs",
  reset: "Reset",
  resetDone: "Reset to preset defaults",
  hydratedFromDesignMd: 'Loaded typography from "{{title}}"',
  localFontBadge: "Testing local font: {{name}}",
  clearLocalFont: "Clear local font",
  hydratedFromFontStudio: 'Testing local font "{{name}}" from Font Studio',

  // Left control panel
  sectionScale: "Type Scale",
  baseSize: "Base Size",
  scaleRatio: "Scale Ratio",
  customRatio: "Custom Ratio",
  fluidSettings: "Fluid Responsive Range",
  minViewport: "Min Viewport",
  maxViewport: "Max Viewport",
  minBaseSize: "Mobile Base",
  minScaleRatio: "Mobile Ratio",
  previewViewport: "Simulated Viewport",

  sectionFonts: "Font Stacks (System & CJK)",
  headingFont: "Heading Stack",
  bodyFont: "Body Stack",
  monoFont: "Monospace Stack",
  customStack: "Custom stack…",

  sectionHeading: "Heading Tuning",
  sectionBody: "Body & Reading Tuning",
  weight: "Weight",
  lineHeight: "Line Height",
  letterSpacing: "Letter Spacing",
  paragraphSpacing: "Paragraph Gap",
  readingMeasure: "Reading Measure",
  tabularNums: "Tabular Numerals (tabular-nums)",
  tabularNumsHint: "Keep numbers aligned vertically in metrics and tables",

  // Right preview stage
  specimenAria: "Live typography specimens",
  specimenScale: "Type Scale",
  specimenEditorial: "Editorial",
  specimenUi: "UI & Dashboard",
  specimenFont: "Font Specimen",
  themeLight: "Light",
  themeDark: "Dark",
  themeSpec: "Spec",
  bodyContrast: "Body",
  mutedContrast: "Muted",
  editableSample: "Edit copy",
  resetSample: "Reset copy",
  measureGuideLabel: "Optimal Measure",

  // Export panel
  exportTabsAria: "Export formats",
  tabCssVars: "CSS Variables",
  tabFluidClamp: "Fluid clamp()",
  tabTailwind: "Tailwind",
  tabDesignMd: "DESIGN.md",
  copyCode: "Copy Code",
  copyForAi: "Copy for AI",
  copiedCode: "Copied {{format}} code",
  copiedForAi: "Copied AI integration prompt",
  copyFailed: "Copy failed. Please copy manually.",

  // Specimen sample copy
  defaultScaleHeadline: "排版即界面结构 · Typography as Architecture",
  defaultScaleBody:
    "清晰的中西文混排字阶让长文阅读与高密度后台界面都保持从容呼吸感。Clear hierarchy turns dense interfaces into calm tools.",
  defaultScaleCaption:
    "2026-12-24 · WCAG AA / AAA · 100% System CJK Font Stack",
};

export const zh = {
  presetLabel: "风格预设",
  modeAria: "字阶模式",
  modeStatic: "静态字阶 (Static)",
  modeFluid: "流式字阶 (Fluid clamp)",
  linkingBadge: "精调中：{{name}}",
  unlinkContext: "解除关联",
  unlinkedNotice: "已解除与原规范关联，切换为独立模式",
  writebackToSpec: "回写至当前规范",
  writebackPresetHint: "来源为只读预设：将自动创建副本并应用排版配置",
  sendToDesignMd: "发送到 Design.md",
  verifyInSpecs: "在组件库中验证",
  reset: "重置",
  resetDone: "已重置为当前预设默认参数",
  hydratedFromDesignMd: "已从「{{title}}」载入排版参数",
  localFontBadge: "正在试用本地字体：{{name}}",
  clearLocalFont: "清除本地字体试用",
  hydratedFromFontStudio: "已从字体工坊载入本地字体「{{name}}」",

  // Left control panel
  sectionScale: "字阶比例配置",
  baseSize: "基准字号",
  scaleRatio: "字阶比例",
  customRatio: "自定义比例",
  fluidSettings: "流式视口区间",
  minViewport: "最小视口",
  maxViewport: "最大视口",
  minBaseSize: "移动端基准",
  minScaleRatio: "移动端比例",
  previewViewport: "模拟视口宽度",

  sectionFonts: "字体栈配置（零外链系统 / CJK）",
  headingFont: "标题字体栈",
  bodyFont: "正文字体栈",
  monoFont: "等宽字体栈",
  customStack: "自定义字体栈…",

  sectionHeading: "标题微调",
  sectionBody: "正文与阅读微调",
  weight: "字重",
  lineHeight: "行高",
  letterSpacing: "字距",
  paragraphSpacing: "段落间距",
  readingMeasure: "阅读行宽",
  tabularNums: "等宽数字（tabular-nums）",
  tabularNumsHint: "数据指标卡与表格数字纵向严格对齐",

  // Right preview stage
  specimenAria: "实景排版预览",
  specimenScale: "字阶标尺",
  specimenEditorial: "长文阅读",
  specimenUi: "界面组件",
  specimenFont: "字体对照",
  themeLight: "亮底",
  themeDark: "暗底",
  themeSpec: "规范色",
  bodyContrast: "正文",
  mutedContrast: "次级",
  editableSample: "编辑示例",
  resetSample: "恢复示例",
  measureGuideLabel: "当前阅读行宽",

  // Export panel
  exportTabsAria: "导出格式",
  tabCssVars: "CSS Variables",
  tabFluidClamp: "Fluid clamp()",
  tabTailwind: "Tailwind",
  tabDesignMd: "DESIGN.md",
  copyCode: "一键复制代码",
  copyForAi: "Copy for AI",
  copiedCode: "已复制 {{format}} 代码",
  copiedForAi: "已复制 AI 集成提示词",
  copyFailed: "复制失败，请手动选中复制。",

  // Specimen sample copy
  defaultScaleHeadline: "排版即界面结构 · Typography as Architecture",
  defaultScaleBody:
    "清晰的中西文混排字阶让长文阅读与高密度后台界面都保持从容呼吸感。Clear hierarchy turns dense interfaces into calm tools.",
  defaultScaleCaption: "2026-12-24 · WCAG AA / AAA · 零外链跨平台系统字体栈",
};

i18n.addResourceBundle("en", "typography", en);
i18n.addResourceBundle("zh-CN", "typography", zh);

export function useTypographyTranslation() {
  const { i18n: instance } = useTranslation();
  const isZh = instance.resolvedLanguage === "zh-CN";
  return {
    isZh,
    t: (key: string, options?: Record<string, unknown>) =>
      String(
        instance.t(key, { ns: "typography", defaultValue: key, ...options }),
      ),
  };
}
