# Image Prompts / 图像提示词维护指南

## 定位与边界 / Purpose

Image & Design 下的通用、模型无关 AI 图像提示词知识库；管理生成、理解、编辑、转换、增强、视觉设计、素材生成和预处理指令。它不执行 AI，不接入 API、不要求密钥、没有后端、收藏、合集或侧边栏。默认英文，支持中文及现有明暗主题。

规范路由 `/image-prompts`；项目使用 HashRouter，因此静态部署访问 `/#/image-prompts`，GitHub Pages 则为 `/web-box/#/image-prompts`。兼容 `/tools/image-prompts`。

## 分类与维度 / Taxonomy

`src/features/image-prompts/data/categories.ts` 独立维护八类任务及其二级操作。Templates 是 `isTemplate` 聚合，不是第九种任务；每条记录只有一个 task 与其所属 categoryId。横向导航与高级筛选使用同一个 PromptQuery。

- generation：从零或根据参考生成。
- understanding：描述、识别、分析、文字提取及反向提示词。
- editing：对象、背景、局部、合成与扩图。
- transformation：风格、材质、草图及表现形式转换。
- enhancement：质量修复、细节、光照及色彩。
- visual-design：面向设计目标的视觉内容。
- asset-generation：可复用图标、插画、纹理、精灵图等。
- preparation：分离、去背景、裁剪、取景与比例适配。

应用场景在 `data/useCases.ts`，视觉风格在 `data/styles.ts`，模型在 `data/models.ts`。摄影只是应用场景之一。词表包含稳定 id 与 en/zh 显示文本；不以风格、模型或输入格式建立任务分类。自定义标签可用任意字符串；内置任务标签有中文映射，用户自定义文本不自动翻译。

输入：text、single-image、multiple-images、image-and-text、sketch、mask、structured-data。
输出：image、text、structured-data、prompt、code、multiple-images。
词表分别在 `data/inputTypes.ts`、`data/outputTypes.ts`。一条记录可选多个值；文生图不要求图像输入，图像理解不要求图像输出。

## 数据字段 / Schema

完整类型见 `types.ts`。必填字段：id、title、task、categoryId、useCases、styles、tags、inputTypes、outputTypes、prompt、createdAt、updatedAt。

可选字段：titleZh、description/descriptionZh、negativePrompt、inputInstructions、outputInstructions、isTemplate、variables、models、language、parameters、media、exampleOutput、sourceUrl、notes/notesZh。

- task 表示主要 AI 任务；categoryId 必须属于该任务。
- useCases/styles/tags 独立描述应用、风格、辅助用途。
- models 默认为 Model Agnostic；只有依赖专用语法时标记特定模型。
- language 为正文语言，不随界面语言切换。
- variables 包含 key、label、description、defaultValue、required。
- parameters 包含 aspectRatio、width、height、seed，以及 custom 的字符串/数字/布尔值。
- media 每项具有 id、role、src、可选 alt/caption；role 为 input/reference/output/before/after/example。
- exampleOutput 保存文本、JSON、SVG 等示例；作为纯文本展示，绝不执行 HTML、SVG 或代码。
- sourceUrl 仅允许 HTTP(S)。用户文本通过 React 转义。媒体只允许受支持图片 URL，不允许可执行协议或 SVG data URL。
- createdAt/updatedAt 使用 ISO 时间。内置数据版本与 schema 版本独立。

## 添加内容与分类 / Extend

1. 在对应 `data/prompts/<task>.json` 添加完整记录，使用稳定唯一 id（内置以 builtin- 开头）。英文正文应能直接复用，并补齐中文标题、描述、能力说明。
2. task 与 categoryId 必须匹配配置；提供输入和输出维度。普通记录与模板只维护同一份数据，通过 isTemplate 聚合。
3. 新二级分类只需修改 categories.ts；新任务需同步 types.ts、categories.ts 和对应 JSON 文件。动态 glob 自动发现任务数据，不改页面组件。
4. 修改 useCases/styles/models 的配置即可扩充词表。用户元数据通过编辑器维护；结构化高级字段使用 JSON，可设变量默认值、必填规则、媒体角色及参数。
5. 运行 `npm run typecheck`、`npm run lint`、`npm test` 和 `npm run build`。

