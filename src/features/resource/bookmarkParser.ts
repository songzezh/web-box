import type { ParsedBookmarks } from "./types.ts";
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
export function localizedName(value: string) {
  const name = value.replace(/^\s*\d+\s*[-._、]\s*/, "").trim();
  // Explicit translations for mixed-language and Chinese-only folders in the supplied seeds.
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
function date(value: string | null) {
  const n = Number(value);
  return value && Number.isFinite(n) && n > 0 && n < 8640000000000
    ? new Date(n * 1000).toISOString()
    : undefined;
}
/** Parse inert DOM only: scripts, icons and arbitrary markup are never inserted into the live page. */
export function parseBookmarks(
  html: string,
  Parser: typeof DOMParser = DOMParser,
): ParsedBookmarks {
  if (html.length > 20000000) throw new Error("File too large (20 MB)");
  const doc = new Parser().parseFromString(
    "<!doctype html><html><body></body></html>",
    "text/html",
  );
  // Template contents use an inert owner document: untrusted img/iframe/link
  // nodes cannot fetch resources while parsing. This fragment is never mounted.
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
  // Netscape DT closing tags are optional. A document-order token walk avoids
  // depending on browser-specific repaired DT nesting.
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
