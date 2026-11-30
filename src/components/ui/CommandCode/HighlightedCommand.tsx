/**
 * @file Render Shiki tokens as React spans while preserving exact source text and
 * stale-result isolation.
 *
 * 将 Shiki token 渲染为 React span，同时保留精确原文并隔离过时结果。
 */
import { Fragment, useEffect, useState } from "react";
import type { CSSProperties } from "react";
import { highlightCommand } from "./command-highlight";
import type { CommandLanguage } from "./command-highlight";

/**
 * Highlight asynchronously; render selectable raw text while pending, failed, stale or
 * unable to reconstruct the exact source.
 *
 * 异步高亮命令；等待、失败、输入变更或 token 无法还原原文时返回可选择的原始字符串。
 */
export default function HighlightedCommand({ code, language }: { code: string; language: CommandLanguage }) {
  const [result, setResult] = useState<{ code: string; language: CommandLanguage; tokens: Awaited<ReturnType<typeof highlightCommand>> } | null>(null);
  /*
   * Pending work may outlive code/language changes; active prevents stale/unmounted state
   * updates.
   *
   * code 或 language 改变后旧任务仍可能完成；active 标记防止旧结果或卸载后的结果覆盖 State。
   */
  useEffect(() => {
    let active = true;
    highlightCommand(code, language).then(tokens => {
      if (active) setResult({ code, language, tokens });
    }).catch(() => { /* Keep the original, selectable command on failure. 失败时保留可选择的原始命令。 */ });
    return () => { active = false; };
  }, [code, language]);
  if (!result || result.code !== code || result.language !== language) return code;
  /*
   * Retain original CRLF/CR/LF separators and verify token reconstruction so display/copy
   * match character for character.
   *
   * 按原文保存 CRLF、CR、LF，并核对 token 拼接结果，确保显示与复制的命令逐字符一致。
   */
  const separators = code.match(/\r\n|\r|\n/g) ?? [];
  const rendered = result.tokens.map(line => line.map(token => token.content).join("")).map((line, index) => (index > 0 ? separators[index - 1] ?? "\n" : "") + line).join("");
  /*
   * A grammar must never alter the original text, including line endings.
   *
   * 语法高亮不能改变包含换行符在内的原文。
   */
  if (rendered !== code) return code;
  return result.tokens.map((line, index) => <Fragment key={index}>
    {index > 0 && (separators[index - 1] ?? "\n")}{line.map((token, tokenIndex) => <span key={tokenIndex} className="command-token" style={{
      "--command-light": token.variants.light.color,
      "--command-dark": token.variants.dark.color,
    } as CSSProperties}>{token.content}</span>)}
  </Fragment>);
}
