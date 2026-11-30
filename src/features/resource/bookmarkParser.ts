/**
 * @file Parse browser bookmark exports into inert data and validate URL identity; no
 * imported DOM is mounted. Shared with the Node seed converter through an injected
 * DOMParser.
 *
 * 将浏览器书签导出解析为惰性数据并验证 URL 标识，不挂载导入 DOM。通过注入 DOMParser 与 Node 种子转换器共用。
 */
import type { ParsedBookmarks } from "./types.ts";
/**
 * Use URL serialization as conservative identity: permit only absolute HTTP/HTTPS without
 * credentials, retain query/fragment/path case and return undefined for invalid input.
 * Does not contact the destination.
 *
 * 以 URL 序列化作为保守标识：仅允许不含凭据的绝对 HTTP/HTTPS，保留查询、片段及路径大小写，非法输入返回 undefined，不访问目标。
 */
export function normalizeUrl(value: string): string | undefined {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}
/**
 * Remove numeric folder prefixes, apply explicit seed translations or split supported
 * Chinese/English labels. Unknown names remain English metadata unchanged after
 * prefix/whitespace cleanup.
 *
 * 移除数字目录前缀，应用显式种子翻译或拆分支持的中英文名称。未知名称仅清理前缀及空白，作为英文元数据保留。
 */
export function localizedName(value: string) {
  const name = value.replace(/^\s*\d+\s*[-._、]\s*/, "").trim();
  /*
   * Explicit translations for mixed-language and Chinese-only folders in the supplied seeds.
   *
   * 为种子数据中混合语言及纯中文文件夹提供显式翻译。
   */
  const known: Record<
    string,
    {
      en: string;
      zh: string;
    }
  > = {
    "API 文档 References": { en: "References", zh: "API 文档" },
    在线开发工具: { en: "Online Developer Tools", zh: "在线开发工具" },
    "API 调试": { en: "API Debugging", zh: "API 调试" },
    "IaC 基础设施即代码": { en: "IaC", zh: "基础设施即代码" },
    高并发与性能: { en: "Concurrency & Performance", zh: "高并发与性能" },
    "消息队列 & 缓存": { en: "Messaging & Caching", zh: "消息队列与缓存" },
    "AI 助手 Assistants": { en: "Assistants", zh: "AI 助手" },
    "LLM 模型与平台": { en: "LLM Models & Platforms", zh: "大语言模型与平台" },
    "AI 开源项目": { en: "AI Open Source", zh: "AI 开源项目" },
    "E2E 测试": { en: "E2E Testing", zh: "端到端测试" },
    性能与压力测试: { en: "Performance & Load Testing", zh: "性能与压力测试" },
    "代码质量 & 安全扫描": {
      en: "Code Quality & Security",
      zh: "代码质量与安全扫描",
    },
    算法与数据结构: {
      en: "Algorithms & Data Structures",
      zh: "算法与数据结构",
    },
    时间管理: { en: "Time Management", zh: "时间管理" },
    写作与文档: { en: "Writing & Documents", zh: "写作与文档" },
    产品与创业: { en: "Products & Startups", zh: "产品与创业" },
    "Inbox 待整理": { en: "Inbox", zh: "待整理" },
    本周阅读: { en: "Weekly Reading", zh: "本周阅读" },
    历史项目: { en: "Past Projects", zh: "历史项目" },
    低频资源: { en: "Occasional Resources", zh: "低频资源" },
    过期待清理: { en: "Pending Cleanup", zh: "过期待清理" },
  };
  if (known[name]) return known[name];
  const match = name.match(
    /^([\u3400-\u9fff][\u3400-\u9fff\s、与和及（）()]+)\s+([A-Za-z].*)$/,
  );
  return match ? { en: match[2].trim(), zh: match[1].trim() } : { en: name };
}
/**
 * Convert positive Unix seconds within the Date range to ISO; absent, invalid, zero or
 * out-of-range attributes yield undefined.
 *
 * 将 Date 范围内的正 Unix 秒数转换为 ISO；缺失、非法、零或越界属性返回 undefined。
 */
function date(value: string | null) {
  const n = Number(value);
  return value && Number.isFinite(n) && n > 0 && n < 8640000000000
    ? new Date(n * 1000).toISOString()
    : undefined;
}
/**
 * Parse inert DOM only: scripts, icons and arbitrary markup are never inserted into the
 * live page.
 *
 * 仅解析惰性 DOM；脚本、图标和任意导入标记均不插入实际页面。
 */
export function parseBookmarks(
  html: string,
  Parser: typeof DOMParser = DOMParser,
): ParsedBookmarks {
  if (html.length > 20000000) throw new Error("File too large (20 MB)");
  const doc = new Parser().parseFromString(
    "<!doctype html><html><body></body></html>",
    "text/html",
  );
  /*
   * Use inert template content so untrusted img/iframe/link elements do not fetch resources
   * during parsing; never mount this fragment.
   *
   * 使用惰性模板内容，使不可信 img、iframe、link 元素在解析时不加载资源；此片段始终不挂载。
   */
  const template = doc.createElement("template");
  template.innerHTML = html;
  const result: ParsedBookmarks = {
    folders: [],
    bookmarks: [],
    invalid: 0,
    total: 0,
  };
  const stack: string[][] = [];
  let path: string[] = [];
  let pending: string | undefined;
  /*
   * Netscape DT closing tags are optional; traverse document order rather than relying on
   * browser-specific repaired DT nesting.
   *
   * Netscape 的 DT 结束标签可省略，因此按照文档顺序遍历，不依赖浏览器对 DT 嵌套结构的修复。
   */
  const walk = (node: Element) => {
    if (node.tagName === "H3") {
      pending = node.textContent?.trim() || "Untitled";
      result.folders.push({
        path: [...path, pending],
        modifiedAt: date(node.getAttribute("LAST_MODIFIED")),
        addedAt: date(node.getAttribute("ADD_DATE")),
      });
      return;
    }
    if (node.tagName === "A") {
      result.total++;
      const url = node.getAttribute("HREF") || "";
      if (normalizeUrl(url))
        result.bookmarks.push({
          title: node.textContent?.trim() || url,
          url,
          path: [...path],
          addedAt: date(node.getAttribute("ADD_DATE")),
          icon: node.getAttribute("ICON") ?? undefined,
        });
      else result.invalid++;
      return;
    }
    if (["SCRIPT", "STYLE", "IFRAME", "OBJECT"].includes(node.tagName)) return;
    if (node.tagName === "DL") {
      stack.push(path);
      if (pending) {
        path = [...path, pending];
        pending = undefined;
      }
      for (const child of node.children) walk(child);
      path = stack.pop()!;
      return;
    }
    for (const child of node.children) walk(child);
  };
  for (const child of template.content.children) walk(child);
  if (!template.content.querySelector("DL"))
    throw new Error("Invalid Netscape Bookmark HTML");
  return result;
}
