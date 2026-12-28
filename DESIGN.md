# DESIGN.md

## 1. Visual Theme & Atmosphere

- **视觉基调**：融合传统铸造工艺的清廉与金属锐利感。采用 **纯白 `#ffffff`** 背景与 **纯黑 `#000000`** 文字的高对比基调，辅以 **能作金 `#b48c0f`** 作为唯一品牌强调色。全站推行 **去框线（Borderless）** 与 **克制的小圆角阶梯（`2px` / `4px` / `6px` / `8px`）**，原则上不使用常规边框与分割线，改为通过 **背景色块阶梯（Tonal Surface）**、**留白间隔（Spacing / Gap）** 与 **按需克制阴影阶梯（Elevation Tokens）** 建立清晰的空间层次；全宽结构骨架（Header、Footer、贴边侧边栏外缘、通栏区块）保持 `0px` 直角以维持建筑感。
- **双字体秩序（Noto 字族统一）**：全站统一使用 **Noto 字族**（西文 Noto 前置 + CJK Noto 承接），标题与装饰性文字采用 **Noto 衬线（`Noto Serif` + `Noto Serif SC`）**，正文与工具 UI 控件采用 **Noto 无衬线（`Noto Sans` + `Noto Sans SC`）**，代码与指标采用 **`Noto Sans Mono`**。
- **中英文混排字距收敛**：超宽字距（`0.2em–0.35em`）**仅限纯中文/日文展示性大标题**按需使用；常规标题、品牌词（如 `Web Box`）、英文工具名、顶部导航、按钮、徽章及正文统一收敛至 `normal`～`0.08em`，杜绝英文字母被“拆散”。
- **密度与节奏（场景分级）**：
  - **展示与阅读场景**（模块首页、空状态、帮助文档、预览卡片）：延续 NOUSAKU 充裕留白与编辑感，正文 `14px / line-height 2.0`，常规编辑型标题字距 `0.08em`（移动端 `0.05em`），纯 CJK 展示性大标题可按需放宽至 `0.2em–0.35em`。
  - **工具工作台场景**（各功能工具页）：**优先遵循 `web-toolbox` 内容优先（Viewport-First）原则**，采用单行紧凑工具栏（高度 `≤ 44px`）与高信息密度双栏工作区，不堆砌装饰性留白。

---

## 2. Color Palette & Roles

### 2.1 Light Mode（基准亮色主题 — NOUSAKU）

#### Brand（品牌核心色）

以「纯白 + 纯黑 + 金属金」三色为绝对主轴，克制锐利：

- **Nousaku Gold** (`#b48c0f`)：唯一品牌强调色（锡与黄铜的金属光泽）。仅用于主 CTA 按钮、链接文字、当前激活导航指示与焦点边框，**禁止作为大面积装饰底色**。
- **Pure Black** (`#000000`)：主文字色、深色 CTA 背景、导航 Pill 按钮、核心边框与 Footer 底色。

#### Neutral（中性色与表面层级）

- **Background** (`#ffffff`)：Level 0 主页面与工作区纯白背景。
- **Section Gray** (`#f0f0f0`)：Level 1 次级区块、侧边栏、工具栏、静态卡片与输入框填充底色。
- **Light Gray** (`#e6e6e6`)：Level 2 嵌套子卡、悬停态与次级强调底色（`--color-border` 仅作为兼容变量与极少数例外保留）。
- **Badge Gray** (`#888888`)：常规徽章背景与弱化辅助文字。
- **NS Blue Gray** (`#c2d5db`)：淡青灰标签/特殊徽章底色（配 `#000000` 文字）。

#### Semantic Status（低饱和功能语义色 — 工具场景专用）

用于 JSON 校验、Diff 差异对比、异常警告等工具功能反馈，保持克制的金属/矿物低饱和色调：
- **Success**：文字 `#2e6b4e` / 浅底 `#eef5f1`
- **Error**：文字 `#a63a33` / 浅底 `#faf0ef`
- **Warning**：文字 `#8f650b` / 浅底 `#f9f5e8`

### 2.2 Dark Mode（系统个性化保留 — 暗黑模式适配）

`web-toolbox` 支持全局亮/暗黑模式切换。暗黑模式延续高对比漆黑与提亮金属金：

