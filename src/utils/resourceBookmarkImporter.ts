/**
 * @file Pure-function Chrome Bookmarks HTML parser, scope merger, and system-format serializer.
 * Zero heavy dependencies, zero network requests, zero storage side effects.
 *
 * Chrome 书签 HTML 解析、合并去重与系统标准格式输出引擎（纯函数、零重型依赖、无网络请求）。
 */
import type {
  ResourceCategory,
  ResourceLink,
  ResourceScope,
  ResourceSubCategory,
  ResourceTertiaryCategory,
} from "../types/resource.ts";

export interface ParseBookmarksOptions {
  /** Optional DOMParser constructor for JSDOM / Node test environments. */
  DOMParserCtor?: typeof DOMParser;
  /** Fallback scope name when a flat or 2-level bookmark file has no root folder. */
  fallbackScopeName?: string;
}

export interface ParseBookmarksStats {
  scopeCount: number;
  categoryCount: number;
  subCategoryCount: number;
  validLinks: number;
  filteredInvalidLinks: number;
}

export interface ParseBookmarksResult {
  scopes: ResourceScope[];
  stats: ParseBookmarksStats;
}

export interface MergeOptions {
  /**
   * "merge-into-existing": merge imported categories/links into a matching existing scope
   * (or specified targetScopeId) with normalized-URL deduplication.
   * "standalone": combine imported scopes into a single standalone new ResourceScope.
   */
  mode: "merge-into-existing" | "standalone";
  /** Target scope ID when mode === "merge-into-existing". */
  targetScopeId?: string;
  /** Custom scope ID when mode === "standalone". */
  standaloneId?: string;
  /** Custom scope display name when mode === "standalone". */
  standaloneName?: string;
  /** Optional scope description when mode === "standalone". */
  standaloneDescription?: string;
}

export interface MergeDiffStats {
  addedScopes: number;
  addedCategories: number;
  updatedCategories: number;
  addedSubCategories: number;
  addedLinks: number;
  skippedDuplicates: number;
}

export interface MergeResult {
  /** Resulting ResourceScope ready to be written into src/data/resources/<id>.json. */
  outputScope: ResourceScope;
  /** Detailed merge diff statistics. */
  stats: MergeDiffStats;
}

interface RawBookmarkNode {
  kind: "link";
  title: string;
  url: string;
  addedAt?: number;
}

interface RawFolderNode {
  kind: "folder";
  name: string;
  addedAt?: number;
  children: RawNode[];
}

type RawNode = RawBookmarkNode | RawFolderNode;

/**
 * Validate and return an absolute http:// or https:// URL without embedded credentials;
 * rejects javascript:, chrome:, data:, file:, etc.
 */
export function sanitizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    if (parsed.username || parsed.password) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

/**
 * Normalize a URL for deduplication (lowercased host without leading www., stripped trailing slash,
 * preserved query/hash semantics).
 */
export function normalizeBookmarkUrl(raw: string): string {
  const safe = sanitizeHttpUrl(raw);
  if (!safe) return raw.trim().toLowerCase();
  const parsed = new URL(safe);
  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const port = parsed.port ? `:${parsed.port}` : "";
  const pathname = parsed.pathname.replace(/\/+$/, "") || "/";
  return `${host}${port}${pathname}${parsed.search}${parsed.hash}`.toLowerCase();
}

/** Extract clean display domain (without leading www.) from a URL. */
export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "");
  } catch {
    return url;
  }
}

/** Generate a stable kebab-case identifier from text. */
export function toKebabId(value: string, fallback: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return slug || fallback;
}

function createStableIdFactory(prefix: string) {
  const seen = new Map<string, number>();
  return (raw: string, fallback: string): string => {
    const base = prefix ? `${prefix}-${toKebabId(raw, fallback)}` : toKebabId(raw, fallback);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };
}

function extractOrderPrefix(name: string, index: number): string {
  const match = name.trim().match(/^(\d{2})\s*[-–—]/);
  if (match) return match[1];
  return String(index).padStart(2, "0");
}

function parseUnixSeconds(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const num = Number(raw.trim());
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return Math.floor(num);
}

