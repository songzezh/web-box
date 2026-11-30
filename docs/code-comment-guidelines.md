# Code comment guidelines / 代码注释规范

Explain intent and complexity while preserving behavior. Comments document the current implementation; planned README features must not be described as implemented.

解释设计意图与复杂逻辑，保持原有行为。注释描述当前实现，不得将 README 中的规划功能写成已实现功能。

## Language and terminology / 语言与术语

Write English first, then equivalent Simplified Chinese, without language prefixes. Keep identifiers, paths, API names and translation keys unchanged. Prefer a blank line between longer language paragraphs; short field comments may use consecutive lines.

先写英文，再写含义一致的简体中文，不添加语言前缀。标识符、路径、API 名称与翻译键保持原样。较长双语段落之间宜留空行，短字段说明可连续排列。

| Term | 项目统一含义 |
| --- | --- |
| registry / 注册表 | Tool/category metadata and legacy external links / 工具分类元数据及旧外部链接 |
| library / 资源库 | Versioned resource metadata snapshot / 版本化资源元数据快照 |
| space / 空间 | Top-level domain containing category trees / 包含分类树的顶层领域 |
| category / 分类 | Tool grouping or a resource tree node, according to module / 按模块区分工具分组或资源树节点 |
| tag / 标签 | Normalized global topic identity / 规范化全局主题标识 |
| collection / 集合 | Independent user-managed resource grouping / 独立的用户资源分组 |
| snapshot / 快照 | Shared committed repository state / 仓库共享已提交状态 |
| draft / 草稿 | Mutable copy prepared for validation/commit / 待验证与提交的可变副本 |
| chord / 组合键 | Keys pressed together / 同时按下的按键 |
| sequence / 顺序按键 | Steps entered consecutively / 依次输入的步骤 |
| provenance / 来源记录 | Original imported/built-in metadata / 原始导入或内置元数据 |

## Scope and ownership / 范围与归属

Maintain comments in owned TS/TSX/JS/MJS/CSS/HTML, supported configuration files and workflows. Exclude dependency trees, build outputs, generated bookmark seeds/reports, lockfiles, binary assets and external source copies. Preserve Uiverse adaptation credits in owned components.

维护自主源代码 TS、TSX、JS、MJS、CSS、HTML，以及支持注释的配置和工作流。排除依赖目录、构建输出、生成书签种子与报告、锁文件、二进制资源及外部源码副本。自主维护的 Uiverse 适配组件须保留来源署名。

The root `@/components/ui/` directory contains unused external UI templates outside the actual `src` alias, as documented in `resource/RESOURCE_ARCHITECTURE.md`; do not treat those copies as maintained application components without an explicit ownership decision.

根目录 `@/components/ui/` 是实际 `src` 别名之外、未使用的外部 UI 模板，详见 `resource/RESOURCE_ARCHITECTURE.md`。在明确维护归属前，不将这些副本视为自主应用组件。

## File comments / 文件级注释

Use a concise `@file` block for independent source responsibilities. Describe consumers, persistence boundaries or environmental constraints only where they aid maintenance. Do not repeat every export or invent authors, dates or versions. CSS, HTML and YAML use their native comment syntax.

对具有独立职责的源文件使用简洁 `@file` 注释。仅在有助维护时说明消费者、持久化边界及环境约束。不重复列举全部导出，不虚构作者、日期或版本。CSS、HTML 和 YAML 使用各自原生注释语法。

```ts
/**
 * @file Resource transformations; persistence belongs to the repository.
 *
 * 资源转换模块；持久化由仓库负责。
 */
```

## Public APIs and JSDoc / 公共接口与 JSDoc

Document exported functions, meaningful internal algorithms, components, hooks and model types. Explain inputs, defaults, mutation, returned values, failure propagation and browser dependencies when relevant. Use `@param`, `@returns`, `@throws`, `@typeParam`, `@remarks` and examples only when supported by the implementation. Put each tag's English description before its Chinese continuation; do not duplicate tag names just to translate them.

