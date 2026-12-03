# Resource Library Overview

## 设计与实现

资源库根路径现为知识库式概览：简短介绍、内联统计、组织层级说明、按现有 Space 分组的一级分类入口、实际资源类型与使用指南。没有大型 Hero、统计卡片、图表、图片或额外筛选器。现有侧栏、卡片与数据管理功能保留。

分类入口整块可点击，使用统一 Folder 图标与弱分隔线。分类没有 description 字段，因此描述直接派生自已有子分类名称，或该分类的两条资源标题；空分类使用本地化提示。没有新增分类配置或修改 Schema。Tags 在示意树之外说明，不作为目录固定层级。

## 路由与导航

| URL | 行为 |
| --- | --- |
| `/resource`、兼容的 `/resources` | 概览首页；站点现有主导航无需更换链接 |
| `/resource/all` | 原有全部资源列表、工具栏及添加/导入/导出功能 |
| `/resource/spaces/:space/:category?` | 原有空间或分类列表，保留查询条件 |
| `/resource/tags/:id` | 原有标签结果；编辑或清除标签后进入 `/resource/all` |
| 旧根路径上的 `q/tags/type/status/source/sort` 查询 | replace 到 `/resource/all` 并保留参数，旧搜索书签继续有效 |
| 旧收藏等快捷路由 | 仍不恢复功能，清除条件后回到概览 |

没有新增 App 顶层路由或改写整个路由体系，继续由既有 `/resource/*` 和 HashRouter 处理。概览搜索使用原生表单提交，进入全库列表；侧栏标签选择从概览进入列表。首页标题清空查询、选择和排序，保留目录展开及展示偏好。移动抽屉在概览/列表切换提交后恢复新触发按钮的焦点。前进、后退及直接重新挂载路由通过测试。

## 数据来源与组件复用

`useLibrary` 的当前快照是唯一数据源。`overview.ts` 派生分组、一级分类、下级主题、资源示例、实际非空类型及统计；`ResourceOverview` 使用 `useMemo` 按快照变化更新，不重新加载种子或建立 Store。首页跳过列表筛选与排序；Repository、持久化、资源迁移、ID、URL 和关联均未修改。

复用既有 `countResourceMemberships`、`resourceTypes`、LocalizedText、Lucide 图标、资源列表、侧栏组件、移动抽屉和 URL 筛选机制。总数按资源实体 ID 统计；分类按 `parentId === null` 与其他层级区分，跨分类关联不会重复累计资源总数。

## 国际化与主题

所有新增文案、属性说明、统计标签与空状态均放入既有英文/简体中文 resources.json。分类名称沿用 en/zh 元数据和现有回退规则；语言切换即时生效。样式只使用现有 `--cds-*` 语义颜色、全局字体与焦点 token，无独立主题或依赖。布局设置桌面三列、中间宽度两列、手机单列；统计和长标题可换行。

## 降级与边界

- 空库、空目录及缺少子分类/示例均有提示。
- 存储错误继续显示现有错误通知与原始数据恢复导出，概览可显示现有回退快照，不覆盖损坏存储。
- 只展示一级目录入口，不复制完整侧树；更深层级继续使用原导航。
- 概览本身不恢复收藏、最近访问、稍后阅读、归档或 Collection 入口。
- 未增加数据迁移、数据请求、第三方依赖或其他模块布局变更。

## 修改文件

| 文件 | 用途 |
| --- | --- |
| src/features/resource/overview.ts | 当前快照的数据派生与统计 |
| src/features/resource/components/ResourceOverview.tsx | 概览内容、分类入口与搜索表单 |
| src/features/resource/ResourceLibrary.tsx | 概览/列表切换、旧查询兼容和抽屉焦点恢复 |
| src/features/resource/resource.css | 基于现有 token 的阅读式布局与响应式规则 |
| src/i18n/resources/en/resources.json | 英文文案 |
| src/i18n/resources/zh-CN/resources.json | 中文文案 |
| tests/resource-library.test.mjs | 动态统计、分类改名/增删、共享归属与非破坏性派生 |
| tests/resource-ui.test.mjs | 概览、搜索、历史、分类/标签、语言、空库及存储错误交互 |
| tests/pages.test.mjs | SSR 概览与原兼容路由断言 |
| docs/resource/README.md | 当前导航说明 |
| docs/resource/OVERVIEW.md | 实施报告 |
| docs/resource/overview-evidence.json | 验证范围与未完成的真实浏览器检查记录 |

## 验证结果

### Type Check

`npm run typecheck` 通过，最终 production build 同时执行 `tsc -b`。

### Lint

`npm run lint` 通过。

### Tests

`npm test` 全量 **127/127 通过**，无失败或跳过。包含分类入口与统计同步、全库搜索、标签、历史导航、旧查询兼容、双语、移动抽屉焦点、空库、损坏存储保护与原有 CRUD/筛选回归。测试中的 Vite WebSocket 及 React act 诊断未导致最终失败。

### Production Build

`npm run build` 通过，无新增依赖。概览随既有 Resource 页面分包加载。

### Bundle Size

与任务开始时的构建相比，初始静态 JavaScript：386901 → 393703 字节；gzip 124715 → 126737 字节（增加 2022 字节，主要为现有全局 i18n 命名空间中的双语文案）。Resource 页面 chunk 56645 字节，gzip 15603 字节，仍由既有 lazy route 加载。没有额外的数据集或第三方依赖。

### 真实浏览器视觉与响应式验收

**未完成，不标记通过。** 尝试在内置浏览器和 Edge 打开沙箱中的本地预览均返回连接超时；在沙箱外启动开发服务的授权被拒绝，未绕过该限制。没有实际完成 1440×900、390×844 的截图、明暗主题对比度、文本适配或键盘视觉焦点检查。JSdom 的交互与语言测试通过不等于像素级验收通过。

采用的 [frontend-design-direction 技能](C:/Users/admin/.codex/skills/ECC/skills/frontend-design-direction/SKILL.md) 明确要求 “Source inspection alone cannot pass this gate.” 因而 evidence 记录保留未验证状态，不伪造截图或 gate 通过结果。功能代码和项目检查已完成，后续仍需在能访问本地预览的浏览器中完成视觉验收。