function parseDlElement(
  dl: Element,
  counters: { filteredInvalidLinks: number },
): RawNode[] {
  const nodes: RawNode[] = [];
  const children = Array.from(dl.children);

  for (let i = 0; i < children.length; i++) {
    const el = children[i];
    const tag = el.tagName.toUpperCase();

    if (tag === "DT") {
      const h3 = Array.from(el.children).find(
        (child) => child.tagName.toUpperCase() === "H3",
      );
      const anchor = Array.from(el.children).find(
        (child) => child.tagName.toUpperCase() === "A",
      );

      if (h3) {
        const name = (h3.textContent ?? "").trim() || "Untitled Folder";
        const addedAt = parseUnixSeconds(h3.getAttribute("add_date"));
        let nestedDl = Array.from(el.children).find(
          (child) => child.tagName.toUpperCase() === "DL",
        );
        if (!nestedDl) {
          const next = children[i + 1];
          if (next && next.tagName.toUpperCase() === "DL") {
            nestedDl = next;
            i++;
          }
        }
        nodes.push({
          kind: "folder",
          name,
          addedAt,
          children: nestedDl ? parseDlElement(nestedDl, counters) : [],
        });
      } else if (anchor) {
        const href = anchor.getAttribute("href") ?? "";
        const safeUrl = sanitizeHttpUrl(href);
        if (safeUrl) {
          const title = (anchor.textContent ?? "").trim() || extractDomain(safeUrl);
          nodes.push({
            kind: "link",
            title,
            url: safeUrl,
            addedAt: parseUnixSeconds(anchor.getAttribute("add_date")),
          });
        } else {
          counters.filteredInvalidLinks++;
        }
        const nestedDls = Array.from(el.children).filter(
          (child) => child.tagName.toUpperCase() === "DL",
        );
        for (const subDl of nestedDls) {
          nodes.push(...parseDlElement(subDl, counters));
        }
      } else {
        for (const child of Array.from(el.children)) {
          if (child.tagName.toUpperCase() === "DL") {
            nodes.push(...parseDlElement(child, counters));
          }
        }
      }
    } else if (tag === "DL") {
      nodes.push(...parseDlElement(el, counters));
    } else if (tag === "P") {
      const innerNodes = parseDlElement(el, counters);
      if (innerNodes.length > 0) {
        nodes.push(...innerNodes);
      }
    }
  }

  return nodes;
}

function collectAllLinks(
  nodes: RawNode[],
  nextLinkId: (raw: string, fallback: string) => string,
): ResourceLink[] {
  const links: ResourceLink[] = [];
  for (const node of nodes) {
    if (node.kind === "link") {
      links.push({
        id: nextLinkId(node.title, "link"),
        title: node.title,
        url: node.url,
        ...(node.addedAt !== undefined ? { addedAt: node.addedAt } : {}),
      });
    } else {
      links.push(...collectAllLinks(node.children, nextLinkId));
    }
  }
  return links;
}

function maxFolderDepth(nodes: RawNode[]): number {
  let max = 0;
  for (const node of nodes) {
    if (node.kind === "folder") {
      const childDepth = 1 + maxFolderDepth(node.children);
      if (childDepth > max) max = childDepth;
    }
  }
  return max;
}