为导出函数、有意义的内部算法、组件、Hook 及模型类型编写说明。按实际需要解释输入、默认值、修改行为、返回值、异常传播和浏览器依赖。仅在实现支持时使用 `@param`、`@returns`、`@throws`、`@typeParam`、`@remarks` 和示例。每个标签先写英文描述，再写中文续行，不为翻译重复标签名。

```ts
/**
 * Copy the exact text through an injected clipboard writer.
 *
 * 通过注入的剪贴板写入接口复制原文。
 *
 * @param text - Original text without display decoration.
 * 不含展示装饰的原始文本。
 * @returns Resolves after the write; denied writes reject.
 * 写入完成后成功返回；写入被拒绝时向上传播异常。
 */
```

A `@throws` statement must describe an actual throw/rejection. A risk label in command data is presentation metadata, not an execution guarantee. Do not claim unmeasured complexity, automatic retry, transactional storage across localStorage/IndexedDB, or guaranteed security.

`@throws` 必须对应实际抛出或拒绝。命令数据的风险标签仅为展示元数据，不是执行保证。不得声称未经分析的复杂度、自动重试、localStorage 与 IndexedDB 跨存储原子事务或安全保证。

## React components and JSX / React 组件与 JSX

Explain whether a component is controlled, which parent owns state, what props mean and what optional props default to. For inline prop types, the component JSDoc may explain the contract; named reusable prop interfaces should document meaningful fields individually. Add JSX region comments around navigation, filters, empty/error states and conditionally mounted dialogs, not every tag.

说明组件是否受控、哪个父级拥有状态、属性业务含义及可选属性默认值。内联属性类型可在组件 JSDoc 中说明契约；命名可复用 Props 接口应分别说明有意义的字段。在导航、筛选、空错误状态及条件挂载对话框处添加 JSX 区域注释，不逐标签注释。

```tsx
{/* Mount details only while selected; cleanup restores trigger focus.
    仅选中时挂载详情；清理函数恢复触发元素焦点。 */}
```

Document native `dialog`, focus restoration, `aria-hidden` and `inert` according to actual handling. Do not claim that a jsdom substitute verifies the browser top layer or real visual layout.

按真实处理方式说明原生 `dialog`、焦点恢复、`aria-hidden` 与 `inert`。不得声称 jsdom 替身验证了浏览器顶层行为或真实视觉布局。

## Hooks and side effects / Hook 与副作用

Explain initialization sources, dependency-driven timing, subscription cleanup, stale-result guards and persistence behavior. Distinguish a shared external-store snapshot from per-hook state. Describe failed writes and fallback values accurately; a catch block does not imply another instance retains state. Cleanup guards do not cancel pending promises.

说明初始化来源、依赖驱动的执行时机、订阅清理、过时结果防护及持久化行为。区分共享外部存储快照与各 Hook 自有状态。准确描述写入失败与回退值；catch 不代表其他实例仍保留状态。清理标记不会取消待完成 Promise。

Do not change dependency arrays, callback identity, state initialization or event ordering during a comment-only edit.

仅修改注释时，不改变依赖数组、回调标识、状态初始化或事件顺序。

## TypeScript models and data / TypeScript 模型与数据

Explain stable IDs, discriminants, references, optional values, normalization rules and version constraints. Keep `zh`, `zh-CN` and i18next key conventions distinct. For large static command/Vim catalogs, document their maintenance contract once instead of repeating a comment on every literal record.

说明稳定 ID、判别字段、引用、可选值、规范化规则和版本约束。区分 `zh`、`zh-CN` 及 i18next 翻译键约定。大型静态命令与 Vim 目录应集中说明维护契约，不对每条字面量机械重复注释。

Ordinary JSON must remain JSON. Translation dictionaries use stable namespace keys and interpolation placeholders; English/Chinese keys must stay aligned. Bookmark source trees contain version/libraries and ordered folder/bookmark children; generated flat seeds and reports must not be hand-annotated. See `resource/RESOURCE_DATA_MODEL.md` and `resource/RESOURCE_MAINTENANCE.md`.