- **Dark Canvas** (`#0d0d0d`)：Level 0 暗色主背景（漆黑铸铁感）
- **Dark Surface** (`#171717` / `#222222`)：Level 1 / Level 2 侧边栏、卡片、输入框与悬浮分层底色
- **Dark Subtle Edge** (`rgba(255, 255, 255, 0.06–0.08)`)：仅内嵌于暗黑模式 `--shadow-floating` / `--shadow-modal` 阴影中，防止浮层与暗底融边
- **Dark Text Primary** (`#f5f5f5`)：高对比主文字
- **Dark Text Muted** (`#999999`)：辅助说明与次级标签
- **Dark Accent Gold** (`#d4a820`)：提亮后的 Nousaku Gold，确保暗底 WCAG 对比度达标
- **Dark Semantic**：Success `#5ca682`（底 `rgba(92,166,130,0.14)`）| Error `#d96b64`（底 `rgba(217,107,100,0.14)`）| Warning `#d4a820`（底 `rgba(212,168,32,0.14)`）

---

## 3. Typography Rules

### 3.1 字体栈（Noto 字族 — 西文前置 + CJK 承接）

将西文 Noto 置于 CJK Noto 之前，确保英文字母与数字走紧凑标准的西文比例字形，中/日文无缝回退至对应 Noto CJK（遵循离线优先原则，无外部阻塞字体请求，系统原生明朝/无衬线自然兜底）：

- **标题与装饰字体（Noto 衬线）**：`"Noto Serif", "Noto Serif SC", "Noto Serif JP"`，回退至操作系统原生明朝/宋体。
- **正文与界面字体（Noto 无衬线）**：`"Noto Sans", "Noto Sans SC", "Noto Sans JP"`，回退至操作系统默认无衬线体。
- **等宽字体（Noto 等宽）**：`"Noto Sans Mono"` + 系统等宽字体栈，并配合 `font-variant-numeric: tabular-nums` 防止数字跳动。

```css
/* 标题与装饰文本（Noto 衬线） */
--font-serif: "Noto Serif", "Noto Serif SC", "Noto Serif JP", "Songti SC", "Hiragino Mincho ProN", serif;

/* 正文与 UI 控件（Noto 无衬线） */
--font-sans: "Noto Sans", "Noto Sans SC", "Noto Sans JP", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;

/* 代码、色值与数据指标（Noto 等宽） */
--font-mono: "Noto Sans Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
```

### 3.2 字号、字重、行高与字距层级

| Role | Font | Size | Weight | Line Height | Letter Spacing | 用途与备注 |
| --- | --- | --- | --- | --- | --- | --- |
| Pure CJK Hero Display | Noto 衬线 | 30px | 500 | 1.15 | `0.2em–0.35em` | **仅限纯中文/日文**展示性大标题，**工具工作台禁止使用大号标题** |
| H1 / H2 Section | Noto 衬线 | 20px | 200 / 300 | 1.2 | `0.08em`（移动端 `0.05em`） | 模块展示页、帮助中心与分区标题（中英文混排安全） |
| H3 / Modal / Brand | Noto 衬线 | 15–18px | 200 | 1.3–1.5 | `normal`～`0.04em` | 品牌词（`Web Box`）、弹窗标题、卡片标题、英文工具名 |
| Body Gothic | Noto 无衬线 | 14px | 200 | 2.0（工具区紧凑 1.6） | `normal` | 全局常规正文与 UI 文本 |
| Nav / Link / Button | Noto 无衬线 | 13px | 200 | 1.5–2.0 | `normal` | 顶部导航、下拉菜单与操作按钮 |
| Caption / Date | Noto 无衬线 | 11–12px | 200 | 1.5–1.75 | `normal`～`0.04em` | 辅助说明、日期、状态条 |
| Badge / Input / Code | Noto 无衬线 / 等宽 | 11–14px | 400 | 1.5 | `normal` | 徽章标签、表单输入内容、代码区与统计指标（配 `tabular-nums`） |

### 3.3 排版细则（中英文混排字距收敛规则）

* **极细字重基调（Weight 200）**：正文与常规 UI 以 `font-weight: 200` 为基准；输入控件、徽章、Nav Pill 与代码区允许使用 `400` 以保障辨识度。分段控件、Tab 与导航栏激活态**必须保持固定字重**，严禁激活加粗导致水平微抖。
* **中英文混排字距收敛法则**：
  * **严禁**对全局 `h1`/`h2`/`h3`、通用 `.font-serif` 或包含英文单词的 UI 元素（如 `Web Box`、英文工具名、导航项、Tab 标签、按钮、徽章、Caption）施加 `≥ 0.15em` 的宽字距。
  * 常规编辑型标题统一收敛至 `0.08em`（移动端 `≤ 768px` 收敛至 `0.05em`）；卡片标题、导航、按钮与正文统一保持 `normal`～`0.04em`。
  * 宽字距（`0.2em–0.35em`，移动端 `0.15em`）仅通过显式令牌 `--letter-spacing-cjk-display` 按需用于纯 CJK 展示性大标题。
