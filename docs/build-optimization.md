# 构建产物与按需加载优化

测量日期：2026-11-30。使用现有 npm/package-lock.json，未更换依赖或包管理器。

## 问题定位

实际安装：Vite 8.3.8（Rolldown）、React 19.3.1、Router 7.18.6、TypeScript 6.0.3、Shiki 4.6.0。
原配置没有 manualChunks，也没有修改警告阈值。入口 main.tsx 使用 HashRouter。

唯一超限产物为 `index-FqnBvj1L.js`：760,406 字节；其余最大为异步高亮组件 164,902 字节。
App.tsx 静态引用资源库、命令参考与快捷键，因此业务实现、数据和 CSS 一并进入首页。
按需分析钩子的模块归属报告确认入口包含：

| 主要模块 | renderedLength 字节 |
| --- | ---: |
| react-dom-client.production.js | 529,536 |
| resource/data/bookmarks.json | 114,281 |
| react-router 内部模块 | 95,465 |
| certificate-commands.ts | 94,470 |
| i18next.js | 87,203 |
| command-cheatsheet/data.ts | 67,776 |
| ResourceLibrary.tsx | 26,144 |
| vim-data.ts | 22,680 |

上述为打包器模块阶段的 renderedLength，用于归属定位，**不是最终压缩后贡献**，不能与最终 Chunk 字节直接相加比较。

## 代码修改

- `src/App.tsx`：资源库、命令参考、快捷键三个独立实现改为 React.lazy，统一由 Suspense 包裹 Routes。保留首页与轻量分类、占位页同步加载，避免首页额外往返及细碎页面包。加载态复用已有 common:loading 和 empty-state 样式。页头、导航、元数据、主题与语言控件留在壳中；所有规范及兼容资源路由共用同一加载器。
- `vite.config.ts`：新增 `ANALYZE_BUILD=1` 才启用的原生 generateBundle 模块归属报告，记录静态/动态边及模块体积，无额外分析依赖；报告输出到 `.build-analysis/modules.json`，不进入 dist。未添加 manualChunks，未提高或关闭 500 kB 警告。
- `scripts/build-metrics.mjs`、`package.json`：增加可复现的产物 Minified/Gzip/Brotli 统计。根据 HTML 入口、modulepreload 和静态 import 闭包计算首页 JS；不计动态 import。产物统计限当前 Vite 生成格式。
- `.gitignore`：忽略 `.build-analysis`。
- `tests/commands-ui.test.mjs`、`tests/i18n.test.mjs`：等待异步路由就绪再执行原有交互断言，避免将加载中状态当作功能失败。

## 数据、依赖与公共入口检查

资源数据与命令数据保持各自业务结构，依靠路由边界移出首页，不转为首屏仍全量请求的 JSON。搜索、标签、分类、跨字段双语查询和数据迁移均保留。
命令页 useToolActivity 依赖资源库 repository 的统一收藏，因此资源库种子仍与该页共享一个异步包（打包器自动命名为 ModalWindowControls，129.66 kB），不进入首页或快捷键页。为了保持同步仓库初始化、旧收藏迁移和完整备份，不改成另一套存储或仅按类别加载数据。

CommandCode 现有 lazy renderer 已生效；CommandLanguage 使用 import type；Shiki 已采用 core + JavaScript regex engine，仅异步加载 bash、PowerShell、JSON 三套语法和 github 明暗主题。没有引入全语言入口或 WASM。保留双主题 token，主题切换不重新加载整套语法。

lucide-react 使用命名导入；keyboard、shortcuts、CommandCode 的 barrel 均为局部组件/类型导出，没有把高亮实现静态带回入口。registry 是共享元数据，并未导入命令/快捷键全集。没有发现需要大规模 barrel 重构的证据。
生产模块报告未发现 React Runtime 重复实例或业务模块重复输出；静态 Chunk 图无循环（异步组件引用入口内共享运行时属于正常的反向引用）。构建没有循环依赖或静态/动态导入冲突警告。

源代码未引用的已声明依赖包括 cmdk、cn、fuse.js、sonner、zustand、clsx、tailwind-merge；它们未进入产物，因此本次不为消除构建警告改动安装依赖。React、Router 与 i18next 是首页必需依赖，不机械切出 vendor。