普通 JSON 必须保持标准 JSON。翻译词典使用稳定命名空间键及插值占位符，中英文键须一致。书签来源树包含 version、libraries 和有序文件夹书签子节点；生成的扁平种子及报告不得人工插入注释。参见 `resource/RESOURCE_DATA_MODEL.md` 与 `resource/RESOURCE_MAINTENANCE.md`。

## Styles / 样式

Read `../DESIGN.md` before describing design intent. Explain Carbon semantic tokens, light/dark overrides, actual responsive breakpoints, focus/hover states, stacking and reduced-motion/forced-color behavior. A design reference does not override the actual CSS; record the implemented values and constraints without changing properties or classes.

描述设计意图前阅读 `../DESIGN.md`。说明 Carbon 语义变量、明暗覆盖、实际响应式断点、焦点悬停状态、层叠及减少动态与强制配色行为。设计参考不替代真实 CSS，应说明已实现值及约束，不修改属性或类名。

```css
/* Select dark semantic roles via the shared root theme attribute.
 * 通过共享根主题属性选择深色语义角色。
 */
```

## Configuration, scripts and workflows / 配置、脚本与工作流

Explain the actual alias/base precedence, environments, build outputs, triggers, permissions, concurrency and dependency order. `tsconfig*.json` uses TypeScript's comment-capable configuration parser; preserve its filename and values. This does not authorize comments in package.json, components.json, translation JSON or data JSON.

说明实际别名及 base 优先级、环境、构建输出、触发、权限、并发及依赖顺序。`tsconfig*.json` 使用 TypeScript 支持注释的配置解析器，保留文件名与配置值。这不允许在 package.json、components.json、翻译 JSON 或数据 JSON 中添加注释。

`npm run build` checks types and builds the default root deployment; `build:pages` supplies `/web-box/` through Vite CLI. `VITE_BASE_PATH` is the configuration fallback before a CLI override. `resource:seed` writes generated data and is not a read-only validation command. Do not run it merely to check comments.

`npm run build` 检查类型并构建默认根路径部署；`build:pages` 通过 Vite CLI 指定 `/web-box/`。`VITE_BASE_PATH` 是命令行覆盖前的配置来源。`resource:seed` 会写入生成数据，并非只读验证，不要仅为检查注释而运行。

No Prettier/Tailwind standalone configuration or environment-example file is currently maintained. Tailwind is integrated through the Vite plugin and CSS import; do not invent configuration files to document them.

目前没有维护独立 Prettier、Tailwind 配置或环境示例文件。Tailwind 通过 Vite 插件及 CSS 导入集成，不为注释而创建不存在的配置。

## Protected comments / 受保护注释

Preserve copyright, licenses, source links, author credits, shebangs, triple-slash directives, source maps, JSX pragmas, `@ts-*`, ESLint/Prettier controls, `@vite-ignore` and `/* @__PURE__ */` byte-for-byte where tooling depends on them. Do not translate, split or relocate them. Add ordinary bilingual context separately if needed.

完整保留版权、许可证、来源链接、作者署名、shebang、三斜线指令、source map、JSX pragma、`@ts-*`、ESLint/Prettier 控制、`@vite-ignore` 及 `/* @__PURE__ */` 等工具依赖内容，不翻译、拆分或移动；必要时另写普通双语背景说明。

## Useful and misleading examples / 有效与误导示例

Good comments explain a boundary that the assignment alone does not reveal.

有效注释解释赋值语句本身无法表达的边界。

```ts
// Publish only after storage succeeds so failed writes retain the committed snapshot.
// 仅在存储成功后发布，使失败写入保留已提交快照。
```

Bad examples below are examples to avoid, not instructions or implementation claims.

以下错误示例用于说明应避免的写法，并非指令或实现声明。

```ts
// Set value. / 设置值。
// Automatically retry forever. / 永久自动重试。
// Completely secure for every input. / 对所有输入绝对安全。
```

