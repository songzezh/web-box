import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  PASSWORD_STRENGTH_LIMITS,
  evaluatePasswordStrength,
  evaluatePasswordStrengthSync,
  loadWeakDictionary,
} from "../src/utils/passwordStrength/index.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function assertValidPartition(patterns, expectedLength) {
  assert.ok(patterns.length > 0, "patterns must be non-empty for non-empty password");
  assert.equal(patterns[0].start, 0, "first pattern must start at 0");
  let cursor = 0;
  for (const tok of patterns) {
    assert.equal(tok.start, cursor, `gap or overlap before index ${tok.start}`);
    assert.ok(tok.end > tok.start, "token must have positive length");
    assert.equal(tok.length, tok.end - tok.start);
    cursor = tok.end;
  }
  assert.equal(cursor, expectedLength, "patterns must cover full code-point length");
}

test("T-42: common leaked and weak passwords are rated very-weak", async () => {
  const dict = await loadWeakDictionary();
  assert.ok(dict.size >= 1000, `expected self-hosted dictionary >= 1000 entries, got ${dict.size}`);

  for (const weak of ["123456", "password", "admin123", "woaini", "qwerty"]) {
    const res = evaluatePasswordStrengthSync({ password: weak }, dict);
    assert.equal(res.status, "ok");
    assert.equal(res.level, "very-weak", `expected ${weak} to be very-weak, got ${res.level}`);
    assert.equal(res.score, 0);
    assertValidPartition(res.patterns, Array.from(weak).length);
  }
});

test("T-42: fake-complex passwords (L33tspeak + dictionary + year/seq) are never inflated to strong", async () => {
  const dict = await loadWeakDictionary();

  for (const fake of ["P@ssw0rd!", "P@ssw0rd2026!", "Adm1n@123"]) {
    const res = evaluatePasswordStrengthSync({ password: fake }, dict);
    assert.equal(res.status, "ok");
    assert.ok(
      res.score <= 2,
      `fake-complex password ${fake} must not be rated strong/very-strong (got score=${res.score}, bits=${res.effectiveEntropyBits})`,
    );
    assert.ok(
      res.effectiveEntropyBits < res.naiveEntropyBits - 15,
      `expected large entropy gap for ${fake}: eff=${res.effectiveEntropyBits}, naive=${res.naiveEntropyBits}`,
    );
    assert.equal(res.hasSignificantEntropyGap, true);
    assert.ok(res.warnings.includes("PATTERN_ENTROPY_GAP"));
    assert.ok(
      res.patterns.some((p) => p.kind === "dictionary" && p.l33t),
      `expected L33tspeak dictionary match for ${fake}`,
    );
    assertValidPartition(res.patterns, Array.from(fake).length);
  }
});

