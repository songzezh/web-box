# Web Box 应用设计系统

## 来源与适用范围

新增页面与组件遵循本文；颜色以 `src/index.css` 为唯一事实来源。

来自 GitBook 参考：暖中性色、单橙色强调、中性主按钮、轻量表面、间距与圆角尺度。项目新增约束：暖色暗主题、AA 文本颜色、工具密度、功能性边界、原有主题与交互兼容。采用留白优先、层级优先、语义变量优先；不得用额外容器和阴影替代被移除的横线。

## Light / Dark Primitive Tokens

| Primitive (`--palette-*`) | Light | Dark |
| --- | --- | --- |
| primary | `#1c1917` | `#e7e5e4` |
| on-primary | `#ffffff` | `#1c1917` |
| accent | `#fe551b` | `#fe551b` |
| accent-tint | `#fff6f3` | `#30221c` |
| accent-wash | `#fff8f6` | `#251e1a` |
| accent-line | `#ffddd1` | `#633a2b` |
| promo-tint | `#faf1ee` | `#302520` |
| canvas | `#ffffff` | `#141311` |
| canvas-soft | `#fafaf9` | `#1a1917` |
| surface-muted | `#efeeed` | `#252320` |
| surface-nav-pill | `#f4f3f2` | `#292724` |
| surface-chip | `#f5f5f5` | `#2c2926` |
| ink | `#1c1917` | `#e7e5e4` |
| ink-muted | `#57534d` | `#b8b3ad` |
| ink-subtle | `#79716b` | `#a39d96` |
| hairline | `#efeeed` | `#2a2825` |
| hairline-strong | `#d9d9d9` | `#44403c` |
| input-border | `#dddddb` | `#3d3935` |
| accent-foreground | `#b8380b` | `#ff986f` |
| success | `#257347` | `#86c99c` |
| warning | `#865800` | `#e4bc70` |
| danger | `#b4232d` | `#ff949b` |
| info | `#345e91` | `#9cbee7` |

## Semantic Tokens 与迁移

Primitive → `--color-*` Semantic → 组件变量（例如 `--modal-background`、`--prompt-card-surface`）。现有 `--cds-*` 是同一套系统的兼容别名，没有独立配色；新组件优先使用语义名。主题仍由 useTheme 和 index.html 首屏脚本管理，支持 Light、Dark、System 与跨标签页同步，无新增 JS 主题逻辑。

| Semantic (`--color-*`) | Primitive / 用途 |
| --- | --- |
| background | canvas |
| background-subtle | canvas-soft |
| surface | canvas |
| surface-chip | surface-chip |
| surface-muted | surface-muted |
| surface-hover | surface-nav-pill |
| surface-active | accent-tint |
| text-primary | ink |
| text-secondary | ink-muted |
| text-tertiary | ink-subtle |
| text-disabled | ink-subtle |
| primary | primary |
| on-primary | on-primary |
| accent | accent |
| accent-foreground | accent-foreground |
| accent-subtle | accent-tint |
| border | hairline |
| border-strong | hairline-strong |
| input-border | input-border |
| focus-ring | accent-foreground |
| success | success |
| warning | warning |
| danger | danger |
| info | info |

## Accent 与组件状态

`#fe551b` 是唯一品牌色；小字、链接、选中图标使用 accent-foreground（浅色 #b8380b，暗色 #ff986f），不可直接用原始橙色配白色小字。导航与 Tab 使用浅色选中背景和字重／现有 aria 状态；焦点使用可读强调色 2px outline。普通图标、分类 Tag 与标题保持中性。状态颜色仅用于实际成功、警告、错误、信息；语法高亮、图片、窗口交通灯不属于品牌装饰。

Primary 使用 primary / on-primary，Secondary 使用 surface-muted；Ghost 与 Icon 默认透明、Hover 使用 surface-hover。按钮默认 pill，导航、命令与密集列表使用 8px；输入控件使用 8px，卡片 10–12px，Modal 16px。禁用态保留原生 disabled 与透明度反馈。Destructive 使用 danger，不引入新的操作或数据结构。