The first repeats the code, the second invents behavior, and the third makes an unsupported guarantee. Replace them with verified intent, real failure behavior and concrete constraints.

第一条重复代码，第二条虚构行为，第三条作出无依据保证。应改为经确认的意图、真实失败行为及具体约束。

## Maintenance and verification / 维护与验证

Update nearby comments whenever behavior/contracts change. Review both languages together. Remove stale claims rather than hiding defects; record uncertain design intent for review instead of inventing it. Keep examples executable only when they reflect real APIs and never include secrets.

行为或契约变化时同步更新附近注释，双语一起审核。删除过时说明，不掩盖缺陷；无法确认的设计意图记录待审，不编造理由。示例须符合真实 API，不写入敏感信息。

For comment-only changes, inspect the complete diff, preserve directive/credit bytes, compare parsed source structure including types, and compare emitted JavaScript without comments. For CSS/HTML/YAML and comment-capable configs, compare non-comment structure/values with an appropriate parser or lexical check. Run the existing `typecheck`, `lint`, `test` and `build` scripts without fix/format flags. Record baseline issues separately and leave functional fixes for another change.

仅注释修改须检查完整差异，保留指令及署名字节，比较包含类型在内的解析结构及去注释 JavaScript 输出。CSS、HTML、YAML 及支持注释的配置应使用适当解析器或词法检查比较非注释结构与值。运行已有 `typecheck`、`lint`、`test` 和 `build`，不带修复或格式化参数。单独记录基线问题，功能修复另行处理。

## Completion audit / 完成审计

This audit uses the initial Git-tracked inventory, not the number of files installed under node_modules. Generated outputs and ignored directories were pruned rather than recursively counted. The initial working tree was clean.

本审计以初始 Git 跟踪清单为口径，不统计 node_modules 中安装文件数量。生成目录及忽略目录直接排除，不递归虚构数量。任务开始时工作区干净。

| Item / 项目 | Result / 结果 |
| --- | --- |
| Scanned Files | 132 initial tracked files / 初始跟踪文件 132 个 |
| Eligible Files | 86 owned/comment-capable files / 可维护且支持注释文件 86 个 |
| Updated Files | 86 source/config/test files + this new guideline / 86 个源代码配置测试文件，另新增本规范 |
| Unchanged Files | 0 within eligible scope; 46 outside the annotation scope / 可处理范围内 0 个，注释范围外保持原样 46 个 |
| Excluded Files | 46 tracked files; full breakdown below / 46 个跟踪文件，分类明细见下文 |
| Comment Coverage | 86/86 files have bilingual responsibility documentation; no unprotected monolingual comment found by syntax-aware range audit / 86/86 文件具有双语职责说明，基于语法范围的审计未发现未受保护单语注释 |
| Documentation | docs/code-comment-guidelines.md, including this audit and checklist / 本规范及其审计清单 |
| Type Check | npm run typecheck: passed, exit 0 / 通过，退出码 0 |
| Lint Check | npm run lint: passed, exit 0; no fix flag / 通过，退出码 0，未使用修复参数 |
| Test Check | npm test: 69 passed, 0 failed/skipped / 69 项通过，无失败及跳过 |
| Build Check | npm run build and standalone npm run build:pages: passed / 默认构建及单独执行的 Pages 构建通过 |
| Diff Check | git diff --check passed; source AST/emission and non-comment values unchanged / 差异空白检查通过，源语法树与编译输出及非注释值一致 |
| Existing Issues | Baseline WebSocket port 24678 messages and >500 kB chunk warning; checks still pass / 基线已有端口 24678 提示与超过 500 kB 的代码块警告，检查仍通过 |
| Pending Review | Native browser interaction/visual behavior not manually exercised; font-preview asynchronous cleanup edge described below / 未手动验证真实浏览器交互及视觉，字体预览异步清理边界见下文 |

### Coverage boundaries / 覆盖边界

Counts are file-level annotation/review coverage, not a percentage of commented lines or a guarantee that every callback has its own block. Large data catalogs use shared schema and maintenance comments instead of per-record repetition.