test("T-42: detects reversed dictionary, keyboard walks, repeats, sequences, and valid calendar dates", async () => {
  const dict = await loadWeakDictionary();

  // Reversed dictionary word
  const rev = evaluatePasswordStrengthSync({ password: "drowssap" }, dict);
  assert.equal(rev.status, "ok");
  assert.ok(rev.patterns.some((p) => p.kind === "dictionary" && p.reversed));
  assert.equal(rev.level, "very-weak");

  // QWERTY & shifted & numpad spatial walks
  for (const walk of ["qwertyuiop", "1qaz2wsx", "!@#$%^", "147852"]) {
    const res = evaluatePasswordStrengthSync({ password: walk }, dict);
    assert.equal(res.status, "ok");
    assert.ok(
      res.patterns.some((p) => p.kind === "spatial" || p.kind === "dictionary"),
      `expected spatial/dictionary match for ${walk}`,
    );
    assert.ok(res.score <= 1, `expected weak score for keyboard walk ${walk}`);
  }

  // Single-char & periodic repeats
  for (const rep of ["aaaaaa", "abcabcabc", "123123"]) {
    const res = evaluatePasswordStrengthSync({ password: rep }, dict);
    assert.equal(res.status, "ok");
    assert.ok(
      res.patterns.some((p) => p.kind === "repeat" || p.kind === "dictionary"),
      `expected repeat match for ${rep}`,
    );
    assert.equal(res.score, 0);
  }

  // Ascending, descending, and stepped sequences
  for (const seq of ["abcdef1234", "987654", "24680"]) {
    const res = evaluatePasswordStrengthSync({ password: seq }, dict);
    assert.equal(res.status, "ok");
    assert.ok(
      res.patterns.some((p) => p.kind === "sequence" || p.kind === "dictionary"),
      `expected sequence match for ${seq}`,
    );
    assert.equal(res.score, 0);
  }

  // Calendar dates & years
  for (const dt of ["19980520", "2026-12-29", "0520"]) {
    const res = evaluatePasswordStrengthSync({ password: dt }, dict);
    assert.equal(res.status, "ok");
    assert.ok(
      res.patterns.some((p) => p.kind === "date"),
      `expected date match for ${dt}`,
    );
    assert.equal(res.score, 0);
  }

  // Invalid 8-digit calendar date should NOT be falsely flagged as date
  const nonDate = evaluatePasswordStrengthSync({ password: "99487231" }, dict);
  assert.equal(nonDate.status, "ok");
  assert.equal(
    nonDate.patterns.some((p) => p.kind === "date"),
    false,
    "random 8 digits 99487231 must not be falsely flagged as a calendar date",
  );
});

test("T-42: user context words significantly penalize matching passwords", async () => {
  const dict = await loadWeakDictionary();
  const candidate = "VexorLabs!94";

  const withoutCtx = evaluatePasswordStrengthSync({ password: candidate }, dict);
  const withCtx = evaluatePasswordStrengthSync(
    { password: candidate, contextWords: ["vexorlabs", "alice"] },
    dict,
  );

  assert.equal(withoutCtx.status, "ok");
  assert.equal(withCtx.status, "ok");
  assert.ok(
    withCtx.patterns.some((p) => p.kind === "context"),
    "expected context pattern hit",
  );
  assert.ok(
    withCtx.effectiveEntropyBits < withoutCtx.effectiveEntropyBits - 20,
    `expected context word to significantly lower entropy: without=${withoutCtx.effectiveEntropyBits}, with=${withCtx.effectiveEntropyBits}`,
  );
  assert.ok(withCtx.suggestions.includes("AVOID_CONTEXT_WORDS"));
});

test("T-42: high-entropy random passwords and passphrases are rated strong/very-strong and deterministic", async () => {
  const dict = await loadWeakDictionary();

  const strongRandom = evaluatePasswordStrengthSync(
    { password: "k9$mX2#vQ8&nP4@wL7!z" },
    dict,
  );
  assert.equal(strongRandom.status, "ok");
  assert.equal(strongRandom.level, "very-strong");
  assert.equal(strongRandom.score, 4);
  assert.ok(strongRandom.effectiveEntropyBits >= 80);
  assert.equal(strongRandom.policyPassed, true);
  assertValidPartition(strongRandom.patterns, 20);

  // Determinism check (SRS candidate test)
  const repeatEval = evaluatePasswordStrengthSync(
    { password: "k9$mX2#vQ8&nP4@wL7!z" },
    dict,
  );
  assert.deepEqual(repeatEval, strongRandom);

  // 6-word strong passphrase
  const passphrase = evaluatePasswordStrengthSync(
    { password: "copper-velvet-lantern-quartz-orbit-maple" },
    dict,
  );
  assert.equal(passphrase.status, "ok");
  assert.ok(passphrase.score >= 3, `expected strong passphrase, got score=${passphrase.score}`);
  assertValidPartition(passphrase.patterns, "copper-velvet-lantern-quartz-orbit-maple".length);
});