## 模板 / Templates

语法为 `{{variable}}`，支持周围空白、字母/下划线开头及数字、下划线、连字符。自动提取去重；定义匹配已存在变量时保留默认值、label 与 required。缺失定义默认必填。不会执行表达式、动态代码或递归展开。

详情按默认值初始化输入，实时生成预览，原始 prompt 不变。必填变量为空时禁用生成结果复制；仍可复制原模板。美元符号、HTML 字符与换行原样保留。

## 内容质量及能力兼容 / Quality and capabilities

生成任务明确主体、环境、构图、视觉表现和交付；理解任务要求可观察证据、区分推断、不虚构不可见信息；编辑明确修改范围及保留元素；增强强调原始信息和保守修复；设计明确目标、受众、层级及内容；素材明确一致性、比例及使用条件。

Model Agnostic 意味着指令没有平台专用语法，不代表所有模型具备能力。图像理解/OCR、多图输入、局部遮罩、透明 alpha、精确平铺、精灵网格、排版和结构化输出均需选择支持的模型并人工验证。矢量风格图像不等于可编辑 SVG；只有代码输出能力的模型才适合 SVG。模型配置只是适用性元数据，不执行能力检测。

## 示例与图片 / Examples and media

卡片采用紧凑的 2:1 视觉封面：有合法媒体时优先选择 output、example、after，再选择 reference、input、before；无图时按既有任务展示共享 SVG/CSS 插画，未知任务或图片加载失败使用中性抽象封面。装饰封面不作为示例结果保存，也不修改提示词数据。详情仍按角色展示全部媒体及说明，无强制对比结构。图片懒加载，详情允许多个媒体水平查看。内置内容默认纯文本，不依赖外网图片。封面主题在 data/coverThemes.ts、样式在 components/prompt-card.css 维护；视觉语言参考 Uiverse.io by KSAplay。

编辑器上传 PNG/JPEG/WebP/GIF，二进制存储在独立 IndexedDB `web-box-image-prompts` 的 `media` store，元数据使用 `idb:<id>`。媒体 JSON 可调整 role、alt、caption 或添加远程 HTTP(S) 图片；相对根路径图片应考虑部署 base。外部图片 URL 仅保存引用，导出不下载远程资源，长期备份可上传原文件。

## 紧凑卡片与详情 / Compact cards and details

卡片只展示标题、最多两行的本地化 description、低权重任务分类及标题右侧复制图标。缺少 description 时不回退显示完整 Prompt；正文仍保留在搜索、导出和详情中。分类只在内容底部出现一次，封面仅保留原有图形与装饰图标。

卡片以铺满区域的原生按钮作为详情入口，复制按钮与其同级，支持 Enter/Space 和可见焦点，不嵌套交互元素。复制按钮阻止冒泡，并复用原有 Clipboard 和反馈状态：成功后图标短暂变为勾号，两秒后复原，不增加独立通知系统。

卡片不再展示 Tags、输入输出摘要、独立 View Details 或管理 Footer。编辑、复制副本和删除移到既有详情模态框，底层数据、搜索筛选、模板和持久化保持不变。封面色彩和分层插画沿用此前设计，阴影与 Hover 进一步减轻；内容统一间距和两行预留区域，避免同排卡片错位。

本次简化验证：TypeScript、Lint、生产构建与 git diff --check 通过；全量 99 项测试通过，模块相关 18 项用例覆盖正文复制、勾号反馈复原、详情内管理及数据保留。本次未执行真实浏览器视觉核验。

## 来源资源 / Source references

复用可选的 `sourceUrl?: string` 字段，适用于所有任务。没有来源的旧记录和原创记录继续正常使用；字段已包含在原有 v2 持久化及 JSON 导入导出中，因此不增加数据版本或迁移，不改种子数据，不补造来源。

新增/编辑表单提供 Source URL / 来源链接、示例占位和可选提示。输入首尾空白自动去除；可以修改或清空，清空后删除可选属性。错误以中英文行内提示展示，并关联 aria-invalid/aria-describedby。

