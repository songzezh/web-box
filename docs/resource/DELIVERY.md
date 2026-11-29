# Resource Library 交付报告

日期：2026-11-29。代码已写入当前工作区，未提交 Git、未发布线上站点。

## 1. 重构总结

Resource 已由静态外部导航升级为本地个人资源库。保留全局 Resource 导航、现有 HashRouter、i18next、主题机制及 IBM 设计变量。新增四个资源空间、递归分类树、资源管理、独立标签和集合、统一收藏、本地检索、三种视图、书签导入及完整备份。

入口为 `#/resource`，旧 `#/resources` 和八个 `#/resources/ext-*` 分类入口继续有效。没有迁移 Tools 功能，没有引入后端、认证、云同步或新的状态管理依赖。

## 2. 新旧架构差异

| 旧实现 | 当前实现 |
| --- | --- |
| 页面直接读取静态 registry | 页面通过领域服务和可订阅 repository 读写版本化资源库 |
| 每个资源只属于一个外部分类 | 唯一资源实体通过关联表连接多个空间/分类、标签和集合 |
| Tools 收藏是 ID 数组 | 工具与资源统一使用有实体类型的 FavoriteReference |
| 分类总览和外链卡片 | 双栏布局、递归侧栏、List/Grid/Table、管理和导入导出弹窗 |
| 无资源持久化和导入功能 | localStorage 原子元数据提交、IndexedDB 文件、备份恢复和失败回滚 |

UI、领域模型、解析、持久化、备份、导出及种子数据按职责拆分。`src/registry/index.ts` 保留为旧 API 和初始迁移来源。

## 3. 文件清单

完整新增及修改清单见本报告末尾。没有删除资源记录、字体文件、测试文件或其他模块；按后续要求，三个原始书签 HTML 已转换为结构化数据源后删除。原 `ResourcesPage` 的静态实现由同一路径内的兼容适配组件替换。

## 4. 数据模型

模型定义见 `src/features/resource/types.ts`。核心实体为 Space、Category、Resource、Tag、Collection、Source 和 FavoriteReference；分类、标签、集合分别使用独立关联表。资源空间从分类关联推导，不重复保存。资源类型与 active/read-later/archived 状态独立。

资源按保守规范化后的完整 URL 唯一；协议、路径、查询参数、片段的有效区别被保留。分类树使用稳定 ID 和 parentId，提交前检查循环、跨空间父节点和悬空关系。收藏通过 entityType 防止工具和资源 ID 冲突。

## 5. 三个附件的导入统计

| 文件 | 原始书签 | 文件内唯一 URL | 顺序合并新增 | 合并的重复记录 | 分类（不计空间根） | 无效 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| software_engineer_chrome_bookmarks_full.html | 150 | 140 | 140 | 10 | 87 | 0 |
| photographer_chrome_bookmarks.html | 138 | 120 | 116 | 22 | 81 | 0 |
| daily_life_chrome_bookmarks.html | 120 | 119 | 106 | 14 | 72 | 0 |
| 合计 | **408** | — | **362** | **46** | **240** | **0** |

原始 HTML 已完整转换为 `src/features/resource/data/source/bookmarks.source.json` 中的有序树，再生成运行时 `bookmarks.json`；三个原始 HTML 按后续要求不再保留。408 条书签的来源记录均保留，未仅选取示例。

`npm run resource:seed` 可重复转换和校验；再次运行后，种子及审计 JSON 的哈希保持不变。机器可读统计见 `src/features/resource/data/import-report.json`。

## 6. 重复资源合并

408 条原始书签合并为 362 个 URL 实体，合并了 46 条重复记录，但保留不同分类关联与原始来源。Google Calendar、Google Drive、Notion 等跨空间引用复用资源实体。相同域名的不同网址不会自动合并，HTTP 和 HTTPS 也不会无条件合并。

## 7. 旧资源与收藏迁移

- 原 registry 中的 10 项资源全部保留来源和 General Resources 分类关联。
- regex101、CyberChef、Photopea、Excalidraw 已存在于书签数据，复用其实体；其余 6 个 URL 新增。
- 原有两份 IBM Plex 本地字体和 OFL 许可文件保持原路径，并作为 Font 类型加入 Fonts 分类。
- 初始资源总数为 **370**，分类总数为 **249**，默认标签为 17 个。
- 旧工具收藏数组迁移为统一类型引用；旧 key 保留，不删除。最近使用工具 key 不变。
- 测试验证了旧收藏去重迁移、资源/工具同步、跨刷新所用持久化快照及失败保护。