function buildCategoriesFromNodes(
  nodes: RawNode[],
  scopeId: string,
): ResourceCategory[] {
  const nextCatId = createStableIdFactory(`${scopeId}-cat`);
  const nextSubId = createStableIdFactory(`${scopeId}-sub`);
  const nextTertId = createStableIdFactory(`${scopeId}-tert`);
  const nextLinkId = createStableIdFactory(`${scopeId}-link`);

  const categories: ResourceCategory[] = [];
  const directLinks: ResourceLink[] = [];

  for (const node of nodes) {
    if (node.kind === "link") {
      directLinks.push({
        id: nextLinkId(node.title, "link"),
        title: node.title,
        url: node.url,
        ...(node.addedAt !== undefined ? { addedAt: node.addedAt } : {}),
      });
      continue;
    }

    const subCategories: ResourceSubCategory[] = [];
    const folderDirectLinks: ResourceLink[] = [];

    for (const child of node.children) {
      if (child.kind === "link") {
        folderDirectLinks.push({
          id: nextLinkId(child.title, "link"),
          title: child.title,
          url: child.url,
          ...(child.addedAt !== undefined ? { addedAt: child.addedAt } : {}),
        });
      } else {
        // Optional level-3: only populate subCategories when child actually contains subfolders
        const childFolders = child.children.filter(
          (grandChild): grandChild is RawFolderNode => grandChild.kind === "folder",
        );
        const childDirectLinks = child.children
          .filter(
            (grandChild): grandChild is RawBookmarkNode => grandChild.kind === "link",
          )
          .map((linkNode) => ({
            id: nextLinkId(linkNode.title, "link"),
            title: linkNode.title,
            url: linkNode.url,
            ...(linkNode.addedAt !== undefined ? { addedAt: linkNode.addedAt } : {}),
          }));

        if (childFolders.length > 0) {
          const tertiaries: ResourceTertiaryCategory[] = childFolders.map(
            (tertFolder) => ({
              id: nextTertId(tertFolder.name, "tert"),
              name: tertFolder.name,
              links: collectAllLinks(tertFolder.children, nextLinkId),
            }),
          );
          const subEntry: ResourceSubCategory = {
            id: nextSubId(child.name, "sub"),
            name: child.name,
            ...(childDirectLinks.length > 0 ? { links: childDirectLinks } : {}),
            subCategories: tertiaries,
          };
          subCategories.push(subEntry);
        } else {
          subCategories.push({
            id: nextSubId(child.name, "sub"),
            name: child.name,
            links: childDirectLinks,
          });
        }
      }
    }

    if (folderDirectLinks.length > 0) {
      subCategories.unshift({
        id: nextSubId(`${node.name}-general`, "general"),
        name: subCategories.length === 0 ? node.name : "通用 General",
        links: folderDirectLinks,
      });
    }

    categories.push({
      id: nextCatId(node.name, "cat"),
      order: extractOrderPrefix(node.name, categories.length),
      name: node.name,
      subCategories,
    });
  }

  if (directLinks.length > 0) {
    categories.unshift({
      id: nextCatId("general", "cat"),
      order: "00",
      name: "00 - 未分类 General",
      subCategories: [
        {
          id: nextSubId("bookmarks", "sub"),
          name: "书签 Bookmarks",
          links: directLinks,
        },
      ],
    });
  }

  return categories;
}

/** Count links under one subcategory (including optional level-3 subcategories). */
export function countSubCategoryLinks(sub: ResourceSubCategory): number {
  let count = sub.links?.length ?? 0;
  if (sub.subCategories) {
    for (const tert of sub.subCategories) {
      count += tert.links.length;
    }
  }
  return count;
}

/** Count links under one primary category recursively. */
export function countCategoryLinks(cat: ResourceCategory): number {
  return cat.subCategories.reduce(
    (sum, sub) => sum + countSubCategoryLinks(sub),
    0,
  );
}

/** Count scopes, primary categories, subcategories, tertiary categories, and links. */
export function countScopeStats(scopes: readonly ResourceScope[]) {
  let categories = 0;
  let subCategories = 0;
  let tertiaryCategories = 0;
  let links = 0;
  for (const scope of scopes) {
    categories += scope.categories.length;
    for (const cat of scope.categories) {
      subCategories += cat.subCategories.length;
      for (const sub of cat.subCategories) {
        links += sub.links?.length ?? 0;
        if (sub.subCategories) {
          tertiaryCategories += sub.subCategories.length;
          for (const tert of sub.subCategories) {
            links += tert.links.length;
          }
        }
      }
    }
  }
  return {
    scopes: scopes.length,
    categories,
    subCategories,
    tertiaryCategories,
    links,
  };
}

/**
 * Parse a Chrome / Netscape Bookmark HTML file into normalized ResourceScope[] along with
 * parse diagnostics (valid links vs. filtered unsafe links).
 */
