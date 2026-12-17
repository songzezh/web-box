/**
 * @file Zero-dependency pure-function Chrome Bookmarks (NETSCAPE-Bookmark-file-1) codec.
 * Supports safe HTML parsing (1/2/3-level trees, http/https protocol filtering, HTML entity
 * decoding) and standards-compliant HTML serialization for lossless round-trip import/export.
 *
 * 零重型依赖的 Chrome 书签 HTML 双向编解码器（纯函数、无网络请求）：
 * 支持多级目录自动归一、仅保留 http(s) 安全协议、HTML 实体编解码与标准书签导出。
 */
import type {
  ResourceCategory,
  ResourceCollection,
  ResourceLink,
  ResourceSubCategory,
} from "../types/resource.ts";

export interface ParseBookmarksOptions {
  /** Optional DOMParser constructor for non-browser / JSDOM test runtimes. */
  DOMParserCtor?: typeof DOMParser;
  /** Fallback collection name when a flat or 2-level bookmark file has no root folder. */
  fallbackCollectionName?: string;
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
 * Normalize a URL for cross-collection deduplication (lowercased host, stripped default port,
 * stripped trailing slash on root/path, preserved query/hash semantics).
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

/** Extract leading two-digit order prefix like "00" from "00 - 工作台 Workspace". */
function extractOrderPrefix(name: string, index: number): string {
  const match = name.trim().match(/^(\d{2})\s*[-–—]/);
  if (match) return match[1];
  return String(index).padStart(2, "0");
}

function slugifyId(value: string, fallback: string): string {
  const ascii = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return ascii || fallback;
}

function createIdFactory(prefix: string) {
  const seen = new Map<string, number>();
  return (raw: string, fallback: string): string => {
    const base = `${prefix}-${slugifyId(raw, fallback)}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return count === 0 ? base : `${base}-${count + 1}`;
  };
}

function parseUnixSeconds(raw: string | null): number | undefined {
  if (!raw) return undefined;
  const num = Number(raw.trim());
  if (!Number.isFinite(num) || num <= 0) return undefined;
  return Math.floor(num);
}

/**
 * Walk a Netscape <DL> container and extract folder/link nodes in source order.
 * Handles Netscape's unclosed <DT>/<p> quirk normalized by HTML5 DOMParser.
 */
function parseDlElement(dl: Element): RawNode[] {
  const nodes: RawNode[] = [];
  const children = Array.from(dl.children);

  for (let i = 0; i < children.length; i++) {
    const el = children[i];
    const tag = el.tagName.toUpperCase();

    if (tag === "DT") {
      // Check direct child H3 or A inside this DT
      const h3 = Array.from(el.children).find(
        (child) => child.tagName.toUpperCase() === "H3",
      );
      const anchor = Array.from(el.children).find(
        (child) => child.tagName.toUpperCase() === "A",
      );

      if (h3) {
        const name = (h3.textContent ?? "").trim() || "Untitled Folder";
        const addedAt = parseUnixSeconds(h3.getAttribute("add_date"));
        // Nested DL can live inside the DT (HTML5 parser nesting) or as the immediate next sibling.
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
          children: nestedDl ? parseDlElement(nestedDl) : [],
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
        }
        // HTML5 parser may nest subsequent <DL> or <DT> siblings inside an unclosed <DT>.
        const nestedDls = Array.from(el.children).filter(
          (child) => child.tagName.toUpperCase() === "DL",
        );
        for (const subDl of nestedDls) {
          nodes.push(...parseDlElement(subDl));
        }
      } else {
        // Wrapper DT with nested DL/DT
        for (const child of Array.from(el.children)) {
          if (child.tagName.toUpperCase() === "DL") {
            nodes.push(...parseDlElement(child));
          }
        }
      }
    } else if (tag === "DL") {
      nodes.push(...parseDlElement(el));
    } else if (tag === "P") {
      // Unclosed <p> inside <DL> may swallow child nodes in some HTML parsers
      const innerNodes = parseDlElement(el);
      if (innerNodes.length > 0) {
        nodes.push(...innerNodes);
      }
    }
  }

  return nodes;
}

/** Collect all descendant links from arbitrary depth below a subcategory folder. */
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

/** Compute maximum folder nesting depth below a node list (0 = links only). */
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

/** Normalize a list of category-level nodes into ResourceCategory[]. */
function buildCategoriesFromNodes(
  nodes: RawNode[],
  collectionId: string,
): ResourceCategory[] {
  const nextCatId = createIdFactory(`${collectionId}-cat`);
  const nextSubId = createIdFactory(`${collectionId}-sub`);
  const nextLinkId = createIdFactory(`${collectionId}-link`);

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
        const subLinks = collectAllLinks(child.children, nextLinkId);
        subCategories.push({
          id: nextSubId(child.name, "sub"),
          name: child.name,
          links: subLinks,
        });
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
      id: nextCatId("ungrouped", "cat"),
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

/**
 * Parse a Chrome / Netscape Bookmark HTML document into normalized ResourceCollection[].
 * Automatically adapts 3-level (Collection → Category → SubCategory), 2-level, and flat trees.
 */
export function parseChromeBookmarksHtml(
  html: string,
  options: ParseBookmarksOptions = {},
): ResourceCollection[] {
  const ParserCtor =
    options.DOMParserCtor ??
    (typeof DOMParser !== "undefined" ? DOMParser : undefined);
  if (!ParserCtor) {
    throw new Error("DOMParser is unavailable in the current environment.");
  }

  const doc = new ParserCtor().parseFromString(html, "text/html");
  const rootDl = doc.querySelector("dl");
  if (!rootDl) {
    return [];
  }

  const topNodes = parseDlElement(rootDl);
  if (topNodes.length === 0) {
    return [];
  }

  const docTitle =
    (doc.querySelector("title")?.textContent ?? "").trim() ||
    (doc.querySelector("h1")?.textContent ?? "").trim() ||
    options.fallbackCollectionName ||
    "Imported Bookmarks";

  const nextColId = createIdFactory("imported");
  const depth = maxFolderDepth(topNodes);

  // 3+ level structure: top-level folders represent Collections (e.g., Daily Life / Software Engineer / Photographer).
  const topFolders = topNodes.filter(
    (node): node is RawFolderNode => node.kind === "folder",
  );
  const topLinks = topNodes.filter(
    (node): node is RawBookmarkNode => node.kind === "link",
  );

  if (depth >= 3 && topFolders.length > 0) {
    const collections: ResourceCollection[] = topFolders.map((folder) => {
      const colId = nextColId(folder.name, "collection");
      return {
        id: colId,
        name: folder.name,
        isPreset: false,
        categories: buildCategoriesFromNodes(folder.children, colId),
      };
    });

    if (topLinks.length > 0) {
      const colId = nextColId(docTitle, "collection");
      collections.push({
        id: colId,
        name: docTitle,
        isPreset: false,
        categories: buildCategoriesFromNodes(topLinks, colId),
      });
    }

    return collections;
  }

  // 2-level structure with a single wrapper root (e.g., "Bookmarks Bar"): unwrap into one collection.
  if (depth === 2 && topFolders.length === 1 && topLinks.length === 0) {
    const wrapper = topFolders[0];
    const colId = nextColId(wrapper.name, "collection");
    return [
      {
        id: colId,
        name: wrapper.name,
        isPreset: false,
        categories: buildCategoriesFromNodes(wrapper.children, colId),
      },
    ];
  }

  // Flat or 1/2-level structure: wrap all top nodes under one collection.
  const colId = nextColId(docTitle, "collection");
  return [
    {
      id: colId,
      name: docTitle,
      isPreset: false,
      categories: buildCategoriesFromNodes(topNodes, colId),
    },
  ];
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
 * Serialize one or more ResourceCollection objects into a standards-compliant
 * NETSCAPE-Bookmark-file-1 HTML string ready to import into Chrome, Edge, Firefox, or Web Box.
 */
export function serializeToChromeBookmarksHtml(
  collections: readonly ResourceCollection[],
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

  for (const collection of collections) {
    lines.push(
      `    <DT><H3 ADD_DATE="${nowSeconds}" LAST_MODIFIED="${nowSeconds}">${escapeHtml(collection.name)}</H3>`,
    );
    lines.push("    <DL><p>");

    for (const category of collection.categories) {
      lines.push(
        `        <DT><H3 ADD_DATE="${nowSeconds}" LAST_MODIFIED="${nowSeconds}">${escapeHtml(category.name)}</H3>`,
      );
      lines.push("        <DL><p>");

      for (const subCategory of category.subCategories) {
        lines.push(
          `            <DT><H3 ADD_DATE="${nowSeconds}" LAST_MODIFIED="${nowSeconds}">${escapeHtml(subCategory.name)}</H3>`,
        );
        lines.push("            <DL><p>");

        for (const link of subCategory.links) {
          const safeUrl = sanitizeHttpUrl(link.url);
          if (!safeUrl) continue;
          const addDate = link.addedAt ?? nowSeconds;
          lines.push(
            `                <DT><A HREF="${escapeHtml(safeUrl)}" ADD_DATE="${addDate}">${escapeHtml(link.title)}</A>`,
          );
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

/** Count primary categories, subcategories, and links inside a collection list. */
export function countCollectionStats(collections: readonly ResourceCollection[]) {
  let categories = 0;
  let subCategories = 0;
  let links = 0;
  for (const col of collections) {
    categories += col.categories.length;
    for (const cat of col.categories) {
      subCategories += cat.subCategories.length;
      for (const sub of cat.subCategories) {
        links += sub.links.length;
      }
    }
  }
  return { collections: collections.length, categories, subCategories, links };
}