`utils/sourceUrl.ts` 复用 registry 的纯 URL 安全校验，并要求显式 HTTP(S) 地址、有效主机，拒绝内部空白、控制字符、反斜杠和 URL 凭据。表单、导入/读取的模型校验及详情链接渲染使用同一规则；不请求网页、不抓取元数据、不关联 Resource Library 仓库。非空无效来源使导入整体拒绝，旧存储依照既有机制保留，不静默删除数据。

详情末尾仅在链接有效时显示 Source / 来源。链接保留去除首尾空白后的原始路径、参数及片段，在新标签页打开，设置 noopener noreferrer，使用既有 ExternalLink 图标。长链接可换行，沿用全局链接和主题变量。无来源时不渲染占位，精简卡片不显示来源。

来源功能验证：新增四项回归用例，模块相关 22 项及全量 103 项测试通过；TypeScript、Lint、生产构建及 git diff --check 通过。覆盖录入、修改、清空、错误提示、双语文案、详情链接防护、旧版记录兼容及保存/备份往返。

## 持久化、迁移与备份 / Storage and migration

用户修改、用户新增与删除标记保存在 localStorage `web-box:image-prompts:v2`：

```json
{"version":2,"seedVersion":1,"prompts":[],"deletedIds":[]}
```

内置 JSON 与用户覆盖层分离；同 id 本地记录优先，deletedIds 隐藏内置记录。删除/编辑内置条目不会改源码。元数据写入成功后才发布 UI 状态，配额失败显示错误；存储损坏保留原数据并禁用写入，避免覆盖。跨标签页监听 storage 事件，采用最后写入覆盖，不提供冲突合并。

首次读取不存在 v2 时尝试 `web-box:image-prompts:v1`；迁移支持 version:1 快照及旧数组导入。旧 previewImage 追加到 media 的 example 角色，保留已有 media，不删除旧存储。迁移要求旧记录有通用模型所需元数据；项目实现前不存在 Image Prompts 数据/仓库，不能凭空推断未知旧格式。无效及未来版本整体拒绝。

导出为上面的 version:2 快照，但 prompts 包含所有当前有效记录（包括内置内容），deletedIds 保留删除信息。本地 idb/blob 图片转换为 image data URL，备份包含恢复所需字节；不把大型 Base64 写入源码常量。导入先完整校验，再把嵌入图片恢复为 IndexedDB Blob，最后一次提交元数据。缺少字节的 idb/blob 引用备份拒绝。导入按 id 合并，导入记录覆盖同 id 本地记录；导入有效记录解除该 id 删除标记。

没有 Resource 收藏 Hook、书签种子或 Resource 仓库依赖。当前复用 Resource 的现有 Modal 展示外壳（只依赖翻译和通用窗口控件，不依赖资源持久化）。图片删除后暂不自动回收孤立 Blob，避免重复引用和复制副本丢图；导入途中失败也可能遗留未引用 Blob。

## 加载与构建 / Performance

App 使用 React.lazy 路由；八个任务 JSON 通过 import.meta.glob 动态分包，在进入本模块后加载。当前仅 41 条，因此一次加载该路由全部数据来保证完整全文搜索，不另外维护容易失同步的索引；未进入路由不会加载。后续数量明显增加时，应生成轻量全文索引并按需加载详情。

初始最多渲染 24 张卡片，按 24 条逐步加载；所有筛选/排序基于完整结果。图片 loading=lazy，离开视图释放对象 URL，不引入依赖。不要提高 Vite chunk warning 阈值。`ANALYZE_BUILD=1` 构建可写出 `.build-analysis/modules.json`；`npm run build:metrics` 统计实际字节与 gzip。

## 国际化、主题、组件 / Presentation

词表 en/zh 与提示词标题描述分开维护。`i18n.ts` 在懒加载路由注册 imagePrompts namespace；类型通过 type-only 引用声明，不把词典装入主分包。所有功能按钮、筛选字段和任务标签均在词典或词表维护。原始正文、用户标签、变量标签与示例不自动翻译。

沿用 DESIGN.md 的 Carbon 主题变量，局部 prompts.css 支持自适应网格、明暗主题，导航横向滚动；无列表切换。复用现有 ToolCard、分类页注册、全局导航、ModalWindowControls 和原生 Dialog 焦点/滚动管理。工具入口、标题及面包屑通过既有双语工具目录翻译。

## 完整数据示例 / Complete records