* **OpenType**：不使用 `font-feature-settings: "palt"`；数字指标与表格列启用 `tabular-nums`。

---

## 4. Component Stylings

### 4.1 Buttons（微圆角 `4px` + 金/黑高对比）

所有常规按钮统一 **`border-radius: var(--radius-sm)`（`4px`）**（Nav Pill 保留 `var(--radius-pill: 30px)`，圆形图标按钮可用 `var(--radius-full)`）：

* **Primary CTA（Nousaku Gold）**：
* Background: `#b48c0f` | Text: `#ffffff` | Border: `none` | Radius: `4px` | Weight: `200`
* Hover: `#9a760b`（微暗金属质感）


* **Dark CTA（Pure Black）**：
* Background: `#000000` | Text: `#ffffff` | Border: `none` | Radius: `4px` | Weight: `200`
* Hover: `#262626`


* **Secondary / Ghost（轻量操作与工具栏按钮 — 去框线）**：
* Background: `#f0f0f0`（Ghost 态 `transparent`）| Text: `#000000` | Border: `none` | Radius: `4px` | Weight: `200`
* Hover: `#e6e6e6` 或文字切换为 `#b48c0f`


* **Nav Pill（唯一圆角例外）**：
* Background: `#000000` | Text: `#ffffff` | Radius: `30px` | Weight: `400` | `letter-spacing: 0.2em`


* **尺寸分层**：桌面端工具栏紧凑按钮高度 `28px–32px`（内边距 `4px 12px`）；移动端触摸按钮与独立展示型 CTA 保持 `≥ 44px` 可点击高度。

### 4.2 Inputs & Textareas（去框线纯色块填充 + `4px` 圆角）

* Font: `var(--font-sans)`（代码/数据输入框使用 `var(--font-mono)`）| Size: `13.3px–14px` | Weight: `400`
* Background: 白底画布内使用 `--color-surface`（`#f0f0f0` / 暗色 `#171717`），灰底面板内使用 `--color-bg`（`#ffffff` / 暗色 `#0d0d0d`）或 `--color-surface-muted` 形成嵌套反差 | Text: `--color-text` | Border: **`none`** | Border Radius: **`var(--radius-sm)`（`4px`）**
* Focus: 使用 `box-shadow: inset 0 -1px 0 0 var(--color-primary)` 呈现底部 `1px` 金色指示线（不占盒模型尺寸、零抖动，无外发光）

### 4.3 Cards, Badges, Tabs & Panels（去框线色块 + 小圆角阶梯 + 按需阴影）

* **Static Panels & Cards**：去除外框线（`border: 0`），采用 `--color-surface` 色块底 + `var(--radius-md)`（`6px`），相邻区域以 `gap`（`8px` / `12px` / `16px` / `24px`）与 `padding` 分隔；全宽背景区与贴边侧边栏外缘保持 `var(--radius-none)`（`0px`）。
* **Interactive Cards（工具卡、资源卡、色卡等）**：去除 `border`，采用 `--color-surface` 色块底 + `var(--radius-md)`（`6px`，配合 `overflow: hidden`）；悬停时按需切换底色并叠加 `--shadow-sm` / `--shadow-md`（`transition: box-shadow 150ms ease, background-color 150ms ease`），**严禁**悬停时临时增减边框。
* **Tabs & Segmented Controls（外大内小嵌套）**：去除外框线，外层 `--color-surface` 容器使用 `var(--radius-md)`（`6px`），内部激活项反差色块（`--color-bg` 配 `--shadow-sm` 或反色）使用 `var(--radius-sm)`（`4px`），保持固定字重与 **0px 布局抖动**。
* **Badges & Tags**：`font-size: 11px`、`font-weight: 400`、`padding: 4px 10px`、`border-radius: var(--radius-sm)`（`4px`）或极小标签 `var(--radius-xs)`（`2px`），无边框。支持黑底白字（`#000000`）、灰底白字（`#888888`）与青灰底黑字（`#c2d5db`）。
* **纯色预览圆点与圆形图标按钮**：使用 `var(--radius-full)`（`9999px` / `50%`）。

