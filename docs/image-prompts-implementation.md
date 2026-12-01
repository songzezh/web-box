# Image Prompts 实现记录

## 交付结果

当前代码库原先不存在 Image Prompts。此次新增 `Image & Design` 可用入口及 `/image-prompts` 懒加载路由，兼容 `/tools/image-prompts`，并接入全局导航、面包屑、页面标题和双语目录。

模块为通用图像提示词知识库，覆盖从零生成、理解、编辑、转换、增强、设计、素材及预处理；无 API、Key、后台、收藏或侧边栏。内置 41 条英文实用指令，附中文标题、描述与说明。

## 分类与数据结构

八类主要任务、独立二级操作；Templates 使用 isTemplate 聚合。应用场景、视觉风格、模型、输入输出独立配置。通用模型支持图像/文本/JSON/代码/提示词输出、多角色媒体、负面提示词、变量及参数，没有必填摄影字段。

功能包括新增、编辑、删除、复制副本、复制正文、搜索、统一查询筛选、三种排序、JSON 导入导出、自动变量提取、默认值/必填规则、实时替换预览及分别复制。卡片按数据决定是否展示图像，正文四行预览，首次展示 24 条并逐步加载。

## 组件复用

沿用 registry 分类配置和 ToolCard 入口；沿用 Header、GlobalNavigation、Breadcrumbs、项目 i18n 和 Carbon 主题变量；详情及编辑复用原有 Modal、原生 Dialog 和 ModalWindowControls。没有添加第三方依赖或修改全局样式。Resource 模块的收藏、仓库和种子保持独立。

## 存储与迁移

内置 JSON 不可变，本地仅保存用户覆盖与删除标记。localStorage 使用独立 v2 key；上传图片使用独立 IndexedDB Blob store。保存成功后才更新界面；损坏存储不覆盖。

支持 v1 数组/快照及 previewImage → media/example 兼容，保留旧 key。导入整体校验、按 ID 合并，未来版本和无效数据拒绝。本地图片字节嵌入导出文件，恢复后生成新的 idb 引用。详细格式和完整数据示例见 [IMAGE_PROMPTS.md](../IMAGE_PROMPTS.md)。

## 性能与生产构建

- 主业务包：375.36 KB（未压缩），无超过 500 KB 的 JavaScript 分包。
- Image Prompts UI：35.32 KB，Vite gzip 报告 11.63 KB。
- 八个任务分包：各 4.40–8.32 KB。
- 动态模块依赖分析确认 Image Prompts 静态依赖链不含 resource/repository.ts 或书签 seeds。
- 路由外不加载知识库；当前 41 条在进入路由时加载所有任务分包以保证完整全文检索。未维护重复索引；卡片渐进渲染，图片懒加载，对象 URL 卸载释放。
- 构建报告：`.build-analysis/modules.json` 与 `.build-analysis/image-prompts.json`（被 gitignore 排除，可重新生成）。未提高构建告警阈值。

## TypeScript 检查

`npm run typecheck` 通过；生产构建也包含 tsc -b。

## Lint 检查

`npm run lint` 通过，无错误或警告。

## 测试

新增 15 项测试：41 条种子及完整分类、变量去重/默认/必填、字面文本替换、previewImage 迁移、备份往返及嵌套校验、全文搜索和组合筛选、无收藏依赖、真实挂载路由及分页、详情与模板复制、CRUD 持久化、双语主题、本地图片字节备份恢复。二进制测试使用内存 IndexedDB 替身，UI 测试使用 jsdom Dialog/Clipboard 替身。

最终全量 `npm test`：96 项通过、0 失败、0 跳过，耗时约 109 秒。其中本模块新增 15 项。既有测试过程中出现 Vite WebSocket 端口占用及 React act 提示，不影响最终通过结果；没有将这些提示当作浏览器视觉验证。

## 生产构建检查

`npm run build` 通过。使用 `ANALYZE_BUILD=1` 分析依赖；`node scripts/build-metrics.mjs image-prompts` 确认 oversized=0。继续使用既有 HashRouter，兼容静态部署。

## 限制与待完善

