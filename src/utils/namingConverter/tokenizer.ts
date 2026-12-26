/**
 * @file Shared pure-function smart identifier tokenizer (A-016).
 *
 * Used by both T-23 Naming Format Converter (FEAT-T-23) and T-01 Text Statistics &
 * Case Converter (FEAT-T-01) so identifier splitting stays 100% consistent.
 *
 * Tokenization rules:
 * 1. Delimiter splitting: collapses consecutive whitespace, `_`, `-`, `.`, `/`, `\`, `:`
 * 2. CJK script isolation: separates CJK runs (Han/Hiragana/Katakana/Hangul) from
 *    adjacent Latin/numeric runs while preserving non-ASCII characters intact.
 * 3. Optional digit splitting (`splitDigits: true`): separates letter<->digit boundaries
 *    (e.g. `v2ApiClient` -> `["v", "2", "Api", "Client"]`); when false (default),
 *    digits stay attached to preceding letters (`["v2", "Api", "Client"]`).
 * 4. Acronym & camelCase boundaries:
 *    - `XMLHttpRequest` -> `["XML", "Http", "Request"]`
 *    - `getHTTPResponseCode` -> `["get", "HTTP", "Response", "Code"]`
 *    - `parseURL` -> `["parse", "URL"]`
 *    - `userName` -> `["user", "Name"]`
 */
import type { NamingTokenizeOptions } from "./types.ts";

const DELIMITER_RE = /[\s_.\-/\\:]+/u;
const CJK_SCRIPT_RE =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const CJK_TO_OTHER_RE =
  /([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])([^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])/gu;
const OTHER_TO_CJK_RE =
  /([^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])([\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}])/gu;

export function tokenizeIdentifier(
  line: string,
  options?: NamingTokenizeOptions,
): string[] {
  const splitDigits = Boolean(options?.splitDigits);
  const rawChunks = line.split(DELIMITER_RE).filter((part) => part.length > 0);
  const tokens: string[] = [];

  for (const chunk of rawChunks) {
    // 1. Insert boundary between CJK scripts and non-CJK runs
    const scriptSeparated = chunk
      .replace(CJK_TO_OTHER_RE, "$1\0$2")
      .replace(OTHER_TO_CJK_RE, "$1\0$2");

    for (const part of scriptSeparated.split("\0")) {
      if (!part) continue;
      if (CJK_SCRIPT_RE.test(part)) {
        tokens.push(part);
        continue;
      }

      let segmented = part;

      // 2. Optional letter <-> digit boundary splitting
      if (splitDigits) {
        segmented = segmented
          .replace(/(\p{L}\p{M}*)(\p{Nd})/gu, "$1\0$2")
          .replace(/(\p{Nd})(\p{L})/gu, "$1\0$2");
      }

      // 3. Consecutive uppercase acronym & camelCase boundaries
      segmented = segmented
        .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, "$1\0$2")
        .replace(/([\p{Ll}\p{Nd}]\p{M}*)(\p{Lu})/gu, "$1\0$2");

      for (const sub of segmented.split("\0")) {
        if (sub.length > 0) {
          tokens.push(sub);
        }
      }
    }
  }

  return tokens;
}