---

## 5. Depth & Elevation（色块阶梯 + 留白间隔 + 按需阴影）

全站确立 **「原则上不使用框线，以背景色块阶梯 + 留白间隔为主，按元素层级按需叠加克制阴影」** 的层次体系：

| Level | Surface & Elevation | 阴影令牌 | 用途 |
| --- | --- | --- | --- |
| 0 | `--color-bg`（`#ffffff` / 暗色 `#0d0d0d`） | `--shadow-none` | 主画布与常规阅读背景 |
| 1 | `--color-surface`（`#f0f0f0` / 暗色 `#171717`） | `--shadow-none` | 侧边栏、工具栏、静态卡片与常规分组容器 |
| 1.5 | `--color-bg` / `--color-surface` | `--shadow-sm` | 全局置顶 Header、激活态 Tab/分段项、轻量浮起条 |
| 2 | `--color-surface-muted`（`#e6e6e6` / `#222222`）或 `--color-bg` | `--shadow-md` | 可点击卡片悬停增强、置顶操作条、嵌套子卡 |
| 2.5 | `--color-bg`（暗色自带 `1px` 极微弱内嵌高光防融边） | `--shadow-floating` | 无遮罩悬浮层（头部下拉菜单、Popover、Tooltip、Toast） |
| 3 | `--color-bg` + `rgba(0, 0, 0, 0.45)` overlay | `--shadow-modal` | 模态框（Modal / Dialog）与移动端滑出抽屉 |

### 小圆角阶梯规范（Small Radius Scale — 内小外大、通栏保直角）

| Token | Value | 适用元素 |
| --- | --- | --- |
| `--radius-none` | `0px` | 全宽结构骨架：顶部全局 Header、底部 Sticky Footer、贴边侧边栏外缘、全宽通栏区块、移动端全屏抽屉 |
| `--radius-xs` | `2px` | 极小元素：行内按键/代码标签、迷你状态徽章、紧凑计数与进度条 |
| `--radius-sm` | `4px` | 高频交互控件（`--radius-control`）：Button、Input、Textarea、Select、Tab/Segmented 内部选项、常规 Badge |
| `--radius-md` | `6px` | 容器与无遮罩浮层（`--radius-card`）：Card、参数面板、代码块、Tab/Segmented 外容器、头部下拉菜单、Popover、Tooltip、Toast |
| `--radius-lg` | `8px` | 顶层弹窗（`--radius-modal`）：Modal / Dialog 外框（配合 `overflow: hidden`） |
| `--radius-pill` | `30px` | 特殊胶囊：Nav Pill |
| `--radius-full` | `9999px` | 纯色预览圆点（Color Swatch Dots）与圆形图标按钮 |

> **沙盒保护**：`Design.md Generator`、`Typography` 与 `Frontend Specs` 内部预览沙盒中由用户规范控制的圆角受局部令牌隔离保护，不受主站圆角令牌污染。

### 允许保留极简线条的严格例外（仅限 3 类）

1. **无障碍焦点态（Focus）**：键盘聚焦时使用 `focus-visible` 的 `1px` 主色 `outline`（`--color-primary`），不占盒模型尺寸、零抖动。
2. **输入控件聚焦提示**：`input` / `textarea` / `select` 默认无边框纯色块填充，聚焦时允许通过底部 `1px` 金色指示线（`inset 0 -1px 0 0 var(--color-primary)`）或底色微调提示。
3. **色彩/渐变类工具的纯色块防融底**：配色工具、渐变实验室中的纯白/纯黑预览色块及色轮控制点允许保留极淡内描边，防止纯白色块在纯白背景上消失。

---

## 6. `web-toolbox` 系统个性化工程与布局硬约束（高优先级）

> 以下条款为 `web-toolbox` 平台级硬性规范。在工具工作台页面中，若与展示型规范存在密度冲突，**以本章节为准**。

### 6.1 内容优先（Viewport-First）与禁用大号标题

