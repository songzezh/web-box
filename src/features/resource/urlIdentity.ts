import { normalizeUrl } from "./bookmarkParser.ts";

/** Comparison only: never rewrite stored URLs or IDs. Preserve semantic queries/fragments. */
export function resourceUrlKey(
  value: string,
  options: { preserveProtocol?: boolean } = {},
): string | undefined {
  const valid = normalizeUrl(value.trim());
  if (!valid) return undefined;
  const url = new URL(valid);
  // New batches can require explicit HTTP→HTTPS redirect evidence. GitHub upgrades
  // are confirmed; the default retains the existing comparison/ID contract.
  if (!options.preserveProtocol || url.hostname === "github.com")
    url.protocol = "https:";
  url.pathname = url.pathname.replace(/\/+$/, "") || "/";
  for (const key of [...url.searchParams.keys()])
    if (/^utm_/i.test(key) || /^(fbclid|gclid|msclkid)$/i.test(key))
      url.searchParams.delete(key);
  if (url.hostname === "github.com") {
    const repo = url.pathname.match(/^\/([^/]+)\/([^/]+)$/);
    if (repo)
      url.pathname =
        `/${repo[1]}/${repo[2].replace(/\.git$/i, "")}`.toLowerCase();
  }
  const book =
    url.hostname.match(/(^|\.)amazon\./) &&
    url.pathname.match(/\/dp\/([A-Z0-9]{10})(?:\/|$)/i);
  if (book) return `amazon:asin:${book[1].toUpperCase()}${url.hash}`;
  return url.href;
}
