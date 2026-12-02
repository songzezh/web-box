# Prompt & Skill（提示词与技能）维护指南

## 定位与入口

在 Image & Design 下统一记录图像生成、编辑、分析、摄影、视觉设计、图形处理及自动化工作流资源。Prompt 是可直接提交给模型的指令；Skill 是包含流程、输入输出、工具、约束和质量标准的可复用任务规范。应用只管理、浏览、复制和导出这些数据，不执行或安装技能。

规范路由为 `/prompt-skill`（HashRouter 中为 `/#/prompt-skill`）。`/image-prompts` 和 `/tools/image-prompts` 使用 replace 重定向；`/tools/prompt-skill` 仍由已有工具路由处理。默认英文，中文资源由路由内字典提供。

## 数据位置与模型

实现位于 `src/features/prompt-skill/`。`types.ts` 定义 `BaseResource`、`PromptResource`、`SkillResource` 和 `PromptSkillResource = PromptResource | SkillResource`，以 `type` 可辨识联合区分正文及专属字段，不与 Resource Library 的 Resource 混用。

共享字段：`id`、`title`、可选 `description`、`titleZh`、`descriptionZh`，以及 `task`、`categoryId`、`tags`、`useCases`、`styles`、`inputTypes`、`outputTypes`、`createdAt`、`updatedAt`。保留原有媒体 `media`、语言 `language`、备注 `notes/notesZh` 及可选 `sourceUrl`，保证旧业务数据不丢失。数组未使用时使用 `[]`；日期使用 ISO 字符串。新建界面为不需填写的兼容字段提供默认值。

Prompt 专属：必填 `type: 'prompt'`、`prompt`；可选 `negativePrompt`、`models`、`usage`、`inputInstructions`、`outputInstructions`、`isTemplate`、`variables`、`parameters`、`exampleOutput`。模板仍支持安全的 `{{variable}}` 文本替换。

Skill 专属：必填 `type: 'skill'`、`content`；可选 `skillName`、`platforms: string[]`、`dependencies: string[]`、`version: string`、`references: { name: string; url: string }[]`。`content` 是原始 Markdown，不从渲染结果反向生成，也不会自动补写 Frontmatter。

`domain.ts` 中的 `validateResource` 是种子、本地存储、导入及保存的校验边界；`filterResources` 统一组合资源类型、关键词、分类及已有高级筛选。全文检索覆盖标题、双语说明、标签和各自正文。

## 分类

继续复用 `data/categories.ts` 的八组任务及子分类：Generation、Understanding、Editing、Transformation、Enhancement、Visual Design、Asset Generation、Preparation。它们已有图像生成、分析、修复、色彩、摄影和视觉设计等子分类，两类资源共享同一体系，不迁移原有分类 ID。`type` 表示组织形式，`task/categoryId` 表示领域，`tags` 表示细粒度主题。不要把 Prompt、Skill 加入主题分类。

## 新增与编辑

页面 Add Resource 先选择 Prompt 或 Skill；两种类型分别保留草稿，切换不会静默清空正文或高级 JSON 字段。共享字段包括标题、说明、分类、标签和来源。Prompt 保留原有完整高级编辑器；Skill 提供 Markdown 多行编辑、平台、依赖、版本和 References JSON。Use Skill Template 提供可选模板；已有内容替换前需要确认。可选字段没有实际内容时，详情中不显示空区域。

内置 Prompt 放在 `data/prompts/*.json`；Skill 放在 `data/skills/*.json`。`data/load.ts` 在进入路由后加载这些分包并校验。新增 JSON 文件会自动被 glob 发现；每条记录 ID 必须全局唯一、稳定，不能在更新时重新生成。

### 完整 Prompt 示例

```json
{
  "id": "prompt-product-lighting",
  "type": "prompt",
  "title": "Product Lighting Study",
  "description": "Generate a clean product photography lighting study.",
  "task": "generation",
  "categoryId": "generation/text-to-image",
  "tags": ["product", "lighting"],
  "useCases": [],
  "styles": [],
  "inputTypes": ["text"],
  "outputTypes": ["image"],
  "prompt": "Create a studio photograph of a ceramic cup with soft side lighting, neutral background, natural shadows and accurate material texture.",
  "negativePrompt": "No watermark or distorted geometry.",
  "models": ["Model Agnostic"],
  "usage": "Describe the product and intended advertising format before use.",
  "sourceUrl": "https://example.com/product-lighting",
  "createdAt": "2026-12-02T00:00:00.000Z",
  "updatedAt": "2026-12-02T00:00:00.000Z"
}
```