* **严禁大号页面/模块标题**：禁止在工具页或模块页正文顶部放置大号工具名（H1/H2）、模块大标题、副标题介绍段落或装饰性 Hero Banner。页面身份识别统一由顶部导航栏、面包屑或 Tab 承担。
* **单行紧凑工具栏**：工具顶部操作栏保持单行紧凑（高度 `≤ 44px`），承载模式切换、核心操作与快捷按钮。
* **统一 `?` 帮助入口**：工具说明、使用指南与快捷键不占用主工作区版面，统一收纳至工具栏最右侧的 `?` 帮助按钮（`ToolHelpButton`），数据强制注册于 `src/data/toolGuides/`。

### 6.2 零布局抖动（Zero Layout Shift）

* **滚动条预留**：所有独立纵向滚动容器（侧边栏、双栏编辑区、导出预览区、模态框内容区）必须声明 `scrollbar-gutter: stable` 与 `w-full min-w-0`，确保内容增减出现/消失滚动条时 **0px 水平位移**。
* **控件切换防微抖**：分段控制器（Segmented Control）、Tab 栏与头部导航激活态必须保持**固定字重与等宽边框**，严禁通过加粗或增减 border 厚度导致按钮宽度跳动。
* **快捷代码导出区锁定**：工作台底部的快捷代码导出区锁定固定高度（如 `h-[150px]–h-[170px]`）+ `scrollbar-gutter: stable`，切换导出格式时自动重置 `scrollTop = 0`。
* **数字防跳动**：所有实时统计指标、字节数、时间与色值参数统一使用 `tabular-nums`。

### 6.3 多 Tab / 复杂模态框尺寸恒定规范

* **固定外框尺寸**：桌面端锁定固定宽高（如 `w-[90vw] max-w-3xl h-[80vh] max-h-[720px]`），移动端 `w-[95vw] h-[88dvh]`，外框 `border-radius: var(--radius-lg)`（`8px`）+ `overflow: hidden`，禁止因切换 Tab 或内容长短导致弹窗忽大忽小。
* **标准 Flex 内部滚动骨架**：外框 `flex flex-col overflow-hidden` → 头部与底部操作栏 `shrink-0` → 中间内容区 `flex-1 min-h-0 overflow-y-auto`（配 `scrollbar-gutter: stable`）。切换 Tab 时重置内容区 `scrollTop = 0`，严禁出现双滚动条。
* **交互标准**：支持点击遮罩关闭、按 `Esc` 键关闭，打开时锁定页面背景滚动。

### 6.4 全局架构、隐私与文档同步红线

* **全局 Sticky Footer**：页面根容器保持标准 Flex 纵向撑满视口（`min-h-screen flex flex-col`），主内容区 `flex-1`，确保短内容页与长内容页下全局 Footer 始终贴底且无溢出。
* **纯本地、纯内存、零持久化**：核心工具所有计算均在浏览器内存中完成；严禁擅自写入 `localStorage` / `sessionStorage` / `IndexedDB`（除非需求明确授权），严禁向第三方 API 发送用户输入，严禁使用 `console.log` 打印输入/输出或敏感字段。
* **双文档同步**：任何工具或规范变更，必须同步更新 `src/data/toolGuides/` 及 `D:\projects\project-documents\web-toolbox` 中的对应文档与 Changelog。

---

## 7. Shared CSS Variables Protocol（跨工具共享协议）

为确保 `Design.md Generator`、`Typography` 与 `Frontend Specs`（iframe 沙盒验证）无缝互通，统一映射以下亮/暗双色语义变量：

