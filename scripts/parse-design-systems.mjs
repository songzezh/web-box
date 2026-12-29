/**
 * @file Reusable HTML parser for The Component Gallery design systems dump.
 * Zero heavy browser dependencies; outputs clean typed JSON for runtime consumption.
 *
 * 用法：
 *   node scripts/parse-design-systems.mjs [input.html] [output.json]
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const PLATFORM_ORDER = ["github", "gitlab", "figma", "storybook"];

const KNOWN_HTTPS_HOSTS = new Set([
  "figma.com",
  "www.figma.com",
  "github.com",
  "www.github.com",
  "gitlab.com",
  "www.gitlab.com",
  "storybook.js.org",
]);

/**
 * Decode common HTML entities (named & numeric).
 */
export function decodeHtmlEntities(input) {
  if (!input) return "";
  return input
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

/**
 * Convert display name into a stable lowercase kebab-case slug.
 */
export function slugifyName(name) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Normalize URL: decode entities, upgrade known HTTP hosts to HTTPS.
 */
export function normalizeUrl(raw) {
  const decoded = decodeHtmlEntities(raw).trim();
  if (!decoded) return "";
  try {
    const parsed = new URL(decoded);
    if (
      parsed.protocol === "http:" &&
      KNOWN_HTTPS_HOSTS.has(parsed.hostname.toLowerCase())
    ) {
      parsed.protocol = "https:";
      return parsed.toString();
    }
    return parsed.toString();
  } catch {
    return decoded;
  }
}

/**
 * Clean comma-separated attribute list; handles empty and "false" edge cases.
 */
export function parseTagList(raw) {
  if (!raw) return [];
  const trimmed = decodeHtmlEntities(raw).trim();
  if (!trimmed || trimmed.toLowerCase() === "false") return [];
  const seen = new Set();
  const result = [];
  for (const part of trimmed.split(",")) {
    const tag = part.trim();
    if (!tag || tag.toLowerCase() === "false") continue;
    const key = tag.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(tag);
    }
  }
  return result;
}

/**
 * Convert raw date attribute string into YYYY-MM-DD, falling back safely.
 */
export function normalizeDate(raw) {
  const trimmed = decodeHtmlEntities(raw).trim();
  if (!trimmed) return "";
  const isoMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
  if (isoMatch) return isoMatch[1];
  const parsed = Date.parse(trimmed);
  if (Number.isNaN(parsed)) return "";
  return new Date(parsed).toISOString().slice(0, 10);
}

/**
 * Read an HTML attribute value from an opening tag string.
 */