test("T-42: Unicode code points, UTF-8 bytes, bcrypt 72B advisory, edge whitespace, and zero-width chars", async () => {
  const dict = await loadWeakDictionary();

  const unicodePw = "密码🚀测试!2026";
  const res = evaluatePasswordStrengthSync({ password: unicodePw }, dict);
  assert.equal(res.status, "ok");
  assert.equal(res.composition.codePointLength, 10);
  assert.equal(res.composition.utf8ByteLength, 21); // 4*3 + 4 + 5 = 21 bytes
  assertValidPartition(res.patterns, 10);

  // UTF-8 > 72 bytes (25 Chinese chars = 75 bytes, <= 256 code points)
  const longUtf8 = "安".repeat(25);
  const bcryptRes = evaluatePasswordStrengthSync({ password: longUtf8 }, dict);
  assert.equal(bcryptRes.status, "ok");
  assert.equal(bcryptRes.composition.codePointLength, 25);
  assert.equal(bcryptRes.composition.utf8ByteLength, 75);
  assert.ok(bcryptRes.warnings.includes("BCRYPT_72_BYTE_TRUNCATION"));

  // Leading/trailing whitespace & zero-width char
  const wsRes = evaluatePasswordStrengthSync(
    { password: " k9$mX2#vQ8\u200B " },
    dict,
  );
  assert.equal(wsRes.status, "ok");
  assert.ok(wsRes.warnings.includes("LEADING_OR_TRAILING_WHITESPACE"));
  assert.ok(wsRes.warnings.includes("ZERO_WIDTH_CHARACTERS"));
});

test("T-42: A-013 boundary checks, empty state, unpaired surrogates, and zero plaintext in outputs", async () => {
  // Empty input
  const empty = await evaluatePasswordStrength({ password: "" });
  assert.equal(empty.status, "empty");

  // Exceeds MAX_PASSWORD_LENGTH (256)
  const secretTooLong = "SecretTokenX9!".repeat(20); // 280 chars
  const tooLong = await evaluatePasswordStrength({ password: secretTooLong });
  assert.equal(tooLong.status, "error");
  assert.equal(tooLong.error.code, "INPUT_TOO_LONG");
  assert.equal(tooLong.error.max, PASSWORD_STRENGTH_LIMITS.MAX_PASSWORD_LENGTH);
  assert.equal(JSON.stringify(tooLong).includes("SecretTokenX9!"), false);

  // Unpaired UTF-16 surrogate
  const badSurrogate = await evaluatePasswordStrength({
    password: "abc\uD800def",
  });
  assert.equal(badSurrogate.status, "error");
  assert.equal(badSurrogate.error.code, "INVALID_SURROGATE");

  // Context words limits
  const tooManyCtx = await evaluatePasswordStrength({
    password: "ValidPassword#99",
    contextWords: Array.from({ length: 11 }, (_, i) => `word${i}`),
  });
  assert.equal(tooManyCtx.status, "error");
  assert.equal(tooManyCtx.error.code, "CONTEXT_TOO_MANY_WORDS");

  // PatternToken & evaluation JSON must NEVER contain raw password plaintext
  const secret = "MyUltraSecretP@ss2026!";
  const evalRes = await evaluatePasswordStrength({
    password: secret,
    contextWords: ["MyUltraSecret"],
  });
  assert.equal(evalRes.status, "ok");
  const serialized = JSON.stringify(evalRes);
  assert.equal(serialized.includes(secret), false);
  assert.equal(serialized.includes("MyUltraSecret"), false);
  assert.equal(serialized.includes("P@ss"), false);
});

test("T-42: static security audit — zero network, storage, eval, or console.log in engine and UI", () => {
  const dirs = [
    path.join(ROOT, "src", "utils", "passwordStrength"),
    path.join(ROOT, "src", "features", "password-strength"),
  ];
  const forbidden = [
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bWebSocket\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\bdangerouslySetInnerHTML\b/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bconsole\.log\b/,
  ];

  for (const dir of dirs) {
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".ts") && !file.endsWith(".tsx")) continue;
      const content = readFileSync(path.join(dir, file), "utf8");
      for (const rx of forbidden) {
        assert.equal(
          rx.test(content),
          false,
          `Forbidden pattern ${rx} found in ${path.join(dir, file)}`,
        );
      }
    }
  }
});
