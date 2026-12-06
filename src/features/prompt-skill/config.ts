import { categories } from "./data/categories.ts";
import type { PromptSkillDomain, ResourceType } from "./types.ts";
export const typeConfig = {
  prompt: { label: "Prompt", defaultFileName: "prompt.md" },
  skill: { label: "Skill", defaultFileName: "SKILL.md" },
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
export const domainConfigs: Record<
  PromptSkillDomain,
  { supportedTypes: ResourceType[]; storageKey: string }
> = {
  design: {
    supportedTypes: ["prompt", "skill"],
    storageKey: "web-box:image-prompts:v2",
  },
  development: {
    supportedTypes: ["prompt", "skill"],
    storageKey: "web-box:prompt-skill:development:v2",
  },
};
export function categoriesFor(
  domain: PromptSkillDomain = "design",
  _type?: string,
) {
  void _type;
  if (domain === "design") return categories;
  return [
    {
      id: "preparation" as const,
      en: "Software Engineering",
      zh: "软件工程",
      children: engineering.map((en) => ({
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