下面示例为可直接放入对应 JSON 的真实内置记录；生成示例同时演示参数模板，另附分析模板。

### Universal Text-to-Image Generation

```json
{
  "id": "builtin-universal-text-to-image-generation",
  "title": "Universal Text-to-Image Generation",
  "titleZh": "通用文生图",
  "description": "Universal Text-to-Image Generation with explicit constraints and reusable instructions.",
  "descriptionZh": "通用文生图，包含明确约束与可复用指令。",
  "task": "generation",
  "categoryId": "generation/text-to-image",
  "useCases": [
    "General Purpose"
  ],
  "styles": [],
  "tags": [
    "generation"
  ],
  "inputTypes": [
    "text"
  ],
  "outputTypes": [
    "image"
  ],
  "prompt": "Create an image of {{subject}} in {{environment}}.\nVisual style: {{style}}\nComposition: {{composition}}\nLighting: {{lighting}}\nColor palette: {{color_palette}}\nLevel of detail: {{detail_level}}\nRequirements: {{requirements}}",
  "isTemplate": true,
  "variables": [
    {
      "key": "subject",
      "label": "subject",
      "required": true
    },
    {
      "key": "environment",
      "label": "environment",
      "required": true
    },
    {
      "key": "style",
      "label": "style",
      "required": true
    },
    {
      "key": "composition",
      "label": "composition",
      "required": true
    },
    {
      "key": "lighting",
      "label": "lighting",
      "required": true
    },
    {
      "key": "color_palette",
      "label": "color palette",
      "required": true
    },
    {
      "key": "detail_level",
      "label": "detail level",
      "required": true
    },
    {
      "key": "requirements",
      "label": "requirements",
      "required": true
    }
  ],
  "models": [
    "Model Agnostic"
  ],
  "language": "en",
  "notes": "Use a model that supports the specified input and output. Verify generated text, exact geometry and file formats before reuse.",
  "notesZh": "请使用支持所列输入输出的模型；复用前核对文字、精确几何及文件格式。",
  "createdAt": "2026-12-01T00:00:00.000Z",
  "updatedAt": "2026-12-01T00:00:00.000Z"
}
```

### Comprehensive Image Analysis

```json
{
  "id": "builtin-comprehensive-image-analysis",
  "title": "Comprehensive Image Analysis",
  "titleZh": "综合图像分析",
  "description": "Comprehensive Image Analysis with explicit constraints and reusable instructions.",
  "descriptionZh": "综合图像分析，包含明确约束与可复用指令。",
  "task": "understanding",
  "categoryId": "understanding/visual-analysis",
  "useCases": [
    "General Purpose"
  ],
  "styles": [],
  "tags": [
    "understanding"
  ],
  "inputTypes": [
    "single-image"
  ],
  "outputTypes": [
    "text"
  ],
  "prompt": "Analyze the provided image. Describe visible subjects, spatial relationships, composition, lighting, colors, style and any readable text. Separate direct observations from interpretations, qualify uncertainty and avoid inferring identity or hidden context. Return headings with concise evidence for each finding.",
  "isTemplate": false,
  "variables": [],
  "models": [
    "Model Agnostic"
  ],
  "language": "en",
  "notes": "Requires image understanding; OCR and structured output reliability vary by model. Check uncertain readings against the source.",
  "notesZh": "需要图像理解能力；文字识别及结构化输出可靠性依模型而异，请对照原图核查。",
  "createdAt": "2026-12-01T00:00:00.000Z",
  "updatedAt": "2026-12-01T00:00:00.000Z"
}
```

### Local Region Modification

