/** Domain adapter for shared Resource navigation UI; selection stays in the page query. */
import {
  SidebarNavigation,
  SidebarHeader,
  SidebarScrollArea,
  SidebarTreeNode,
  SidebarCollapsibleSection,
  SidebarTagOption,
} from "../../../components/ui/Sidebar/Sidebar";
import { usePromptSkillTranslation } from "../i18n";
import type { categoriesFor } from "../config";
import type { PromptSkillDomain } from "../types";

export function PromptSkillSidebar({
  domain,
  categories,
  task,
  categoryId,
  tags,
  selectedTag,
  tagsOpen,
  onTagsOpen,
  onTag,
  collapsedGroups,
  onCollapsedGroups,
  onSelect,
  showTemplates,
}: {
  domain: PromptSkillDomain;
  categories: ReturnType<typeof categoriesFor>;
  task: string;
  categoryId: string;
  tags: string[];
  selectedTag: string;
  tagsOpen: boolean;
  onTagsOpen: (open: boolean) => void;
  onTag: (tag: string) => void;
  collapsedGroups: string[];
  onCollapsedGroups: (ids: string[]) => void;
  onSelect: (task: string, categoryId?: string) => void;
  showTemplates: boolean;
}) {
  const { label, localized } = usePromptSkillTranslation();
  const item = (id: string, name: string, group: string, child = false) => (
    <button
      type="button"
      className="sidebar-navigation-item"
      title={name}
      aria-current={
        (child ? categoryId === id : task === group && !categoryId)
          ? "true"
          : undefined
      }
      onClick={() => onSelect(group, child ? id : "")}
    >
      <span>{name}</span>
    </button>
  );
  return (
    <SidebarNavigation aria-label={label("title")}>
      <SidebarHeader>
        <h2>
          <button
            type="button"
            className="sidebar-home-action"
            aria-current={task === "all" && !categoryId ? "true" : undefined}
            onClick={() => onSelect("all", "")}
          >
            {label("title")}
          </button>
        </h2>
      </SidebarHeader>
      <SidebarScrollArea aria-label={label("categories")}>
        <ul className="rl-resource-tree">
          {categories.map((group) =>
            domain === "development" ? (
              group.children.map((category) => (
                <SidebarTreeNode
                  key={category.id}
                  label={localized(category)}
                  navigation={item(
                    category.id,
                    localized(category),
                    group.id,
                    true,
                  )}
                />
              ))
            ) : (
              <SidebarTreeNode
                key={group.id}
                label={localized(group)}
                expanded={!collapsedGroups.includes(group.id)}
                onToggle={() =>
                  onCollapsedGroups(
                    collapsedGroups.includes(group.id)
                      ? collapsedGroups.filter((id) => id !== group.id)
                      : [...collapsedGroups, group.id],
                  )
                }
                navigation={item(group.id, localized(group), group.id)}
              >
                {group.children.map((category) => (
                  <SidebarTreeNode
                    key={category.id}
                    label={localized(category)}
                    navigation={item(
                      category.id,
                      localized(category),
                      group.id,
                      true,
                    )}
                  />
                ))}
              </SidebarTreeNode>
            ),
          )}
          {showTemplates && (
            <SidebarTreeNode
              label={label("templates")}
              navigation={item("templates", label("templates"), "templates")}
            />
          )}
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
