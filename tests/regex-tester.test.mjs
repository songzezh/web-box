/**
 * @file Unit & compliance regression tests for T-06 Regular Expression Tester (FEAT-T-06).
 * Covers:
 * - ECMAScript flags (g, non-g, i, m, s, u, y, g+y, d, v) & u/v mutual exclusion
 * - Empty pattern clean idle behavior & invalid regex syntax capture (zero sensitive leak)
 * - Zero-width infinite-loop protection (^, $, (?=a), \b, a*) with CRLF/LF & Emoji surrogate pairs
 * - Numbered & named capture groups: strict distinction between non-participating (undefined/null) vs ""
 * - Replace preview ($&, $1, $<name>, $$, $`, $', \n/\t escape parsing) & Split mode with cap
 * - Pure local lexical syntax explainer
 * - Static ReDoS risk detector (flags dangerous patterns, zero false positives on safe presets)
 * - Web Worker client timeout termination (`terminate()`), taskId preemption, cancel & unavailable guard
 * - A-013 limits, truncation flags, and static security/privacy source audit
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  MAX_MATCH_COUNT,
  MAX_PATTERN_CHARS,
  MAX_REPLACE_TEMPLATE_CHARS,
  MAX_TEST_INPUT_BYTES,
  REGEX_PRESETS,
  RegexWorkerClient,
  advanceZeroWidthIndex,
  buildRegExpConstructor,
  buildRegexLiteral,
  createDefaultFlagsState,
  detectRedosRisk,
  detectRegexCapabilities,
  executeRegexTest,
  explainRegexPattern,
  extractMatchesText,
  toggleFlagWithMutualExclusion,
  validateAndNormalizeFlags,
} from "../src/utils/regexTester/index.ts";

test("flags semantics: g, non-g, i, m, s, u, y, g+y, d and u/v mutual exclusion", () => {
  // Global vs non-global
  const gRes = executeRegexTest({
    pattern: "a+",
    flags: "g",
    testText: "baa caaa",
    mode: "match",
  });
  assert.equal(gRes.ok, true);
  assert.equal(gRes.output.matches.length, 2);
  assert.equal(gRes.output.matches[0].text, "aa");
  assert.equal(gRes.output.matches[1].text, "aaa");

  const singleRes = executeRegexTest({
    pattern: "a+",
    flags: "",
    testText: "baa caaa",
    mode: "match",
  });
  assert.equal(singleRes.ok, true);
  assert.equal(singleRes.output.matches.length, 1);
  assert.equal(singleRes.output.matches[0].text, "aa");

  // Sticky y without g: matches only at index 0
  const stickyFail = executeRegexTest({
    pattern: "foo",
    flags: "y",
    testText: "bar foo",
    mode: "match",
  });
  assert.equal(stickyFail.ok, true);
  assert.equal(stickyFail.output.matches.length, 0);

  const stickyOk = executeRegexTest({
    pattern: "foo",
    flags: "y",
    testText: "foobar",
    mode: "match",
  });
  assert.equal(stickyOk.ok, true);
  assert.equal(stickyOk.output.matches.length, 1);
  assert.equal(stickyOk.output.matches[0].start, 0);

  // Sticky + global (gy): consecutive matches from 0, stops on first gap
  const gyRes = executeRegexTest({
    pattern: "\\w+",
    flags: "gy",
    testText: "abc def",
    mode: "match",
  });
  assert.equal(gyRes.ok, true);
  assert.equal(gyRes.output.matches.length, 1);
  assert.equal(gyRes.output.matches[0].text, "abc");

  const gyContiguous = executeRegexTest({
    pattern: "[a-z]{2}",
    flags: "gy",
    testText: "abcdef12gh",
    mode: "match",
  });
  assert.equal(gyContiguous.ok, true);
  assert.deepEqual(
    gyContiguous.output.matches.map((m) => m.text),
    ["ab", "cd", "ef"],
  );

  // Ignore case (i), multiline (m), dotAll (s)
  const imsRes = executeRegexTest({
    pattern: "^hello.world$",
    flags: "gims",
    testText: "HELLO\nWORLD",
    mode: "match",
  });
  assert.equal(imsRes.ok, true);
  assert.equal(imsRes.output.matches.length, 1);

  // d (hasIndices) when supported by runtime
  const caps = detectRegexCapabilities();
  if (caps.supportsD) {
    const dRes = executeRegexTest({
      pattern: "(foo)-(bar)",
      flags: "gd",
      testText: "xx foo-bar yy",
      mode: "match",
    });
    assert.equal(dRes.ok, true);
    assert.equal(dRes.output.matches[0].groups[0].start, 3);
    assert.equal(dRes.output.matches[0].groups[0].end, 6);
    assert.equal(dRes.output.matches[0].groups[1].start, 7);
    assert.equal(dRes.output.matches[0].groups[1].end, 10);
  }

  // u/v mutual exclusion toggle
  const base = createDefaultFlagsState();
  const withU = toggleFlagWithMutualExclusion(base, "u");
  assert.equal(withU.flags.u, true);
  assert.equal(withU.flags.v, false);
  const switchToV = toggleFlagWithMutualExclusion(withU.flags, "v");
  assert.equal(switchToV.flags.v, true);
  assert.equal(switchToV.flags.u, false);
  assert.equal(switchToV.autoDisabledFlag, "u");

  // Direct validation rejects simultaneous u+v or unknown flags
  const uvInvalid = validateAndNormalizeFlags("uv");
  assert.equal(uvInvalid.ok, false);
  const badFlag = validateAndNormalizeFlags("gz");
  assert.equal(badFlag.ok, false);

  // Literal & constructor formatting
  assert.equal(buildRegexLiteral("a/b", "gi"), "/a\\/b/gi");
  assert.equal(buildRegExpConstructor("\\d+", "gm"), 'new RegExp("\\\\d+", "gm")');
});

test("empty pattern idle state & syntax error sanitization (zero raw input echo)", () => {
  const emptyRes = executeRegexTest({
    pattern: "",
    flags: "gm",
    testText: "hello world",
    mode: "match",
  });
  assert.equal(emptyRes.ok, true);
  assert.equal(emptyRes.output.isEmptyPattern, true);
  assert.equal(emptyRes.output.matches.length, 0);

  const secretText = "TOP_SECRET_TOKEN_99887766";
  const syntaxRes = executeRegexTest({
    pattern: "[",
    flags: "g",
    testText: secretText,
    mode: "match",
  });
  assert.equal(syntaxRes.ok, false);
  assert.equal(syntaxRes.error.code, "INVALID_REGEX_SYNTAX");
  assert.equal(syntaxRes.error.detail?.includes(secretText) ?? false, false);
});

test("zero-width matches & UTF-16 surrogate pair safety without infinite loops", () => {
  // ^ across LF lines
  const anchorRes = executeRegexTest({
    pattern: "^",
    flags: "gm",
    testText: "line1\nline2\nline3",
    mode: "match",
  });
  assert.equal(anchorRes.ok, true);
  assert.equal(anchorRes.output.matches.length, 3);
  assert.deepEqual(
    anchorRes.output.matches.map((m) => ({
      line: m.line,
      col: m.column,
      zw: m.isZeroWidth,
    })),
    [
      { line: 1, col: 1, zw: true },
      { line: 2, col: 1, zw: true },
      { line: 3, col: 1, zw: true },
    ],
  );

  // Mixed CRLF/LF terminates cleanly without infinite loops
  const crlfRes = executeRegexTest({
    pattern: "^",
    flags: "gm",
    testText: "line1\r\nline2\nline3",
    mode: "match",
  });
  assert.equal(crlfRes.ok, true);
  assert.ok(crlfRes.output.matches.length >= 3);
  assert.ok(crlfRes.output.matches.every((m) => m.isZeroWidth));

  // a* with Emoji surrogate pairs under u flag must advance +2 across surrogate pair
  const emojiText = "🚀a🎉";
  assert.equal(advanceZeroWidthIndex(emojiText, 0, true), 2);
  assert.equal(advanceZeroWidthIndex(emojiText, 0, false), 1);

  const starRes = executeRegexTest({
    pattern: "a*",
    flags: "gu",
    testText: emojiText,
    mode: "match",
  });
  assert.equal(starRes.ok, true);
  assert.ok(starRes.output.matches.length >= 3);
  assert.ok(starRes.output.matches.some((m) => m.text === "a" && m.column === 2));

  // Positive lookahead (?=a) and word boundary \b
  const laRes = executeRegexTest({
    pattern: "(?=a)",
    flags: "g",
    testText: "banana",
    mode: "match",
  });
  assert.equal(laRes.ok, true);
  assert.deepEqual(
    laRes.output.matches.map((m) => m.start),
    [1, 3, 5],
  );
  assert.ok(laRes.output.matches.every((m) => m.isZeroWidth));
  assert.equal(
    laRes.output.slices.filter((s) => s.kind === "zero-width-caret").length,
    3,
  );
});

test("capture groups: strict undefined vs empty string distinction & named groups", () => {
  // Group 1 captures optional "a", Group 2 captures empty ""
  const res = executeRegexTest({
    pattern: "(a)?(b*)c",
    flags: "g",
    testText: "c",
    mode: "match",
  });
  assert.equal(res.ok, true);
  assert.equal(res.output.matches.length, 1);
  const [g1, g2] = res.output.matches[0].groups;
  assert.equal(g1.groupIndex, 1);
  assert.equal(g1.participated, false);
  assert.equal(g1.value, null);
  assert.equal(g2.groupIndex, 2);
  assert.equal(g2.participated, true);
  assert.equal(g2.value, "");

  // Named capture groups
  const dateRes = executeRegexTest({
    pattern: "(?<year>\\d{4})-(?<month>\\d{2})",
    flags: "g",
    testText: "2026-12 and 2025-01",
    mode: "match",
  });
  assert.equal(dateRes.ok, true);
  assert.deepEqual(dateRes.output.groupNames, ["year", "month"]);
  assert.equal(dateRes.output.matches[0].namedGroups.year, "2026");
  assert.equal(dateRes.output.matches[0].namedGroups.month, "12");
  assert.equal(dateRes.output.matches[0].groups[0].name, "year");
  assert.equal(
    extractMatchesText(dateRes.output.matches, "name:year", "lines"),
    "2026\n2025",
  );
  assert.equal(
    extractMatchesText(dateRes.output.matches, "2", "json"),
    '[\n  "12",\n  "01"\n]',
  );
});

test("replace preview & split mode with escape parsing and truncation caps", () => {
  const repRes = executeRegexTest({
    pattern: "(?<y>\\d{4})-(\\d{2})",
    flags: "g",
    testText: "Date: 2026-12",
    mode: "replace",
    replacement: "$2/$<y> ($$&=$&)\\nNEXT",
    interpretEscapes: true,
  });
  assert.equal(repRes.ok, true);
  assert.equal(repRes.output.replacementCount, 1);
  assert.equal(repRes.output.replacedText, "Date: 12/2026 ($&=2026-12)\nNEXT");

  // Split preserving captured separator & empty parts
  const splitRes = executeRegexTest({
    pattern: "(,)",
    flags: "g",
    testText: "a,,b",
    mode: "split",
  });
  assert.equal(splitRes.ok, true);
  assert.deepEqual(
    splitRes.output.splitParts?.map((p) => ({
      text: p.text,
      empty: p.isEmpty,
      sep: p.isCapturedSeparator,
    })),
    [
      { text: "a", empty: false, sep: false },
      { text: ",", empty: false, sep: true },
      { text: "", empty: true, sep: false },
      { text: ",", empty: false, sep: true },
      { text: "b", empty: false, sep: false },
    ],
  );

  // Split cap truncation
  const splitCap = executeRegexTest({
    pattern: ",",
    flags: "g",
    testText: "a,b,c,d,e,f",
    mode: "split",
    limits: { maxSplitParts: 3 },
  });
  assert.equal(splitCap.ok, true);
  assert.equal(splitCap.output.splitTruncated, true);
  assert.equal(splitCap.output.splitParts?.length, 3);
});

test("lexical syntax explainer & static ReDoS risk detector", () => {
  const tokens = explainRegexPattern("^(?<id>\\d{2,4})+?(?=\\bfoo)\\1$");
  const kinds = tokens.map((t) => t.kind);
  assert.ok(kinds.includes("anchor"));
  assert.ok(kinds.includes("group-open"));
  assert.ok(kinds.includes("shorthand"));
  assert.ok(kinds.includes("quantifier"));
  assert.ok(kinds.includes("assertion"));
  assert.ok(kinds.includes("backreference"));

  // ReDoS detector catches high-risk patterns
  assert.ok(detectRedosRisk("(a+)+$").length > 0);
  assert.ok(detectRedosRisk("(\\w*)*").length > 0);
  assert.ok(detectRedosRisk("(a|a)+").length > 0);
  assert.ok(detectRedosRisk("(\\d|\\w)+").length > 0);

  // Zero false positives on all 8 built-in practical presets
  for (const preset of REGEX_PRESETS) {
    assert.equal(
      detectRedosRisk(preset.pattern).length,
      0,
      `Preset "${preset.id}" should not trigger a false-positive ReDoS warning`,
    );
  }
});

test("RegexWorkerClient: hard timeout terminate(), taskId preemption, cancel, and Worker unavailable", async () => {
  // 1. Timeout must terminate hung worker and return EXECUTION_TIMEOUT
  let terminatedCount = 0;
  const timeoutClient = new RegexWorkerClient({
    timeoutMs: 30,
    workerFactory: () => ({
      onmessage: null,
      onerror: null,
      postMessage() {
        // Simulate hung ReDoS worker that never replies
      },
      terminate() {
        terminatedCount++;
      },
    }),
  });

  const timeoutRes = await timeoutClient.run({
    pattern: "(a+)+$",
    flags: "g",
    testText: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa!",
    mode: "match",
  });
  assert.equal(timeoutRes.ok, false);
  assert.equal(timeoutRes.error.code, "EXECUTION_TIMEOUT");
  assert.equal(terminatedCount, 1);

  // 2. New taskId preempts in-flight task and terminates stale worker
  let preemptTerminations = 0;
  let createdWorkers = 0;
  const preemptClient = new RegexWorkerClient({
    timeoutMs: 500,
    workerFactory: () => {
      createdWorkers++;
      const worker = {
        onmessage: null,
        onerror: null,
        postMessage(req) {
          if (req.taskId === 2) {
            setTimeout(() => {
              worker.onmessage?.({
                data: {
                  taskId: req.taskId,
                  result: executeRegexTest(req.input),
                },
              });
            }, 5);
          }
        },
        terminate() {
          preemptTerminations++;
        },
      };
      return worker;
    },
  });

  const p1 = preemptClient.run({
    pattern: "a+",
    flags: "g",
    testText: "aaa",
    mode: "match",
  });
  const p2 = preemptClient.run({
    pattern: "b+",
    flags: "g",
    testText: "bbb",
    mode: "match",
  });
  const [r1, r2] = await Promise.all([p1, p2]);
  assert.equal(r1.ok, false);
  assert.equal(r1.error.code, "EXECUTION_ABORTED");
  assert.equal(r2.ok, true);
  assert.equal(r2.output.matches[0].text, "bbb");
  assert.equal(preemptTerminations, 1);
  assert.equal(createdWorkers, 2);
  preemptClient.dispose();

  // 3. Unavailable Worker returns WORKER_UNAVAILABLE (never silently runs on main thread)
  const noWorkerClient = new RegexWorkerClient({
    workerFactory: () => {
      throw new Error("Worker disabled");
    },
  });
  const noWorkerRes = await noWorkerClient.run({
    pattern: "a+",
    flags: "g",
    testText: "aaa",
    mode: "match",
  });
  assert.equal(noWorkerRes.ok, false);
  assert.equal(noWorkerRes.error.code, "WORKER_UNAVAILABLE");
});

test("A-013 limits, match count truncation, and static security/privacy audit", () => {
  // Pattern too long
  const longPat = executeRegexTest({
    pattern: "a".repeat(MAX_PATTERN_CHARS + 1),
    flags: "g",
    testText: "a",
    mode: "match",
  });
  assert.equal(longPat.ok, false);
  assert.equal(longPat.error.code, "PATTERN_TOO_LONG");

  // Test input too large
  const bigInput = executeRegexTest({
    pattern: "a",
    flags: "g",
    testText: "a".repeat(MAX_TEST_INPUT_BYTES + 1),
    mode: "match",
  });
  assert.equal(bigInput.ok, false);
  assert.equal(bigInput.error.code, "TEST_INPUT_TOO_LARGE");

  // Replacement too long
  const bigRep = executeRegexTest({
    pattern: "a",
    flags: "g",
    testText: "a",
    mode: "replace",
    replacement: "x".repeat(MAX_REPLACE_TEMPLATE_CHARS + 1),
  });
  assert.equal(bigRep.ok, false);
  assert.equal(bigRep.error.code, "REPLACEMENT_TOO_LONG");

  // Match truncation flag
  const trunc = executeRegexTest({
    pattern: "a",
    flags: "g",
    testText: "a".repeat(25),
    mode: "match",
    limits: { maxMatchCount: 10 },
  });
  assert.equal(trunc.ok, true);
  assert.equal(trunc.output.truncated, true);
  assert.equal(trunc.output.matches.length, 10);
  assert.equal(MAX_MATCH_COUNT, 5000);

  // Static audit: zero eval, new Function, dangerouslySetInnerHTML, storage writes, console.log, or network fetch
  const filesToAudit = [
    "src/utils/regexTester/types.ts",
    "src/utils/regexTester/flags.ts",
    "src/utils/regexTester/redosGuard.ts",
    "src/utils/regexTester/explainer.ts",
    "src/utils/regexTester/engine.ts",
    "src/utils/regexTester/regex.worker.ts",
    "src/utils/regexTester/workerClient.ts",
    "src/utils/regexTester/presets.ts",
    "src/features/regex-tester/RegexTesterPage.tsx",
    "src/features/regex-tester/i18n.ts",
  ];
  const forbiddenPatterns = [
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /dangerouslySetInnerHTML/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bconsole\.log\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
  ];

  for (const relPath of filesToAudit) {
    const content = readFileSync(resolve(process.cwd(), relPath), "utf8");
    for (const pat of forbiddenPatterns) {
      assert.equal(
        pat.test(content),
        false,
        `Forbidden pattern ${pat} found in ${relPath}`,
      );
    }
  }
});
