# Prompt & Skill 维护指南

## 定位与领域

跨领域 AI 工程资源管理工具，只收集、编辑、预览、复制、导入和导出数据，不执行文档指令，不提供 Agent Runtime。两个领域显示名称（含中文界面）均为 `Prompt & Skill`，不增加 Design 工具或收藏功能。

| 领域 | 注册 ID | 规范路由 | 类型 |
| --- | --- | --- | --- |
| Design | design-prompt-skill | /design/prompt-skill | Prompt、Skill |
| Development（已有分类 dev-test） | development-prompt-skill | /development/prompt-skill | Prompt、Skill、Design |

应用使用 HashRouter，实际地址带 `/#/`。此前只有 Design（原 Image & Design）的 `/prompt-skill` 和 `/tools/:toolId` 通用路由，未存在 Development 实现，也未发生重复注册。继续使用扁平名称路径无法同时确定两个领域，因此规范路径增加模块前缀。React Router 显式路径覆盖动态分类匹配，不新增 Design 子路由。`/image-design/prompt-skill`、`/prompt-skill`、`/image-prompts`、`/tools/image-prompts`、`/tools/prompt-skill`、`/tools/image-design-prompt-skill` 兼容 replace 跳转至 Design 领域；旧工具 ID 在 `getToolById` 中作为别名解析。新 ID 的 `/tools/:toolId` 同样跳转规范地址。

工具在 `src/registry/index.ts` 注册，共用入口卡片、全局搜索、目录与双语元数据。registry 校验 ID 和路径唯一性，并显式校验两个模块路径。`navigation.ts` 的 `getRouteTool` 按注册路径解析工具，页面标题、Breadcrumb 与父模块导航使用同一映射。

## 共享实现

所有代码位于 `src/features/prompt-skill/`。`index.tsx` 是共享页面，接收 domain，以 domain 为 key 重建领域内编辑、搜索、筛选和排序状态。两个领域共用 Sidebar + Main 布局：分类和标签位于侧栏，内容类型位于线性 Tabs，顶部仅保留搜索与统一新增入口，不增加大标题区域。

- `components/PromptSkillCard.tsx`：三种类型及两个领域共用，列表不渲染正文。
- `components/ResourceForm.tsx`：共享模态框和文档编辑表单，图像 Prompt 保留原高级 `PromptForm`。
- `components/ResourceDetailModal.tsx`：文档详情、Raw / Preview、来源、文件名、复制和 Markdown 下载；图像 Prompt 保留原 `PromptDetail`，并补充共享安全 Markdown 预览与原文导出。
- `components/SkillMarkdown.tsx`：唯一安全 Markdown 渲染链，详情打开后懒加载。
- `domain.ts`、`storage.ts`：统一验证、搜索、快照迁移和持久化；没有 DesignRepository 或第二套存储实现。
- `config.ts`：领域支持类型、持久化 Key、按类型分类列表、类型名称与默认导出文件名。
- `markdownFile.ts`：共享 Markdown 文件读取验证。

Development 的 Prompt / Skill 使用 16 项软件工程分类，Design 使用 14 项设计分类。分类 ID 稳定生成于配置；保留旧 task/categoryId 模型，其中 development 的 task 是兼容分组 `preparation`，实际分类通过 `development/*` 的 categoryId 区分，不将 Design 当作分类。切换类型保留正文和元数据；原分类不适用时清空分类选择并提示重新选择，不静默保存错误组合。Tags 补充技术栈和风格。

## 数据模型与校验

`types.ts` 使用 `PromptResource | SkillResource | DesignResource` 可辨识联合，共用 `BaseResource`。Design 仅扩展文档类型标识，复用 Skill 的静态 Markdown 字段，无独立仓库。共享字段包括 id、可选 domain/fileName、title/description（含可选双语元数据）、task/categoryId、tags、useCases、styles、inputTypes、outputTypes、sourceUrl、createdAt/updatedAt。保留原 media、language、notes 等字段。

Prompt 原文继续位于 `prompt`，保留 negativePrompt、模板变量、models、parameters 等历史属性；Skill/Design 原文位于 `content`。Skill 保留 skillName、platforms、dependencies、version 和 references。原文复制及导出不根据 HTML 重建内容。fileName 可选，缺少时分别使用 prompt.md、SKILL.md、DESIGN.md。

`validateResource(value, expectedDomain)` 验证领域和类型合法组合、分类、文件名、日期和来源；`parseResourceLibrary(snapshot, domain)` 在读取、导入和写入时校验当前领域，不接受跨域快照。缺少 domain 的历史记录仅按其存储所属领域补齐，不根据正文自动推断 Design；缺少 type 的历史记录保持 Prompt。新增领域或类型时扩展类型联合、config、校验分支和种子加载入口，并补充测试，不复制页面。