export function parseChromeBookmarksHtmlDetailed(
  html: string,
  options: ParseBookmarksOptions = {},
): ParseBookmarksResult {
  const ParserCtor =
    options.DOMParserCtor ??
    (typeof DOMParser !== "undefined" ? DOMParser : undefined);
  if (!ParserCtor) {
    throw new Error("DOMParser is unavailable in the current environment.");
  }

  const counters = { filteredInvalidLinks: 0 };
  const doc = new ParserCtor().parseFromString(html, "text/html");
  const rootDl = doc.querySelector("dl");
  if (!rootDl) {
    return {
      scopes: [],
      stats: {
        scopeCount: 0,
        categoryCount: 0,
        subCategoryCount: 0,
        validLinks: 0,
        filteredInvalidLinks: 0,
      },
    };
  }

  const topNodes = parseDlElement(rootDl, counters);
  if (topNodes.length === 0) {
    return {
      scopes: [],
      stats: {
        scopeCount: 0,
        categoryCount: 0,
        subCategoryCount: 0,
        validLinks: 0,
        filteredInvalidLinks: counters.filteredInvalidLinks,
      },
    };
  }

  const docTitle =
    (doc.querySelector("title")?.textContent ?? "").trim() ||
    (doc.querySelector("h1")?.textContent ?? "").trim() ||
    options.fallbackScopeName ||
    "Imported Scope";

  const nextScopeId = createStableIdFactory("");
  const depth = maxFolderDepth(topNodes);
  const topFolders = topNodes.filter(
    (node): node is RawFolderNode => node.kind === "folder",
  );
  const topLinks = topNodes.filter(
    (node): node is RawBookmarkNode => node.kind === "link",
  );

  let scopes: ResourceScope[];

  if (depth >= 3 && topFolders.length > 0) {
    scopes = topFolders.map((folder) => {
      const scopeId = nextScopeId(folder.name, "scope");
      return {
        id: scopeId,
        name: folder.name,
        categories: buildCategoriesFromNodes(folder.children, scopeId),
      };
    });
    if (topLinks.length > 0) {
      const scopeId = nextScopeId(docTitle, "scope");
      scopes.push({
        id: scopeId,
        name: docTitle,
        categories: buildCategoriesFromNodes(topLinks, scopeId),
      });
    }
  } else if (depth === 2 && topFolders.length === 1 && topLinks.length === 0) {
    const wrapper = topFolders[0];
    const scopeId = nextScopeId(wrapper.name, "scope");
    scopes = [
      {
        id: scopeId,
        name: wrapper.name,
        categories: buildCategoriesFromNodes(wrapper.children, scopeId),
      },
    ];
  } else {
    const scopeId = nextScopeId(docTitle, "scope");
    scopes = [
      {
        id: scopeId,
        name: docTitle,
        categories: buildCategoriesFromNodes(topNodes, scopeId),
      },
    ];
  }

  const counts = countScopeStats(scopes);
  return {
    scopes,
    stats: {
      scopeCount: counts.scopes,
      categoryCount: counts.categories,
      subCategoryCount: counts.subCategories,
      validLinks: counts.links,
      filteredInvalidLinks: counters.filteredInvalidLinks,
    },
  };
}

/** Convenience wrapper matching parseChromeBookmarksHtml(html): ResourceScope[]. */
export function parseChromeBookmarksHtml(
  html: string,
  options: ParseBookmarksOptions = {},
): ResourceScope[] {
  return parseChromeBookmarksHtmlDetailed(html, options).scopes;
}

function normalizeLabelKey(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, " ");
}

/**
 * Merge imported ResourceScope[] into an existing system ResourceScope or combine them
 * into a standalone new ResourceScope, deduplicating links by normalized URL per subcategory
 * while preserving existing custom descriptions and tags.
 */
