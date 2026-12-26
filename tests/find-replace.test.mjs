/**
 * @file Unit & compliance regression tests for T-25 Text Find & Replace (FEAT-T-25).
 * Covers:
 * - Literal mode: case sensitivity, wholeWord, regex metacharacters, verbatim $1/$$/$& replacement, all/first scope
 * - Regex mode: numbered & named capture groups ($1, $2, $&, $`, $', $<name>, $$), multiline (m), dotAll (s), interpretEscapes (\n, \t, \r, \\)
 * - Zero-width regex infinite-loop protection (^, $, a*, (?=a)) with Emoji / non-BMP UTF-16 surrogate pairs
 * - Invalid regex syntax error capture (sanitized, no raw input leak)
 * - Mixed CRLF / LF / CR line endings preservation and accurate line/column/affectedLineCount stats
 * - Empty source, empty find, empty replacement, unpaired UTF-16 surrogates, A-013 limits & highlight truncation
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  DEFAULT_FIND_REPLACE_OPTIONS,
  FIND_REPLACE_LIMITS,
  MAX_FIND_REPLACE_INPUT_BYTES,
  MAX_HIGHLIGHT_MATCHES,
  MAX_MATCH_COUNT,
  advanceCodePointIndex,
  areFindReplaceCapabilitiesAvailable,
  checkFindReplaceCapabilities,
  computeInputPreviewMetrics,
  runFindReplace,
  unescapeReplacementText,
} from "../src/utils/findReplace/index.ts";

test("literal mode: case sensitivity, wholeWord, regex metacharacters, and verbatim $ replacement", () => {
  // Default options: literal, caseSensitive: true, replaceScope: "all" (SRS-02)
  assert.equal(DEFAULT_FIND_REPLACE_OPTIONS.useRegex, false);
  assert.equal(DEFAULT_FIND_REPLACE_OPTIONS.caseSensitive, true);
  assert.equal(DEFAULT_FIND_REPLACE_OPTIONS.replaceScope, "all");

  // SRS-02 vector: "Apple apple" find "apple" -> 1 match (case-sensitive by default)
  const cs = runFindReplace("Apple apple", "apple", "pear");
  assert.equal(cs.ok, true);
  assert.equal(cs.output, "Apple pear");
  assert.equal(cs.stats.matchCount, 1);
  assert.equal(cs.stats.replacedCount, 1);

  // Case-insensitive
  const ci = runFindReplace("Apple apple APPLE", "apple", "pear", {
    caseSensitive: false,
  });
  assert.equal(ci.ok, true);
  assert.equal(ci.output, "pear pear pear");
  assert.equal(ci.stats.matchCount, 3);

  // Whole word matching (handles ASCII letters, digits, underscores, punctuation, CJK)
  const ww = runFindReplace(
    "foo foobar foo_bar _foo (foo) foo1 中文foo中文",
    "foo",
    "BAR",
    {
      wholeWord: true,
    },
  );
  assert.equal(ww.ok, true);
  assert.equal(ww.output, "BAR foobar foo_bar _foo (BAR) foo1 中文BAR中文");
  assert.equal(ww.stats.matchCount, 3);

  // Regex metacharacters in literal mode must be matched literally
  const meta = runFindReplace(
    "price is $10.00 + (tax)? [a*b]",
    "$10.00 + (tax)? [a*b]",
    "$20.00",
  );
  assert.equal(meta.ok, true);
  assert.equal(meta.output, "price is $20.00");
  assert.equal(meta.stats.matchCount, 1);

  // Replacement text with $1, $&, $$, $<name> in literal mode must NOT be expanded or swallow $
  const dollarLiteral = runFindReplace("a b a", "a", "$1 $$ $& $<x>");
  assert.equal(dollarLiteral.ok, true);
  assert.equal(dollarLiteral.output, "$1 $$ $& $<x> b $1 $$ $& $<x>");
  assert.equal(dollarLiteral.stats.matchCount, 2);

  // Non-overlapping left-to-right literal matching (SRS-02: "aaa" find "aa" -> 1 match)
  const nonOverlap = runFindReplace("aaa", "aa", "X");
  assert.equal(nonOverlap.ok, true);
  assert.equal(nonOverlap.output, "Xa");
  assert.equal(nonOverlap.stats.matchCount, 1);

  // Replace scope "first" vs "all" (SRS-02: "aba" find "a" replace "x")
  const firstOnly = runFindReplace("aba", "a", "x", { replaceScope: "first" });
  assert.equal(firstOnly.ok, true);
  assert.equal(firstOnly.output, "xba");
  assert.equal(firstOnly.stats.matchCount, 2);
  assert.equal(firstOnly.stats.replacedCount, 1);
  assert.equal(firstOnly.matches[0].replaced, true);
  assert.equal(firstOnly.matches[1].replaced, false);
});

test("regex mode: capture groups ($1, $<name>, $&, $`, $', $$), multiline, dotAll, and interpretEscapes", () => {
  // Numbered capture groups swap
  const swap = runFindReplace(
    "2026-12-26 and 2025-01-09",
    "(\\d{4})-(\\d{2})-(\\d{2})",
    "$3/$2/$1",
    {
      useRegex: true,
    },
  );
  assert.equal(swap.ok, true);
  assert.equal(swap.output, "26/12/2026 and 09/01/2025");
  assert.equal(swap.stats.matchCount, 2);

  // Named capture groups + $$ + $&
  const named = runFindReplace(
    "user=alice role=admin",
    "(?<key>\\w+)=(?<val>\\w+)",
    "$$[$<key>:$<val>]($&)",
    {
      useRegex: true,
    },
  );
  assert.equal(named.ok, true);
  assert.equal(
    named.output,
    "$[user:alice](user=alice) $[role:admin](role=admin)",
  );

  // $` and $' prefix/suffix tokens
  const prePost = runFindReplace("abXcd", "X", "[$`|$']", { useRegex: true });
  assert.equal(prePost.ok, true);
  assert.equal(prePost.output, "ab[ab|cd]cd");

  // Multiline flag (m)
  const mlOff = runFindReplace("one\ntwo\nthree", "^\\w+", "[$&]", {
    useRegex: true,
    multiline: false,
  });
  assert.equal(mlOff.ok, true);
  assert.equal(mlOff.output, "[one]\ntwo\nthree");
  assert.equal(mlOff.stats.matchCount, 1);

  const mlOn = runFindReplace("one\ntwo\nthree", "^\\w+", "[$&]", {
    useRegex: true,
    multiline: true,
  });
  assert.equal(mlOn.ok, true);
  assert.equal(mlOn.output, "[one]\n[two]\n[three]");
  assert.equal(mlOn.stats.matchCount, 3);
  assert.equal(mlOn.stats.affectedLineCount, 3);

  // dotAll flag (s)
  const dotOff = runFindReplace("start\nend", "start.end", "MATCH", {
    useRegex: true,
    dotAll: false,
  });
  assert.equal(dotOff.ok, true);
  assert.equal(dotOff.stats.matchCount, 0);

  const dotOn = runFindReplace("start\nend", "start.end", "MATCH", {
    useRegex: true,
    dotAll: true,
  });
  assert.equal(dotOn.ok, true);
  assert.equal(dotOn.output, "MATCH");
  assert.equal(dotOn.stats.matchCount, 1);
  assert.equal(dotOn.stats.affectedLineCount, 2);

  // interpretEscapes (\n, \t, \r, \\, unknown preserved)
  assert.equal(
    unescapeReplacementText("a\\nb\\tc\\\\d\\r\\q"),
    "a\nb\tc\\d\r\\q",
  );

  const esc = runFindReplace("a,b,c", ",", "\\n\\t", {
    useRegex: false,
    interpretEscapes: true,
  });
  assert.equal(esc.ok, true);
  assert.equal(esc.output, "a\n\tb\n\tc");
  assert.equal(esc.stats.outputLineCount, 3);

  // Without interpretEscapes, \n stays literal
  const noEsc = runFindReplace("a,b", ",", "\\n", {
    useRegex: false,
    interpretEscapes: false,
  });
  assert.equal(noEsc.ok, true);
  assert.equal(noEsc.output, "a\\nb");
});

test("zero-width regex infinite-loop protection with Emoji / non-BMP UTF-16 surrogate pairs", () => {
  // ^ with multiline
  const caret = runFindReplace("a\nb", "^", "> ", {
    useRegex: true,
    multiline: true,
  });
  assert.equal(caret.ok, true);
  assert.equal(caret.output, "> a\n> b");
  assert.equal(caret.stats.matchCount, 2);

  // $ with multiline
  const dollar = runFindReplace("a\nb", "$", ";", {
    useRegex: true,
    multiline: true,
  });
  assert.equal(dollar.ok, true);
  assert.equal(dollar.output, "a;\nb;");
  assert.equal(dollar.stats.matchCount, 2);

  // a* zero-width matches across Emoji surrogate pairs must never loop or split surrogates
  const emojiText = "🚀a😀";
  const aStar = runFindReplace(emojiText, "a*", "|", { useRegex: true });
  assert.equal(aStar.ok, true);
  // Matches: pos 0 (empty before 🚀), pos 2 ("a"), pos 3 (empty before 😀), pos 5 (empty at end)
  assert.equal(aStar.output, "|🚀||😀|");
  // Verify no unpaired surrogates exist in output
  for (let i = 0; i < aStar.output.length; i++) {
    const code = aStar.output.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = aStar.output.charCodeAt(i + 1);
      assert.ok(
        next >= 0xdc00 && next <= 0xdfff,
        "High surrogate must stay paired",
      );
      i += 1;
    } else {
      assert.ok(!(code >= 0xdc00 && code <= 0xdfff), "No orphan low surrogate");
    }
  }

  // Lookahead (?=a)
  const lookahead = runFindReplace("🚀a😀a", "(?=a)", "*", { useRegex: true });
  assert.equal(lookahead.ok, true);
  assert.equal(lookahead.output, "🚀*a😀*a");
  assert.equal(lookahead.stats.matchCount, 2);

  // Direct advanceCodePointIndex check on surrogate pair
  assert.equal(advanceCodePointIndex("🚀x", 0), 2);
  assert.equal(advanceCodePointIndex("🚀x", 2), 3);
});

test("invalid regex syntax is caught cleanly without leaking raw source text", () => {
  const secretSource = "SECRET_PASSWORD_9999";
  const res = runFindReplace(secretSource, "([unclosed", "x", {
    useRegex: true,
  });
  assert.equal(res.ok, false);
  assert.equal(res.error.code, "INVALID_REGEX");
  assert.equal(res.error.field, "find");
  assert.ok(
    typeof res.error.regexHint === "string" && res.error.regexHint.length > 0,
  );
  assert.ok(!JSON.stringify(res).includes("SECRET_PASSWORD"));
  assert.ok(!JSON.stringify(res).includes("[unclosed"));

  // Empty source still validates invalid regex per SRS-02
  const emptySrcBadRegex = runFindReplace("", "(unclosed", "x", {
    useRegex: true,
  });
  assert.equal(emptySrcBadRegex.ok, false);
  assert.equal(emptySrcBadRegex.error.code, "INVALID_REGEX");
});

test("preserves mixed CRLF / LF / CR line endings and computes accurate line/column stats", () => {
  const mixed = "line1 foo\r\nline2 bar\rline3 foo\nline4 foo";
  const res = runFindReplace(mixed, "foo", "baz");
  assert.equal(res.ok, true);
  assert.equal(res.output, "line1 baz\r\nline2 bar\rline3 baz\nline4 baz");
  assert.equal(res.stats.matchCount, 3);
  assert.equal(res.stats.replacedCount, 3);
  assert.equal(res.stats.affectedLineCount, 3);
  assert.equal(res.stats.inputLineCount, 4);
  assert.equal(res.stats.outputLineCount, 4);
  assert.deepEqual(
    res.matches.map((m) => ({ line: m.line, column: m.column })),
    [
      { line: 1, column: 7 },
      { line: 3, column: 7 },
      { line: 4, column: 7 },
    ],
  );
});

test("handles empty input, empty find, empty replacement, unpaired surrogates, A-013 limits, and highlight truncation", () => {
  // Empty source & empty find -> idle
  const bothEmpty = runFindReplace("", "", "");
  assert.equal(bothEmpty.ok, true);
  assert.equal(bothEmpty.status, "idle");
  assert.equal(bothEmpty.output, "");
  assert.equal(bothEmpty.stats.matchCount, 0);

  // Non-empty source & empty find -> empty-find guidance, no fake output
  const emptyFind = runFindReplace("hello world", "", "x");
  assert.equal(emptyFind.ok, true);
  assert.equal(emptyFind.status, "empty-find");
  assert.equal(emptyFind.output, "");
  assert.equal(emptyFind.stats.matchCount, 0);

  // Empty source & valid regex ^ -> empty-source, 0 matches (per SRS-02)
  const emptySourceCaret = runFindReplace("", "^", "X", { useRegex: true });
  assert.equal(emptySourceCaret.ok, true);
  assert.equal(emptySourceCaret.status, "empty-source");
  assert.equal(emptySourceCaret.output, "");
  assert.equal(emptySourceCaret.stats.matchCount, 0);

  // Empty replacement deletes matches (SRS-02: "aba" find "a" replace "" -> "b")
  const del = runFindReplace("aba", "a", "");
  assert.equal(del.ok, true);
  assert.equal(del.output, "b");
  assert.equal(del.stats.matchCount, 2);

  // Unpaired UTF-16 surrogates rejected in source, find, and replacement
  const badSource = runFindReplace("ok\uD83Dbad", "ok", "x");
  assert.equal(badSource.ok, false);
  assert.equal(badSource.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badSource.error.field, "source");
  assert.equal(badSource.error.position, 3);

  const badFind = runFindReplace("hello", "\uDC00", "x");
  assert.equal(badFind.ok, false);
  assert.equal(badFind.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badFind.error.field, "find");

  const badRep = runFindReplace("hello", "h", "\uD800");
  assert.equal(badRep.ok, false);
  assert.equal(badRep.error.code, "INVALID_RAW_SURROGATE");
  assert.equal(badRep.error.field, "replacement");

  // A-013 constants
  assert.equal(MAX_FIND_REPLACE_INPUT_BYTES, 5 * 1024 * 1024);
  assert.equal(MAX_MATCH_COUNT, 100_000);
  assert.equal(MAX_HIGHLIGHT_MATCHES, 10_000);
  assert.equal(FIND_REPLACE_LIMITS.maxInputBytes, 5 * 1024 * 1024);

  // A-013 byte limit rejection without leaking sensitive text
  const secret = "TOP_SECRET_KEY_1234567890";
  const overBytes = runFindReplace(secret, "KEY", "X", undefined, {
    maxInputBytes: 10,
  });
  assert.equal(overBytes.ok, false);
  assert.equal(overBytes.error.code, "INPUT_TOO_LARGE");
  assert.equal(overBytes.error.field, "source");
  assert.equal(overBytes.error.maxBytes, 10);
  assert.ok(!JSON.stringify(overBytes).includes("TOP_SECRET"));

  // Max match count protection
  const overMatches = runFindReplace("aaaaaaaaaa", "a", "b", undefined, {
    maxMatchCount: 5,
  });
  assert.equal(overMatches.ok, false);
  assert.equal(overMatches.error.code, "TOO_MANY_MATCHES");
  assert.equal(overMatches.error.maxMatches, 5);

  // Highlight truncation flag when matches > maxHighlightMatches
  const trunc = runFindReplace("aaaaaaaaaa", "a", "b", undefined, {
    maxHighlightMatches: 4,
  });
  assert.equal(trunc.ok, true);
  assert.equal(trunc.highlightTruncated, true);
  assert.equal(trunc.stats.matchCount, 10);
  assert.equal(trunc.output, "bbbbbbbbbb");

  // Invalid options rejected
  const badOpt = runFindReplace("abc", "a", "b", {
    // @ts-expect-error testing invalid option rejection
    unknownFlag: true,
  });
  assert.equal(badOpt.ok, false);
  assert.equal(badOpt.error.code, "INVALID_OPTIONS");

  // Missing capability rejected
  const missingCaps = checkFindReplaceCapabilities({ TextEncoder: undefined });
  assert.equal(areFindReplaceCapabilitiesAvailable(missingCaps), false);
  const capErr = runFindReplace(
    "abc",
    "a",
    "b",
    undefined,
    undefined,
    missingCaps,
  );
  assert.equal(capErr.ok, false);
  assert.equal(capErr.error.code, "CAPABILITY_UNAVAILABLE");

  // Input preview metrics ("🚀\r\nab" = 5 code points: 🚀, \r, \n, a, b; 8 UTF-8 bytes)
  assert.deepEqual(computeInputPreviewMetrics(""), {
    lines: 0,
    chars: 0,
    bytes: 0,
  });
  assert.deepEqual(computeInputPreviewMetrics("🚀\r\nab"), {
    lines: 2,
    chars: 5,
    bytes: 8,
  });
});

test("T-25 source files enforce zero console.log, zero browser persistence, and zero network calls", () => {
  const files = [
    "src/utils/findReplace/types.ts",
    "src/utils/findReplace/validation.ts",
    "src/utils/findReplace/engine.ts",
    "src/utils/findReplace/index.ts",
    "src/features/find-replace/sample.ts",
    "src/features/find-replace/i18n.ts",
    "src/features/find-replace/FindReplacePage.tsx",
  ];

  for (const relPath of files) {
    const raw = readFileSync(resolve(process.cwd(), relPath), "utf8");
    const content = raw
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "");
    assert.ok(
      !/\bconsole\.log\s*\(/.test(content),
      `${relPath} must not call console.log()`,
    );
    assert.ok(
      !/\blocalStorage\b/.test(content),
      `${relPath} must not touch localStorage`,
    );
    assert.ok(
      !/\bsessionStorage\b/.test(content),
      `${relPath} must not touch sessionStorage`,
    );
    assert.ok(
      !/\bindexedDB\b/.test(content),
      `${relPath} must not touch indexedDB`,
    );
    assert.ok(
      !/\bfetch\s*\(/.test(content),
      `${relPath} must not call fetch()`,
    );
    assert.ok(
      !/\bXMLHttpRequest\b/.test(content),
      `${relPath} must not use XMLHttpRequest`,
    );
  }
});
