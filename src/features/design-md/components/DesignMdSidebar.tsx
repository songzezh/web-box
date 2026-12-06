/**
 * @file Sidebar navigation for Design.md Generator: categories and tags.
 *
 * Design.md 生成工具侧边栏导航：分类筛选与标签筛选，复用全站共享 Sidebar 组件。
 */
import {
  SidebarCollapsibleSection,
  SidebarHeader,
  SidebarNavigation,
  SidebarScrollArea,
  SidebarTagOption,
  SidebarTreeNode,
} from "../../../components/ui/Sidebar/Sidebar";
import { designMdCategories } from "../config";
import { useDesignMdTranslation } from "../i18n";

export function DesignMdSidebar({
  categoryId,
  tags,
  selectedTag,
  tagsOpen,
  onTagsOpen,
  onTag,
  onSelectCategory,
  headingLevel = "h1",
}: {
  categoryId: string;
  tags: string[];
  selectedTag: string;
  tagsOpen: boolean;
  onTagsOpen: (open: boolean) => void;
  onTag: (tag: string) => void;
  onSelectCategory: (categoryId: string) => void;
  headingLevel?: "h1" | "h2";
}) {
  const { label, localized } = useDesignMdTranslation();
  const Heading = headingLevel;
  return (
    <SidebarNavigation aria-label={label("title")}>
      <SidebarHeader>
        <Heading>
          <button
            type="button"
            className="sidebar-home-action"
            aria-current={!categoryId ? "true" : undefined}
            onClick={() => onSelectCategory("")}
          >
            {label("title")}
          </button>
        </Heading>
      </SidebarHeader>
      <SidebarScrollArea aria-label={label("categories")}>
        <ul className="rl-resource-tree">
          {designMdCategories.map((category) => {
            const name = localized(category);
            return (
              <SidebarTreeNode
                key={category.id}
                label={name}
                navigation={
                  <button
                    type="button"
                    className="sidebar-navigation-item"
                    title={name}
                    aria-current={
                      categoryId === category.id ? "true" : undefined
                    }
                    onClick={() => onSelectCategory(category.id)}
                  >
                    <span>{name}</span>
                  </button>
                }
              />
            );
          })}
        </ul>
        <SidebarCollapsibleSection
          label={label("tags")}
          expanded={tagsOpen}
          onToggle={() => onTagsOpen(!tagsOpen)}
          count={selectedTag ? 1 : 0}
        >
          <div className="rl-tag-options">
            {selectedTag && (
              <button
                type="button"
                className="sidebar-clear-tags"
                onClick={() => onTag("")}
              >
                {label("clearTags")}
              </button>
            )}
            {tags.map((tag) => (
              <SidebarTagOption
                key={tag}
                label={tag}
                checked={selectedTag === tag}
                onChange={(checked) => onTag(checked ? tag : "")}
              />
            ))}
          </div>
        </SidebarCollapsibleSection>
      </SidebarScrollArea>
    </SidebarNavigation>
  );
}
