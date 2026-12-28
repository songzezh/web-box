/**
 * @file User-triggered sample data for T-24 Markdown Table / TOC Generator.
 * Samples are only loaded when the user clicks "Example".
 */
import type { TableModel } from "../../utils/markdownTableToc/index.ts";

export const SAMPLE_TABLE_MODEL: TableModel = {
  headers: ["功能模块", "标识 / ID", "对齐方式", "状态与说明"],
  alignments: ["left", "center", "center", "left"],
  rows: [
    [
      "表格可视化编辑",
      "table-grid",
      "左对齐",
      "支持 CJK 等宽对齐与 | 管道符转义",
    ],
    [
      "CSV / TSV 导入",
      "delimited",
      "居中",
      "可直接粘贴 Excel / Sheets 多行数据",
    ],
    [
      "目录大纲提取",
      "toc-engine",
      "居中",
      "自动跳过 ``` 代码块注释，支持重复锚点去重",
    ],
    ["多行单元格", "multiline", "左对齐", "第一行说明\n第二行自动转为 <br>"],
  ],
};

export const SAMPLE_TOC_MARKDOWN = `# Web Toolbox 技术文档

<!-- TOC -->

## 快速开始

### 环境要求

\`\`\`bash
# 这段脚本里的 # 注释不会被误识别为标题
npm install
npm run dev
\`\`\`

### 目录结构

## 核心架构

### 模块设计

#### 表格生成引擎

#### 目录提取引擎

### 安全与隐私

## 常见问题

### 快速开始

重复标题会自动追加 \`-1\`、\`-2\` 后缀，确保锚点唯一。

~~~python
# 波浪线围栏中的注释也会被准确跳过
def hello():
    print("hello")
~~~

## 附录
`;