```css
:root {
  /* Colors - Light (NOUSAKU) */
  --color-bg: #ffffff;
  --color-surface: #f0f0f0;
  --color-surface-muted: #e6e6e6;
  --color-surface-cool: #c2d5db;
  --color-text: #000000;
  --color-text-heading: #000000;
  --color-text-muted: #888888;
  --color-border: #e6e6e6;
  --color-border-strong: #000000;
  --color-border-floating: #000000;
  --color-primary: #b48c0f;
  --color-primary-hover: #9a760b;
  --color-cta-dark: #000000;
  --color-on-cta: #ffffff;

  /* Semantic Status - Light (Muted) */
  --color-success: #2e6b4e;
  --color-success-bg: #eef5f1;
  --color-success-border: color-mix(in srgb, var(--color-success) 32%, transparent);
  --color-error: #a63a33;
  --color-error-bg: #faf0ef;
  --color-error-border: color-mix(in srgb, var(--color-error) 32%, transparent);
  --color-warning: #8f650b;
  --color-warning-bg: #f9f5e8;
  --color-warning-border: color-mix(in srgb, var(--color-warning) 35%, transparent);
  --color-info: var(--color-primary);
  --color-info-bg: var(--color-accent-subtle);
  --color-info-border: color-mix(in srgb, var(--color-info) 32%, transparent);

  /* Global Structural Shell & Subtle Neutral Tokens - Light */
  --color-footer-bg: #000000;
  --color-footer-text: #ffffff;
  --color-footer-muted: #999999;
  --color-on-badge: #ffffff;
  --color-drop-bg: color-mix(in srgb, var(--color-primary) 8%, transparent);
  --color-subtle-bg: color-mix(in srgb, var(--color-text) 6%, transparent);
  --color-subtle-bg-hover: color-mix(in srgb, var(--color-text) 12%, transparent);
  --color-subtle-border: color-mix(in srgb, var(--color-text) 14%, transparent);
  --color-subtle-border-strong: color-mix(in srgb, var(--color-text) 24%, transparent);

  /* Code Syntax & HTTP Method Tokens - Light */
  --color-syntax-key: #8f4a16;
  --color-syntax-string: #2e6b4e;
  --color-syntax-number: #2c5b8c;
  --color-syntax-boolean: #6d4685;
  --color-syntax-null: var(--color-text-muted);
  --color-method-get: #2e6b4e;
  --color-method-get-bg: #eef5f1;
  --color-method-post: #9a4b1a;
  --color-method-post-bg: #fdf1e8;
  --color-method-put: #2c5b8c;
  --color-method-put-bg: #eef4fa;
  --color-method-patch: #6d4685;
  --color-method-patch-bg: #f5eff9;
  --color-method-delete: #a63a33;
  --color-method-delete-bg: #faf0ef;
  --color-method-head: #246662;
  --color-method-head-bg: #ecf6f5;
  --color-method-options: var(--color-text-muted);
  --color-method-options-bg: var(--color-surface);

  /* Typography - Noto Font Family (Latin Noto first, CJK Noto fallback) */
  --font-serif: "Noto Serif", "Noto Serif SC", "Noto Serif JP", "Songti SC", "Hiragino Mincho ProN", serif;
  --font-sans: "Noto Sans", "Noto Sans SC", "Noto Sans JP", -apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif;
  --font-mono: "Noto Sans Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  --font-size-base: 14px;
  --font-weight-base: 200;
  --line-height-base: 2.0;
  --letter-spacing-heading: 0.08em;
  --letter-spacing-mincho: 0.02em;
  --letter-spacing-cjk-display: 0.25em;
  --letter-spacing-body: normal;

  /* Border Radius Scale - Small & Restrained */
  --radius-none: 0px;
  --radius-xs: 2px;
  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 8px;
  --radius-pill: 30px;
  --radius-full: 9999px;

  /* Component Radius Aliases & Elevation (Borderless + On-Demand Elevation) */
  --radius-control: var(--radius-sm);
  --radius-card: var(--radius-md);
  --radius-modal: var(--radius-lg);
  --shadow-none: none;
  --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.06), 0 1px 2px rgba(0, 0, 0, 0.04);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.08), 0 1px 3px rgba(0, 0, 0, 0.05);
  --shadow-floating: 0 8px 24px rgba(0, 0, 0, 0.10), 0 2px 6px rgba(0, 0, 0, 0.05);
  --shadow-modal: 0 16px 48px rgba(0, 0, 0, 0.16), 0 4px 12px rgba(0, 0, 0, 0.08);
  --overlay-dark: rgba(0, 0, 0, 0.45);
}

.dark,
[data-theme="dark"] {
  --color-bg: #0d0d0d;
  --color-surface: #171717;
  --color-surface-muted: #222222;
  --color-surface-cool: #243034;
  --color-text: #f5f5f5;
  --color-text-heading: #ffffff;
  --color-text-muted: #999999;
  --color-border: #2e2e2e;
  --color-border-strong: #f5f5f5;
  --color-border-floating: #4a4a4a;
  --color-primary: #d4a820;
  --color-primary-hover: #e0b83a;
  --color-cta-dark: #f5f5f5;
  --color-on-cta: #0d0d0d;

  /* Semantic Status - Dark (Muted) */
  --color-success: #5ca682;
  --color-success-bg: rgba(92, 166, 130, 0.14);
  --color-success-border: color-mix(in srgb, var(--color-success) 38%, transparent);
  --color-error: #d96b64;
  --color-error-bg: rgba(217, 107, 100, 0.14);
  --color-error-border: color-mix(in srgb, var(--color-error) 38%, transparent);
  --color-warning: #d4a820;
  --color-warning-bg: rgba(212, 168, 32, 0.14);
  --color-warning-border: color-mix(in srgb, var(--color-warning) 40%, transparent);
  --color-info: var(--color-primary);
  --color-info-bg: var(--color-accent-subtle);
  --color-info-border: color-mix(in srgb, var(--color-info) 38%, transparent);
  --color-drop-bg: color-mix(in srgb, var(--color-primary) 14%, transparent);

  /* Code Syntax & HTTP Method Tokens - Dark */
  --color-syntax-key: #e0a370;
  --color-syntax-string: #6cc298;
  --color-syntax-number: #7db0e0;
  --color-syntax-boolean: #c299db;
  --color-syntax-null: var(--color-text-muted);
  --color-method-get: #6cc298;
  --color-method-get-bg: rgba(92, 166, 130, 0.16);
  --color-method-post: #e0a370;
  --color-method-post-bg: rgba(224, 163, 112, 0.16);
  --color-method-put: #7db0e0;
  --color-method-put-bg: rgba(125, 176, 224, 0.16);
  --color-method-patch: #c299db;
  --color-method-patch-bg: rgba(194, 153, 219, 0.16);
  --color-method-delete: #d96b64;
  --color-method-delete-bg: rgba(217, 107, 100, 0.16);
  --color-method-head: #66b8b3;
  --color-method-head-bg: rgba(102, 184, 179, 0.16);
  --color-method-options: var(--color-text-muted);
  --color-method-options-bg: var(--color-surface-muted);

  /* Elevation & Shadows - Dark */
  --shadow-none: none;
  --shadow-sm: 0 1px 4px rgba(0, 0, 0, 0.35);
  --shadow-md: 0 6px 16px rgba(0, 0, 0, 0.45);
  --shadow-floating: 0 10px 30px rgba(0, 0, 0, 0.55), 0 0 0 1px rgba(255, 255, 255, 0.06);
  --shadow-modal: 0 20px 56px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.08);
}

```

