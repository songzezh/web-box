/**
 * @file Generates an incremental Resource Library seed JSON from
 * src/data/designSystems/catalog.json under software-engineering / Development / Design Systems.
 *
 * 用法：
 *   node scripts/generate-resource-design-systems.mjs
 */
import fs from "node:fs";
import path from "node:path";

const SPACE_ID = "software-engineering";

const SUBCATEGORIES = [
  {
    key: "react",
    path: ["Development", "Design Systems", "React"],
  },
  {
    key: "web-components",
    path: ["Development", "Design Systems", "Web Components"],
  },
  {
    key: "other-frameworks",
    path: ["Development", "Design Systems", "Vue & Angular & Others"],
  },
  {
    key: "css-agnostic",
    path: ["Development", "Design Systems", "CSS & Framework-Agnostic"],
  },
  {
    key: "archived",
    path: ["Development", "Design Systems", "Archived & Unmaintained"],
  },
];

function makeCategoryId(pathParts) {
  return `cat:${encodeURIComponent(JSON.stringify([SPACE_ID, ...pathParts]))}`;
}

function classifyItem(item) {
  if (item.features.includes("Unmaintained")) {
    return "archived";
  }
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
  const lines = [];
  if (item.organization) {
    lines.push(`${item.name} by ${item.organization}.`);
  } else {
    lines.push(`${item.name} design system / component library.`);
  }

  const meta = [`Components: ${item.componentCount}`];
  if (item.tech.length > 0) meta.push(`Tech: ${item.tech.join(", ")}`);
  if (item.features.length > 0) meta.push(`Features: ${item.features.join(", ")}`);
  if (item.updatedAt) meta.push(`Updated: ${item.updatedAt}`);
  lines.push(meta.join(" | "));

  const related = [];
  if (item.links.github) related.push(`GitHub: ${item.links.github}`);
  if (item.links.gitlab) related.push(`GitLab: ${item.links.gitlab}`);
  if (item.links.figma) related.push(`Figma: ${item.links.figma}`);
  if (item.links.storybook) related.push(`Storybook: ${item.links.storybook}`);
  if (related.length > 0) {
    lines.push(`Related links — ${related.join("; ")}.`);
  }

  return lines.join("\n\n");
}

function buildTags(item) {
  const tags = ["Design Systems", "Components", "Frontend"];
  for (const t of item.tech) tags.push(t);
  for (const f of item.features) tags.push(f);
  for (const p of item.platforms) {
    const label =
      p === "github"
        ? "GitHub"
        : p === "gitlab"
          ? "GitLab"
          : p === "figma"
            ? "Figma"
            : "Storybook";
    tags.push(label);
  }
  return Array.from(new Set(tags));
}

const catalogPath = path.resolve("src/data/designSystems/catalog.json");
const outputPath = path.resolve("src/features/resource/data/component-gallery.json");

const catalog = JSON.parse(fs.readFileSync(catalogPath, "utf8"));

const categoryPaths = SUBCATEGORIES.map((sc) => ({
  id: makeCategoryId(sc.path),
  spaceId: SPACE_ID,
  path: sc.path,
}));

const idByKey = Object.fromEntries(
  SUBCATEGORIES.map((sc) => [sc.key, makeCategoryId(sc.path)]),
);
const pathByKey = Object.fromEntries(SUBCATEGORIES.map((sc) => [sc.key, sc.path]));

const counts = {};
const resources = catalog.map((item) => {
  const key = classifyItem(item);
  counts[key] = (counts[key] ?? 0) + 1;

  const identityUrls = [item.links.website];
  if (item.links.github) identityUrls.push(item.links.github);
  if (item.links.gitlab) identityUrls.push(item.links.gitlab);
  if (item.links.figma) identityUrls.push(item.links.figma);
  if (item.links.storybook) identityUrls.push(item.links.storybook);

  return {
    title: item.name,
    url: item.links.website,
    description: buildDescription(item),
    type: "documentation",
    categoryIds: [idByKey[key]],
    tags: buildTags(item),
    originalTitle: item.name,
    originalUrl: item.links.website,
    originalPath: ["The Component Gallery", ...pathByKey[key]],
    identityUrls,
  };
});

const seed = {
  preserveProtocol: true,
  categoryPaths,
  resources,
};

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, `${JSON.stringify(seed, null, 2)}\n`, "utf8");

console.log(`Generated ${resources.length} resource entries -> ${outputPath}`);
console.log("Category counts:", JSON.stringify(counts));