Header 使用主题 Canvas；Sidebar 使用 background-subtle，无外侧装饰边框。Prompt / Skill 两模块复用同一卡片、侧栏与文档详情，卡片无阴影，图片及预览保留。Resource 保留树目录、搜索与现有筛选，无收藏机制新增。Command 保留名称／详情左右布局，CommandCode 14/16/18px 及复制按钮基线、内边距不变。快捷键保留展开交互和键帽立体结构。工具入口整卡点击及圆形 Hover reveal 保留，改用中性表面、取消投影。

## 边框与分隔策略

移除：首页分组、统计装饰线、Header 内装饰线、资源分类底线、普通资源与命令列表线、Tab 容器底线、Modal Header／Toolbar／Footer 及代码标题栏装饰线、快捷键行与展开区分隔线。标题、分组使用排版、8–32px 间距和对齐。

保留：输入控件 1px input-border；数据表格 1px border；树目录父子引导线；引用块边界；键帽边界与立体感；焦点环和链接下划线。选中侧栏的细标记仍具有交互含义。Markdown hr 明确保留为 1px border；Markdown 标题不带横线，不改写原始内容。没有全局 border:none 或隐藏 hr。

## 页面布局与视口优先级

所有模块页与工具页必须严格遵守「内容优先（Content-First / Viewport-First）」全局排版规范：

1. **核心原则（内容优先 / Viewport-First）**
   - 工具型 Web 应用的首要目标是高效率操作，**浏览器首屏视口空间必须优先让渡给核心工作区与实际内容**，最大限度减少无效留白与非必要纵向滚动。
2. **明确禁止项（Anti-Patterns）**
   - **禁止**在任何模块页或工具页正文顶部放置大字号视觉标题（如大号 `h1`、`text-2xl`/`text-3xl` 及以上字号、Hero Banner、占据显著垂直高度的模块/工具大文字）。
   - **禁止**在工作区上方常驻多行工具介绍文案、装饰性副标题或过宽的顶部 `padding`/`margin`。
3. **推荐替代方案**
   - **页面身份识别**：统一通过顶部全局导航栏激活态、紧凑面包屑（Breadcrumb）、侧边栏激活态与浏览器标签页 `<title>` 表达当前所处模块与工具，不在内容区重复堆砌视觉大标题；正文内通过 `sr-only` 语义 `<h1>` 或容器 `aria-label` 保障无障碍与文档大纲完整。
   - **工具内操作栏**：需要局部标题、视图切换、筛选或主操作时，必须合并为**单行紧凑工具栏（Compact Toolbar）**，高度严格克制（建议 `≤ 40px–48px`），字号与正文/常规标签保持协调（`14px–16px`）。
   - **说明信息收纳**：工具的使用说明、快捷键或特性介绍，统一收纳至工具栏右侧的 `?` 图标（Tooltip / Popover / 帮助弹窗）中，按需查看，不占用默认视口。

## 模态框与弹窗布局规范

所有包含多视图或复杂交互的模态框必须严格遵守「尺寸恒定（Zero Layout Shift）」约束：

1. **核心原则（尺寸恒定 / Zero Layout Shift）**
   - 凡包含 **Tab 切换、多视图切换、步骤流或复杂预览** 的模态框，打开期间外框的**宽度、高度与屏幕居中位置必须保持绝对稳定**，严禁因不同视图的内容高度差异导致弹窗忽大忽小或视觉跳动。
2. **明确禁止项（Anti-Patterns）**
   - **禁止**对多 Tab / 多视图模态框仅设置 `max-height` 而不设定明确 `height`，放任容器随内容自由伸缩。
   - **禁止**让滚动条的出现或消失引起弹窗内部元素发生水平位移。
   - **禁止**在模态框内出现外层与内容区嵌套的“双滚动条”。