### 完整 Skill 示例

```json
{
  "id": "skill-product-lighting-review",
  "type": "skill",
  "title": "Product Lighting Review",
  "description": "Review lighting with a repeatable quality checklist.",
  "task": "generation",
  "categoryId": "generation/text-to-image",
  "tags": ["photography", "quality"],
  "useCases": [],
  "styles": [],
  "inputTypes": ["image-and-text"],
  "outputTypes": ["text"],
  "skillName": "product-lighting-review",
  "content": "---\nname: product-lighting-review\ndescription: Review product lighting.\n---\n\n# Product Lighting Review\n\n## Inputs\n- Source image\n- Intended usage\n\n## Workflow\n1. Assess exposure and shadows.\n2. Inspect texture and reflections.\n3. Recommend improvements.\n\n## Constraints\n- Preserve visual intent.\n- Do not alter the source image.\n\n## Output\nProvide observations, uncertainties and recommendations.\n\n## Quality Checklist\n- [ ] Exposure checked\n- [ ] Reflections checked\n",
  "platforms": ["AI agents"],
  "dependencies": [],
  "version": "1.0",
  "references": [{"name": "Reference workflow", "url": "https://example.com/workflow"}],
  "sourceUrl": "https://example.com/skill",
  "createdAt": "2026-12-02T00:00:00.000Z",
  "updatedAt": "2026-12-02T00:00:00.000Z"
}
```

## 存储与迁移

继续使用 localStorage Key `web-box:image-prompts:v2`、version 2 的 `{version, seedVersion, prompts, deletedIds}` 信封；其中 `prompts` 因备份兼容继续作为混合资源数组字段名。IndexedDB `web-box-image-prompts` 的 `media` store 及所有媒体引用不变。没有新的独立数据仓库。

`readLibrary` 优先读取 v2，再回退 `web-box:image-prompts:v1`。`parseResourceLibrary` 兼容 v1 数组、v1/v2 快照。缺少 `type` 的原记录通过克隆补为 `prompt`，ID、正文、来源、日期及其他有效业务字段不变。原 `previewImage` 按原逻辑转换为 example 媒体。转换幂等，重复 ID 原子拒绝。读取不覆盖旧数据；下一次成功保存时写入带类型的 v2 快照。旧 Key 不删除。读取失败时保留原存储并禁用写入，不以空数据覆盖。

内置 41 条 Prompt 已显式增加 `type: 'prompt'`，另有一条 Skill 示例。内置数据和本地覆盖层按稳定 ID 合并，删除仍用 tombstone；不会把内置资源重复复制进用户覆盖层。导入按 ID 合并、同 ID 替换，写入成功后才更新界面；跨标签页仍监听同一 Key。

## Markdown 与来源安全

仓库检查未发现 Wiki 实现或已有 Markdown 渲染器。新增唯一的 `react-markdown` + `remark-gfm` 渲染链，`SkillMarkdown.tsx` 仅在 Skill 预览时懒加载，详情及表单也分包加载。支持标题、列表、任务清单、表格、代码块、行内代码、引用和链接。Frontmatter 从完整正文中分离为可读文本区；不解析 YAML 对象、标签或别名，因此没有 YAML 代码执行或别名展开风险，原文不变。普通 Markdown 无需符合固定章节，也不宣称通过 Agent Skill 规范验证。

不支持原始 HTML，Markdown 中的脚本不执行。远程图片仅显示替代文本，不自动加载。外部链接只允许通过已有严格 HTTP/HTTPS 校验，拒绝危险协议、无效地址和凭据，并使用 `target="_blank" rel="noopener noreferrer"`。来源只显示在详情；References 同样校验。技能依赖只作为文本元数据，不安装、不运行、不自动访问或下载。

