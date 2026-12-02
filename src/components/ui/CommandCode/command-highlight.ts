/**
 * @file Shared Shiki service loaded by the asynchronous renderer; initialize themes once
 * and load grammars on demand.
 *
 * 共享 Shiki 高亮服务；模块被异步渲染器加载后初始化主题，语法按实际语言延迟加载。
 */
import { createHighlighterCore } from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

/**
 * Supported display languages; shell reuses the bash grammar.
 *
 * 渲染器支持的语言；shell 共用 bash 语法。
 */
export type CommandLanguage =
  | "bash"
  | "shell"
  | "powershell"
  | "json"
  | "css"
  | "typescript"
  | "javascript"
  | "yaml";

/*
 * The lazy renderer shares one initialization across list rows, examples, StrictMode
 * mounts and later dialog openings.
 *
 * 延迟渲染器在列表行、示例、StrictMode 挂载及后续对话框打开之间共用同一次初始化。
 */
const highlighter = createHighlighterCore({
  themes: [
    import("shiki/themes/github-light.mjs"),
    import("shiki/themes/github-dark.mjs"),
  ],
  langs: [],
  engine: createJavaScriptRegexEngine(),
});
const loaders = {
  css: () => import("shiki/langs/css.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
  bash: () => import("shiki/langs/bash.mjs"),
  powershell: () => import("shiki/langs/powershell.mjs"),
  json: () => import("shiki/langs/json.mjs"),
};
/*
 * Cache grammar promises by normalized language to deduplicate concurrent loads; rejected
 * promises remain cached.
 * 按规范语言缓存语法 Promise 以合并并发加载；拒绝的 Promise 仍留在缓存。
 */
const languages = new Map<string, Promise<void>>();

/**
 * Return token lines with light/dark colors after lazy grammar loading. Share
 * initialization/grammar promises across concurrent calls; shell maps to bash. Failures
 * reject for UI fallback and stay cached without retry; input line endings are retained.
 *
 * 按需加载语法并生成同时含明暗主题颜色的 token；共享初始化与语言加载 Promise 以合并并发请求。
 * @param code - Command text preserving original line endings.
 *
 * 保留原始换行的命令文本
 * @param language - Grammar identifier; shell maps to bash.
 *
 * 语法标识，shell 映射为 bash
 * @returns Shiki token lines; load/tokenization failures reject for raw-text UI fallback.
 *
 * Shiki token 行数组；加载或分词失败时拒绝，由展示组件回退原文
 * 加载失败的 Promise 仍留在缓存中，本模块不自动重试。
 */
export async function highlightCommand(
  code: string,
  language: CommandLanguage,
) {
  const instance = await highlighter;
  const lang = language === "shell" ? "bash" : language;
  let loading = languages.get(lang);
  if (!loading) {
    loading = instance.loadLanguage(loaders[lang]());
    languages.set(lang, loading);
  }
  await loading;
  return instance.codeToTokensWithThemes(code, {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
  });
}
