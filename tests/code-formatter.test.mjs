import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  CODE_CANDIDATE_WHITELIST,
  CODE_TOOL_LIMITS,
  processCode,
  tokenizeCodeForHighlight,
} from "../src/utils/codeFormatter/index.ts";
import { CodeTaskController } from "../src/features/html-formatter/taskController.ts";

test("HTML delegation via processCode preserves full T-31 behavior", () => {
  const res = processCode("<div><span>Hello</span> <b>world</b></div>", {
    language: "html",
    operation: "format",
  });
  assert.equal(res.ok, true);
  if (!res.ok) return;
  assert.equal(res.language, "html");
  assert.equal(res.stats.documentKind, "fragment");
  assert.ok(res.output?.includes("<span>Hello</span>"));
});

test("CSS format, safe minify (calc spaces + license comment + url), and validate", () => {
  const raw = `/*! MIT License */
/* drop me */
.card, .panel { width: calc(100% - 2rem); background: url(https://example.com/a.png); color: #0f62fe; }`;

  const formatted = processCode(raw, {
    language: "css",
    operation: "format",
    indent: "2spaces",
  });
  assert.equal(formatted.ok, true);
  if (!formatted.ok) return;
  assert.equal(formatted.output?.includes("\r"), false);
  assert.ok(formatted.output?.includes(".card,\n.panel {"));
  assert.ok(formatted.output?.includes("  width: calc(100% - 2rem);"));
  assert.ok(formatted.output?.includes("url(https://example.com/a.png)"));

  const minified = processCode(raw, {
    language: "css",
    operation: "minify",
    minifyComments: "remove",
  });
  assert.equal(minified.ok, true);
  if (!minified.ok) return;
  assert.ok(minified.output?.includes("/*! MIT License */"));
  assert.equal(minified.output?.includes("drop me"), false);
  assert.ok(minified.output?.includes("calc(100% - 2rem)"));
  assert.ok(
    minified.warnings.some((w) => w.code === "CSS_CALC_SPACES_PRESERVED"),
  );

  const validated = processCode(raw, {
    language: "css",
    operation: "validate",
  });
  assert.equal(validated.ok, true);
  if (validated.ok) {
    assert.equal(validated.output, undefined);
    assert.equal(validated.stats.unitCount, 1);
  }
});

test("CSS syntax errors report accurate 1-based line/column", () => {
  const unclosedBrace = processCode(".a {\n  color: red;", {
    language: "css",
    operation: "validate",
  });
  assert.equal(unclosedBrace.ok, false);
  if (!unclosedBrace.ok) {
    assert.equal(unclosedBrace.error.code, "UNCLOSED_DELIMITER");
    assert.deepEqual(unclosedBrace.error.position, { line: 1, column: 4 });
  }

  const unterminatedComment = processCode(".a { /* open", {
    language: "css",
    operation: "format",
  });
  assert.equal(unterminatedComment.ok, false);
  if (!unterminatedComment.ok) {
    assert.equal(unterminatedComment.error.code, "UNTERMINATED_COMMENT");
    assert.deepEqual(unterminatedComment.error.position, {
      line: 1,
      column: 6,
    });
  }
});

test("JavaScript format, regex vs division, template literals, and conservative minify", () => {
  const raw = `/*! License */\n// note\nconst r = /^foo\\/bar$/i;\nconst x = a / b;\nconst s = \`hi \${name}\`;\nconst y = a + +b;`;

  const formatted = processCode(raw, {
    language: "js",
    operation: "format",
    indent: "2spaces",
  });
  assert.equal(formatted.ok, true);
  if (!formatted.ok) return;
  assert.ok(formatted.output?.includes("/^foo\\/bar$/i"));
  assert.ok(formatted.output?.includes("a / b"));
  assert.ok(formatted.output?.includes("`hi ${name}`"));

  const minified = processCode(raw, {
    language: "js",
    operation: "minify",
    minifyComments: "remove",
  });
  assert.equal(minified.ok, true);
  if (!minified.ok) return;
  assert.ok(minified.output?.includes("/*! License */"));
  assert.equal(minified.output?.includes("// note"), false);
  // Operator merge guard: `a + +b` must NOT become `a++b`
  assert.equal(minified.output?.includes("++"), false);
  assert.ok(minified.output?.includes("+ +b"));
  assert.ok(minified.warnings.some((w) => w.code === "JS_CONSERVATIVE_MINIFY"));
});

