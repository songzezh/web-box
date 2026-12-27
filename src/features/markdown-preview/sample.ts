/**
 * @file Built-in GFM Markdown sample loaded strictly on user click.
 */
export const MARKDOWN_PREVIEW_SAMPLE = `# Web Box Markdown 预览工作台

欢迎使用 **T-12 Markdown 预览**——纯浏览器内存运行的 CommonMark + GFM 实时编辑与安全预览工具，支持 *斜体*、**加粗**、~~删除线~~ 以及 \`行内代码\`。

> 所有文本编辑、\`.md\` 拖放导入与独立 \`.html\` 导出均在本地内存中完成，零持久化、零外部网络请求，并默认拦截危险脚本与外链图片自动请求。

## 核心能力清单

- [x] CommonMark + GFM 完整语法解析（标题锚点、表格、任务列表、嵌套列表）
- [x] 严格 XSS 安全净化（自动转义原始 HTML、拦截 \`javascript:\` 协议）
- [x] 顶部快捷语法插入、Tab 缩进与双向比例同步滚动
- [x] 目录大纲（TOC）快速跳转与中英混排实时字数统计
- [ ] 点击顶部「导出 / 复制」体验独立离线 HTML 导出

## GFM 宽表格与对齐示例

| 模块编号 | 工具名称 | 处理方式 | 安全策略 | 持久化策略 | 备注说明 |
| :--- | :--- | :---: | :---: | :---: | ---: |
| T-01 | 文本统计与大小写转换 | 纯本地内存 | Unicode 边界校验 | 零持久化 | 5 MiB 上限 |
| T-12 | **Markdown 预览** | 纯本地内存 | XSS 白名单净化 | 零持久化 | 支持 GFM 表格 |
| T-13 | 文本 Diff 比较 | 纯本地内存 | Myers 行级差异 | 零持久化 | 支持 \`.patch\` 导出 |
| T-25 | 文本查找替换 | 纯本地内存 | 零宽正则防死循环 | 零持久化 | 支持捕获组 |

## 多语言代码块

### TypeScript 示例

\`\`\`typescript
interface PreviewResult {
  sanitizedHtml: string;
  tocCount: number;
  words: number;
}

export function summarize(res: PreviewResult): string {
  return \`\${res.words} words across \${res.tocCount} headings\`;
}
\`\`\`

### Shell 命令示例

\`\`\`bash
# 本地运行类型检查、代码规范与单元测试
npm run typecheck && npm run lint && npm test
\`\`\`

## 嵌套列表与链接

1. 编辑区交互体验
   - 按 \`Tab\` 插入 2 空格缩进且不丢失焦点
   - 直接将本地 \`.md\` 文件拖入左侧编辑区即可载入
2. 安全链接与参考
   - 外链自动补充安全属性：[CommonMark 规范](https://commonmark.org/)
   - 内联锚点跳转：[返回核心能力清单](#核心能力清单)

---

*提示：点击右上角「目录」按钮可按 H1–H4 标题大纲快速定位章节。*
`;