统计表示文件级注释及检查覆盖，不表示注释行比例，也不保证每个回调都有独立注释块。大型数据目录使用统一结构及维护注释，避免逐记录重复。

Eligible extensions: yml 1, js 1, html 1, mjs 13, css 8, tsx 30, ts 29, json 3. TypeScript configuration JSON is comment-capable; all 15 ordinary data/configuration JSON files remain unchanged.

可处理扩展名数量如上。TypeScript 配置 JSON 由支持注释的解析器处理；15 个普通数据与配置 JSON 完全保持原样。

Wiki article routing, Markdown parsing and article indexing are not implemented in this checkout, so no comments claim those features exist. No missing feature, dependency, environment-example file or independent Tailwind/Prettier configuration was created.

本检出版本未实现 Wiki 文章路由、Markdown 解析与文章索引，因此不为其编造注释。未创建缺失功能、依赖、环境示例或独立 Tailwind/Prettier 配置。

### Validation method and limits / 验证方法与限制

For TS/TSX/JS/MJS, compare parsed node kinds, identifier/literal text and child structure including type declarations, ignoring documentation nodes, empty JSX comment expressions and whitespace-only JSX text. Also compare TypeScript-transpiled JavaScript with comments removed. For CSS, compare non-comment lexical content; for HTML, remove only newly inserted HTML comments; for YAML, compare non-comment content and inspect indentation in the diff. Parse tsconfig files through TypeScript and compare configuration objects. Check original protected comment blocks byte-for-byte and confirm every excluded tracked file remains unchanged.

对 TS、TSX、JS、MJS 比较节点种类、标识符与字面量文本及包含类型声明的子结构，忽略文档节点、空 JSX 注释表达式及纯空白 JSX 文本；同时比较 TypeScript 去注释编译输出。CSS 比较非注释词法内容，HTML 仅移除新增 HTML 注释，YAML 比较非注释内容并核对差异缩进；tsconfig 经 TypeScript 解析后比较配置对象。检查原有受保护注释块的字节，并确认全部排除跟踪文件未变。

All 86 equivalence checks passed. The audit found no ordinary monolingual comments after normalization; original licenses/credits remain intentional exceptions. These checks do not replace a full browser visual test or prove undocumented security properties. No dependency install, automatic source formatter, lint fixer, seed regeneration, commit or push was performed.

86 个等价性检查全部通过。规范化后未发现普通单语注释，原许可证与署名为有意保留的例外。这些检查不替代完整浏览器视觉测试，也不证明未记录的安全属性。未安装依赖，未运行源代码自动格式化、Lint 修复或种子重生成，未提交或推送。

An initial supplemental Pages build collided with the simultaneously running default build while copying dist/favicon.svg (EBUSY). This was an execution-order mistake, not a baseline code defect; the Pages build passed when rerun alone. Build outputs are ignored and are not part of the source diff.

首次补充 Pages 构建与同时运行的默认构建复制 dist/favicon.svg 时冲突（EBUSY）。这是执行顺序失误，不是原有代码缺陷；单独重跑 Pages 构建后通过。构建产物被忽略，不属于源代码差异。

The existing font-preview effect guards late font registration, but it does not cancel loadFile/FontFace promises. If cleanup runs before loadFile resolves, an object URL may be created after cleanup; that timing path needs a dedicated browser test before any functional fix. Comments explicitly describe cleanup of handles available at cleanup time. No fix was made in this comment-only task.

现有字体预览副作用阻止过时字体注册，但不取消 loadFile 或 FontFace Promise。若清理早于 loadFile 完成，对象 URL 可能在清理后创建；任何功能修复前应以专门浏览器测试确认该时序。注释明确说明仅释放清理时已获得的引用，本次仅注释任务未修改实现。

README includes planned structure/features and is not treated as the implementation source of truth. No AGENTS.md was found in the project inventory; the new guideline itself is the maintained entry point for these rules.