3. **标准实现约束**
   - **固定外框尺寸**：桌面端与移动端分别采用明确的固定宽高比例（例如桌面端 `min(768px–860px, 90vw)` 宽、`min(720px–760px, 80vh–84vh)` 高并叠加 `dvh`；移动端 `95vw` 宽、`88vh` / `88dvh` 高）。
   - **标准 Flex 内部滚动骨架**：
     - 主容器：`display: flex; flex-direction: column; overflow: hidden;`
     - 固定区（头部标题、操作区、Tab 导航栏及可选底栏）：`flex-shrink: 0;`
     - 滚动内容区：`flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden;`，将所有视图的高度差异完全消化在内部滚动中。
   - **防微抖与防撑宽**：滚动容器统一配置 `scrollbar-gutter: stable`；内部子元素具备 `min-width: 0` / `max-width: 100%` 约束；切换 Tab 或视图时将内容区 `scrollTop` 重置为 `0`。
4. **适用边界（例外说明）**
   - 仅轻量确认弹窗（Alert / Confirm）或极简单步输入弹窗允许内容自适应高度；其余复杂交互弹窗一律执行本规范，并优先复用公共 `Modal` 的 `fixedHeight`、`subHeader` 与 `scrollResetKey` 能力。

## 留白、字体与层级

Spacing：4 / 8 / 12 / 16 / 24 / 32 / 64 / 120px；工具界面以 8–16px 控件与卡片内部间距、12–16px 页面顶部留白与网格间距、20–24px 分组为主，64/120px 仅作参考尺度，不用于工具页面与模块页顶部。不额外降低列表密度。

优先复用本地 IBM Plex Sans，保留中文系统字体回退；没有下载远程 General Sans。Geist Mono 若设备可用则优先，否则沿用系统等宽字体。页面内容区不设大号视觉标题（保留 `sr-only` 语义 `<h1>`）；单行紧凑工具栏与局部标题 14–16px，分组标题 16–20px，卡片标题 16–18px，正文 14–16px，元数据 12–13px。标题以 500 为目标，专业工具局部强调保留。主内容直接置于 Canvas；普通内容表面轻微区分；Dropdown / Popover / Modal 使用唯一浮层阴影。普通卡片不使用阴影。

## Accessibility 与维护要求

正文与强调小字对比度至少 4.5:1。不得仅依赖颜色：保留 aria-current、aria-selected、字重、图标和按钮标签。保留键盘焦点、原生 dialog 焦点／关闭行为、触摸控件尺寸及 reduced-motion 覆盖。表格／代码在自身容器滚动；不以全局隐藏 overflow 掩盖布局问题。

Do：先复用语义变量和现有组件，再调整特定布局；坚持内容优先，用单行紧凑工具栏（≤ 40–48px）与 `?` 帮助图标替代大标题介绍区；多 Tab / 多视图弹窗统一使用固定宽高 + 单一内部 Flex 滚动骨架 + `scrollbar-gutter: stable`。Don't：在模块/工具页顶部放置大号视觉标题（Hero Header / 大号 `h1`）或常驻多行介绍文案、对多 Tab 弹窗仅设 `max-height` 或嵌套双滚动条、随机分类色、发光边框、渐变 UI、大面积橙色、Card inside Card、为减少横线添加重阴影、引入新主题管理器。插画封面作为内容例外保留原有配色。

## 验证记录与限制

2026-12-03：Build、Lint、Type Check、现有 127 项测试通过。主题测试涵盖 System 更新、三态循环、存储失败、刷新前脚本与移动导航。无新增依赖、无路由或业务数据改动。

浏览器权限检查拒绝 localhost 页面访问，未进行实际截图／桌面移动端渲染检查，不能据此断言不存在视觉溢出。Wiki 当前没有独立页面实现；已统一现有 Markdown 阅读器的标题、引用、代码与 hr 规则。字体仍使用原有资源，此为避免新网络依赖的项目适配决定。

计算验证：Light 正文 7.31:1、次要文字 4.58:1、强调文字／选中背景 5.47:1；Dark 分别为 8.44:1、6.54:1、7.27:1。主按钮 Light 17.49:1、Dark 13.93:1。此为 token 组合计算，并非浏览器全页面可访问性审计。CSS 变量引用检查仅有语法高亮运行时注入的 --command-light / --command-dark 未在 CSS 中声明，属于预期。