export function mergeResourceScopes(
  existingScopes: readonly ResourceScope[],
  importedScopes: readonly ResourceScope[],
  options: MergeOptions,
): MergeResult {
  const stats: MergeDiffStats = {
    addedScopes: 0,
    addedCategories: 0,
    updatedCategories: 0,
    addedSubCategories: 0,
    addedLinks: 0,
    skippedDuplicates: 0,
  };

  let baseScope: ResourceScope;

  if (options.mode === "merge-into-existing") {
    const targetId = options.targetScopeId ?? importedScopes[0]?.id ?? "";
    const matched = existingScopes.find((s) => s.id === targetId);
    if (matched) {
      baseScope = structuredClone(matched);
    } else {
      const first = importedScopes[0];
      const fallbackId = toKebabId(targetId || first?.id || "custom-scope", "custom-scope");
      baseScope = {
        id: fallbackId,
        name: first?.name ?? fallbackId,
        categories: [],
      };
      stats.addedScopes = 1;
    }
  } else {
    const rawId =
      options.standaloneId?.trim() ||
      importedScopes[0]?.id ||
      "custom-scope";
    const cleanId = toKebabId(rawId, "custom-scope");
    const cleanName =
      options.standaloneName?.trim() ||
      importedScopes[0]?.name ||
      "Custom Scope";
    baseScope = {
      id: cleanId,
      name: cleanName,
      ...(options.standaloneDescription?.trim()
        ? { description: options.standaloneDescription.trim() }
        : {}),
      categories: [],
    };
    stats.addedScopes = 1;
  }

  const existingCatIds = new Set(baseScope.categories.map((c) => c.id));
  const existingSubIds = new Set(
    baseScope.categories.flatMap((c) => c.subCategories.map((s) => s.id)),
  );
  const existingTertIds = new Set(
    baseScope.categories.flatMap((c) =>
      c.subCategories.flatMap((s) => (s.subCategories ?? []).map((t) => t.id)),
    ),
  );
  const existingLinkIds = new Set(
    baseScope.categories.flatMap((c) =>
      c.subCategories.flatMap((s) => [
        ...(s.links ?? []).map((l) => l.id),
        ...(s.subCategories ?? []).flatMap((t) => t.links.map((l) => l.id)),
      ]),
    ),
  );

  const ensureUniqueId = (set: Set<string>, candidate: string): string => {
    let id = candidate;
    let suffix = 2;
    while (set.has(id)) {
      id = `${candidate}-${suffix++}`;
    }
    set.add(id);
    return id;
  };

  const mergeLinksIntoList = (
    targetList: ResourceLink[],
    incomingLinks: readonly ResourceLink[],
  ): boolean => {
    let changed = false;
    const existingUrlSet = new Set(
      targetList.map((l) => normalizeBookmarkUrl(l.url)),
    );
    for (const incomingLink of incomingLinks) {
      const safeUrl = sanitizeHttpUrl(incomingLink.url);
      if (!safeUrl) continue;
      const normUrl = normalizeBookmarkUrl(safeUrl);
      if (existingUrlSet.has(normUrl)) {
        stats.skippedDuplicates++;
        continue;
      }
      existingUrlSet.add(normUrl);
      const linkId = ensureUniqueId(
        existingLinkIds,
        `${baseScope.id}-link-${toKebabId(incomingLink.title, "link")}`,
      );
      targetList.push({
        id: linkId,
        title: incomingLink.title,
        url: safeUrl,
        ...(incomingLink.description
          ? { description: incomingLink.description }
          : {}),
        ...(incomingLink.tags?.length ? { tags: [...incomingLink.tags] } : {}),
        ...(incomingLink.techStack?.length
          ? { techStack: [...incomingLink.techStack] }
          : {}),
        ...(incomingLink.toolType ? { toolType: incomingLink.toolType } : {}),
        ...(incomingLink.addedAt !== undefined
          ? { addedAt: incomingLink.addedAt }
          : {}),
      });
      stats.addedLinks++;
      changed = true;
    }
    return changed;
  };

  const touchedCategoryIds = new Set<string>();

  for (const incomingScope of importedScopes) {
    for (const incomingCat of incomingScope.categories) {
      const catKey = normalizeLabelKey(incomingCat.name);
      let targetCat = baseScope.categories.find(
        (c) => normalizeLabelKey(c.name) === catKey,
      );
      const isNewCat = !targetCat;

      if (!targetCat) {
        const catId = ensureUniqueId(
          existingCatIds,
          `${baseScope.id}-cat-${toKebabId(incomingCat.name, "cat")}`,
        );
        targetCat = {
          id: catId,
          order: extractOrderPrefix(incomingCat.name, baseScope.categories.length),
          name: incomingCat.name,
          subCategories: [],
        };
        baseScope.categories.push(targetCat);
        stats.addedCategories++;
      }

      let catModified = false;

      for (const incomingSub of incomingCat.subCategories) {
        const subKey = normalizeLabelKey(incomingSub.name);
        let targetSub = targetCat.subCategories.find(
          (s) => normalizeLabelKey(s.name) === subKey,
        );

        if (!targetSub) {
          const subId = ensureUniqueId(
            existingSubIds,
            `${baseScope.id}-sub-${toKebabId(incomingSub.name, "sub")}`,
          );
          targetSub = {
            id: subId,
            name: incomingSub.name,
            ...(incomingSub.axis ? { axis: incomingSub.axis } : {}),
            ...(incomingSub.subCategories?.length ? {} : { links: [] }),
          };
          targetCat.subCategories.push(targetSub);
          stats.addedSubCategories++;
          catModified = true;
        }

        // Merge direct links on the subcategory if present
        if (incomingSub.links && incomingSub.links.length > 0) {
          if (!targetSub.links) targetSub.links = [];
          if (mergeLinksIntoList(targetSub.links, incomingSub.links)) {
            catModified = true;
          }
        }

        // Merge optional level-3 subcategories if present
        if (incomingSub.subCategories && incomingSub.subCategories.length > 0) {
          if (!targetSub.subCategories) targetSub.subCategories = [];
          for (const incomingTert of incomingSub.subCategories) {
            const tertKey = normalizeLabelKey(incomingTert.name);
            let targetTert = targetSub.subCategories.find(
              (t) => normalizeLabelKey(t.name) === tertKey,
            );
            if (!targetTert) {
              const tertId = ensureUniqueId(
                existingTertIds,
                `${baseScope.id}-tert-${toKebabId(incomingTert.name, "tert")}`,
              );
              targetTert = {
                id: tertId,
                name: incomingTert.name,
                ...(incomingTert.axis ? { axis: incomingTert.axis } : {}),
                links: [],
              };
              targetSub.subCategories.push(targetTert);
              stats.addedSubCategories++;
              catModified = true;
            }
            if (mergeLinksIntoList(targetTert.links, incomingTert.links)) {
              catModified = true;
            }
          }
        }
      }

      if (!isNewCat && catModified && !touchedCategoryIds.has(targetCat.id)) {
        touchedCategoryIds.add(targetCat.id);
        stats.updatedCategories++;
      }
    }
  }

  // Keep categories sorted by 2-digit order prefix
  baseScope.categories.sort((a, b) => a.order.localeCompare(b.order));

  return { outputScope: baseScope, stats };
}