以上是对真实项目内置数据的初始化结果及迁移代码的测试结果。没有读取或修改用户真实浏览器中的个人收藏，因此不报告未经核实的个人迁移数量。首次打开新版应用时执行迁移；已有新版快照不会被重新初始化。

## 8. 已实现功能

- 可折叠、独立滚动的侧栏；空间展开状态持久化；移动端模态 Drawer。
- 全部资源、收藏、最近访问、待读、归档、空间/分类、标签和集合入口。
- 本地组合搜索；空间、分类、类型、标签 AND/OR、收藏、状态、集合和来源筛选；七种排序。
- List 默认视图、Grid 和带多选的 Table；视图、排序及侧栏偏好持久化。
- 新增、编辑、详情、复制、打开、删除确认；分类关联增删及移动；收藏、标签、集合和状态批量操作。
- 标签规范化、搜索、创建、编辑、删除及合并；集合创建、重命名、删除及排序；分类创建、编辑、重设父级及删除。
- Netscape HTML 本地解析、文件/目录及重复统计预览、合并/跳过策略、确认和导入结果。
- JSON、Bookmark HTML 和 CSV 导出；JSON 包含本地文件字节并支持显式恢复。
- 字体预览文字、字体元数据、本地文件访问及收藏；用户文件存入 IndexedDB，不保存临时 Object URL 作为持久引用。
- 英文/简体中文、现有明暗主题、可访问名称、键盘焦点和弹窗焦点恢复。
- 非安全协议阻止、HTML 转义、CSV 公式注入处理；解析使用不挂载到页面的惰性模板，无默认远程图标/预览请求。

## 9. 验证结果

### Type Check

`npm run typecheck`：通过。两种构建也均执行 `tsc -b`。

### Lint

`npm run lint`：通过。没有禁用规则或放宽检查。

### Test

`npm test`：**68 项通过，0 失败、0 跳过（原重构验收；后续数据源替换验证见下文）**。新增核心/交互测试覆盖完整附件计数、解析层级与实体、保守 URL 规则、去重、跨空间、导入幂等、收藏同步、标签合并与 AND/OR、分类/集合删除、手动排序隔离、持久化、迁移、损坏存储保护、配额失败回滚、JSON/HTML 往返、二进制备份恢复与清理、危险协议、CRUD、批量状态、导入预览/取消、语言、表格排序和 Drawer 焦点恢复。解析最终安全调整另通过全部 14 项资源核心测试。

既有 i18n/theme、Tools 和快捷键等回归测试保留并通过。旧静态 Resource 页面断言已按新版真实交互更新，未删除测试以绕过失败。部分既有 Vite 测试服务仍输出 24678 端口占用提示，不影响用例结果。

### Production Build

`npm run build`：通过。未提高 chunk 告警阈值。

### GitHub Pages Build

`npm run build:pages`：通过，使用 `/web-box/` 基础路径及既有 HashRouter；字体文件引用使用 `import.meta.env.BASE_URL`。

### Seed Reproducibility

`npm run resource:seed`：通过全部 408 条完整性检查；再次转换前后两个生成 JSON 的 SHA256 一致。`git diff --check` 通过。

## 10. 维护文档

本目录包含 README、RESOURCE_ARCHITECTURE、RESOURCE_TAXONOMY、RESOURCE_DATA_MODEL、RESOURCE_MAINTENANCE、BOOKMARK_IMPORT_EXPORT 和 RESOURCE_MIGRATION，分别说明定位、组织维度、数据维护、字体、导入导出、备份和迁移策略。原 `docs/resources.md` 保留历史外部资源核验记录，并指向新版指南。

## 11. 尚未完成的验证及已知限制

- **实际浏览器视觉验收尚未完成。** 内嵌浏览器无法连接本机预览端口；本机 Chrome 自动化访问未获授权。不能宣称已实际检查桌面/手机截图、像素效果或原生字体渲染。
- IndexedDB 文件访问已经实现；二进制备份与回滚使用可注入文件存储进行测试。真实浏览器重启后的原生 IndexedDB 持久化仍需浏览器实测。
- Vite 主包仍有超过 500 kB 的告警（约 755 kB，gzip 约 195 kB）。没有隐藏该告警；后续可拆分种子初始化和 UI 加载。
- 元数据受 localStorage 容量限制。多标签页冲突为最后写入覆盖，没有协作式合并或云同步。失败写入会显示错误并保留上次提交。
- JSON 恢复是有确认的整体替换，不是任意两份库的自动三方合并。HTML 多根目录导入到所选空间；只有 JSON 能无损恢复跨空间及 Web Box 特有语义。
- 大型二进制 JSON 备份需要额外内存；孤立文件清理是成功提交后的尽力操作。未引入后台清理任务、缩略图服务或远程链接有效性检测。

