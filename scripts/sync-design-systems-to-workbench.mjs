/**
 * @file Syncs all 91 design systems from src/data/designSystems/catalog.json into
 * src/data/resources/software-engineering.json under:
 *   02 - 应用开发技术栈 Application Development -> 设计系统与组件库 Design Systems -> 5 level-3 buckets.
 * Also normalizes scope id/name to "software-engineering" / "软件开发 Software Engineering".
 */
import fs from "node:fs";
import path from "node:path";

const OLD_SCOPE_PATH = path.resolve("src/data/resources/software-engineer.json");
const NEW_SCOPE_PATH = path.resolve("src/data/resources/software-engineering.json");
const CATALOG_PATH = path.resolve("src/data/designSystems/catalog.json");

const BUCKETS = [
  {
    key: "react",
    id: "swe-tert-design-systems-react",
    name: "React 设计系统 React",
  },
  {
    key: "web-components",
    id: "swe-tert-design-systems-web-components",
    name: "Web Components 设计系统 Web Components",
  },
  {
    key: "other-frameworks",
    id: "swe-tert-design-systems-other-frameworks",
    name: "Vue / Angular 及其他框架 Vue & Angular & Others",
  },
  {
    key: "css-agnostic",
    id: "swe-tert-design-systems-css-agnostic",
    name: "CSS 与框架无关设计系统 CSS & Framework-Agnostic",
  },
  {
    key: "archived",
    id: "swe-tert-design-systems-archived",
    name: "已停更与归档设计系统 Archived & Unmaintained",
  },
];

function classifyItem(item) {
  if (item.features.includes("Unmaintained")) return "archived";
  const techLower = new Set(item.tech.map((t) => t.toLowerCase()));
  if (techLower.has("react")) return "react";
  if (techLower.has("web components")) return "web-components";
  if (
    techLower.has("vue") ||
    techLower.has("angular") ||
    techLower.has("svelte") ||
    techLower.has("ember") ||
    techLower.has("stimulus") ||
    techLower.has("jquery")
  ) {
    return "other-frameworks";
  }
  return "css-agnostic";
}

function buildDescription(item) {
  const parts = [];
  if (item.organization) {
    parts.push(`${item.organization} 出品`);
  }
  parts.push(`${item.componentCount} 组件`);
  if (item.platforms.length > 0) {
    parts.push(
      item.platforms
        .map((p) =>
          p === "github"
            ? "GitHub"
            : p === "gitlab"
              ? "GitLab"
              : p === "figma"
                ? "Figma"
                : "Storybook",
        )
        .join(" / "),
    );
  }
  if (item.features.length > 0) {
    parts.push(item.features.join("、"));
  }
  return parts.join(" · ");
}

const sourcePath = fs.existsSync(NEW_SCOPE_PATH) ? NEW_SCOPE_PATH : OLD_SCOPE_PATH;
const scope = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
const catalog = JSON.parse(fs.readFileSync(CATALOG_PATH, "utf8"));

scope.id = "software-engineering";
scope.name = "软件开发 Software Engineering";

const grouped = Object.fromEntries(BUCKETS.map((b) => [b.key, []]));
for (const item of catalog) {
  const key = classifyItem(item);
  const link = {
    id: `swe-link-ds-${item.id}`,
    title: item.name,
    url: item.links.website,
    description: buildDescription(item),
    techStack: item.tech.length > 0 ? item.tech : ["Design System"],
    toolType: "设计系统 / 组件库",
    tags: Array.from(
      new Set([
        "Design Systems",
        "设计系统",
        ...item.tech,
        ...item.features,
        ...item.platforms,
      ]),
    ),
  };
  grouped[key].push(link);
}

const designSystemsSubCategory = {
  id: "swe-sub-设计系统与组件库-design-systems",
  name: "设计系统与组件库 Design Systems",
  axis: "tech-stack",
  subCategories: BUCKETS.map((b) => ({
    id: b.id,
    name: b.name,
    axis: "tech-stack",
    links: grouped[b.key],
  })),
};

const appDevCategory = scope.categories.find(
  (c) => c.id === "swe-cat-02-应用开发技术栈-application-development",
);
if (!appDevCategory) {
  throw new Error("Category swe-cat-02-应用开发技术栈-application-development not found");
}

const existingIdx = appDevCategory.subCategories.findIndex(
  (s) => s.id === designSystemsSubCategory.id,
);
if (existingIdx >= 0) {
  appDevCategory.subCategories[existingIdx] = designSystemsSubCategory;
} else {
  // Insert right after "前端技术栈 Frontend"
  appDevCategory.subCategories.splice(1, 0, designSystemsSubCategory);
}

fs.writeFileSync(NEW_SCOPE_PATH, `${JSON.stringify(scope, null, 2)}\n`, "utf8");
if (fs.existsSync(OLD_SCOPE_PATH) && OLD_SCOPE_PATH !== NEW_SCOPE_PATH) {
  fs.unlinkSync(OLD_SCOPE_PATH);
}

console.log(
  `Synced ${catalog.length} design systems -> ${NEW_SCOPE_PATH} (scope.id=${scope.id})`,
);
console.log(
  "Counts:",
  JSON.stringify(
    Object.fromEntries(BUCKETS.map((b) => [b.key, grouped[b.key].length])),
  ),
);
