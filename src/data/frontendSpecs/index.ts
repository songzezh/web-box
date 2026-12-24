/**
 * @file Native HTML/CSS/JS Frontend Specs catalog with static Vite ?raw source imports.
 * Keeps metadata cleanly separated from real standalone snippet source files.
 *
 * 前端规范与组件库元数据目录：通过 Vite `?raw` 静态导入独立原生 HTML/CSS/JS 源码，
 * 实现元数据与可独立校验/高亮源码的彻底解耦。
 */

import zeroLayoutShiftHtml from "./snippets/zero-layout-shift/index.html?raw";
import zeroLayoutShiftCss from "./snippets/zero-layout-shift/style.css?raw";
import zeroLayoutShiftJs from "./snippets/zero-layout-shift/script.js?raw";

import stickyFooterShellHtml from "./snippets/sticky-footer-shell/index.html?raw";
import stickyFooterShellCss from "./snippets/sticky-footer-shell/style.css?raw";

import responsiveToolbarHtml from "./snippets/responsive-toolbar/index.html?raw";
import responsiveToolbarCss from "./snippets/responsive-toolbar/style.css?raw";
import responsiveToolbarJs from "./snippets/responsive-toolbar/script.js?raw";

import nativeDialogHtml from "./snippets/native-dialog/index.html?raw";
import nativeDialogCss from "./snippets/native-dialog/style.css?raw";
import nativeDialogJs from "./snippets/native-dialog/script.js?raw";

import nativePopoverHtml from "./snippets/native-popover/index.html?raw";
import nativePopoverCss from "./snippets/native-popover/style.css?raw";

import segmentedControlHtml from "./snippets/segmented-control/index.html?raw";
import segmentedControlCss from "./snippets/segmented-control/style.css?raw";
import segmentedControlJs from "./snippets/segmented-control/script.js?raw";

import toastNotificationHtml from "./snippets/toast-notification/index.html?raw";
import toastNotificationCss from "./snippets/toast-notification/style.css?raw";
import toastNotificationJs from "./snippets/toast-notification/script.js?raw";

import focusTrapHtml from "./snippets/focus-trap/index.html?raw";
import focusTrapCss from "./snippets/focus-trap/style.css?raw";
import focusTrapJs from "./snippets/focus-trap/script.js?raw";

import imeSafeShortcutHtml from "./snippets/ime-safe-shortcut/index.html?raw";
import imeSafeShortcutCss from "./snippets/ime-safe-shortcut/style.css?raw";
import imeSafeShortcutJs from "./snippets/ime-safe-shortcut/script.js?raw";

import clipboardPointerHtml from "./snippets/clipboard-and-pointer/index.html?raw";
import clipboardPointerCss from "./snippets/clipboard-and-pointer/style.css?raw";
import clipboardPointerJs from "./snippets/clipboard-and-pointer/script.js?raw";

import loginCenterModalHtml from "./snippets/login-center-modal/index.html?raw";
import loginCenterModalCss from "./snippets/login-center-modal/style.css?raw";
import loginCenterModalJs from "./snippets/login-center-modal/script.js?raw";

import loginSideDrawerHtml from "./snippets/login-side-drawer/index.html?raw";
import loginSideDrawerCss from "./snippets/login-side-drawer/style.css?raw";
import loginSideDrawerJs from "./snippets/login-side-drawer/script.js?raw";

import loginSplitScreenHtml from "./snippets/login-split-screen/index.html?raw";
import loginSplitScreenCss from "./snippets/login-split-screen/style.css?raw";
import loginSplitScreenJs from "./snippets/login-split-screen/script.js?raw";

import loginButtonExpandHtml from "./snippets/login-button-expand/index.html?raw";
import loginButtonExpandCss from "./snippets/login-button-expand/style.css?raw";
import loginButtonExpandJs from "./snippets/login-button-expand/script.js?raw";

import loginPaywallYieldHtml from "./snippets/login-paywall-yield/index.html?raw";
import loginPaywallYieldCss from "./snippets/login-paywall-yield/style.css?raw";
import loginPaywallYieldJs from "./snippets/login-paywall-yield/script.js?raw";

