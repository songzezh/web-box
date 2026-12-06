/**
 * @file Category-link presentation uses catalog translations and icon mappings.
 *
 * 分类链接展示使用目录翻译和图标映射。
 */
import { useCatalogTranslation } from "../i18n/useCatalogTranslation";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CaseSensitive,
  Braces,
  Binary,
  ShieldCheck,
  Clock,
  CodeXml,
  Image,
  Palette,
  BookOpen,
  Users,
  Globe,
  Briefcase,
} from "lucide-react";
const categoryIcons = {
  text: CaseSensitive,
  data: Braces,
  convert: Binary,
  security: ShieldCheck,
  time: Clock,
  code: CodeXml,
  design: Palette,
  image: Image,
  book: BookOpen,
  community: Users,
  site: Globe,
  briefcase: Briefcase,
};
/**
 * Render category links; ext- selects the translation namespace, path the route and count
 * is preformatted by the caller.
 *
 * 分类入口卡片；category 的 ext- 前缀决定翻译来源，path 决定内部导航目标，count 由调用方格式化。
 */
export function CategoryCard({
  category,
  path,
  count,
}: {
  category: {
    id: string;
    name: string;
    description: string;
    icon: keyof typeof categoryIcons;
  };
  path: string;
  count: string;
}) {
  const copy = useCatalogTranslation();
  const translate = category.id.startsWith("ext-")
    ? copy.resourceCategory
    : copy.category;
  const Icon = categoryIcons[category.icon];
  return (
    <Link className="category-card" to={path}>
      <Icon
        className="category-icon"
        size={24}
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <h3>{translate(category.id, "name")}</h3>
      <p>{translate(category.id, "description")}</p>
      <div className="card-bottom">
        <span>{count}</span>
        <ArrowRight size={20} aria-hidden="true" />
      </div>
    </Link>
  );
}