function getAttr(tagHtml, attrName) {
  const re = new RegExp(`\\b${attrName}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i");
  const match = re.exec(tagHtml);
  return match ? (match[1] ?? match[2] ?? "") : "";
}

/**
 * Infer platform key from actual anchor href and embedded data-icon attribute.
 */
export function detectPlatform(href, dataIcon) {
  const icon = (dataIcon || "").trim().toLowerCase();
  const urlLower = (href || "").toLowerCase();

  let host = "";
  try {
    host = new URL(href).hostname.toLowerCase();
  } catch {
    host = "";
  }

  if (
    icon === "gitlab" ||
    host === "gitlab.com" ||
    host.endsWith(".gitlab.com") ||
    urlLower.includes("gitlab.com/")
  ) {
    return "gitlab";
  }
  if (
    icon === "github" ||
    host === "github.com" ||
    host.endsWith(".github.com")
  ) {
    return "github";
  }
  if (icon === "figma" || host === "figma.com" || host.endsWith(".figma.com")) {
    return "figma";
  }
  if (icon === "storybook" || host.includes("storybook")) {
    return "storybook";
  }
  return null;
}

/**
 * Extract balanced <li ...>...</li> blocks starting inside the #design-systems list.
 */
function extractCardBlocks(html) {
  const listStart = html.indexOf('id="design-systems"');
  const scope = listStart >= 0 ? html.slice(listStart) : html;
  const listEnd = scope.indexOf("</ul>");
  // Note: cards contain nested <ul> for tech/features, so scan by <li class="link-card" ...>
  const cards = [];
  const liOpenRe = /<li\b[^>]*\bdata-name\s*=[^>]*>/gi;
  let match;
  const starts = [];
  while ((match = liOpenRe.exec(scope)) !== null) {
    starts.push({ index: match.index, openTag: match[0] });
  }
  for (let i = 0; i < starts.length; i += 1) {
    const start = starts[i].index;
    const end =
      i + 1 < starts.length
        ? starts[i + 1].index
        : listEnd > start
          ? scope.length
          : scope.length;
    cards.push({
      openTag: starts[i].openTag,
      body: scope.slice(start, end),
    });
  }
  return cards;
}

/**
 * Parse The Component Gallery HTML into a deduplicated array of DesignSystemItem objects.
 */
export function parseDesignSystemsHtml(html) {
  const cards = extractCardBlocks(html);
  const seenIds = new Set();
  const items = [];

  for (const { openTag, body } of cards) {
    const name = decodeHtmlEntities(getAttr(openTag, "data-name")).trim();
    if (!name) continue;

    const id = slugifyName(name);
    if (!id || seenIds.has(id)) continue;
    seenIds.add(id);

    const tech = parseTagList(getAttr(openTag, "data-tech"));
    const features = parseTagList(getAttr(openTag, "data-features"));
    const rawCount = getAttr(openTag, "data-component-count").trim();
    const parsedCount = Number.parseInt(rawCount, 10);
    const componentCount =
      Number.isFinite(parsedCount) && parsedCount >= 0 ? parsedCount : 0;
    const updatedAt = normalizeDate(getAttr(openTag, "data-date"));

    // Extract primary website link
    const primaryLinkMatch =
      /<a\b[^>]*class="[^"]*primary-link[^"]*"[^>]*>/i.exec(body);
    const website = primaryLinkMatch
      ? normalizeUrl(getAttr(primaryLinkMatch[0], "href"))
      : "";

    // Extract organization from first <p> tag inside card
    const pMatch = /<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(body);
    const rawOrg = pMatch
      ? decodeHtmlEntities(pMatch[1].replace(/<[^>]+>/g, ""))
          .replace(/\s+/g, " ")
          .trim()
      : "";

    // Extract platform links using actual href + data-icon (ignore buggy data-platforms)
    const links = { website };
    const anchorRe = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
    let aMatch;
    while ((aMatch = anchorRe.exec(body)) !== null) {
      const attrs = aMatch[1];
      const inner = aMatch[2];
      if (/primary-link/i.test(attrs)) continue;
      const rawHref = getAttr(attrs, "href");
      const href = normalizeUrl(rawHref);
      if (!href) continue;
      const iconMatch = /data-icon\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(inner);
      const dataIcon = iconMatch ? (iconMatch[1] ?? iconMatch[2] ?? "") : "";
      const platform = detectPlatform(href, dataIcon);
      if (platform && !links[platform]) {
        links[platform] = href;
      }
    }

    const platforms = PLATFORM_ORDER.filter((p) => Boolean(links[p]));

    const item = {
      id,
      name,
      ...(rawOrg ? { organization: rawOrg } : {}),
      links,
      platforms,
      tech,
      features,
      componentCount,
      updatedAt,
    };

    items.push(item);
  }

  return items;
}

/**
 * Compute summary statistics for verification output.
 */
export function summarizeCatalog(items) {
  const platforms = {};
  const tech = {};
  const features = {};
  for (const item of items) {
    for (const p of item.platforms) {
      platforms[p] = (platforms[p] ?? 0) + 1;
    }
    for (const t of item.tech) {
      tech[t] = (tech[t] ?? 0) + 1;
    }
    for (const f of item.features) {
      features[f] = (features[f] ?? 0) + 1;
    }
  }
  const sortDesc = (map) =>
    Object.fromEntries(Object.entries(map).sort((a, b) => b[1] - a[1]));

  return {
    total: items.length,
    platforms: sortDesc(platforms),
    tech: sortDesc(tech),
    features: sortDesc(features),
  };
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isMain) {
  const inputPath = process.argv[2]
    ? path.resolve(process.argv[2])
    : path.resolve("temp.html");
  const outputPath = process.argv[3]
    ? path.resolve(process.argv[3])
    : path.resolve("src/data/designSystems/catalog.json");

  if (!fs.existsSync(inputPath)) {
    console.error(`Input HTML not found: ${inputPath}`);
    process.exit(1);
  }

  const html = fs.readFileSync(inputPath, "utf8");
  const items = parseDesignSystemsHtml(html);
  const stats = summarizeCatalog(items);

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(items, null, 2)}\n`, "utf8");

  console.log(`Parsed ${stats.total} design systems -> ${outputPath}`);
  console.log("Platforms:", JSON.stringify(stats.platforms));
  console.log("Tech:", JSON.stringify(stats.tech));
  console.log("Features:", JSON.stringify(stats.features));
}
