import { categories } from "./data/categories.ts";
import type { PromptSkillDomain, ResourceType } from "./types.ts";
export const typeConfig = {
  prompt: { label: "Prompt", defaultFileName: "prompt.md" },
  skill: { label: "Skill", defaultFileName: "SKILL.md" },
  design: { label: "Design", defaultFileName: "DESIGN.md" },
} as const;
const engineering = [
  "Code Generation",
  "Code Review",
  "Refactoring",
  "Debugging",
  "Testing",
  "Architecture & System Design",
  "Frontend Development",
  "Backend Development",
  "Database & Data Engineering",
  "DevOps & CI/CD",
  "Security",
  "Performance Optimization",
  "Documentation",
  "Git & Version Control",
  "AI & Agent Engineering",
  "Engineering Workflow",
];
const design = [
  "Design System",
  "Design Tokens",
  "UI Guidelines",
  "UX Guidelines",
  "Component Guidelines",
  "Visual Identity",
  "Typography",
  "Color & Theme",
  "Layout & Spacing",
  "Responsive Design",
  "Accessibility",
  "Motion & Interaction",
  "Application Design",
  "Design Engineering",
];
export const domainConfigs: Record<
  PromptSkillDomain,
  { supportedTypes: ResourceType[]; storageKey: string }
> = {
  "image-design": {
    supportedTypes: ["prompt", "skill"],
    storageKey: "web-box:image-prompts:v2",
  },
  development: {
    supportedTypes: ["prompt", "skill", "design"],
    storageKey: "web-box:prompt-skill:development:v2",
  },
};
export function categoriesFor(
  domain: PromptSkillDomain = "image-design",
  type?: string,
) {
  if (domain === "image-design") return categories;
  const names =
    type === "design"
      ? design
      : type === "prompt" || type === "skill"
        ? engineering
        : [...engineering, ...design];
  return [
    {
      id: "preparation" as const,
      en: "Software Engineering",
      zh: "软件工程",
      children: names.map((en) => ({
        id:
          "development/" +
          en
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/-$/, ""),
        en,
        zh: en,
      })),
    },
  ];
}
