# Image Prompt 卡片重构记录

> 此文记录前一阶段的画廊视觉重构。后续已采用紧凑卡片，当前结构及交互以 [IMAGE_PROMPTS.md](../IMAGE_PROMPTS.md#紧凑卡片与详情--compact-cards-and-details) 为准：标题、两行说明、分类和复制图标；管理操作位于详情。

## 原有问题

卡片直接输出四行正文，不优先使用用途说明；无图记录缺少视觉识别，有图记录直接展示多图与角色说明，缺少统一封面。20px 标题没有行数约束，全部标签直接展示，浏览大量内容时层次和密度不稳定。底部只有复制和更多菜单，缺少明确的详情按钮。

## 最终结构与范围

继续重构既有 PromptCard，不替换页面或分类体系。结构为 PromptCardCover（装饰插画或预览图、顶部遮罩、分类及图标）＋可点击内容（标题、说明、输入输出、标签）＋独立操作区（Copy Prompt、View Details、更多菜单）。现有正文复制反馈、详情、编辑、删除、复制副本及页面搜索筛选排序保持原回调。没有修改数据模型、存储、分类、API 或依赖。

保留 Uiverse.io by KSAplay 的来源注释，以及渐变天空、太阳光晕、分层山丘、树木剪影、水面与倒影的设计语言；去掉天气业务内容。卡片圆角 10px，无外框，轻量左下偏移阴影。标题 18px、至多两行；说明优先 description（中文界面优先 descriptionZh），为空回退原始正文文本，至多三行；标签最多三个，剩余显示 +N。输入输出摘要保留。

当前项目 DESIGN.md 以平面直角 Carbon 控件为基础；根据本次用户明确要求，仅提示词卡片采用圆角、装饰渐变和偏移阴影，其余按钮、页面和主题继续沿用既有规范，不修改全局设计文档。

## 封面与主题映射

`data/coverThemes.ts` 维护稳定的视觉映射，复用项目现有分类，不改变业务标签：

| 既有任务 / 二级操作 | 共享场景 | 色彩 / 图形 |
| --- | --- | --- |
| generation | landscape | 粉色暖黄、太阳山丘、水面倒影、树木 |
| understanding | analysis | 青绿蓝、网格、识别框、扫描线 |
| editing | layers | 蓝青、叠层图像 |
| transformation | transfer | 紫洋红、交叠形态 |
| enhancement | light | 深蓝金色、光晕与锐化星形 |
| visual-design | design | 靛蓝青绿、网格排布 |
| asset-generation | assets | 紫橙、几何图形构成 |
| preparation | crop | 青蓝、取景与裁剪框 |
| enhancement/image-restoration | restoration | 灰蓝浅绿、像素重组 |
| transformation/sketch-to-image | illustration | 紫橙、插画色块 |
| editing/image-composition | composition | 珊瑚紫、分层剪影 |
| 未知分类 / 图片加载失败 | abstract | 中性渐变、抽象几何 |

封面按 output、example、after、reference、input、before 顺序选择首张合法图片；兼容旧 previewImage 的既有迁移，不新增字段。无合法图像时显示任务插画；实际图片读取或加载失败后使用中性封面。换图重置错误状态，支持远程图片与 IndexedDB 图片，不依赖随机外部图片服务。

封面与详情共享 PromptImage，统一懒加载、异步卸载保护和对象 URL 释放。详情保留全部图片角色和说明。封面渲染器不读写提示词业务数据。

## 主题与响应式

内容表面、标题、描述和操作沿用 --cds-* tokens。深色模式跟随 root data-theme，只降低装饰 SVG 的亮度和饱和度，不对用户预览图应用滤镜，不新增主题状态。

封面固定 16:9，卡片总高度随内容自然变化。网格使用 auto-fill、minmax(min(100%,260px),1fr)，24px 间距，为偏移阴影预留内边距。auto-fill 保留空列，最后一张卡片不跨列拉伸；同一行通过 stretch 和 flex 内容对齐底部操作。长标题、描述和标签均允许断行并限制预览行数，不新增 Masonry 依赖、侧边栏或视图切换。

卡片主体和底部按钮互为独立节点，无嵌套交互元素；更多菜单在卡片内部向上展开，避免 overflow:hidden 裁切。保留可见键盘焦点、原生按钮行为及菜单语义；图标提供 aria-label，装饰 SVG aria-hidden，图形和遮罩 pointer-events:none。Hover 仅轻微上移，reduced-motion 禁用过渡和位移。

## 冗余清理

移除 prompts.css 中旧 .ip-card、.ip-category、四行正文预览、无上限标签及旧操作区样式，集中到独立作用域的 components/prompt-card.css。移除 PromptMedia 内部重复的图片读取器，复用 PromptImage。不删除其他模块共享设施，无收藏或 Resource 仓库依赖。

## TypeScript

`npm run typecheck` 通过；最终生产构建中的 tsc -b 也通过。

## Lint

`npm run lint` 通过。

## 测试

本模块 18 项测试通过；新增三项测试覆盖图片优先级/安全 URL/失败回退/换图恢复、说明回退/标签折叠/文本转义/独立操作，以及任务主题与二级主题映射。调整原有双语用例以验证本地化说明，同时在详情核对原始英文正文。真实路由用例确认 Copy Prompt 复制完整模板、复制不打开详情、View Details 打开原有 Dialog。最终全量 `npm test`：99 项通过、0 失败、0 跳过，约 103 秒。既有测试仍输出 Vite WebSocket 端口及 React act 提示，不影响通过结果。

## 生产构建与体积对比

使用同一环境在修改前后执行 ANALYZE_BUILD=1 的生产构建，再用 scripts/build-metrics.mjs 的 Node gzip 口径比较（十进制 KB）：

| 项目 | 修改前 | 修改后 | 增量 |
| --- | ---: | ---: | ---: |
| Image Prompts JS | 35.330 KB | 42.285 KB | +6.955 KB |
| Image Prompts JS gzip | 11.607 KB | 14.059 KB | +2.452 KB |
| Image Prompts CSS（Vite 输出） | 4.64 KB | 11.52 KB | +6.88 KB |
| Image Prompts CSS gzip（Vite 输出） | 1.36 KB | 3.04 KB | +1.68 KB |

八个任务数据分包不变；无新增第三方依赖、Base64 图片常量、动画或插画资源包。路由仍按需加载，新增内容属于路由分包。构建未出现超过 500 KB 的分包，未修改 chunkSizeWarningLimit。依赖闭包分析确认 Image Prompts 不加载 Resource 仓库或书签种子。报告保存在被忽略的 `.build-analysis/prompt-cards-before.json`、`prompt-cards-after.json` 和 `modules.json`。

## 实际文件清单

### 新增

- src/features/image-prompts/components/PromptCardCover.tsx
- src/features/image-prompts/components/PromptImage.tsx
- src/features/image-prompts/components/prompt-card.css
- src/features/image-prompts/data/coverThemes.ts
- docs/image-prompt-card-refactor.md

### 修改

- src/features/image-prompts/components/PromptCard.tsx
- src/features/image-prompts/components/PromptMedia.tsx
- src/features/image-prompts/i18n.ts
- src/features/image-prompts/prompts.css
- tests/image-prompts-ui.test.mjs
- IMAGE_PROMPTS.md

### 删除

无文件删除；仅移除旧卡片样式和重复图片加载代码。

## 验证限制与后续事项

用户通过 Escape 停止了 Computer Use，随后未继续控制 Chrome。因此本次未完成真实浏览器的桌面/移动视觉、阴影与菜单裁切核验。已验证的结果来自生产构建、代码检查及 jsdom 交互测试，不能替代视觉验收。开发预览服务器已启动在 <http://127.0.0.1:5173/#/image-prompts> 。

当前没有待确认的实现决策；10px 圆角与偏移阴影是本次用户要求的卡片局部例外。装饰插画仅表示任务类别，不应当作提示词真实生成示例。外部图像是否可访问仍取决于来源，失败时自动回退。