---

## 8. Responsive Behavior

| Breakpoint | Width | 布局策略 |
| --- | --- | --- |
| Mobile | `≤ 768px` | 1 列流式布局；双栏工作台转为上下堆叠；Hero 标题 `30px → 20–24px`、Section 标题 `20px → 16–18px`、编辑标题字距收敛至 `0.05em`（纯 CJK 展示标题 `0.15em`）；正文维持 `14px` 不缩小 |
| Tablet | `768px–1024px` | 2 列网格；侧边栏可折叠或紧凑定宽 |
| Desktop | `> 1024px` | 容器最大宽度约 `1200px` 或全宽双栏工作台（`shrink-0` 侧栏 + `flex-1 min-w-0` 主区） |

* **交互尺寸分层**：桌面端工具栏紧凑按钮高度 `28px–32px`（匹配 `≤ 44px` 工具栏）；移动端触摸按钮与独立展示型 CTA 保持 `≥ 44px` 可点击高度。

---

## 9. Do's and Don'ts

### Do（推荐）

* 亮色背景统一使用 **纯白 `#ffffff`**，主文字使用 **纯黑 `#000000`**，辅以 `#f0f0f0` / `#e6e6e6` 灰阶分层
* 标题与装饰文本使用 **Noto 衬线体 + `weight 200`**（常规标题 `0.08em`，品牌/卡片 `normal`～`0.04em`，仅纯 CJK 展示大标题按需 `0.2em–0.35em`）；正文与 UI 使用 **Noto 无衬线体 + `weight 200` + `letter-spacing: normal`**
* 主 CTA 与链接使用 **Nousaku Gold `#b48c0f`** + **`var(--radius-sm)`（`4px`）** 微圆角；深色 CTA 使用 `#000000`；全宽骨架（Header / Footer / 贴边侧边栏外缘）保持 `0px` 直角
* 坚持 **去框线（Borderless）**，优先以背景色块阶梯（`--color-bg` / `--color-surface` / `--color-surface-muted`）与留白间隔建立空间层次，并按需叠加语义阴影阶梯（`--shadow-sm` / `--shadow-md` / `--shadow-floating` / `--shadow-modal`）
* 嵌套组件严格遵循 **外大内小** 微圆角比例（Modal `8px` > Card/Panel/Dropdown `6px` > Button/Input/Tab 选项 `4px` > 迷你标签 `2px`）
* 工具页严格执行 **禁用大号标题、单行紧凑工具栏、`scrollbar-gutter: stable` 零抖动、固定尺寸模态框、Sticky Footer 与纯内存零持久化**