README 包含规划结构与特性，不作为实现事实依据。项目清单未发现 AGENTS.md，因此本规范自身作为这些规则的维护入口。

### Updated module checklist / 已处理模块清单

#### Configuration and deployment (7)

- [x] `.github/workflows/deploy.yml`
- [x] `eslint.config.js`
- [x] `index.html`
- [x] `vite.config.ts`
- [x] `tsconfig.json`
- [x] `tsconfig.app.json`
- [x] `tsconfig.node.json`

#### Bookmark build scripts (2)

- [x] `scripts/convert-bookmarks.mjs`
- [x] `scripts/lib/bookmark-source.mjs`

#### Platform and shared UI (20)

- [x] `src/App.css`
- [x] `src/App.tsx`
- [x] `src/components/Breadcrumbs.tsx`
- [x] `src/components/CategoryCard.tsx`
- [x] `src/components/GlobalNavigation.tsx`
- [x] `src/components/Header.tsx`
- [x] `src/components/LanguageSwitcher.tsx`
- [x] `src/components/ToolCard.css`
- [x] `src/components/ToolCard.tsx`
- [x] `src/components/Tools.tsx`
- [x] `src/hooks/useTheme.ts`
- [x] `src/hooks/useToolActivity.ts`
- [x] `src/index.css`
- [x] `src/main.tsx`
- [x] `src/navigation.ts`
- [x] `src/pages/CategoryPage.tsx`
- [x] `src/pages/HomePage.tsx`
- [x] `src/pages/NotFoundPage.tsx`
- [x] `src/pages/ResourcesPage.tsx`
- [x] `src/registry/index.ts`

#### Keyboard Shortcuts (13)

- [x] `src/components/keyboard/KeyboardKey.css`
- [x] `src/components/keyboard/KeyboardKey.tsx`
- [x] `src/components/keyboard/index.ts`
- [x] `src/components/shortcuts/ShortcutItem.tsx`
- [x] `src/components/shortcuts/ShortcutSequence.tsx`
- [x] `src/components/shortcuts/index.ts`
- [x] `src/components/shortcuts/shortcuts.css`
- [x] `src/features/keyboard-shortcuts/ApplicationSidebar.tsx`
- [x] `src/features/keyboard-shortcuts/KeyboardShortcuts.tsx`
- [x] `src/features/keyboard-shortcuts/applications.ts`
- [x] `src/features/keyboard-shortcuts/shortcut-model.ts`
- [x] `src/features/keyboard-shortcuts/shortcuts.css`
- [x] `src/features/keyboard-shortcuts/vim-data.ts`

#### Command Reference (11)

- [x] `src/features/command-cheatsheet/CommandCheatSheet.tsx`
- [x] `src/features/command-cheatsheet/CommandCode.tsx`
- [x] `src/features/command-cheatsheet/CommandDetailsDialog.tsx`
- [x] `src/features/command-cheatsheet/HighlightedCommand.tsx`
- [x] `src/features/command-cheatsheet/TerminalCard.tsx`
- [x] `src/features/command-cheatsheet/certificate-commands.ts`
- [x] `src/features/command-cheatsheet/command-highlight.ts`
- [x] `src/features/command-cheatsheet/commands.css`
- [x] `src/features/command-cheatsheet/data.ts`
- [x] `src/features/command-cheatsheet/filter.ts`
- [x] `src/features/command-cheatsheet/types.ts`

#### Resource Library (18)

- [x] `src/features/resource/ResourceLibrary.tsx`
- [x] `src/features/resource/backup.ts`
- [x] `src/features/resource/bookmarkParser.ts`
- [x] `src/features/resource/components/Modal.tsx`
- [x] `src/features/resource/components/ResourceEditor.tsx`
- [x] `src/features/resource/components/ResourceManager.tsx`
- [x] `src/features/resource/components/ResourceSidebar.tsx`
- [x] `src/features/resource/components/ResourceTransfer.tsx`
- [x] `src/features/resource/components/ResourceViews.tsx`
- [x] `src/features/resource/domain.ts`
- [x] `src/features/resource/exporter.ts`
- [x] `src/features/resource/files.ts`
- [x] `src/features/resource/presentation.ts`
- [x] `src/features/resource/repository.ts`
- [x] `src/features/resource/resource.css`
- [x] `src/features/resource/types.ts`
- [x] `src/features/resource/usePreference.ts`
- [x] `src/features/resource/useResourceTranslation.ts`

