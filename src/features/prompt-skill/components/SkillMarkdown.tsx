import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { isValidSourceUrl } from "../utils/sourceUrl";
/** Render escaped Markdown, never raw HTML; remote images never make automatic requests.
 * Markdown 转义展示，不渲染原始 HTML；远程图片不会自动发起请求。
 * Frontmatter is displayed as text, without evaluating YAML tags or aliases.
 * Frontmatter 仅文本展示，不解析 YAML 标签或别名。 */
export default function SkillMarkdown({ content }: { content: string }) {
  const match = /^(?:\uFEFF)?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content);
  return <div className="ip-markdown">
    {match && <section><h4>YAML Frontmatter</h4><pre>{match[1]}</pre></section>}
    <Markdown remarkPlugins={[remarkGfm]} skipHtml components={{
      a: ({ href, children }) => isValidSourceUrl(href) ? <a href={href} target="_blank" rel="noopener noreferrer">{children}</a> : <span>{children}</span>,
      img: ({ alt }) => <span>{alt}</span>,
    }}>{match ? content.slice(match[0].length) : content}</Markdown>
  </div>;
}