1. 浏览器自动化连接本地预览 `127.0.0.1:5188` 超时，未完成真实浏览器桌面/平板/移动视觉核验。响应式 CSS、双语/主题与主要交互有代码和 jsdom 验证，不能替代实际视觉验收。
2. 变量定义、参数和媒体角色等高级编辑字段当前使用 JSON 编辑器；可后续增加专用表单。
3. 未自动回收孤立 IndexedDB Blob；删除或失败导入可能留下未引用字节，避免误删共享图片。跨标签页最后写入覆盖，没有冲突合并。
4. 导出包含本地图片完整字节；外部 HTTP(S) 图片保留原 URL，不离线镜像远程资源。
5. v1 兼容要求记录已有通用必填元数据；未知摄影专属旧格式不能可靠自动映射。实现前仓库没有旧 Image Prompts 数据。
6. 当前规模在路由内加载全部任务内容；扩大到大型库时需增加自动生成轻量全文索引和详情按需加载。
7. 图片理解、OCR、透明背景、精确布局和 SVG 依赖实际模型能力，知识库只提供说明，不做在线验证。

## 实际文件清单

路径以仓库根目录为基准。没有删除项目原有文件。

### 新增（30 个）

- [IMAGE_PROMPTS.md](../IMAGE_PROMPTS.md)
- [docs/image-prompts-implementation.md](../docs/image-prompts-implementation.md)
- [src/features/image-prompts/components/PromptCard.tsx](../src/features/image-prompts/components/PromptCard.tsx)
- [src/features/image-prompts/components/PromptDetailModal.tsx](../src/features/image-prompts/components/PromptDetailModal.tsx)
- [src/features/image-prompts/components/PromptEditor.tsx](../src/features/image-prompts/components/PromptEditor.tsx)
- [src/features/image-prompts/components/PromptMedia.tsx](../src/features/image-prompts/components/PromptMedia.tsx)
- [src/features/image-prompts/data/categories.ts](../src/features/image-prompts/data/categories.ts)
- [src/features/image-prompts/data/inputTypes.ts](../src/features/image-prompts/data/inputTypes.ts)
- [src/features/image-prompts/data/load.ts](../src/features/image-prompts/data/load.ts)
- [src/features/image-prompts/data/models.ts](../src/features/image-prompts/data/models.ts)
- [src/features/image-prompts/data/outputTypes.ts](../src/features/image-prompts/data/outputTypes.ts)
- [src/features/image-prompts/data/prompts/asset-generation.json](../src/features/image-prompts/data/prompts/asset-generation.json)
- [src/features/image-prompts/data/prompts/editing.json](../src/features/image-prompts/data/prompts/editing.json)
- [src/features/image-prompts/data/prompts/enhancement.json](../src/features/image-prompts/data/prompts/enhancement.json)
- [src/features/image-prompts/data/prompts/generation.json](../src/features/image-prompts/data/prompts/generation.json)
- [src/features/image-prompts/data/prompts/preparation.json](../src/features/image-prompts/data/prompts/preparation.json)
- [src/features/image-prompts/data/prompts/transformation.json](../src/features/image-prompts/data/prompts/transformation.json)
- [src/features/image-prompts/data/prompts/understanding.json](../src/features/image-prompts/data/prompts/understanding.json)
- [src/features/image-prompts/data/prompts/visual-design.json](../src/features/image-prompts/data/prompts/visual-design.json)
- [src/features/image-prompts/data/styles.ts](../src/features/image-prompts/data/styles.ts)
- [src/features/image-prompts/data/useCases.ts](../src/features/image-prompts/data/useCases.ts)
- [src/features/image-prompts/domain.ts](../src/features/image-prompts/domain.ts)
- [src/features/image-prompts/i18n.ts](../src/features/image-prompts/i18n.ts)
- [src/features/image-prompts/index.tsx](../src/features/image-prompts/index.tsx)
- [src/features/image-prompts/newPrompt.ts](../src/features/image-prompts/newPrompt.ts)
- [src/features/image-prompts/prompts.css](../src/features/image-prompts/prompts.css)
- [src/features/image-prompts/storage.ts](../src/features/image-prompts/storage.ts)
- [src/features/image-prompts/types.ts](../src/features/image-prompts/types.ts)
- [tests/image-prompts-ui.test.mjs](../tests/image-prompts-ui.test.mjs)
- [tests/image-prompts.test.mjs](../tests/image-prompts.test.mjs)

### 修改（9 个）

- [src/App.tsx](../src/App.tsx)
- [src/components/Breadcrumbs.tsx](../src/components/Breadcrumbs.tsx)
- [src/components/GlobalNavigation.tsx](../src/components/GlobalNavigation.tsx)
- [src/i18n/resources/en/tools.json](../src/i18n/resources/en/tools.json)
- [src/i18n/resources/zh-CN/tools.json](../src/i18n/resources/zh-CN/tools.json)
- [src/i18n/types.ts](../src/i18n/types.ts)
- [src/navigation.ts](../src/navigation.ts)
- [src/registry/index.ts](../src/registry/index.ts)
- [tests/registry.test.mjs](../tests/registry.test.mjs)

### 删除

无。