## 持久化与迁移

- 图像领域继续使用 `web-box:image-prompts:v2`，回退读取 `web-box:image-prompts:v1`。
- Development 使用 `web-box:prompt-skill:development:v2`，不读取图像旧 Key。
- 共用 version 2 的 `{version, seedVersion, prompts, deletedIds}` 信封，prompts 为兼容历史备份保留的混合数组名。
- 图片 IndexedDB `web-box-image-prompts/media` 仍沿用原实现，不移动或删除旧媒体。

迁移支持 v1 数组和 v1/v2 快照，保留 ID、正文、分类、标签、来源、时间和编辑结果；旧 previewImage 映射 example 媒体。迁移幂等、重复 ID 原子拒绝；不删除旧 Key，不清空存储。读取错误时保留原存储并禁用写入；成功写入后才发布 React 状态。内置数据与用户覆盖层按 ID 合并，删除用 tombstone，不重复导入种子。跨标签页监听当前领域 Key。

## 内容维护、收集与复用

图像 Prompt 位于 `data/prompts/*.json`，Skill 位于 `data/skills/*.json`；`data/load.ts` 仅在进入图像领域后请求这些 JSON 分包。Development 默认空库，无虚构来源或自动插入示例。未来 Development 种子应独立组织并仅在对应领域按需加载，使用稳定 ID。

Prompt 可以直接粘贴工程指令、代码块、Markdown 和模板变量。Skill 可以粘贴完整 SKILL.md，包括 YAML Frontmatter 和任意章节；附属脚本只记录来源/引用，不安装。Design 可以收集任何有效 DESIGN.md 文本，不强制模板，不因代码块或 AI 指令改变类型。

Development 三种类型及图像 Skill 的共享文档表单支持 `.md` / `.markdown` 文件，大小上限 2 MiB，保留原文件名和完整原文换行，不改写结构。无效扩展名、空内容、NUL、读取失败和过大文件明确报错；导入只更新草稿，保存前不覆盖已存记录。导入后可补充标题、说明、分类、标签和来源。图像 Prompt 高级表单继续支持原 JSON 工作流和粘贴正文。

详情复制完整原文，Download 使用原 fileName 或类型默认名，输出 UTF-8 text/markdown Blob。JSON 备份保留所有字段与媒体，导入按 ID 合并并在成功写入后更新界面。来源通过可选 sourceUrl 管理，支持任意合法 HTTP/HTTPS 地址，不限 GitHub；具体文件原链接可直接保存。本次未添加远程抓取代理。

搜索覆盖标题、双语说明、分类、标签、正文、文件名与来源，使用已有过滤器并延迟计算搜索查询；不建立新索引。类型切换保留仍有效的分类和单选标签，失效分类回退至全部分类，失效标签清空；搜索保留。领域切换重置所有页面状态。排序继续支持更新时间、创建时间与字母顺序。

## Markdown 安全与性能

复用 react-markdown + remark-gfm，skipHtml 禁用原始 HTML，无 rehype-raw、eval、Shell 执行、CSS 注入或工具调用。Frontmatter 只作为文本呈现，不解析 YAML 对象。链接只接受严格校验的 HTTP/HTTPS，拒绝凭据与危险协议，使用 noopener noreferrer。远程图片显示替代文本，不自动请求；Mermaid 以文本代码块展示。采集的设计文档不会修改当前应用主题。

路由、表单、详情和 Markdown 渲染器继续按需加载；共享组件不静态导入领域种子正文，不引入第三方依赖。卡片列表仅展示简短元数据，正文在详情渲染。

## 验证与实施报告

修改文件涵盖 App、registry、navigation、Breadcrumbs、GlobalNavigation、双语工具目录、共享 types/domain/storage/index、ResourceForm、ResourceDetailModal、PromptSkillCard、i18n、data/load 与两份模块测试；新增 config.ts 和 markdownFile.ts；更新本指南，不建立独立文档体系。

运行 `npm run typecheck`、`npm run lint`、`npm test`、`npm run build`。新增测试覆盖领域类型约束、跨领域拒绝、Design 原文和文件名往返、文件边界、Development 路由创建与刷新和过滤隔离，继续复用旧迁移、复制导出及安全渲染测试。

体积对比使用原工作区已有 dist 基线及本次生产构建，脚本 `scripts/build-metrics.mjs` 输出 `.build-analysis/before-development.json` 与 `after-development.json`。基线首屏 JS 384,666 B / gzip 123,570 B，全部 JS 1,271,231 B / gzip 347,796 B。基线来自本次修改前已有产物，没有重新检出旧提交构建。

限制：尚未进行真实浏览器桌面/移动端视觉验收；DOM 测试验证交互与主题切换。Development 无内置示例；无远程正文抓取；不支持完整 Skill 文件包或 Mermaid 图形执行。