export type SpecCategory = "layout" | "component" | "mechanism";

export interface FrontendSpecItem {
  id: string;
  term: string;
  title: string;
  aliases?: string[];
  category: SpecCategory;
  tags: string[];
  summary: string;
  summaryEn: string;
  browserSupport?: string;
  specs: {
    states?: string[];
    accessibility?: string[];
    antiPatterns?: string[];
  };
  files: {
    html: string;
    css: string;
    js?: string;
  };
}

export const SPEC_CATEGORIES: readonly {
  id: SpecCategory;
  labelZh: string;
  labelEn: string;
}[] = [
  { id: "layout", labelZh: "布局骨架", labelEn: "Layout" },
  { id: "component", labelZh: "UI 组件", labelEn: "UI Components" },
  { id: "mechanism", labelZh: "工程机制", labelEn: "Mechanisms" },
];

export const FRONTEND_SPECS: readonly FrontendSpecItem[] = [
  {
    id: "zero-layout-shift",
    term: "Zero Layout Shift",
    title: "零抖动滚动容器",
    aliases: ["scrollbar-gutter", "防抖动", "布局稳定", "CLS"],
    category: "layout",
    tags: ["零抖动", "纯原生", "CSS"],
    summary:
      "对比演示 scrollbar-gutter: stable 预留滚动槽与 ::after 固定字重占位，消除切换内容时的水平微抖。",
    summaryEn:
      "Demonstrates scrollbar-gutter: stable and pseudo-element bold width reservation to eliminate horizontal layout shift.",
    browserSupport: "Baseline 2024+",
    specs: {
      states: [
        "Default / Active：Tab 激活态与非激活态通过 ::after 隐藏副本保持完全一致的宽度。",
        "Focus-Visible：键盘聚焦时使用 2px outline-offset 避免挤压边框尺寸。",
        "Scroll Transition：短内容切换长内容时复位 scrollTop = 0，右侧滚动槽零位移。",
      ],
      accessibility: [
        '使用 role="tablist" 与 role="tab" 语义，并通过 aria-selected 标识当前激活项。',
        '滚动容器附加 tabindex="0"，允许纯键盘用户聚焦并上下滚动浏览。',
      ],
      antiPatterns: [
        "禁止仅在激活态增大 font-weight 或 border-width 而不预留占位宽度。",
        "禁止使用 overflow-y: scroll 强行在非溢出页面显示空灰滚动条，应优先使用 scrollbar-gutter: stable。",
      ],
    },
    files: {
      html: zeroLayoutShiftHtml,
      css: zeroLayoutShiftCss,
      js: zeroLayoutShiftJs,
    },
  },
  {
    id: "sticky-footer-shell",
    term: "Sticky Footer & Dual-Scroll Shell",
    title: "全局 Sticky Footer 与双栏独立滚动骨架",
    aliases: ["App Shell", "吸底页脚", "双栏布局", "Flex", "Grid"],
    category: "layout",
    tags: ["纯 CSS", "吸底页脚", "零抖动"],
    summary:
      "纯 CSS Flex/Grid 应用壳：内容不足时 Footer 稳固吸底，超出时侧栏与主工作区各自独立滚动。",
    summaryEn:
      "Pure CSS Flex/Grid app shell with bottom-pinned footer on short pages and independent dual-pane scrolling on overflow.",
    browserSupport: "Baseline 2020+",
    specs: {
      states: [
        "Short Content：外层列式 Flex 保证 Footer 紧贴底部，不悬浮在视口中间。",
        "Overflow Content：中间主体区声明 flex: 1; min-height: 0，双栏各自内部滚动，不触发双重滚动条。",
      ],
      accessibility: [
        "采用语义化 <header>、<aside>、<main>、<footer> 地标元素，便于屏幕阅读器快速跳转。",
        "为 <aside> 提供 aria-label 区分导航地标。",
      ],
      antiPatterns: [
        "禁止对 Flex/Grid 中间滚动容器遗漏 min-height: 0，否则子项会撑破外框导致全局与局部双滚动条。",
        "禁止使用 position: fixed 硬钉 Footer 遮挡正文底部内容。",
      ],
    },
    files: {
      html: stickyFooterShellHtml,
      css: stickyFooterShellCss,
    },
  },
  {
    id: "responsive-toolbar",
    term: "Responsive Overflow Toolbar",
    title: "单行紧凑工具栏与动态溢出收纳",
    aliases: ["Toolbar", "ResizeObserver", "溢出菜单", "More"],
    category: "layout",
    tags: ["原生 JS", "ResizeObserver", "响应式"],
    summary:
      "结合 ResizeObserver 实时监听可用宽度，单行展示高频操作并自动将溢出按钮收入 More 菜单。",
    summaryEn:
      "Single-row compact toolbar using ResizeObserver to automatically collapse overflowing actions into a More menu.",
    browserSupport: "Baseline 2020+",
    specs: {
      states: [
        "Default / Overflow：宽度充裕时隐藏 More 触发器；宽度不足时逐个收纳低优先级操作，始终保留主操作。",
        "Hover / Open：使用原生 <details> 控制溢出菜单展开与收起，无第三方浮层依赖。",
      ],
      accessibility: [
        '外层声明 role="toolbar" 与 aria-label，收纳菜单项使用 role="menuitem"。',
        "触发按钮全部使用原生 <button type='button'>，确保键盘 Enter/Space 可触发。",
      ],
      antiPatterns: [
        "禁止在单行工具栏中允许按钮随意换行撑高顶部区域，侵占首屏工作区高度。",
        "禁止依赖 window.resize 代替 ResizeObserver 监听局部侧栏折叠导致的容器宽度变化。",
      ],
    },
    files: {
      html: responsiveToolbarHtml,
      css: responsiveToolbarCss,
      js: responsiveToolbarJs,
    },
  },
  {
    id: "native-dialog",
    term: "Native Dialog Modal",
    title: "原生模态框与固定外框滚动",
    aliases: ["Dialog", "Modal", "弹窗", "模态框", "Top Layer"],
    category: "component",
    tags: ["原生 API", "A11y", "零抖动"],
    summary:
      "基于原生 <dialog> showModal()，锁定显式外框尺寸 + 内部 Flex 滚动 + Esc 关闭与触发源焦点恢复。",
    summaryEn:
      "Native <dialog> modal with locked outer geometry, internal Flex scrolling, ::backdrop, Esc dismiss, and focus restoration.",
    browserSupport: "Baseline 2022+",
    specs: {
      states: [
        "Open / Closed：通过 showModal() 进入浏览器 Top Layer，自带 ::backdrop 遮罩且阻断背景交互。",
        "Tab Switch：外框声明明确 width/height，切换短/长标签页时外框 0px 跳动，内部滚动区重置 scrollTop = 0。",
      ],
      accessibility: [
        "通过 aria-labelledby 关联弹窗标题，原生支持 Esc 关闭并触发 close 事件。",
        "记录打开前的 document.activeElement，关闭后将键盘焦点精准归还触发按钮。",
      ],
      antiPatterns: [
        "禁止在多标签/多视图弹窗上仅写 max-height 而不固定 height，导致切换标签时弹窗忽大忽小。",
        "禁止用 div + z-index: 9999 手写模态层，容易被祖先 overflow/transform 裁切或丢失焦点拦截。",
      ],
    },
    files: {
      html: nativeDialogHtml,
      css: nativeDialogCss,
      js: nativeDialogJs,
    },
  },
  {
    id: "native-popover",
    term: "Native Popover API",
    title: "原生浮层与气泡（Popover API）",
    aliases: ["Popover", "气泡", "浮层", "Light Dismiss"],
    category: "component",
    tags: ["纯 CSS", "原生 API", "零 JS"],
    summary:
      "零 JavaScript 实现顶层渲染（Top Layer）、点击外部自动关闭（Light Dismiss）与 Esc 关闭的原生气泡。",
    summaryEn:
      "Zero-JS native Popover API featuring Top Layer rendering, Light Dismiss on outside click, and auto/manual modes.",
    browserSupport: "Baseline 2024+",
    specs: {
      states: [
        'popover="auto"：自动互斥关闭其他 auto 浮层，点击外部或按 Esc 立即关闭。',
        'popover="manual"：需显式点击关闭按钮，适合持久提示或工具状态浮层。',
      ],
      accessibility: [
        "popovertarget 与 popovertargetaction 自动建立触发按钮与浮层的无障碍关联与展开状态。",
        "处于 Top Layer 顶层，不会被任何父级 overflow: hidden 或 z-index 裁切。",
      ],
      antiPatterns: [
        "禁止用 Popover 替代需要阻断背景操作的强确认模态框（此类场景应使用 <dialog>.showModal()）。",
        "禁止在不需要 JS 的简单提示浮层中手动绑定全局 document click 监听器。",
      ],
    },
    files: {
      html: nativePopoverHtml,
      css: nativePopoverCss,
    },
  },
  {
    id: "segmented-control",
    term: "Segmented Control",
    title: "分段控制器与键盘方向键导航",
    aliases: ["RadioGroup", "分段切换", "选项卡", "Slider"],
    category: "component",
    tags: ["原生 JS", "A11y", "零抖动"],
    summary:
      "遵循 WAI-ARIA radiogroup 规范，支持左右方向键 / Home / End 切换与平滑滑块指示器，切换零宽度抖动。",
    summaryEn:
      "WAI-ARIA radiogroup segmented control with roving tabindex, arrow-key navigation, and jitter-free sliding indicator.",
    browserSupport: "Baseline 2020+",
    specs: {
      states: [
        "Selected / Unselected：单选态由滑块背景 + 主色文字标识，::after 预留加粗宽度确保 0px 横向抖动。",
        "Keyboard Focus：仅当前激活项 tabindex=0，其余项 tabindex=-1（Roving TabIndex）。",
      ],
      accessibility: [
        '容器使用 role="radiogroup"，子项使用 role="radio" 与 aria-checked。',
        "支持 ArrowLeft / ArrowRight / ArrowUp / ArrowDown / Home / End 切换并同步移动焦点。",
      ],
      antiPatterns: [
        "禁止将所有选项同时设为 tabindex=0，导致键盘用户按 Tab 逐个遍历整组选项。",
        "禁止仅靠背景色变化表达选中态而遗漏 aria-checked 语义。",
      ],
    },
    files: {
      html: segmentedControlHtml,
      css: segmentedControlCss,
      js: segmentedControlJs,
    },
  },
  {
    id: "toast-notification",
    term: "Toast Notification Queue",
    title: "轻量 Toast 通知队列",
    aliases: ["Toast", "Snackbar", "提示", "aria-live"],
    category: "component",
    tags: ["原生 JS", "A11y", "队列管理"],
    summary:
      "基于 aria-live=\"polite\" 的非阻塞通知队列：限制最大可见条数、自动消失与鼠标悬停暂停计时。",
    summaryEn:
      "Accessible aria-live toast queue with bounded stack depth, auto-dismiss timers, and pause-on-hover protection.",
    browserSupport: "Baseline 2020+",
    specs: {
      states: [
        "Info / Danger：通过左侧语义色条与 role（status / alert）区分普通反馈与错误警告。",
        "Hover Pause：鼠标移入通知时精确扣除已消耗时间并暂停倒计时，移出后继续剩余时长。",
      ],
      accessibility: [
        '容器声明 aria-live="polite"，普通通知使用 role="status"，错误通知使用 role="alert"。',
        "每条通知提供带 aria-label 的显式手动关闭按钮，不强迫用户等待自动消失。",
      ],
      antiPatterns: [
        "禁止无上限堆叠 Toast 导致通知铺满整个视口遮挡核心操作区。",
        "禁止在 1 秒内闪退重要错误提示或不允许悬停阅读。",
      ],
    },
    files: {
      html: toastNotificationHtml,
      css: toastNotificationCss,
      js: toastNotificationJs,
    },
  },
  {
    id: "login-center-modal",
    term: "Centered Modal Login",
    title: "登录界面 · 居中弹窗",
    aliases: ["登录", "Login", "Auth", "居中弹窗", "模态登录"],
    category: "component",
    tags: ["登录模式", "原生 Dialog", "A11y"],
    summary:
      "基于原生 <dialog> 的居中模态登录：聚焦核心认证任务，支持密码显隐、Esc/遮罩关闭与焦点恢复。",
    summaryEn:
      "Native <dialog> centered modal login focusing user attention with password reveal, Esc/backdrop dismiss, and focus return.",
    browserSupport: "Baseline 2022+",
    specs: {
      states: [
        "Open / Backdrop：背景加微模糊遮罩弱化干扰，强聚焦登录表单。",
        "Password Toggle / Submit：支持明文切换与表单原生校验，提交后关闭并反馈状态。",
      ],
      accessibility: [
        "使用原生 <dialog>.showModal() 与 aria-labelledby，自动管理顶层渲染与 Esc 退出。",
        "输入框配置 autocomplete='username' 与 'current-password' 配合浏览器密码管理器。",
      ],
      antiPatterns: [
        "禁止在未提供明确关闭入口或 Esc 退出的情况下强行弹窗阻断浏览型首页。",
        "禁止禁用密码输入框的粘贴事件，影响密码管理器自动填充。",
      ],
    },
    files: {
      html: loginCenterModalHtml,
      css: loginCenterModalCss,
      js: loginCenterModalJs,
    },
  },
  {
    id: "login-side-drawer",
    term: "Side Drawer Login",
    title: "登录界面 · 侧边抽屉",
    aliases: ["登录", "Login", "Auth", "侧边抽屉", "Slide-over"],
    category: "component",
    tags: ["登录模式", "抽屉", "保留上下文"],
    summary:
      "右侧滑出抽屉式登录：保留左侧主页面阅读/操作上下文，支持账密与 OAuth 快捷入口及 Esc 关闭。",
    summaryEn:
      "Right slide-over drawer login preserving background page context with smooth slide transition, OAuth buttons, and Esc close.",
    browserSupport: "Baseline 2020+",
    specs: {
      states: [
        "Slide In / Out：使用 transform: translateX GPU 合成动画，避免触发重排。",
        "Context Preserved：半透明遮罩下仍可感知当前页面进度，登录后无缝继续操作。",
      ],
      accessibility: [
        '抽屉声明 role="dialog"、aria-modal="true" 与 aria-labelledby，关闭后焦点归还触发按钮。',
        "支持点击遮罩与按 Escape 键立即收起。",
      ],
      antiPatterns: [
        "禁止使用 left/right 定位动画替代 transform 导致滑动掉帧。",
        "禁止在移动端仍固定 400px+ 宽度导致抽屉超出视口（应使用 min(330px, 90%)）。",
      ],
    },
    files: {
      html: loginSideDrawerHtml,
      css: loginSideDrawerCss,
      js: loginSideDrawerJs,
    },
  },
  {
    id: "login-split-screen",
    term: "Split-Screen Login",
    title: "登录界面 · 整页分屏",
    aliases: ["登录", "Login", "Auth", "整页分屏", "左右分栏"],
    category: "component",
    tags: ["登录模式", "分屏布局", "响应式"],
    summary:
      "经典左右分屏独立登录页：左侧承载品牌主张与核心卖点，右侧专注纯净登录表单，窄屏自动折叠为单列。",
    summaryEn:
      "Full-page two-column split-screen login pairing a brand value panel with a focused sign-in form, collapsing cleanly on narrow viewports.",
    browserSupport: "Baseline 2020+",
    specs: {
      states: [
        "Desktop Split / Mobile Stack：宽屏采用 CSS Grid 双列，窄屏（≤560px）自动单列并隐藏次要卖点列表。",
        "Brand Contrast：左侧品牌区消费 --color-primary 呈现品牌识别，右侧保持纯净表单对比度。",
      ],
      accessibility: [
        "合理使用 h1/h2 标题层级与关联 <label>，保证屏幕阅读器按品牌 → 表单顺序朗读。",
        "状态提示使用 role='status' 实时播报登录结果。",
      ],
      antiPatterns: [
        "禁止在移动端仍保留占满整屏的品牌大图，导致用户必须大幅下滑才能看到登录框。",
        "禁止在表单区堆砌过多营销文案干扰主操作按钮。",
      ],
    },
    files: {
      html: loginSplitScreenHtml,
      css: loginSplitScreenCss,
      js: loginSplitScreenJs,
    },
  },
  {
    id: "login-button-expand",
    term: "Button-Expand Login",
    title: "登录界面 · 按钮展开",
    aliases: ["登录", "Login", "Auth", "按钮展开", "下拉登录", "Popover"],
    category: "component",
    tags: ["登录模式", "轻量浮层", "低打扰"],
    summary:
      "点击顶栏登录按钮就地展开紧凑登录浮层：零页面跳转、不遮挡主画布，点击外部或 Esc 自动收起。",
    summaryEn:
      "Compact inline popover login expanding directly from the header Sign-In button with click-outside and Esc dismiss.",
    browserSupport: "Baseline 2020+",
    specs: {
      states: [
        "Collapsed / Expanded：锚定在触发按钮右下方展开，不挤压导航栏高度（0px 布局抖动）。",
        "Light Dismiss：点击浮层外部或按 Escape 键自动收起并归还按钮焦点。",
      ],
      accessibility: [
        "触发按钮通过 aria-expanded 与 aria-controls 显式绑定展开浮层状态。",
        "浮层内输入框均提供可访问标签（aria-label）。",
      ],
      antiPatterns: [
        "禁止在窄屏下让锚定浮层固定宽 360px 溢出左边界（应使用 min(272px, 84vw)）。",
        "禁止在轻量展开浮层中塞入多步骤注册/找回密码等重型流程。",
      ],
    },
    files: {
      html: loginButtonExpandHtml,
      css: loginButtonExpandCss,
      js: loginButtonExpandJs,
    },
  },
  {
    id: "login-paywall-yield",
    term: "Content-Gate Yield Login",
    title: "登录界面 · 卡墙让位",
    aliases: ["登录", "Login", "Auth", "卡墙让位", "内容墙", "Paywall"],
    category: "component",
    tags: ["登录模式", "内容引导", "渐进解锁"],
    summary:
      "先展示部分可读内容建立价值预期，后续正文渐隐虚化让位于嵌入式登录卡片，验证后原地无缝解锁全文。",
    summaryEn:
      "Progressive content-wall login: previews opening content while fading/blurring gated copy beneath an inline sign-in card that unlocks in place.",
    browserSupport: "Baseline 2020+",
    specs: {
      states: [
        "Locked (Yield) / Unlocked：锁定态通过线性渐变遮罩 + 轻微 blur 让位给登录卡片；提交后原地移除遮罩无缝展示正文。",
        "Relock Demo：提供重新锁定按钮便于反复验证卡墙退让与解锁过渡效果。",
      ],
      accessibility: [
        '锁定态对被遮挡正文设置 aria-hidden="true" 与 pointer-events: none，避免键盘 Tab 落入模糊不可见区域。',
        "解锁后同步恢复 aria-hidden='false' 与正常文本选择能力。",
      ],
      antiPatterns: [
        "禁止在首屏未展示任何可读价值内容就直接全屏卡墙拦截，导致极高跳出率。",
        "禁止仅靠前端 CSS 模糊隐藏真实涉密或付费数据（生产环境须由服务端按鉴权下发完整内容）。",
      ],
    },
    files: {
      html: loginPaywallYieldHtml,
      css: loginPaywallYieldCss,
      js: loginPaywallYieldJs,
    },
  },
  {
    id: "focus-trap",
    term: "Focus Trap & Restoration",
    title: "焦点锁定与触发源恢复",
    aliases: ["焦点循环", "键盘陷阱", "Tab", "A11y"],
    category: "mechanism",
    tags: ["原生 JS", "A11y", "键盘导航"],
    summary:
      "纯 JS 拦截容器内 Tab / Shift+Tab 实现首尾焦点循环，并在按 Esc 或退出时精准恢复进入前的触发源焦点。",
    summaryEn:
      "Vanilla JS focus trap cycling Tab/Shift+Tab inside a region with Escape exit and automatic trigger focus restoration.",
    browserSupport: "Baseline 2020+",
    specs: {
      states: [
        "Active Trap：进入时记录 document.activeElement 并自动聚焦容器内首个可交互元素。",
        "Loop Boundary：在末项按 Tab 回到首项；在首项按 Shift+Tab 跳回末项。",
      ],
      accessibility: [
        "始终提供 Escape 键无障碍退出路径，绝不制造无法逃离的键盘死循环。",
        "动态查询当前可见可聚焦元素，自动跳过 disabled 与 hidden 节点。",
      ],
      antiPatterns: [
        "禁止缓存一次焦点列表后长期不更新，导致容器内动态禁用/新增按钮后 Tab 顺序错乱。",
        "禁止关闭浮层后将焦点丢弃到 <body>，迫使键盘用户从页面顶部重新 Tab。",
      ],
    },
    files: {
      html: focusTrapHtml,
      css: focusTrapCss,
      js: focusTrapJs,
    },
  },
  {
    id: "ime-safe-shortcut",
    term: "IME isComposing Guard",
    title: "输入法安全快捷键保护",
    aliases: ["IME", "中文输入法", "compositionstart", "Enter", "快捷键"],
    category: "mechanism",
    tags: ["原生 JS", "中文体验", "快捷键"],
    summary:
      "同时结合 event.isComposing、compositionstart/end 与 keyCode === 229 防护，避免中文拼写按 Enter/Esc 误触快捷键。",
    summaryEn:
      "Guards Enter/Escape shortcuts against CJK IME composition using event.isComposing, composition events, and keyCode 229.",
    browserSupport: "Baseline 2020+",
    specs: {
      states: [
        "Composing：输入法候选词激活期间拦截 Enter 提交与 Esc 清空，仅交由系统输入法处理。",
        "Idle：确认上屏结束后恢复正常快捷键响应。",
      ],
      accessibility: [
        '事件日志区采用 aria-live="polite" 实时反馈拦截与提交状态。',
        "同时兼容 Chromium、Firefox 与 Safari 在 compositionend 与 keydown 触发顺序上的差异。",
      ],
      antiPatterns: [
        "禁止仅监听 keydown === 'Enter' 就直接提交表单或发送消息，这会在中文/日文输入法选词时频繁误发半截拼音。",
        "禁止只检查单一 event.isComposing 而忽略 Safari 旧版中 keyCode === 229 的边界情况。",
      ],
    },
    files: {
      html: imeSafeShortcutHtml,
      css: imeSafeShortcutCss,
      js: imeSafeShortcutJs,
    },
  },
  {
    id: "clipboard-and-pointer",
    term: "Safe Clipboard & Pointer Capture",
    title: "剪贴板安全复制与 Pointer 拖拽",
    aliases: ["Clipboard", "PointerCapture", "拖拽", "复制降级"],
    category: "mechanism",
    tags: ["原生 JS", "Pointer API", "降级兜底"],
    summary:
      "演示 navigator.clipboard + textarea execCommand 降级复制，以及 setPointerCapture 实现跨鼠标/触控 60fps 拖拽。",
    summaryEn:
      "Safe clipboard copy with execCommand fallback plus setPointerCapture for unified mouse/touch dragging without lost pointers.",
    browserSupport: "Baseline 2020+",
    specs: {
      states: [
        "Copy Fallback：优先在安全上下文使用 Clipboard API，权限受限或非 HTTPS 时自动无缝回退。",
        "Pointer Drag：pointerdown 捕获 pointerId，即便指针快速移出滑块外仍保持流畅拖拽，pointerup/cancel 释放捕获。",
      ],
      accessibility: [
        "拖拽目标设置 touch-action: none 防止移动端滚动冲突，并同步更新 aria-valuenow。",
        "复制状态通过 role='status' 及时向辅助技术播报结果。",
      ],
      antiPatterns: [
        "禁止分别手写 mousemove + touchmove 两套拖拽监听，应统一使用 Pointer Events + setPointerCapture。",
        "禁止假设 navigator.clipboard 在 iframe 或非 HTTPS 预览环境中一定可用而不做异常捕获与降级。",
      ],
    },
    files: {
      html: clipboardPointerHtml,
      css: clipboardPointerCss,
      js: clipboardPointerJs,
    },
  },
];