test("JavaScript conservative minifier preserves ASI-sensitive newlines and warns", () => {
  const asiCode = `function f(x) {\n  return\n  x + 1\n}`;
  const minified = processCode(asiCode, {
    language: "js",
    operation: "minify",
    jsPreserveAsiNewlines: true,
  });
  assert.equal(minified.ok, true);
  if (!minified.ok) return;
  assert.ok(minified.output?.includes("return\nx+1"));
  assert.ok(
    minified.warnings.some((w) => w.code === "JS_ASI_NEWLINE_PRESERVED"),
  );
});

test("JavaScript syntax errors, BOM, surrogates, and candidate limits", () => {
  const badStr = processCode('const a = "unclosed;\n', {
    language: "js",
    operation: "validate",
  });
  assert.equal(badStr.ok, false);
  if (!badStr.ok) {
    assert.equal(badStr.error.code, "UNTERMINATED_STRING");
    assert.deepEqual(badStr.error.position, { line: 1, column: 11 });
  }

  const bomJs = processCode("\uFEFFconst a = 1;", {
    language: "js",
    operation: "minify",
  });
  assert.equal(bomJs.ok, true);
  if (bomJs.ok) {
    assert.equal(bomJs.bomIgnored, true);
    assert.equal(bomJs.output?.startsWith("\uFEFF"), false);
  }

  const surrogate = processCode("const a = '\uD800';", {
    language: "js",
    operation: "validate",
  });
  assert.equal(surrogate.ok, false);
  if (!surrogate.ok) {
    assert.equal(surrogate.error.code, "INVALID_RAW_SURROGATE");
  }

  const tooLarge = processCode("const a = 1;", {
    language: "js",
    operation: "format",
    limits: { maxInputBytes: 4 },
  });
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) {
    assert.equal(tooLarge.error.code, "INPUT_TOO_LARGE");
  }

  const unavailable = processCode("const a = 1;", {
    language: "js",
    operation: "format",
    capabilitiesOverride: { available: false },
  });
  assert.equal(unavailable.ok, false);
  if (!unavailable.ok) {
    assert.equal(unavailable.error.code, "CAPABILITY_UNAVAILABLE");
  }

  assert.equal(CODE_TOOL_LIMITS.maxInputBytes, 5 * 1024 * 1024);
  assert.deepEqual(CODE_CANDIDATE_WHITELIST.languages, ["html", "css", "js"]);
});

test("CodeTaskController discards stale results on language/option change", () => {
  const queue = [];
  const controller = new CodeTaskController((fn) => {
    queue.push(fn);
    return () => {};
  }, false);

  const commits = [];
  controller.submit(
    ".a { color: red; }",
    { language: "css", operation: "minify" },
    { onComplete: (id, res) => commits.push({ id, res }) },
  );
  controller.submit(
    "const x = 1;",
    { language: "js", operation: "minify" },
    { onComplete: (id, res) => commits.push({ id, res }) },
  );

  // Execute stale task first, then latest task
  queue[0]();
  queue[1]();

  assert.equal(commits.length, 1);
  assert.equal(commits[0].res.language, "js");
  assert.equal(commits[0].res.ok, true);

  // Verify highlight tokenizers return non-empty segments
  assert.ok(tokenizeCodeForHighlight("css", ".a{color:red}").length > 0);
  assert.ok(tokenizeCodeForHighlight("js", "const x = 1;").length > 0);
});

test("Static security audit: zero eval/Function/DOMParser/innerHTML/storage/network/console", () => {
  const files = [
    "src/utils/codeFormatter/types.ts",
    "src/utils/codeFormatter/cssEngine.ts",
    "src/utils/codeFormatter/jsEngine.ts",
    "src/utils/codeFormatter/index.ts",
    "src/utils/codeFormatter/codeWorker.ts",
    "src/features/html-formatter/HtmlFormatterPage.tsx",
    "src/features/html-formatter/taskController.ts",
  ];

  const forbidden = [
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\bDOMParser\b/,
    /\binnerHTML\b/,
    /\bdangerouslySetInnerHTML\b/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bconsole\.(?:log|info|warn|error|debug)\b/,
  ];

  for (const rel of files) {
    const abs = path.resolve(process.cwd(), rel);
    const content = fs.readFileSync(abs, "utf8");
    // Strip comments before checking so safety doc comments mentioning DOMParser/eval don't false-positive
    const stripped = content
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/[^\n]*/g, "");
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(stripped),
        false,
        `Forbidden pattern ${pattern} found in ${rel}`,
      );
    }
  }
});
