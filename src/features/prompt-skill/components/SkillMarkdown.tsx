import {
  Children,
  isValidElement,
  lazy,
  Suspense,
  useState,
  useEffect,
} from "react";
import { useTranslation } from "react-i18next";
import type { CommandLanguage } from "../../../components/ui/CommandCode/command-highlight";
const HighlightedCommand = lazy(() =>
  import("../../../components/ui/CommandCode/HighlightedCommand").catch(() => ({
    default: ({ code }: { code: string }) => code,
  })),
);
function DocumentCode({ code, language }: { code: string; language: string }) {
  const { t } = useTranslation("common");
  const [feedback, setFeedback] = useState<"copied" | "failed" | null>(null);
  useEffect(() => {
    if (!feedback) return;
    const timer = setTimeout(() => setFeedback(null), 2000);
    return () => clearTimeout(timer);
  }, [feedback]);
  const grammar = [
    "bash",
    "shell",
    "powershell",
    "json",
    "css",
    "typescript",
    "javascript",
    "yaml",
  ].includes(language)
    ? (language as CommandLanguage)
    : null;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setFeedback("copied");
    } catch {
      setFeedback("failed");
    }
  };
  return (
    <div className="ip-document-code">
      <div className="ip-document-code-header">
        <span>{language || "text"}</span>
        <button onClick={copy} title={t("commandCode.copy")}>
          {t(`commandCode.${feedback || "copy"}`)}
        </button>
      </div>
      <pre tabIndex={0}>
        <code>
          {grammar ? (
            <Suspense fallback={code}>
              <HighlightedCommand code={code} language={grammar} />
            </Suspense>
          ) : (
            code
          )}
        </code>
      </pre>
      <span className="sr-only" role="status">
        {feedback ? t(`commandCode.${feedback}`) : ""}
      </span>
    </div>
  );
}
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { isValidSourceUrl } from "../utils/sourceUrl";
/** Render escaped Markdown, never raw HTML; remote images never make automatic requests.
 * Markdown 转义展示，不渲染原始 HTML；远程图片不会自动发起请求。
 * Frontmatter is displayed as text, without evaluating YAML tags or aliases.
 * Frontmatter 仅文本展示，不解析 YAML 标签或别名。 */
export default function SkillMarkdown({ content }: { content: string }) {
  const match = /^(?:\uFEFF)?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(
    content,
  );
  return (
    <div className="ip-markdown">
      {match && (
        <details className="ip-document-frontmatter">
          <summary>YAML Frontmatter</summary>
          <pre>{match[1]}</pre>
        </details>
      )}
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={{
          pre: ({ children }) => {
            const child = Children.toArray(children)[0];
            if (
              !isValidElement<{ className?: string; children?: string }>(child)
            )
              return <pre>{children}</pre>;
            return (
              <DocumentCode
                code={String(child.props.children ?? "")}
                language={
                  /language-([\w-]+)/.exec(child.props.className || "")?.[1] ||
                  ""
                }
              />
            );
          },
          a: ({ href, children }) =>
            isValidSourceUrl(href) ? (
              <a href={href} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            ) : (
              <span>{children}</span>
            ),
          img: ({ alt }) => <span>{alt}</span>,
        }}
      >
        {match ? content.slice(match[0].length) : content}
      </Markdown>
    </div>
  );
}
