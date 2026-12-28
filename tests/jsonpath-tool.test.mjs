/**
 * @file Unit & security tests for T-29 JSONPath Query engine (`src/utils/jsonPathTool/`).
 *
 * Covers:
 * - Core RFC 9535 selectors (root, dot/bracket names, wildcards, indices, slices, unions, descendant)
 * - Safe AST filter expressions (comparisons, boolean ops, precedence, existence, length/count/match/search)
 * - Normalized Path -> 1-based Unicode code-point `{ line, column }` reverse lookup (CJK/Emoji + CRLF + BOM)
 * - Security & DoS guards (prototype chain hard-block, eval step budget, result cap, ReDoS guard)
 * - Diagnostic stages (JSON syntax, expression syntax, empty inputs, 0 matches, unpaired surrogates, A-013 limits)
 * - Static source audit: zero eval/new Function, zero storage persistence, zero console.log, zero network calls
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  formatQueryMatchesAsJson,
  queryJsonPath,
} from "../src/utils/jsonPathTool/index.ts";

const BOOKSTORE_JSON = JSON.stringify(
  {
    store: {
      book: [
        {
          category: "reference",
          author: "Nigel Rees",
          title: "Sayings of the Century",
          price: 8.95,
          tags: ["classic"],
        },
        {
          category: "fiction",
          author: "Evelyn Waugh",
          title: "Sword of Honour",
          price: 12.99,
          isbn: "0-553-21311-3",
          tags: ["war", "classic"],
        },
        {
          category: "fiction",
          author: "Herman Melville",
          title: "Moby Dick",
          isbn: "0-553-21311-9",
          price: 8.99,
          tags: ["sea", "adventure", "classic"],
        },
        {
          category: "fiction",
          author: "J. R. R. Tolkien",
          title: "The Lord of the Rings",
          isbn: "0-395-19395-8",
          price: 22.99,
          tags: ["fantasy", "epic"],
        },
      ],
      bicycle: {
        color: "red",
        price: 399,
      },
    },
    "special.key": {
      "中文 键": 42,
    },
  },
  null,
  2,
);

test("core JSONPath selectors: root, dot/bracket, wildcard, index, slice, union, descendant", () => {
  // Root `$`
  const rRoot = queryJsonPath('{"a":1}', "$");
  assert.equal(rRoot.ok, true);
  assert.equal(rRoot.totalMatched, 1);
  assert.equal(rRoot.matches[0].path, "$");
  assert.equal(Object.getPrototypeOf(rRoot.matches[0].value), null);
  assert.deepEqual({ ...rRoot.matches[0].value }, { a: 1 });

  // SRS-03 candidate vector: {"a":1} + $.a => 1
  const rBasic = queryJsonPath('{"a":1}', "$.a");
  assert.equal(rBasic.ok, true);
  assert.equal(rBasic.totalMatched, 1);
  assert.equal(rBasic.matches[0].value, 1);
  assert.equal(rBasic.matches[0].path, "$['a']");

  // Special & Unicode bracket keys
  const rSpecial = queryJsonPath(
    BOOKSTORE_JSON,
    "$['special.key'][\"中文 键\"]",
  );
  assert.equal(rSpecial.ok, true);
  assert.deepEqual(
    rSpecial.matches.map((m) => m.value),
    [42],
  );
  assert.equal(rSpecial.matches[0].path, "$['special.key']['中文 键']");

  // Wildcard `[*]` and `.*`
  const rWild = queryJsonPath(BOOKSTORE_JSON, "$.store.book[*].author");
  assert.equal(rWild.ok, true);
  assert.deepEqual(
    rWild.matches.map((m) => m.value),
    ["Nigel Rees", "Evelyn Waugh", "Herman Melville", "J. R. R. Tolkien"],
  );

  // Positive & negative index
  const rIdx0 = queryJsonPath(BOOKSTORE_JSON, "$.store.book[0].title");
  assert.equal(rIdx0.ok, true);
  assert.deepEqual(
    rIdx0.matches.map((m) => m.value),
    ["Sayings of the Century"],
  );
  const rIdxNeg = queryJsonPath(BOOKSTORE_JSON, "$.store.book[-1].title");
  assert.equal(rIdxNeg.ok, true);
  assert.deepEqual(
    rIdxNeg.matches.map((m) => m.value),
    ["The Lord of the Rings"],
  );

  // Array slices: [1:3], [::-1], [::2], step=0
  const rSlice = queryJsonPath("[0,1,2,3,4]", "$[1:4]");
  assert.equal(rSlice.ok, true);
  assert.deepEqual(
    rSlice.matches.map((m) => m.value),
    [1, 2, 3],
  );

  const rRev = queryJsonPath("[10,20,30]", "$[::-1]");
  assert.equal(rRev.ok, true);
  assert.deepEqual(
    rRev.matches.map((m) => m.value),
    [30, 20, 10],
  );
  assert.deepEqual(
    rRev.matches.map((m) => m.path),
    ["$[2]", "$[1]", "$[0]"],
  );

  const rStepZero = queryJsonPath("[1,2,3]", "$[0:3:0]");
  assert.equal(rStepZero.ok, true);
  assert.equal(rStepZero.totalMatched, 0);

  // Union selectors: indices, keys, mixed slice + index
  const rUnion = queryJsonPath("[10,20,30,40]", "$[0, 2, -1]");
  assert.equal(rUnion.ok, true);
  assert.deepEqual(
    rUnion.matches.map((m) => m.value),
    [10, 30, 40],
  );

  const rUnionKeys = queryJsonPath('{"a":1,"b":2,"c":3}', "$['a','c']");
  assert.equal(rUnionKeys.ok, true);
  assert.deepEqual(
    rUnionKeys.matches.map((m) => m.value),
    [1, 3],
  );

  // Recursive descent `..price` and `..*`
  const rDesc = queryJsonPath(BOOKSTORE_JSON, "$..price");
  assert.equal(rDesc.ok, true);
  assert.deepEqual(
    rDesc.matches.map((m) => m.value),
    [8.95, 12.99, 8.99, 22.99, 399],
  );
});

test("filter expressions: comparisons, boolean logic, existence, and whitelisted functions", () => {
  // Numeric comparison + && + existence
  const r1 = queryJsonPath(
    BOOKSTORE_JSON,
    "$.store.book[?(@.price < 15 && @.isbn)].title",
  );
  assert.equal(r1.ok, true);
  assert.deepEqual(
    r1.matches.map((m) => m.value),
    ["Sword of Honour", "Moby Dick"],
  );

  // Negated existence `!@.isbn`
  const r2 = queryJsonPath(BOOKSTORE_JSON, "$.store.book[?(!@.isbn)].title");
  assert.equal(r2.ok, true);
  assert.deepEqual(
    r2.matches.map((m) => m.value),
    ["Sayings of the Century"],
  );

  // Precedence: `||` lower than `&&`, plus parentheses
  const r3 = queryJsonPath(
    BOOKSTORE_JSON,
    "$.store.book[?(@.category == 'reference' || (@.price > 20 && @.isbn != null))].title",
  );
  assert.equal(r3.ok, true);
  assert.deepEqual(
    r3.matches.map((m) => m.value),
    ["Sayings of the Century", "The Lord of the Rings"],
  );

  // RFC 9535 unparenthesized filter `[?@.price >= 12.99]`
  const r4 = queryJsonPath(
    BOOKSTORE_JSON,
    "$.store.book[?@.price >= 12.99].price",
  );
  assert.equal(r4.ok, true);
  assert.deepEqual(
    r4.matches.map((m) => m.value),
    [12.99, 22.99],
  );

  // Whitelisted functions: length(), count(), match(), search()
  const rLen = queryJsonPath(
    BOOKSTORE_JSON,
    "$.store.book[?(length(@.tags) >= 3)].title",
  );
  assert.equal(rLen.ok, true);
  assert.deepEqual(
    rLen.matches.map((m) => m.value),
    ["Moby Dick"],
  );

  const rCount = queryJsonPath(
    BOOKSTORE_JSON,
    "$.store.book[?(count(@.tags[*]) == 2)].title",
  );
  assert.equal(rCount.ok, true);
  assert.deepEqual(
    rCount.matches.map((m) => m.value),
    ["Sword of Honour", "The Lord of the Rings"],
  );

  const rSearch = queryJsonPath(
    BOOKSTORE_JSON,
    "$.store.book[?(search(@.author, 'Melville|Tolkien'))].author",
  );
  assert.equal(rSearch.ok, true);
  assert.deepEqual(
    rSearch.matches.map((m) => m.value),
    ["Herman Melville", "J. R. R. Tolkien"],
  );

  const rMatch = queryJsonPath(
    BOOKSTORE_JSON,
    "$.store.book[?(match(@.category, 'ref.*'))].title",
  );
  assert.equal(rMatch.ok, true);
  assert.deepEqual(
    rMatch.matches.map((m) => m.value),
    ["Sayings of the Century"],
  );
});

test("Normalized Path -> source line/column mapping with CJK, Emoji surrogate pairs, CRLF, and BOM", () => {
  const source =
    '\uFEFF{\r\n  "用户": [\r\n    {"emoji": "🚀", "score": 99},\r\n    {"emoji": "🎉", "score": 100}\r\n  ]\r\n}';
  const res = queryJsonPath(source, "$['用户'][1].score");
  assert.equal(res.ok, true);
  assert.equal(res.bomIgnored, true);
  assert.equal(res.totalMatched, 1);
  assert.equal(res.matches[0].path, "$['用户'][1]['score']");
  assert.equal(res.matches[0].value, 100);
  // Line 4: `    {"emoji": "🎉", "score": 100}`
  // Cols (1-based code points):
  // 1-4: spaces, 5: '{', 6-12: '"emoji"', 13: ':', 14: ' ', 15: '"', 16: '🎉' (1 code point!), 17: '"',
  // 18: ',', 19: ' ', 20-26: '"score"', 27: ':', 28: ' ', 29: '1'
  assert.deepEqual(res.matches[0].location, { line: 4, column: 29 });
});

test("security: prototype chain hard-blocked, step budget enforced, result cap truncates, ReDoS blocked", () => {
  // Prototype chain properties must never leak (even if present as own keys in JSON)
  const protoJson =
    '{"__proto__":{"polluted":true},"constructor":"bad","prototype":"bad","safe":1}';
  for (const expr of [
    "$.__proto__",
    "$['__proto__']",
    "$.constructor",
    "$.prototype",
    "$.toString",
    "$..constructor",
  ]) {
    const res = queryJsonPath(protoJson, expr);
    assert.equal(res.ok, true);
    assert.equal(res.totalMatched, 0, `Expected 0 matches for ${expr}`);
  }
  const wildRes = queryJsonPath(protoJson, "$.*");
  assert.equal(wildRes.ok, true);
  assert.deepEqual(
    wildRes.matches.map((m) => m.path),
    ["$['safe']"],
  );

  // Step budget prevents exponential descendant blowup
  const nested = JSON.stringify({
    a: [{ b: [1, 2, 3, 4] }, { c: [5, 6, 7, 8] }],
    d: [{ e: [9, 10, 11, 12] }, { f: [13, 14, 15, 16] }],
  });
  const blowup = queryJsonPath(nested, "$..*..*..*", { maxEvalSteps: 200 });
  assert.equal(blowup.ok, false);
  assert.equal(blowup.error.stage, "evaluation");
  assert.equal(blowup.error.code, "EVAL_STEP_LIMIT_EXCEEDED");

  // Result cap truncates cleanly
  const bigArr = JSON.stringify(Array.from({ length: 50 }, (_, i) => i));
  const capped = queryJsonPath(bigArr, "$[*]", { maxMatchResults: 10 });
  assert.equal(capped.ok, true);
  assert.equal(capped.matches.length, 10);
  assert.equal(capped.truncated, true);

  // ReDoS pattern rejected
  const redos = queryJsonPath(
    '[{"s":"aaaaaaaaaaaaaaaaaaaa!"}]',
    "$[?(match(@.s, '(a+)+$'))]",
  );
  assert.equal(redos.ok, false);
  assert.equal(redos.error.stage, "evaluation");
  assert.equal(redos.error.code, "UNSAFE_REGEX_PATTERN");

  // Invalid regex rejected cleanly
  const badRegex = queryJsonPath(
    '[{"s":"abc"}]',
    "$[?(search(@.s, '[unclosed'))]",
  );
  assert.equal(badRegex.ok, false);
  assert.equal(badRegex.error.code, "INVALID_REGEX_PATTERN");
});

test("diagnostics & boundaries: empty, 0 matches, syntax errors, unpaired surrogates, A-013 limits", () => {
  // Empty JSON
  const emptyJson = queryJsonPath("   ", "$.a");
  assert.equal(emptyJson.ok, false);
  assert.equal(emptyJson.error.code, "EMPTY_JSON_INPUT");

  // Empty expression
  const emptyExpr = queryJsonPath('{"a":1}', "   ");
  assert.equal(emptyExpr.ok, false);
  assert.equal(emptyExpr.error.code, "EMPTY_EXPRESSION");

  // 0 matches is valid success (not an error)
  const zeroMatch = queryJsonPath('{"a":1}', "$.nonexistent");
  assert.equal(zeroMatch.ok, true);
  assert.equal(zeroMatch.totalMatched, 0);
  assert.equal(zeroMatch.truncated, false);

  // JSON syntax error with exact line/col
  const badJson = queryJsonPath('{\n  "a": 1,\n}', "$.a");
  assert.equal(badJson.ok, false);
  assert.equal(badJson.error.stage, "json-syntax");
  assert.equal(badJson.error.jsonErrorCode, "TRAILING_COMMA");
  assert.deepEqual(badJson.error.position, { line: 3, column: 1 });

  // Expression syntax errors with exact column
  const noRoot = queryJsonPath('{"a":1}', "a.b");
  assert.equal(noRoot.ok, false);
  assert.equal(noRoot.error.stage, "expression-syntax");
  assert.equal(noRoot.error.code, "EXPR_MUST_START_WITH_ROOT");
  assert.equal(noRoot.error.expressionColumn, 1);

  const badOp = queryJsonPath('[{"a":1}]', "$[?(@.a === 1)]");
  assert.equal(badOp.ok, false);
  assert.equal(badOp.error.code, "EXPR_UNSUPPORTED_OPERATOR");
  assert.equal(badOp.error.expressionColumn, 9);

  const badFn = queryJsonPath('[{"a":1}]', "$[?(eval(@.a))]");
  assert.equal(badFn.ok, false);
  assert.equal(badFn.error.code, "EXPR_UNSUPPORTED_FUNCTION");

  // Raw unpaired surrogates rejected
  const badJsonSurrogate = queryJsonPath('{"a":"\uD800"}', "$.a");
  assert.equal(badJsonSurrogate.ok, false);
  assert.equal(badJsonSurrogate.error.code, "INVALID_JSON_RAW_SURROGATE");

  const badExprSurrogate = queryJsonPath('{"a":1}', "$['\uDC00']");
  assert.equal(badExprSurrogate.ok, false);
  assert.equal(badExprSurrogate.error.code, "INVALID_EXPRESSION_RAW_SURROGATE");

  // A-013 size limits
  const tooLargeJson = queryJsonPath('{"a":1234567890}', "$.a", {
    maxJsonInputBytes: 8,
  });
  assert.equal(tooLargeJson.ok, false);
  assert.equal(tooLargeJson.error.code, "JSON_INPUT_TOO_LARGE");

  const tooLongExpr = queryJsonPath('{"a":1}', "$.aaaaaaaaaa", {
    maxExpressionLength: 5,
  });
  assert.equal(tooLongExpr.ok, false);
  assert.equal(tooLongExpr.error.code, "EXPRESSION_TOO_LONG");

  // formatQueryMatchesAsJson helper
  const single = queryJsonPath('{"a":1}', "$.a");
  assert.equal(single.ok, true);
  assert.equal(
    formatQueryMatchesAsJson(single.matches, {
      format: "minify",
      unwrapSingle: false,
    }),
    "[1]",
  );
  assert.equal(
    formatQueryMatchesAsJson(single.matches, {
      format: "minify",
      unwrapSingle: true,
    }),
    "1",
  );
});

test("static security audit: zero eval/new Function, zero storage persistence, zero console.log, zero network", () => {
  const dirs = [
    path.resolve("src/utils/jsonPathTool"),
    path.resolve("src/features/jsonpath-query"),
  ];
  const forbiddenPatterns = [
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bconsole\.log\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
  ];

  for (const dir of dirs) {
    for (const file of fs.readdirSync(dir)) {
      if (!/\.(ts|tsx)$/.test(file)) continue;
      const raw = fs.readFileSync(path.join(dir, file), "utf8");
      const content = raw
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/[^\n]*/g, "");
      for (const pattern of forbiddenPatterns) {
        assert.equal(
          pattern.test(content),
          false,
          `Forbidden pattern ${pattern} found in ${path.join(dir, file)}`,
        );
      }
    }
  }
});