/** Serialize a ResourceScope into 2-space indented JSON matching src/data/resources/*.json 100%. */
export function serializeScopeToSystemJson(scope: ResourceScope): string {
  return JSON.stringify(scope, null, 2) + "\n";
}

/** Serialize a ResourceScope into a typed TypeScript module snippet for manual repo integration. */
export function serializeScopeToSystemTs(scope: ResourceScope): string {
  const camelName = scope.id.replace(/-([a-z0-9])/g, (_, ch: string) =>
    ch.toUpperCase(),
  );
  const exportName = `${camelName}Scope`;
  return (
    `import type { ResourceScope } from "../../types/resource";\n\n` +
    `export const ${exportName}: ResourceScope = ${JSON.stringify(scope, null, 2)};\n`
  );
}

/** Escape special HTML characters for safe Netscape bookmark output. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Serialize one or more ResourceScope objects into standard NETSCAPE-Bookmark-file-1 HTML
 * for importing back into Chrome, Edge, or Firefox.
 */
export function serializeScopesToChromeHtml(
  scopes: readonly ResourceScope[],
  title = "Bookmarks",
): string {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const lines: string[] = [
    "<!DOCTYPE NETSCAPE-Bookmark-file-1>",
    "<!-- This is an automatically generated file.",
    "     It will be read and overwritten.",
    "     DO NOT EDIT! -->",
    '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
    `<TITLE>${escapeHtml(title)}</TITLE>`,
    `<H1>${escapeHtml(title)}</H1>`,
    "<DL><p>",
  ];

  for (const scope of scopes) {
    lines.push(
      `    <DT><H3 ADD_DATE="${nowSeconds}" LAST_MODIFIED="${nowSeconds}">${escapeHtml(scope.name)}</H3>`,
    );
    lines.push("    <DL><p>");

    for (const category of scope.categories) {
      lines.push(
        `        <DT><H3 ADD_DATE="${nowSeconds}" LAST_MODIFIED="${nowSeconds}">${escapeHtml(category.name)}</H3>`,
      );
      lines.push("        <DL><p>");

      for (const subCategory of category.subCategories) {
        lines.push(
          `            <DT><H3 ADD_DATE="${nowSeconds}" LAST_MODIFIED="${nowSeconds}">${escapeHtml(subCategory.name)}</H3>`,
        );
        lines.push("            <DL><p>");

        for (const link of subCategory.links ?? []) {
          const safeUrl = sanitizeHttpUrl(link.url);
          if (!safeUrl) continue;
          const addDate = link.addedAt ?? nowSeconds;
          lines.push(
            `                <DT><A HREF="${escapeHtml(safeUrl)}" ADD_DATE="${addDate}">${escapeHtml(link.title)}</A>`,
          );
        }

        for (const tert of subCategory.subCategories ?? []) {
          lines.push(
            `                <DT><H3 ADD_DATE="${nowSeconds}" LAST_MODIFIED="${nowSeconds}">${escapeHtml(tert.name)}</H3>`,
          );
          lines.push("                <DL><p>");
          for (const link of tert.links) {
            const safeUrl = sanitizeHttpUrl(link.url);
            if (!safeUrl) continue;
            const addDate = link.addedAt ?? nowSeconds;
            lines.push(
              `                    <DT><A HREF="${escapeHtml(safeUrl)}" ADD_DATE="${addDate}">${escapeHtml(link.title)}</A>`,
            );
          }
          lines.push("                </DL><p>");
        }

        lines.push("            </DL><p>");
      }

      lines.push("        </DL><p>");
    }

    lines.push("    </DL><p>");
  }

  lines.push("</DL><p>");
  return lines.join("\n") + "\n";
}