## 12. 架构决策

1. 复用现有 localStorage 模式，使用单个版本化快照原子提交元数据；仅二进制文件使用 IndexedDB。
2. 收藏保存在同一资源库快照，Tools Hook 直接复用，避免维护两个当前收藏系统。
3. 首次初始化后固定 seedVersion，不用新默认数据覆盖用户编辑或复活已删除资源；未来模式版本需要显式迁移。
4. URL 及分类路径使用完整稳定身份编码，不依赖短哈希碰撞概率或中文路由名称。
5. 结构化源数据和来源独立保留；显示分类拆分本地化字段，品牌、用户标题及自定义标签不自动翻译。
6. 不猜测网站类型/标签，不把来源目录里的 Read Later 直接当成系统状态；用户可独立设置状态。
7. 以原生 dialog 实现模态和 Drawer，沿用现有组件行为与主题变量；不增加新 UI 或状态框架。
8. 保留旧路由和 registry API；实际个人浏览器迁移在应用首次加载时进行，而非通过开发脚本访问用户数据。

## 完整文件清单

以下清单记录本次重构文件；原始 HTML 按后续要求转换后移除。

### 修改文件

- `docs/resources.md`
- `package.json`
- `src/App.tsx`
- `src/components/Breadcrumbs.tsx`
- `src/features/command-cheatsheet/CommandCheatSheet.tsx`
- `src/hooks/useToolActivity.ts`
- `src/i18n/resources/en/resources.json`
- `src/i18n/resources/zh-CN/resources.json`
- `src/navigation.ts`
- `src/pages/ResourcesPage.tsx`
- `tests/commands-ui.test.mjs`
- `tests/i18n.test.mjs`
- `tests/pages.test.mjs`

### 新增文件

- `scripts/lib/bookmark-source.mjs`
- `src/features/resource/data/source/bookmarks.source.json`

- `docs/resource/BOOKMARK_IMPORT_EXPORT.md`
- `docs/resource/DELIVERY.md`
- `docs/resource/README.md`
- `docs/resource/RESOURCE_ARCHITECTURE.md`
- `docs/resource/RESOURCE_DATA_MODEL.md`
- `docs/resource/RESOURCE_MAINTENANCE.md`
- `docs/resource/RESOURCE_MIGRATION.md`
- `docs/resource/RESOURCE_TAXONOMY.md`
- `scripts/convert-bookmarks.mjs`
- `src/features/resource/ResourceLibrary.tsx`
- `src/features/resource/backup.ts`
- `src/features/resource/bookmarkParser.ts`
- `src/features/resource/components/Modal.tsx`
- `src/features/resource/components/ResourceEditor.tsx`
- `src/features/resource/components/ResourceManager.tsx`
- `src/features/resource/components/ResourceSidebar.tsx`
- `src/features/resource/components/ResourceTransfer.tsx`
- `src/features/resource/components/ResourceViews.tsx`
- `src/features/resource/data/bookmarks.json`
- `src/features/resource/data/import-report.json`
- `src/features/resource/domain.ts`
- `src/features/resource/exporter.ts`
- `src/features/resource/files.ts`
- `src/features/resource/presentation.ts`
- `src/features/resource/repository.ts`
- `src/features/resource/resource.css`
- `src/features/resource/types.ts`
- `src/features/resource/usePreference.ts`
- `src/features/resource/useResourceTranslation.ts`
- `tests/resource-library.test.mjs`
- `tests/resource-ui.test.mjs`

### 移除的原始输入

项目内的 `data/originals/daily-life.html`、`photography.html`、`software-engineering.html` 已转换后移除；下载目录原件不在本次操作范围。

## 后续调整：不保留原始 HTML

按用户要求，三个原始 HTML 已转换为 `data/source/bookmarks.source.json` 的有序文件夹/书签树后从项目移除。转换前已逐项比对全部目录、标题、URL、时间、图标元数据和顺序，结果一致。原始文件名仅保留为来源字段。

`npm run resource:seed` 默认只读取结构化源文件；`npm test` 从该文件在内存中重建 Netscape HTML，继续验证完整解析能力，并将结果与独立保存的生成 Seed 对照。没有用跳过解析或删除计数断言的方式规避文件缺失。

删除原始 HTML 后，Seed 生成通过，`bookmarks.json` 与 `import-report.json` 和调整前逐字节一致；完整测试 **69 项通过、0 失败、0 跳过**，生产构建通过。TypeScript 编译通过，原有主包体积告警保持不变。