```json
{
  "id": "builtin-local-region-modification",
  "title": "Local Region Modification",
  "titleZh": "局部区域修改",
  "description": "Local Region Modification with explicit constraints and reusable instructions.",
  "descriptionZh": "局部区域修改，包含明确约束与可复用指令。",
  "task": "editing",
  "categoryId": "editing/local-editing",
  "useCases": [
    "General Purpose"
  ],
  "styles": [],
  "tags": [
    "editing"
  ],
  "inputTypes": [
    "mask"
  ],
  "outputTypes": [
    "image"
  ],
  "prompt": "Modify only {{target_region}}. Required changes: {{changes}}. Preserve: {{preserve_elements}}. Constraints: {{constraints}}. Maintain visual consistency between modified and unmodified regions; if a mask is supplied, limit changes to its editable area.",
  "isTemplate": true,
  "variables": [
    {
      "key": "target_region",
      "label": "target region",
      "required": true
    },
    {
      "key": "changes",
      "label": "changes",
      "required": true
    },
    {
      "key": "preserve_elements",
      "label": "preserve elements",
      "required": true
    },
    {
      "key": "constraints",
      "label": "constraints",
      "required": true
    }
  ],
  "models": [
    "Model Agnostic"
  ],
  "language": "en",
  "notes": "Use a model that supports the specified input and output. Verify generated text, exact geometry and file formats before reuse.",
  "notesZh": "请使用支持所列输入输出的模型；复用前核对文字、精确几何及文件格式。",
  "createdAt": "2026-12-01T00:00:00.000Z",
  "updatedAt": "2026-12-01T00:00:00.000Z"
}
```

### Minimalist Poster Design

```json
{
  "id": "builtin-minimalist-poster-design",
  "title": "Minimalist Poster Design",
  "titleZh": "极简海报设计",
  "description": "Minimalist Poster Design with explicit constraints and reusable instructions.",
  "descriptionZh": "极简海报设计，包含明确约束与可复用指令。",
  "task": "visual-design",
  "categoryId": "visual-design/poster-design",
  "useCases": [
    "Graphic Design"
  ],
  "styles": [],
  "tags": [
    "visual-design"
  ],
  "inputTypes": [
    "text"
  ],
  "outputTypes": [
    "image"
  ],
  "prompt": "Create a minimalist poster for {{purpose}} aimed at {{audience}}. Use the exact copy {{content}}, with a clear title, supporting detail and call to action. Apply {{palette}} and a strong alignment grid with generous negative space. Keep text legible; verify spelling manually before production.",
  "isTemplate": true,
  "variables": [
    {
      "key": "purpose",
      "label": "purpose",
      "required": true
    },
    {
      "key": "audience",
      "label": "audience",
      "required": true
    },
    {
      "key": "content",
      "label": "content",
      "required": true
    },
    {
      "key": "palette",
      "label": "palette",
      "required": true
    }
  ],
  "models": [
    "Model Agnostic"
  ],
  "language": "en",
  "notes": "Use a model that supports the specified input and output. Verify generated text, exact geometry and file formats before reuse.",
  "notesZh": "请使用支持所列输入输出的模型；复用前核对文字、精确几何及文件格式。",
  "createdAt": "2026-12-01T00:00:00.000Z",
  "updatedAt": "2026-12-01T00:00:00.000Z"
}
```

### Parameterized Understanding Template

```json
{
  "id": "custom-analysis-template",
  "title": "Parameterized Image Analysis",
  "titleZh": "参数化图像分析",
  "description": "Comprehensive Image Analysis with explicit constraints and reusable instructions.",
  "descriptionZh": "综合图像分析，包含明确约束与可复用指令。",
  "task": "understanding",
  "categoryId": "understanding/visual-analysis",
  "useCases": [
    "General Purpose"
  ],
  "styles": [],
  "tags": [
    "understanding"
  ],
  "inputTypes": [
    "single-image"
  ],
  "outputTypes": [
    "text"
  ],
  "prompt": "Analyze the provided image comprehensively.\nFocus on: {{analysis_dimensions}}\nDistinguish observations from interpretations.\nReturn the result as {{output_format}}.",
  "isTemplate": true,
  "variables": [
    {
      "key": "analysis_dimensions",
      "label": "Analysis dimensions",
      "defaultValue": "composition, lighting, colors",
      "required": true
    },
    {
      "key": "output_format",
      "label": "Output format",
      "defaultValue": "a concise report with headings",
      "required": true
    }
  ],
  "models": [
    "Model Agnostic"
  ],
  "language": "en",
  "notes": "Requires image understanding; OCR and structured output reliability vary by model. Check uncertain readings against the source.",
  "notesZh": "需要图像理解能力；文字识别及结构化输出可靠性依模型而异，请对照原图核查。",
  "createdAt": "2026-12-01T00:00:00.000Z",
  "updatedAt": "2026-12-01T00:00:00.000Z"
}
```
