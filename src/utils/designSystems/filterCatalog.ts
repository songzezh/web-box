/**
 * @file Pure filtering, sorting, facet counting, and Markdown formatting utilities
 * for the Design Systems index (/design/design-systems).
 *
 * 设计系统索引纯函数筛选、排序、动态计数与 Markdown 参考片段生成引擎。
 */
import type {
  DesignSystemFilterState,
  DesignSystemItem,
  DesignSystemPlatform,
  FacetOption,
} from "../../types/designSystems";

export const DEFAULT_DESIGN_SYSTEM_FILTERS: DesignSystemFilterState = {
  query: "",
  platforms: [],
  tech: [],
  features: [],
  hideUnmaintained: false,
  sortBy: "component-count",
};

export const PLATFORM_LABELS: Record<DesignSystemPlatform, string> = {
  github: "GitHub",
  gitlab: "GitLab",
  figma: "Figma",
  storybook: "Storybook",
};

export const PLATFORM_ORDER: readonly DesignSystemPlatform[] = [
  "github",
  "gitlab",
  "figma",
  "storybook",
];

export const RISK_FEATURES = new Set<string>([
  "Unmaintained",
  "Accessibility issues",
]);

export const POSITIVE_FEATURES = new Set<string>([
  "Open source",
  "Accessibility",
]);

/**
 * Returns true when any search or filter constraint (excluding sort order) is active.
 */
export function hasActiveFilters(state: DesignSystemFilterState): boolean {
  return (
    state.query.trim().length > 0 ||
    state.platforms.length > 0 ||
    state.tech.length > 0 ||
    state.features.length > 0 ||
    state.hideUnmaintained
  );
}

/**
 * Filter and sort design systems using strict AND intersection across and within dimensions.
 */
export function filterDesignSystems(
  items: readonly DesignSystemItem[],
  state: DesignSystemFilterState,
): DesignSystemItem[] {
  const q = state.query.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (state.hideUnmaintained && item.features.includes("Unmaintained")) {
      return false;
    }

    if (q) {
      const hay = [
        item.name,
        item.organization ?? "",
        ...item.tech,
        ...item.features,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }

    if (
      state.platforms.length > 0 &&
      !state.platforms.every((p) => item.platforms.includes(p))
    ) {
      return false;
    }

    if (
      state.tech.length > 0 &&
      !state.tech.every((t) => item.tech.includes(t))
    ) {
      return false;
    }

    if (
      state.features.length > 0 &&
      !state.features.every((f) => item.features.includes(f))
    ) {
      return false;
    }

    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (state.sortBy === "component-count") {
      return b.componentCount - a.componentCount || a.name.localeCompare(b.name);
    }
    if (state.sortBy === "date") {
      return (
        b.updatedAt.localeCompare(a.updatedAt) || a.name.localeCompare(b.name)
      );
    }
    return a.name.localeCompare(b.name);
  });

  return sorted;
}

/**
 * Extract sorted facet counts from a given item list.
 */
export function computeFacetCounts(items: readonly DesignSystemItem[]): {
  platforms: FacetOption<DesignSystemPlatform>[];
  tech: FacetOption<string>[];
  features: FacetOption<string>[];
} {
  const platformCounts = new Map<DesignSystemPlatform, number>();
  const techCounts = new Map<string, number>();
  const featureCounts = new Map<string, number>();

  for (const item of items) {
    for (const p of item.platforms) {
      platformCounts.set(p, (platformCounts.get(p) ?? 0) + 1);
    }
    for (const t of item.tech) {
      techCounts.set(t, (techCounts.get(t) ?? 0) + 1);
    }
    for (const f of item.features) {
      featureCounts.set(f, (featureCounts.get(f) ?? 0) + 1);
    }
  }

  const platforms = PLATFORM_ORDER.filter((p) => platformCounts.has(p)).map(
    (p) => ({
      value: p,
      count: platformCounts.get(p) ?? 0,
    }),
  );

  const sortByFreq = (map: Map<string, number>): FacetOption<string>[] =>
    Array.from(map.entries())
      .map(([value, count]) => ({ value, count }))
      .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));

  return {
    platforms,
    tech: sortByFreq(techCounts),
    features: sortByFreq(featureCounts),
  };
}

/**
 * Format a single design system into a concise Markdown reference line
 * suitable for pasting into specs or DESIGN.md.
 */
export function formatDesignSystemMarkdown(item: DesignSystemItem): string {
  const org = item.organization ? ` (${item.organization})` : "";
  const linkParts: string[] = [`[官网](${item.links.website})`];
  if (item.links.figma) linkParts.push(`[Figma](${item.links.figma})`);
  if (item.links.github) linkParts.push(`[GitHub](${item.links.github})`);
  if (item.links.gitlab) linkParts.push(`[GitLab](${item.links.gitlab})`);
  if (item.links.storybook) {
    linkParts.push(`[Storybook](${item.links.storybook})`);
  }

  const metaParts: string[] = [`${item.componentCount} 组件`];
  if (item.tech.length > 0) metaParts.push(`Tech: ${item.tech.join(", ")}`);
  if (item.features.length > 0) {
    metaParts.push(`Features: ${item.features.join(", ")}`);
  }
  if (item.updatedAt) metaParts.push(`Updated: ${item.updatedAt}`);

  return `- **${item.name}**${org} — ${linkParts.join(" · ")} | ${metaParts.join(" | ")}`;
}

/**
 * Toggle a value inside a readonly array without mutation.
 */
export function toggleArrayValue<T>(list: readonly T[], value: T): T[] {
  return list.includes(value)
    ? list.filter((item) => item !== value)
    : [...list, value];
}