### 本次构建体积

| 指标 | 修改前已有产物 | 修改后 | 增量 |
| --- | ---: | ---: | ---: |
| 首屏 JS | 384,666 B | 386,431 B | +1,765 B |
| 首屏 gzip | 123,570 B | 123,915 B | +345 B |
| 全部 JS | 1,271,231 B | 1,279,434 B | +8,203 B |
| 全部 gzip | 347,796 B | 350,228 B | +2,432 B |

500 kB 以上分包仍为 0。Markdown 渲染器保持约 146.56 kB 的独立懒加载分包，没有提高告警阈值。最终数值以 after-development.json 为准。


### 最终检查结果

- TypeScript：通过。
- ESLint：通过。
- 全量测试：112/112 通过。
- 最终 Prompt & Skill 专项回归（包含最后的 Prompt 预览/导出改动）：31/31 通过。
- 生产构建：通过，超出 500 kB 的分包为 0。
- `git diff --check`：通过。
- 日志位于被忽略的 `.build-analysis/final-tests.log`、`final-prompt-tests.log`、`final-build.log`。

本次没有删除或重建用户存储，没有增加依赖，也没有自动写入其他项目的 DESIGN.md。真实浏览器视觉验收尚未执行；远程导入与完整 Skill 文件包管理不在本次范围内。


## 导航布局重构（2026-12-02）

- 原页面将类型按钮、搜索、高级 Filters 面板、排序下拉、新增、导入导出及横向分类导航集中在顶部，子分类另用下拉框。
- 分类导航迁移至 232px 侧栏；平板缩至 220px。图像分类保留配置中的父子分组，Development 使用已有扁平分类，不人为增加层级。分类不显示数量，避免产生额外的计数口径。
- Tags 默认收起，保留原单选语义；选中后提供局部清除。侧栏及主内容独立滚动，切换筛选将列表恢复至顶部；详情开关不改动列表位置。
- 类型 Tabs 从 supportedTypes 生成，图像领域为 All / Prompt / Skill，Development 另含 Design。复用 typeConfig 名称及 categoriesFor 分类配置，未添加页面或路由。Tabs 支持方向键、Home、End、焦点与选中语义。
- 删除旧 Filters 面板、类型按钮组、子分类下拉、重复标题及常驻重置按钮；同时清理相关 options、导入和 CSS。原高级维度匹配函数仍保留，避免影响已有数据及领域测试。
- 三种已有排序规则置于 Tabs 右侧低权重图标菜单，导入导出继续放在更多操作菜单。新增跟随类型及兼容分类预填，仍打开原编辑模态框。
- 现有侧栏均绑定具体业务数据或路由，没有可直接套用的通用 Sidebar / Tabs 基础组件。本页面沿用 Keyboard Shortcuts 的紧凑导航和桌面/移动端分流模式、Carbon 语义变量，并直接复用 Resource 的 Modal；不修改其他模块的共享样式。两个领域与移动端共用导航渲染及同一个 query，未引入 UI 或状态依赖。
- 768px 以下使用现有原生 Modal 作为移动导航容器，支持 Escape、关闭按钮和触发器焦点恢复；恢复桌面宽度时关闭移动导航。搜索与新增保持同一行，Tabs 横向滚动，卡片按主区域实际宽度自动排布。
- Light / Dark 统一继承 cds 语义 token，选中项另有字重与边线标识，交互提供 focus-visible。原卡片、详情、Markdown、复制、文件导入导出及持久化模型未改动。
- 原页面没有 URL Query 筛选持久化；本次未引入或移除该机制，已有规范路径及历史别名仍通过测试。

验证覆盖筛选组合、有效分类/标签保留、失效分类回退、搜索保留、键盘切换、移动导航关闭及焦点恢复、按当前类型/分类新增、空状态重置，以及旧详情/编辑/复制/导入导出/领域隔离流程。真实浏览器多尺寸与明暗主题的视觉验收仍需单独进行；DOM 测试不替代视觉检查。


本次验证结果：TypeScript（tsc -b）、ESLint、git diff --check 通过；完整测试集使用 `node --experimental-strip-types --test --test-concurrency=1 tests/*.test.mjs` 串行执行，114/114 通过（包含 18 项 Prompt & Skill UI 测试）。生产构建成功，Prompt & Skill JS 分包约 19.29 kB（gzip 6.96 kB），没有新增大型依赖，编辑器、详情和 Markdown 仍独立分包。本地浏览器预览被浏览器安全策略拒绝，未绕过限制；多尺寸和明暗主题的真实浏览器视觉验收仍未完成。


## Resource 侧栏统一（2026-12-03）