#### Internationalization (4)

- [x] `src/i18n/config.ts`
- [x] `src/i18n/index.ts`
- [x] `src/i18n/types.ts`
- [x] `src/i18n/useCatalogTranslation.ts`

#### Tests (11)

- [x] `tests/command-highlight.test.mjs`
- [x] `tests/commands-ui.test.mjs`
- [x] `tests/commands.test.mjs`
- [x] `tests/i18n.test.mjs`
- [x] `tests/keyboard-key.test.mjs`
- [x] `tests/pages.test.mjs`
- [x] `tests/registry.test.mjs`
- [x] `tests/resource-library.test.mjs`
- [x] `tests/resource-ui.test.mjs`
- [x] `tests/tool-card.test.mjs`
- [x] `tests/vim-shortcuts.test.mjs`

### Excluded tracked inventory / 排除跟踪文件清单

#### Non-source ignore rules (1)

- `.gitignore`

#### External UI template copies (9)

- `@/components/ui/button-variants.ts`
- `@/components/ui/button.tsx`
- `@/components/ui/card.tsx`
- `@/components/ui/dialog.tsx`
- `@/components/ui/dropdown-menu.tsx`
- `@/components/ui/input.tsx`
- `@/components/ui/scroll-area.tsx`
- `@/components/ui/separator.tsx`
- `@/components/ui/tooltip.tsx`

#### Existing reference/development documents (16)

- `DESIGN.md`
- `README.md`
- `docs/command-cheatsheet.md`
- `docs/homepage.md`
- `docs/i18n.md`
- `docs/keyboard-key.md`
- `docs/resource/BOOKMARK_IMPORT_EXPORT.md`
- `docs/resource/DELIVERY.md`
- `docs/resource/README.md`
- `docs/resource/RESOURCE_ARCHITECTURE.md`
- `docs/resource/RESOURCE_DATA_MODEL.md`
- `docs/resource/RESOURCE_MAINTENANCE.md`
- `docs/resource/RESOURCE_MIGRATION.md`
- `docs/resource/RESOURCE_TAXONOMY.md`
- `docs/resources.md`
- `docs/shortcut-components.md`

#### Standard JSON / generated data (15)

- `components.json`
- `package.json`
- `src/features/resource/data/bookmarks.json`
- `src/features/resource/data/import-report.json`
- `src/features/resource/data/source/bookmarks.source.json`
- `src/i18n/resources/en/categories.json`
- `src/i18n/resources/en/common.json`
- `src/i18n/resources/en/navigation.json`
- `src/i18n/resources/en/resources.json`
- `src/i18n/resources/en/tools.json`
- `src/i18n/resources/zh-CN/categories.json`
- `src/i18n/resources/zh-CN/common.json`
- `src/i18n/resources/zh-CN/navigation.json`
- `src/i18n/resources/zh-CN/resources.json`
- `src/i18n/resources/zh-CN/tools.json`

#### Dependency lockfile (1)

- `package-lock.json`

#### Static assets and font license (4)

- `public/favicon.svg`
- `public/fonts/IBMPlexSans-Light.woff2`
- `public/fonts/IBMPlexSans-Regular.woff2`
- `public/fonts/OFL.txt`

Ignored directories node_modules/, dist/, build/, coverage/ and .git/ are outside the scan denominator; absent directories contribute no invented file counts. Existing reference documents were consulted for architecture/design/maintenance context and were not rewritten.

忽略目录 node_modules/、dist/、build/、coverage/ 及 .git/ 不纳入扫描分母，未存在目录不虚构文件数量。现有参考文档用于核对架构、设计及维护背景，不改写原文。
