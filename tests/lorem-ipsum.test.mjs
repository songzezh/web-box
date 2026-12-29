/**
 * @file Unit & security regression tests for T-53 Lorem Ipsum Generator (FEAT-T-53).
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  LOREM_CORPORA,
  LOREM_LIMITS,
  buildLoremExportMeta,
  createFreshSeedToken,
  generateLoremIpsum,
  validateLoremInput,
} from "../src/utils/loremIpsum/index.ts";

test("SRS-07 candidate vector: words=3 outputs exactly 3 whitespace-delimited words, negative rejected", () => {
  const res = generateLoremIpsum({
    unit: "words",
    count: 3,
    language: "latin",
    startWithLorem: true,
  });
  assert.equal(res.ok, true);
  assert.equal(res.result.actualCount, 3);
  const tokens = res.result.text.split(/\s+/).filter(Boolean);
  assert.equal(tokens.length, 3);
  assert.equal(res.result.text, "Lorem ipsum dolor");

  // Negative, zero, and float counts must be rejected without pseudo-success output
  for (const badCount of [-3, 0, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    const bad = generateLoremIpsum({ unit: "words", count: badCount });
    assert.equal(bad.ok, false);
    assert.ok(
      bad.error.code === "INVALID_COUNT" ||
        bad.error.code === "COUNT_OUT_OF_RANGE",
    );
  }
});

test("Paragraphs, sentences, and words respect exact counts and startWithLorem toggle", () => {
  const pRes = generateLoremIpsum({
    unit: "paragraphs",
    count: 4,
    language: "latin",
    startWithLorem: true,
  });
  assert.equal(pRes.ok, true);
  assert.equal(pRes.result.blocks.length, 4);
  assert.equal(pRes.result.stats.paragraphs, 4);
  assert.ok(pRes.result.text.startsWith("Lorem ipsum dolor sit amet"));

  const pNoLorem = generateLoremIpsum({
    unit: "paragraphs",
    count: 2,
    language: "latin",
    startWithLorem: false,
    seed: "custom-no-lorem",
  });
  assert.equal(pNoLorem.ok, true);
  assert.equal(pNoLorem.result.blocks.length, 2);
  assert.equal(
    pNoLorem.result.text.startsWith(
      LOREM_CORPORA.latin.classicOpeningSentence,
    ),
    false,
  );

  const sRes = generateLoremIpsum({
    unit: "sentences",
    count: 6,
    language: "en-US",
    startWithLorem: true,
  });
  assert.equal(sRes.ok, true);
  assert.equal(sRes.result.actualCount, 6);
  assert.equal(sRes.result.stats.sentences, 6);
  assert.ok(
    sRes.result.text.startsWith(LOREM_CORPORA["en-US"].classicOpeningSentence),
  );
});

test("Chinese and English self-hosted corpora generate valid placeholder text", () => {
  const zhP = generateLoremIpsum({
    unit: "paragraphs",
    count: 3,
    language: "zh-CN",
    startWithLorem: true,
  });
  assert.equal(zhP.ok, true);
  assert.equal(zhP.result.blocks.length, 3);
  assert.ok(zhP.result.text.startsWith(LOREM_CORPORA["zh-CN"].classicOpeningSentence));

  const zhW = generateLoremIpsum({
    unit: "words",
    count: 5,
    language: "zh-CN",
    startWithLorem: true,
  });
  assert.equal(zhW.ok, true);
  assert.equal(zhW.result.text.split(" ").length, 5);
});

test("Output formats: Plain, HTML <p>, Markdown, and export file metadata", () => {
  const htmlRes = generateLoremIpsum({
    unit: "paragraphs",
    count: 2,
    outputFormat: "html",
    language: "latin",
  });
  assert.equal(htmlRes.ok, true);
  const lines = htmlRes.result.text.split("\n");
  assert.equal(lines.length, 2);
  assert.ok(lines.every((l) => l.startsWith("<p>") && l.endsWith("</p>")));

  const mdRes = generateLoremIpsum({
    unit: "paragraphs",
    count: 2,
    outputFormat: "markdown",
    language: "latin",
  });
  assert.equal(mdRes.ok, true);
  assert.equal(mdRes.result.text.split("\n\n").length, 2);

  assert.equal(buildLoremExportMeta("plain").filename, "lorem-ipsum.txt");
  assert.equal(buildLoremExportMeta("html").filename, "lorem-ipsum.html");
  assert.equal(buildLoremExportMeta("markdown").filename, "lorem-ipsum.md");
});

test("A-013 boundary limits and strict DTO-T-53-IN schema validation", () => {
  // Max boundaries succeed
  assert.equal(
    generateLoremIpsum({
      unit: "paragraphs",
      count: LOREM_LIMITS.MAX_PARAGRAPHS,
    }).ok,
    true,
  );
  assert.equal(
    generateLoremIpsum({
      unit: "sentences",
      count: LOREM_LIMITS.MAX_SENTENCES,
    }).ok,
    true,
  );
  assert.equal(
    generateLoremIpsum({
      unit: "words",
      count: LOREM_LIMITS.MAX_WORDS,
    }).ok,
    true,
  );

  // Over-limit counts rejected
  const overP = generateLoremIpsum({
    unit: "paragraphs",
    count: LOREM_LIMITS.MAX_PARAGRAPHS + 1,
  });
  assert.equal(overP.ok, false);
  assert.equal(overP.error.code, "COUNT_OUT_OF_RANGE");

  const overS = generateLoremIpsum({
    unit: "sentences",
    count: LOREM_LIMITS.MAX_SENTENCES + 1,
  });
  assert.equal(overS.ok, false);
  assert.equal(overS.error.code, "COUNT_OUT_OF_RANGE");

  const overW = generateLoremIpsum({
    unit: "words",
    count: LOREM_LIMITS.MAX_WORDS + 1,
  });
  assert.equal(overW.ok, false);
  assert.equal(overW.error.code, "COUNT_OUT_OF_RANGE");

  // Unknown option rejected per SDD-T53
  const unknown = validateLoremInput({
    unit: "paragraphs",
    count: 2,
    extraField: true,
  });
  assert.equal(unknown.ok, false);
  assert.equal(unknown.error.code, "UNKNOWN_OPTION");

  // Overlong seed rejected
  const longSeed = generateLoremIpsum({
    unit: "paragraphs",
    count: 1,
    seed: "a".repeat(LOREM_LIMITS.MAX_SEED_LENGTH + 1),
  });
  assert.equal(longSeed.ok, false);
  assert.equal(longSeed.error.code, "SEED_TOO_LONG");
});

test("Deterministic Seed reproducibility and fresh seed token generation", () => {
  const req = {
    unit: "paragraphs",
    count: 3,
    language: "latin",
    seed: "snapshot-v1",
  };
  const a = generateLoremIpsum(req);
  const b = generateLoremIpsum(req);
  assert.equal(a.ok, true);
  assert.equal(b.ok, true);
  assert.equal(a.result.text, b.result.text);

  const c = generateLoremIpsum({ ...req, seed: "snapshot-v2" });
  assert.equal(c.ok, true);
  assert.notEqual(a.result.text, c.result.text);

  const token = createFreshSeedToken();
  assert.ok(token.startsWith("lrm-"));
  assert.ok(token.length >= 10);
});

test("Static security audit: zero Math.random, eval, dangerouslySetInnerHTML, console.log, storage, or network calls", () => {
  const files = [
    "src/utils/loremIpsum/types.ts",
    "src/utils/loremIpsum/corpora.ts",
    "src/utils/loremIpsum/prng.ts",
    "src/utils/loremIpsum/engine.ts",
    "src/utils/loremIpsum/index.ts",
    "src/features/lorem-ipsum/i18n.ts",
    "src/features/lorem-ipsum/LoremIpsumPage.tsx",
  ];

  const forbidden = [
    /\bMath\.random\s*\(/,
    /\beval\s*\(/,
    /\bnew\s+Function\s*\(/,
    /dangerouslySetInnerHTML/,
    /\bconsole\.log\s*\(/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
  ];

  for (const relPath of files) {
    const content = readFileSync(resolve(process.cwd(), relPath), "utf8");
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${relPath}`,
      );
    }
  }
});