### Don't（禁止）

* **禁止**对包含英文单词的 UI 元素（品牌词、英文工具名、导航、按钮、徽章、Caption）或全局 `h1`/`h2`/`h3` 施加 `≥ 0.15em` 的宽字距，**禁止**给无衬线正文施加宽字距
* **禁止**在常规正文与 UI 中滥用粗体（`weight 300+` 仅限特定标题、输入框、徽章与 Nav Pill）
* **禁止**启用 `font-feature-settings: "palt"`
* **禁止**在卡片、布局分栏、工具栏、侧边栏、模态框与分组容器上堆砌常规边框或 `<hr>` 分割线（仅保留焦点 `outline`、输入框聚焦底部 1px 提示线与纯色块防融底描边 3 类例外）；**禁止**在业务页面硬编码杂乱 `box-shadow` 值或随意使用 `rounded-xl` / `rounded-2xl`（`≥ 12px`）等过大圆角
* **禁止**将 `#b48c0f` 作为大面积背景色，**禁止**在亮色模式下使用暖米白/暖灰底色破坏纯白锐利感
* **禁止**在工具页顶部放置大号工具标题或大段说明文字，**禁止**切换 Tab/模式或悬停卡片时通过增减边框引发任何布局抖动

---

## 10. Agent Prompt Guide（AI 协作速查）

```text
System: web-toolbox (NOUSAKU Borderless Tonal Edition)
Light Palette: #ffffff Canvas (L0) | #f0f0f0 Surface (L1) | #e6e6e6 Muted (L2) | #000000 Text/Dark CTA | #b48c0f Nousaku Gold (CTA & Links only)
Light Neutrals: #888888 Badge Gray | #c2d5db NS Blue Gray
Muted Semantic (Tools): Success #2e6b4e/#eef5f1 | Error #a63a33/#faf0ef | Warning #8f650b/#f9f5e8
Dark Mode: #0d0d0d Canvas (L0) | #171717 Surface (L1) | #222222 Muted (L2) | #f5f5f5 Text | #d4a820 Gold
Fonts (Noto Family, Latin first + CJK fallback):
  - Headings/Decorative: "Noto Serif", "Noto Serif SC", "Noto Serif JP", serif (ls 0.08em; 0.05em mobile; 0.2em-0.35em pure CJK display only)
  - Body/UI: "Noto Sans", "Noto Sans SC", "Noto Sans JP", sans-serif (ls normal; English/UI never >= 0.15em)
  - Code/Data: "Noto Sans Mono", monospace + tabular-nums
Typography: Global weight 200 (400 only for badges/inputs/nav pill) | Body 14px / lh 2.0 (1.6 in dense toolbars) | NO palt
Shape & Depth: Borderless by default (Tonal Surface + Spacing/Gap) + Small Radius Scale (outer > inner; full-bleed shells stay 0px)
  - Radius Tokens: --radius-none 0px (header/footer/edge sidebar) | --radius-xs 2px (mini tag/kbd) | --radius-sm 4px (button/input/tab item) | --radius-md 6px (card/panel/dropdown/popover/toast/tab wrapper) | --radius-lg 8px (modal) | --radius-pill 30px | --radius-full 9999px
  - Elevation Tokens: --shadow-none | --shadow-sm (header/active tab) | --shadow-md (card hover) | --shadow-floating (dropdown/popover/toast) | --shadow-modal (dialog/drawer)
  - Strict Line Exceptions (3 only): focus-visible outline | input focus inset 1px bottom line | pure white/black color swatch anti-blend inner stroke
Engineering Rules:
  - Viewport-First: NO large tool/module page titles; single-line compact toolbar (<=44px, buttons 28-32px desktop, >=44px mobile); ? ToolHelpButton
  - Zero Layout Shift: scrollbar-gutter: stable, w-full min-w-0, fixed weight on tabs, never toggle borders on hover
  - Fixed-Size Modal: flex-col overflow-hidden + shrink-0 header/footer + flex-1 min-h-0 overflow-y-auto
  - Architecture: Global Sticky Footer, Dark Mode support, Pure-memory zero persistence, sync toolGuides & docs
```