本节替代上一轮侧栏的独立尺寸和导航样式实现。顶部 Tabs、卡片、详情、编辑器、筛选函数和数据模型保持原职责。

### 实现分析与差异

Resource 原侧栏使用 256px 宽度，在 1055px 以下为 240px，767px 以下切换左侧原生 Drawer。标题固定，目录和 Tags 位于一个独立滚动区。目录行为是 32px 行高、文件夹展开按钮与路由链接分离，子树保持挂载，通过 Grid 动画及 inert 收起；现有目录图标是 Folder / FolderOpen / File，Tags 才使用旋转 Chevron。子树连接线、15px + 8px 缩进、选中背景和滚动条反馈均由原 resource.css 定义。

此前 Prompt & Skill 使用 232/220px 宽度、独立按钮高亮、原生 details 分类、独立标签按钮及居中 Modal 导航，与 Resource 并非同一实现。

### 共享 UI 与文件职责

- 新增 `src/components/ui/Sidebar/Sidebar.tsx`：SidebarContainer、SidebarNavigation、SidebarHeader、SidebarScrollArea、SidebarTreeNode、SidebarCollapsibleSection、SidebarTagOption、SidebarDrawerFrame 及受控 SidebarDrawer。仅依赖 React 和 lucide-react，不包含路由、Repository、书签或持久化代码。
- 新增 `src/components/ui/Sidebar/sidebar.css`：迁移 Resource 原侧栏、目录连接线、展开动画、Tags 和 Drawer 样式，保留 rl-* 类名以兼容既有样式选择器与测试。统一 sidebar-width 变量及平板断点，Prompt 的操作型导航节点补充与 Resource 链接节点等效的样式，不使用全局元素覆盖。
- 修改 `src/features/resource/components/ResourceSidebar.tsx`：通过共享组件渲染原导航；ResourceTreeNode 仅负责 NavLink 和 URL 查询的业务适配。保留分类数量、目录展开偏好、定位选中目录、全部收起、多选 Tags 和 AND/OR 语义。
- 修改 `src/features/resource/ResourceLibrary.tsx`、`resource.css`：接入共享容器和 DrawerFrame，移出侧栏样式；Resource 业务数据、种子加载和路由逻辑保持原实现。
- 新增 `src/features/prompt-skill/components/PromptSkillSidebar.tsx`：两个领域共用的业务适配层。图像分类保留配置层级，Development 为一级列表；页面统一管理展开状态、分类和单选标签，桌面与移动端共用。
- 修改 `src/features/prompt-skill/index.tsx`、`prompts.css`、`i18n.ts`：移除原独立目录渲染、All Categories 入口及其文案、侧栏宽度、按钮、Tags 和滚动条重复样式。仅保留主内容布局及侧栏高度适配。
- 更新 `tests/prompt-skill-ui.test.mjs`：覆盖共享节点选择、目录展开与筛选分离、滚动反馈、根入口保留 Type/Search/Tags、失效分类回退和移动关闭焦点恢复。

### 最终行为与兼容边界

Prompt & Skill 标题作为唯一根入口，仅清除 task/categoryId；保留当前领域、Type Tab、搜索、标签和排序。移除 Categories + All Categories 的重复结构。Tags 默认折叠，使用 Resource 同款勾选列表，但业务仍是原来的单选，不引入多选模式或标签管理功能。

明暗主题统一使用原有 cds 语义变量；共享目录、连接线、Chevron、Hover、Active、focus-visible、reduced-motion 和滚动条规则。尺寸与断点由共享样式定义，移动端使用与 Resource 同款左侧 Drawer，支持关闭、Escape 和焦点恢复。导航仅一个滚动区，未添加嵌套滚动列表。

Resource 继续保留自身导航链接和查询参数、管理入口及数据操作；Prompt & Skill 不引入 Resource 业务数据、Repository 或书签种子。没有增加依赖或改变模块路由，详情、编辑、Markdown 与种子分包仍懒加载。

### 验证与限制

TypeScript、ESLint、生产构建和 diff 检查已通过。生产输出新增共享 Sidebar JS 约 3.81 kB（gzip 1.39 kB），共享 CSS 约 9.16 kB（gzip 2.07 kB）；没有新增大型 Chunk。相关 UI 回归初次执行 34/34 通过。最终完整测试集串行执行完成：114/114 通过，0 失败，包含本次增强的 Prompt & Skill 导航断言及 Resource 完整 UI 回归。最终生产构建成功，git diff --check 通过。

本次未执行真实浏览器截图验收。此前本地预览访问被浏览器安全策略拒绝，因此不将 DOM 测试或共享 CSS 复用声称为已完成的多尺寸、明暗主题像素级视觉验收。共享 UI 的抽取扩大了复用范围，Resource 回归测试用于防止目录、标签和滚动行为退化。
