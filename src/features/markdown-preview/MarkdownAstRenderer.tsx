/**
 * @file Pure React AST renderer for T-12 Markdown Preview.
 *
 * Security & UX design:
 * - Zero `dangerouslySetInnerHTML`: every AST node is rendered as controlled React elements.
 * - Wide GFM tables are wrapped in `.mdp-table-wrap` (`overflow-x: auto`) so they never break
 *   the right pane layout.
 * - Fenced code blocks display a compact language header with a one-click Copy button.
 * - External images are never auto-fetched; they render as safe non-fetching placeholder chips.
 */
import { Fragment, useState, type ReactNode } from "react";
import { Check, Copy, ImageOff, ShieldAlert } from "lucide-react";
import type { BlockNode, InlineNode } from "../../utils/markdownPreview/index.ts";

interface MarkdownAstRendererProps {
  blocks: readonly BlockNode[];
  onCopyCode: (code: string) => Promise<boolean>;
  labels: {
    copyCode: string;
    copiedCode: string;
    codeLangFallback: string;
    blockedLinkLabel: string;
    blockedExternalImageTitle: string;
    blockedUnsafeImageTitle: string;
  };
}

function CodeBlockView({
  language,
  value,
  onCopyCode,
  copyLabel,
  copiedLabel,
  fallbackLang,
}: {
  language: string;
  value: string;
  onCopyCode: (code: string) => Promise<boolean>;
  copyLabel: string;
  copiedLabel: string;
  fallbackLang: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    const ok = await onCopyCode(value);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <div className="mdp-code-block">
      <div className="mdp-code-header">
        <span className="mdp-code-lang">{language || fallbackLang}</span>
        <button
          type="button"
          className="mdp-code-copy-btn"
          onClick={handleCopy}
          aria-label={copied ? copiedLabel : copyLabel}
        >
          {copied ? (
            <>
              <Check size={13} aria-hidden="true" />
              <span>{copiedLabel}</span>
            </>
          ) : (
            <>
              <Copy size={13} aria-hidden="true" />
              <span>{copyLabel}</span>
            </>
          )}
        </button>
      </div>
      <pre className="mdp-code-pre">
        <code>{value}</code>
      </pre>
    </div>
  );
}

function renderInlines(
  nodes: readonly InlineNode[],
  labels: MarkdownAstRendererProps["labels"],
  keyPrefix: string,
): ReactNode[] {
  return nodes.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.type) {
      case "text": {
        if (!node.value.includes("\n")) {
          return <Fragment key={key}>{node.value}</Fragment>;
        }
        const parts = node.value.split("\n");
        return (
          <Fragment key={key}>
            {parts.map((part, pIdx) => (
              <Fragment key={`${key}-p-${pIdx}`}>
                {pIdx > 0 && <br />}
                {part}
              </Fragment>
            ))}
          </Fragment>
        );
      }
      case "br":
        return <br key={key} />;
      case "code":
        return (
          <code key={key} className="mdp-inline-code">
            {node.value}
          </code>
        );
      case "strong":
        return (
          <strong key={key}>
            {renderInlines(node.children, labels, `${key}-s`)}
          </strong>
        );
      case "em":
        return (
          <em key={key}>{renderInlines(node.children, labels, `${key}-e`)}</em>
        );
      case "del":
        return (
          <del key={key}>
            {renderInlines(node.children, labels, `${key}-d`)}
          </del>
        );
      case "link": {
        if (!node.href || node.blocked) {
          return (
            <span
              key={key}
              className="mdp-blocked-link"
              title={labels.blockedLinkLabel}
            >
              <ShieldAlert size={13} aria-hidden="true" />
              <span>{renderInlines(node.children, labels, `${key}-bl`)}</span>
            </span>
          );
        }
        return (
          <a
            key={key}
            href={node.href}
            title={node.title}
            target={node.external ? "_blank" : undefined}
            rel={node.external ? "noopener noreferrer" : undefined}
          >
            {renderInlines(node.children, labels, `${key}-a`)}
          </a>
        );
      }
      case "image": {
        if (node.src && !node.blockedReason) {
          return (
            <img
              key={key}
              src={node.src}
              alt={node.alt}
              title={node.title}
              className="mdp-img"
            />
          );
        }
        const reasonTitle =
          node.blockedReason === "external"
            ? labels.blockedExternalImageTitle
            : labels.blockedUnsafeImageTitle;
        return (
          <span
            key={key}
            className="mdp-blocked-image"
            title={reasonTitle}
            data-reason={node.blockedReason ?? "blocked"}
          >
            <ImageOff size={13} aria-hidden="true" />
            <span>{node.alt || node.originalUrl || "Image"}</span>
          </span>
        );
      }
    }
  });
}