## 复制、导入与导出

卡片复制按钮根据类型复制完整 Prompt 正文或 Skill 原始 Markdown，不触发详情。详情 Copy Skill 包括 Frontmatter、换行与代码块；Preview / Raw 切换不会改写内容。Download SKILL.md 复用 Resource Library 的轻量 `download` 工具，以 UTF-8 `text/markdown;charset=utf-8` Blob 下载为 `SKILL.md`，对象 URL 延后释放。复制反馈复用现有模块即时提示。

JSON 导入导出同时覆盖两种资源及所有可选字段，媒体仍可嵌入备份并恢复到原 IndexedDB。导出默认名 `prompt-skill-v2.json`，继续兼容旧快照。目前不实现单独 `.md` 文件导入；可以在表单中粘贴原始 Markdown，保存前检查修改。复杂 Skill 的 scripts/references/assets 通过来源和参考链接记录，不管理文件包、不安装、不执行。

## 文件调整

- 整体迁移 `src/features/image-prompts/` 至 `src/features/prompt-skill/`，删除旧目录，保留媒体与装饰封面实现。
- 通用卡片改为 `components/PromptSkillCard.tsx`；新增 `ResourceForm.tsx`、`ResourceDetailModal.tsx`、`SkillMarkdown.tsx` 和 `data/skills/assessment.json`。
- Prompt 专属部分改为 `PromptForm.tsx`、`PromptDetail.tsx`，共享 `types.ts`、`domain.ts`、`storage.ts`、`data/load.ts`、`i18n.ts` 和样式扩展。
- 更新 App、registry、navigation、GlobalNavigation、Breadcrumbs、国际化类型和中英文目录。
- 两个模块测试改为 `tests/prompt-skill*.test.mjs` 并扩展迁移、混合筛选、草稿、复制导出及 Markdown 安全测试。
- 原模块两份阶段文档合并为本指南，避免继续维护过时说明；package.json/lock 增加唯一 Markdown 依赖链。

## 验证与限制

运行 `npm run typecheck`、`npm run lint`、`npm test`、`npm run build`。通过 `node scripts/build-metrics.mjs before-prompt-skill` 和 `node scripts/build-metrics.mjs after-prompt-skill` 比较产物，报告位于被忽略的 `.build-analysis/`。不提高 chunkSizeWarningLimit。具体结果见本次实施报告。

视觉延续原响应式卡片流、两行说明、低权重类型和分类行、原明暗主题变量；不增加侧栏、收藏或执行功能。自动化 DOM 测试验证两种主题切换；真实浏览器视觉验收需单独进行。

## 本次构建体积实测

同一工作区生产构建，以下为脚本统计的全部 JS 字节（不含 CSS），gzip 使用同一 Node 参数：

| 指标 | 重构前 | 重构后 | 增量 |
| --- | ---: | ---: | ---: |
| 首屏 JS | 384,329 B | 384,666 B | +337 B |
| 首屏 JS gzip | 123,411 B | 123,570 B | +159 B |
| 全部 JS | 1,110,538 B | 1,271,231 B | +160,693 B |
| 全部 JS gzip | 298,204 B | 347,796 B | +49,592 B |

超过 500 kB 的 JS 分包：0 → 0。SkillMarkdown 单独分包约 146.56 kB（Vite gzip 43.58 kB），只在 Skill 预览时加载；ResourceForm、ResourceDetailModal 均按需加载。没有新增代码高亮或 YAML 解析依赖，也没有调整构建告警阈值。

## 本次验证结果

- TypeScript：`npm run typecheck` 通过。
- Lint：`npm run lint` 通过。
- 全量测试：`npm test`，110/110 通过；模块专项测试 29/29 通过。覆盖旧路由、幂等迁移、来源校验、混合筛选、完整 Markdown 复制与导出、草稿保留及安全渲染。
- 生产构建：`npm run build` 通过，无超限分包；`git diff --check` 通过。
- 逐条比较旧版 JSON，41 条 Prompt 除新增 type 外完全一致。
- 真实浏览器的桌面和移动视觉验收未执行；明暗主题及双语行为已通过 DOM 交互测试。
