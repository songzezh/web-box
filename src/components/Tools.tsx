/**
 * @file Catalog-to-view adapters and a shared page layout; external links are validated
 * before display.
 *
 * 目录到视图的适配组件与共享页面布局；展示外部链接前先验证地址。
 */
import "../i18n/index";
import { useCatalogTranslation } from "../i18n/useCatalogTranslation";
import { useTranslation } from "react-i18next";
import { ArrowUpRight } from "lucide-react";
import { ToolCard as ToolCardView } from "./ToolCard";
import { getSafeResourceUrl } from "../registry";
import type { ExternalResource, ToolDefinition } from "../registry";
/**
 * Translate ToolDefinition by stable ID before rendering the visual ToolCard.
 *
 * 目录适配组件：把 ToolDefinition 的稳定 ID 翻译为文案，再交给纯展示 ToolCard。
 */
export function ToolCard({ tool }: { tool: ToolDefinition }) {
  const copy = useCatalogTranslation();
  return (
    <ToolCardView
      name={copy.tool(tool.id, "name")}
      description={copy.tool(tool.id, "description")}
      icon={tool.icon}
      path={tool.path}
    />
  );
}
/**
 * Render only validated HTTP/HTTPS resources; invalid URLs render nothing and new tabs
 * isolate the opener.
 *
 * 展示外部资源，先验证 http/https URL；无效地址不渲染，新窗口链接隔离 opener。
 */
export function ResourceCard({ resource }: { resource: ExternalResource }) {
  const copy = useCatalogTranslation();
  const { t } = useTranslation([
    "common",
    "navigation",
    "categories",
    "resources",
    "tools",
  ]);
  const url = getSafeResourceUrl(resource.url);
  if (!url) return null;
  return (
    <a
      className="resource-card"
      href={url.href}
      target="_blank"
      rel="noopener noreferrer"
    >
      <div className="card-top">
        <span className="eyebrow">{url.hostname}</span>
        <ArrowUpRight size={20} aria-hidden="true" />
      </div>
      <h3>{resource.name}</h3>
      <p>{copy.resource(resource.id)}</p>
      <div className="card-bottom">{t("resources:externalLink")}</div>
    </a>
  );
}
/**
 * Shared Content-First tool/information page shell; renders a visually hidden semantic
 * <h1> for accessibility while keeping above-the-fold viewport space for workspace content.
 *
 * 内容优先的工具与说明页共用容器；保留 sr-only 语义 <h1> 满足无障碍与焦点管理，
 * 不在正文顶部堆砌大号视觉标题或长介绍区块，最大化首屏工作区空间。
 */
export function ToolPageLayout({
  title,
  description,
  className,
  children,
}: {
  title: string;
  description?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`page-grid content-page${className ? ` ${className}` : ""}`}
      aria-label={title}
    >
      <h1 className="sr-only" tabIndex={-1}>
        {title}
      </h1>
      {description && <p className="sr-only">{description}</p>}
      {children}
    </section>
  );
}