function renderBlocks(
  blocks: readonly BlockNode[],
  onCopyCode: (code: string) => Promise<boolean>,
  labels: MarkdownAstRendererProps["labels"],
  keyPrefix: string,
): ReactNode[] {
  return blocks.map((node, idx) => {
    const key = `${keyPrefix}-${idx}`;
    switch (node.type) {
      case "heading": {
        const children = renderInlines(node.children, labels, `${key}-h`);
        switch (node.level) {
          case 1:
            return (
              <h1 key={key} id={node.id}>
                {children}
              </h1>
            );
          case 2:
            return (
              <h2 key={key} id={node.id}>
                {children}
              </h2>
            );
          case 3:
            return (
              <h3 key={key} id={node.id}>
                {children}
              </h3>
            );
          case 4:
            return (
              <h4 key={key} id={node.id}>
                {children}
              </h4>
            );
          case 5:
            return (
              <h5 key={key} id={node.id}>
                {children}
              </h5>
            );
          case 6:
            return (
              <h6 key={key} id={node.id}>
                {children}
              </h6>
            );
        }
        break;
      }
      case "paragraph":
        return (
          <p key={key}>{renderInlines(node.children, labels, `${key}-p`)}</p>
        );
      case "hr":
        return <hr key={key} />;
      case "code":
        return (
          <CodeBlockView
            key={key}
            language={node.language}
            value={node.value}
            onCopyCode={onCopyCode}
            copyLabel={labels.copyCode}
            copiedLabel={labels.copiedCode}
            fallbackLang={labels.codeLangFallback}
          />
        );
      case "blockquote":
        return (
          <blockquote key={key}>
            {renderBlocks(node.children, onCopyCode, labels, `${key}-bq`)}
          </blockquote>
        );
      case "list": {
        const hasTask = node.items.some((item) => item.checked !== null);
        const listItems = node.items.map((item, itemIdx) => {
          const itemKey = `${key}-li-${itemIdx}`;
          const content = renderBlocks(
            item.children,
            onCopyCode,
            labels,
            `${itemKey}-c`,
          );
          if (item.checked !== null) {
            return (
              <li key={itemKey} className="mdp-task-item">
                <input
                  type="checkbox"
                  checked={item.checked}
                  disabled
                  readOnly
                  className="mdp-task-checkbox"
                />
                <div className="mdp-task-body">{content}</div>
              </li>
            );
          }
          return <li key={itemKey}>{content}</li>;
        });

        if (node.ordered) {
          return (
            <ol
              key={key}
              start={node.start !== 1 ? node.start : undefined}
              className={hasTask ? "mdp-task-list" : undefined}
            >
              {listItems}
            </ol>
          );
        }
        return (
          <ul key={key} className={hasTask ? "mdp-task-list" : undefined}>
            {listItems}
          </ul>
        );
      }
      case "table":
        return (
          <div key={key} className="mdp-table-wrap">
            <table>
              <thead>
                <tr>
                  {node.headers.map((cell, cIdx) => (
                    <th
                      key={`${key}-th-${cIdx}`}
                      style={
                        node.alignments[cIdx]
                          ? { textAlign: node.alignments[cIdx]! }
                          : undefined
                      }
                    >
                      {renderInlines(cell, labels, `${key}-th-${cIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {node.rows.map((row, rIdx) => (
                  <tr key={`${key}-tr-${rIdx}`}>
                    {row.map((cell, cIdx) => (
                      <td
                        key={`${key}-td-${rIdx}-${cIdx}`}
                        style={
                          node.alignments[cIdx]
                            ? { textAlign: node.alignments[cIdx]! }
                            : undefined
                        }
                      >
                        {renderInlines(
                          cell,
                          labels,
                          `${key}-td-${rIdx}-${cIdx}`,
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
    }
  });
}

export function MarkdownAstRenderer({
  blocks,
  onCopyCode,
  labels,
}: MarkdownAstRendererProps) {
  return (
    <div className="mdp-prose">
      {renderBlocks(blocks, onCopyCode, labels, "b")}
    </div>
  );
}