两种语言共十个 JSON 词典体积较小，页面壳也使用资源/工具名称；保留同步注册，确保语言初始化及即时切换。当前没有独立 Wiki、提示词、图像处理、编辑器或 Markdown 页面实现，相关入口是原有规划页，不人为新增异步模块。
public 中字体为两个独立 woff2（68,412/65,080 字节），favicon 为独立 SVG；字体通过 CSS URL 加载且使用 swap，没有大型 Base64 图片/字体嵌入 JS。书签源文件及 import-report 不在生产模块图中。

## 实测对比

统一单位为十进制 kB（1 kB=1,000 字节）。Gzip/Brotli 使用同一 Node zlib 默认参数逐文件压缩后求和，与 Vite 日志的压缩参数略有差异；用于前后对比，非服务器实传字节。首页为 `/` 路由静态 JS 闭包，**浏览器实传体积未测量**。

| 指标 | 优化前 | 优化后 | 变化 |
| --- | ---: | ---: | ---: |
| 最大 JS Chunk | 760.406 kB | 382.894 kB | -49.65% |
| 超过 500 kB 的 Chunk 数量 | 1 | 0 | -1 |
| 首屏 JS 体积 | 760.406 kB | 382.894 kB | -49.65% |
| 首屏 Gzip 体积 | 195.739 kB | 122.752 kB | -37.29% |
| 首屏 Brotli 体积 | 161.571 kB | 104.044 kB | -35.60% |
| 全部 JS 产物体积 | 1,012.327 kB | 1,014.040 kB | +1.713 kB / +0.17% |
| 全部 JS Gzip | 265.585 kB | 268.468 kB | +1.09% |
| 全部 JS Brotli | 223.079 kB | 227.966 kB | +2.19% |
| JS Chunk 总数量 | 7 | 11 | +4 |
| CSS Chunk 总数量 | 1 | 5 | +4 |
| Vite 构建耗时 | 517 ms | 429 ms | -88 ms |

耗时取第一次基线及第一次优化构建的 Vite 日志，不含 tsc，不代表稳定性能提升；后续普通构建为 730 ms，子路径构建为 928 ms。完整 npm 命令耗时未单独测量。
首页 CSS 从 80.47 kB 降至 41.19 kB。JS 总体积微增源于动态加载封装及共享模块边界，不是重复打包大型依赖。

优化后主要异步 JS：命令参考 165.730 kB，高亮引擎 164.912 kB，共享仓库/模态基础 129.658 kB，资源页 54.963 kB，快捷键 28.864 kB；其余为原有语法与主题块。

## 复现

```powershell
npm run build
npm run build:metrics -- current
$env:ANALYZE_BUILD='1'
npm run build
Remove-Item Env:ANALYZE_BUILD
```

模块分析报告不部署；常规构建不生成分析报告。部署仍只使用 dist。原有 build:pages 继续负责 `/web-box/` 基础路径。

## 验证与限制

- `npm run lint`、`npm run typecheck`、`npm run build`、`npm run build:pages` 均成功；无体积、循环依赖、动态导入失效构建警告。
- `npm run test`：81/81 通过，0 失败，耗时 125.33 秒。覆盖复制及失败反馈、搜索、分类筛选、模态框焦点、收藏迁移、中英文即时切换、明暗主题、路由历史、兼容资源地址及快捷键。
- 测试环境仍输出 HMR 24678 端口占用提示及 i18n 路由遍历后的异步高亮 `act(...)` 警告；不影响断言通过，但不将本次验证描述为完全无日志警告。这些与生产构建的 Chunk 警告不同。
- 生产预览服务成功启动于 4173。内置浏览器访问 127.0.0.1:4173 返回 ERR_CONNECTION_TIMED_OUT；本机 Chrome 的自动控制未获批准。**真实浏览器 Network、动态请求时机、刷新/直达/前进后退的生产端到端验证尚未完成**，不能据构建文件宣称全部通过。
- 由输出依赖图确认：首页静态图不包含三个功能页、书签种子或 Shiki；命令页静态依赖共享仓库，并动态依赖高亮器；快捷键不依赖资源仓库。以上为图分析，不代替 Network 实测。
- 尚无超过 500 kB 的 JS。若进一步缩减命令页需先设计统一仓库的异步初始化与错误恢复，成本和行为影响大于本次拆包收益。
- 动态 Chunk 网络失败沿用 React lazy 的异常传播机制；项目没有现成路由错误边界。本次未额外修改业务错误 UI。部署时应保持旧哈希资源可访问，避免已打开页面请求旧 Chunk 失败。
