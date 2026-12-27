/**
 * @file Visual tool-entry component adapted from the attributed design; translated copy
 * is supplied by callers.
 *
 * 基于保留署名的设计适配工具入口展示组件；翻译文案由调用方提供。
 */
import { Link } from "react-router-dom";
import {
  Keyboard,
  Terminal,
  CaseSensitive,
  Braces,
  Binary,
  ShieldCheck,
  Clock,
  Regex,
  Palette,
  Blend,
  FileCode,
  Send,
  Layers,
  Type,
  PenTool,
  Link2,
  FileDiff,
  ArrowUpDown,
  Code2,
  Replace,
  FileCheck2,
  Hash,
  Languages,
  Fingerprint,
  QrCode,
} from "lucide-react";
import type { ToolIcon } from "../registry";
import "./ToolCard.css";

const icons: Record<ToolIcon, typeof Palette> = {
  keyboard: Keyboard,
  terminal: Terminal,
  text: CaseSensitive,
  data: Braces,
  convert: Binary,
  security: ShieldCheck,
  time: Clock,
  regex: Regex,
  image: Palette,
  palette: Palette,
  blend: Blend,
  "file-code": FileCode,
  send: Send,
  layers: Layers,
  type: Type,
  "pen-tool": PenTool,
  link: Link2,
  diff: FileDiff,
  "list-filter": ArrowUpDown,
  naming: Code2,
  "find-replace": Replace,
  "file-check": FileCheck2,
  radix: Hash,
  unicode: Languages,
  fingerprint: Fingerprint,
  "qr-code": QrCode,
};

/**
 * Translated display contract for a router-linked tool card; no favorite or activity
 * state is owned here.
 *
 * 路由链接工具卡片的已翻译展示契约，不在此管理收藏或活动状态。
 */
export interface ToolCardProps {
  /**
   * Translated tool name, also the accessible link name.
   *
   * 已翻译的工具名称，同时作为链接可访问名称。
   */
  name: string;
  /**
   * Translated tool description.
   *
   * 已翻译的工具说明。
   */
  description: string;
  /**
   * Icon key constrained by the registry.
   *
   * registry 限定的图标键。
   */
  icon: ToolIcon;
  /**
   * Internal tool path handled by React Router.
   *
   * 站内工具路径，通过 Link 导航。
   */
  path: string;
}

/* From Uiverse.io by Uncannypotato69 */
/**
 * Stateless tool destination; the parent supplies translated copy and path drives router
 * navigation.
 *
 * 无内部 State 的工具入口视图；通过 path 执行 Router 导航，文案由上层翻译后传入。
 */
export function ToolCard({ name, description, icon, path }: ToolCardProps) {
  const Icon = icons[icon];
  return (
    <Link className="wb-tool-card" to={path} aria-label={name}>
      <span className="wb-tool-card__expansion-circle" aria-hidden="true" />
      <div className="wb-tool-card__content">
        <div className="wb-tool-card__title-row">
          <Icon
            className="wb-tool-card__icon"
            size={26}
            strokeWidth={1.5}
            aria-hidden="true"
          />
          <h3 className="wb-tool-card__title">{name}</h3>
        </div>
        <p className="wb-tool-card__description">{description}</p>
      </div>
    </Link>
  );
}
