/**
 * @file Comprehensive unit, boundary, dialect, literal/comment protection,
 * safe minification, race-protection, and static privacy audit tests for
 * T-30 SQL Formatter / Minifier / Validator (FEAT-T-30).
 *
 * Covers UT-T-30-N, UT-T-30-B, UT-T-30-E, UT-T-30-S, and IT-T-30-C from SDD-T30.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  SQL_CANDIDATE_WHITELIST,
  SQL_TOOL_LIMITS,
  processSql,
  shouldDegradeHighlight,
  tokenizeSqlForHighlight,
} from "../src/utils/sqlTool/index.ts";
import { SqlTaskController } from "../src/features/sql-formatter/taskController.ts";

test("UT-T-30-N: SRS candidate vector, complex SQL structures, and multi-statement formatting", () => {
  // Core candidate vector from SRS-03: `select 1` -> SQL text only, never executes
  const vec = processSql("select 1", { operation: "format" });
  assert.equal(vec.ok, true);
  if (!vec.ok) return;
  assert.equal(vec.output, "SELECT\n  1");
  assert.equal(vec.output.includes("\r"), false);
  assert.equal(vec.stats.statementCount, 1);

  // Complex CTE + JOIN + CASE + Subquery + GROUP BY + HAVING + ORDER BY + LIMIT + DML + DDL
  const complexSql = [
    "with active as (select id, user_id, amount from orders where status = 'ok' and amount > 10)",
    "select u.id, case when sum(a.amount) > 100 then 'vip' else 'std' end as tier, count(a.id) as cnt",
    "from users u left join active a on a.user_id = u.id",
    "where u.active = true and u.id in (select user_id from allowlist)",
    "group by u.id having count(a.id) >= 1 order by cnt desc limit 10;",
    "insert into logs (user_id, msg) values (1, 'done');",
    "update users set updated_at = now(), flags = 1 where id = 1;",
    "delete from sessions where expired = true;",
    "create table items (id int primary key, name varchar(100) not null);",
  ].join(" ");

  const fmt = processSql(complexSql, { operation: "format" });
  assert.equal(fmt.ok, true);
  if (!fmt.ok) return;
  assert.equal(fmt.stats.statementCount, 5);
  assert.ok(fmt.output.includes("WITH active AS ("));
  assert.ok(fmt.output.includes("LEFT JOIN active a"));
  assert.ok(fmt.output.includes("GROUP BY"));
  assert.ok(fmt.output.includes("HAVING"));
  assert.ok(fmt.output.includes("ORDER BY"));
  assert.ok(fmt.output.includes("CASE\n"));
  assert.ok(fmt.output.includes("INSERT INTO logs"));
  assert.ok(fmt.output.includes("UPDATE users\nSET"));
  assert.ok(fmt.output.includes("DELETE FROM sessions"));
  assert.ok(fmt.output.includes("CREATE TABLE items"));
  assert.equal(fmt.output.includes("\r"), false);

  // Validate-only returns ok without emitting output text
  const val = processSql(complexSql, { operation: "validate" });
  assert.equal(val.ok, true);
  if (val.ok) {
    assert.equal(val.output, undefined);
    assert.equal(val.stats.statementCount, 5);
  }
});

test("UT-T-30-N: zero mutation of string literals, quoted identifiers, dotted columns, numbers, and comments across all keywordCase modes", () => {
  const ansiSql = `select 'select from where' as s, "order", t.select, 900719925474099312345 as big_num /* delete from x */ from tbl t -- update foo set bar = 1`;
  for (const keywordCase of ["uppercase", "lowercase", "preserve"]) {
    const res = processSql(ansiSql, {
      operation: "format",
      dialect: "ansi",
      keywordCase,
    });
    assert.equal(res.ok, true);
    if (!res.ok) continue;
    assert.ok(res.output.includes("'select from where'"));
    assert.ok(res.output.includes('"order"'));
    assert.ok(res.output.includes("t.select"));
    assert.ok(res.output.includes("900719925474099312345"));
    assert.ok(res.output.includes("/* delete from x */"));
    assert.ok(res.output.includes("-- update foo set bar = 1"));
    if (keywordCase === "uppercase") {
      assert.ok(res.output.startsWith("SELECT\n"));
      assert.ok(res.output.includes("\nFROM tbl t"));
    } else if (keywordCase === "lowercase") {
      assert.ok(res.output.startsWith("select\n"));
      assert.ok(res.output.includes("\nfrom tbl t"));
    }
  }

  // MySQL backticks & SQL Server brackets & PostgreSQL $$ dollar quotes
  const mysqlRes = processSql("select `group` from `order`", {
    operation: "format",
    dialect: "mysql",
    keywordCase: "uppercase",
  });
  assert.equal(mysqlRes.ok, true);
  if (mysqlRes.ok) {
    assert.ok(mysqlRes.output.includes("`group`"));
    assert.ok(mysqlRes.output.includes("`order`"));
  }

  const mssqlRes = processSql("select [where] from [select]", {
    operation: "format",
    dialect: "sqlserver",
    keywordCase: "uppercase",
  });
  assert.equal(mssqlRes.ok, true);
  if (mssqlRes.ok) {
    assert.ok(mssqlRes.output.includes("[where]"));
    assert.ok(mssqlRes.output.includes("[select]"));
  }

  const pgRes = processSql("select $$select 1 from foo$$ as body", {
    operation: "format",
    dialect: "postgresql",
    keywordCase: "uppercase",
  });
  assert.equal(pgRes.ok, true);
  if (pgRes.ok) {
    assert.ok(pgRes.output.includes("$$select 1 from foo$$"));
  }
});

test("UT-T-30-N: dialect specifics (MySQL # and backslash escapes, PostgreSQL #>/#>>/::/nested comments, compound operators & placeholders)", () => {
  // MySQL # comment and \' / \\ escapes
  const mysqlSql =
    "# hash comment\nselect 'it\\'s \\\\' as txt, a <=> b from t where id = ? and x = @var";
  const mysqlFmt = processSql(mysqlSql, {
    operation: "format",
    dialect: "mysql",
  });
  assert.equal(mysqlFmt.ok, true);
  if (mysqlFmt.ok) {
    assert.ok(mysqlFmt.output.includes("# hash comment"));
    assert.ok(mysqlFmt.output.includes("'it\\'s \\\\'"));
    assert.ok(mysqlFmt.output.includes("<=>"));
    assert.ok(mysqlFmt.output.includes("?"));
    assert.ok(mysqlFmt.output.includes("@var"));
  }

  // PostgreSQL: `#>` and `#>>` MUST be operators, NEVER comments!
  // Plus `::`, `->`, `->>`, `@>`, nested block comments, `$1`, `:param`
  const pgSql =
    "/* outer /* inner */ still outer */ select doc#>>'{a,b}', doc#>'{c}', col::int, data->>'k' from t where tags @> '[\"x\"]'::jsonb and id = $1 and name = :user_name";
  const pgFmt = processSql(pgSql, {
    operation: "format",
    dialect: "postgresql",
  });
  assert.equal(pgFmt.ok, true);
  if (pgFmt.ok) {
    assert.ok(pgFmt.output.includes("/* outer /* inner */ still outer */"));
    assert.ok(pgFmt.output.includes("doc#>>'{a,b}'"));
    assert.ok(pgFmt.output.includes("doc#>'{c}'"));
    assert.ok(
      pgFmt.output.includes("col::INT") || pgFmt.output.includes("col::int"),
    );
    assert.ok(pgFmt.output.includes("data->>'k'"));
    assert.ok(pgFmt.output.includes("@>"));
    assert.ok(pgFmt.output.includes("$1"));
    assert.ok(pgFmt.output.includes(":user_name"));
    assert.equal(pgFmt.stats.commentCount, 1);
  }
});

test("UT-T-30-N: safe minification prevents statement swallowing and token gluing", () => {
  // Single-line `--` comment MUST keep trailing newline by default
  const sqlWithDashComment =
    "SELECT a, b\n-- keep this comment safe\nFROM users\nWHERE id = 1;";
  const minSafe = processSql(sqlWithDashComment, {
    operation: "minify",
    dialect: "ansi",
  });
  assert.equal(minSafe.ok, true);
  if (!minSafe.ok) return;
  assert.ok(minSafe.output.includes("-- keep this comment safe\nFROM users"));
  assert.ok(minSafe.output.includes("SELECT a,b"));
  assert.equal(minSafe.output.includes("SELECTa"), false);
  assert.equal(minSafe.output.includes("FROMusers"), false);

  // MySQL `#` comment MUST also keep trailing newline by default
  const mysqlHash = "SELECT a\n# mysql comment\nFROM items;";
  const minMysql = processSql(mysqlHash, {
    operation: "minify",
    dialect: "mysql",
  });
  assert.equal(minMysql.ok, true);
  if (minMysql.ok) {
    assert.ok(minMysql.output.includes("# mysql comment\nFROM items"));
  }

  // Explicit stripCommentsOnMinify removes real comments but NEVER touches `--` or `/*` inside strings
  const withStringsAndComments =
    "SELECT '-- not comment', '/* also not */' /* real block */ FROM t -- real line\nWHERE x = 1;";
  const minStripped = processSql(withStringsAndComments, {
    operation: "minify",
    dialect: "ansi",
    stripCommentsOnMinify: true,
  });
  assert.equal(minStripped.ok, true);
  if (minStripped.ok) {
    assert.ok(minStripped.output.includes("'-- not comment'"));
    assert.ok(minStripped.output.includes("'/* also not */'"));
    assert.equal(minStripped.output.includes("real block"), false);
    assert.equal(minStripped.output.includes("real line"), false);
    assert.equal(minStripped.output.includes("\n"), false);
  }
});

test("UT-T-30-N: candidate whitelist options (2spaces, 4spaces, tab, commaPosition, linesBetweenQueries)", () => {
  assert.equal(SQL_CANDIDATE_WHITELIST.freezeStatus, "candidate-unfrozen");
  assert.equal(SQL_CANDIDATE_WHITELIST.executeSql, false);
  assert.equal(SQL_CANDIDATE_WHITELIST.lineEnding, "LF");
  assert.deepEqual(SQL_CANDIDATE_WHITELIST.dialects, [
    "ansi",
    "mysql",
    "postgresql",
    "sqlite",
    "sqlserver",
    "oracle",
  ]);

  const multi = "select a, b from t1; select c from t2;";

  const fmt4 = processSql(multi, {
    operation: "format",
    indent: "4spaces",
    linesBetweenQueries: 2,
  });
  assert.equal(fmt4.ok, true);
  if (fmt4.ok) {
    assert.ok(fmt4.output.includes("SELECT\n    a,\n    b"));
    assert.ok(fmt4.output.includes(";\n\n\nSELECT"));
  }

  const fmtTabBefore = processSql(multi, {
    operation: "format",
    indent: "tab",
    commaPosition: "before",
    linesBetweenQueries: 0,
  });
  assert.equal(fmtTabBefore.ok, true);
  if (fmtTabBefore.ok) {
    assert.ok(fmtTabBefore.output.includes("SELECT\n\ta\n\t, b"));
    assert.ok(fmtTabBefore.output.includes(";\nSELECT"));
    assert.equal(fmtTabBefore.output.includes(";\n\nSELECT"), false);
  }

  // Highlight tokenizer & large-payload degradation
  const segs = tokenizeSqlForHighlight("SELECT 'hi', 42 FROM t", "ansi");
  assert.ok(segs.some((s) => s.kind === "keyword" && s.text === "SELECT"));
  assert.ok(segs.some((s) => s.kind === "string" && s.text === "'hi'"));
  assert.ok(segs.some((s) => s.kind === "number" && s.text === "42"));
  assert.equal(
    shouldDegradeHighlight(
      "SELECT 1",
      SQL_TOOL_LIMITS.highlightThresholdBytes + 1,
    ),
    true,
  );
  assert.equal(shouldDegradeHighlight("SELECT 1", 8), false);
});

test("UT-T-30-B & UT-T-30-E: lexical/structural errors with exact 1-based Unicode Ln/Col, BOM, surrogates, limits, and capability checks", () => {
  // Empty and whitespace-only
  const emptyRes = processSql("   \r\n\t  ", { operation: "format" });
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) {
    assert.equal(emptyRes.error.code, "EMPTY_INPUT");
    assert.equal(emptyRes.error.category, "empty");
  }

  // Leading UTF-8 BOM ignored (output has no BOM; BOM occupies col 1)
  const bomRes = processSql("\uFEFFselect 1", { operation: "format" });
  assert.equal(bomRes.ok, true);
  if (bomRes.ok) {
    assert.equal(bomRes.bomIgnored, true);
    assert.equal(bomRes.output?.startsWith("\uFEFF"), false);
    assert.equal(bomRes.output, "SELECT\n  1");
  }

  // Multibyte Chinese + CRLF exact 1-based Ln/Col for unterminated string
  const badStr = "SELECT '你好'\r\nFROM t WHERE x = 'unclosed";
  const badStrRes = processSql(badStr, { operation: "validate" });
  assert.equal(badStrRes.ok, false);
  if (!badStrRes.ok) {
    assert.equal(badStrRes.error.code, "UNTERMINATED_STRING");
    assert.deepEqual(badStrRes.error.position, { line: 2, column: 18 });
    assert.equal(JSON.stringify(badStrRes.error).includes("unclosed"), false);
  }

  // Unterminated quoted identifier (double quote, backtick, bracket)
  const badId = processSql('SELECT "abc FROM t', { operation: "validate" });
  assert.equal(badId.ok, false);
  if (!badId.ok) {
    assert.equal(badId.error.code, "UNTERMINATED_IDENTIFIER");
    assert.deepEqual(badId.error.position, { line: 1, column: 8 });
  }

  const badTick = processSql("SELECT `abc", {
    operation: "validate",
    dialect: "mysql",
  });
  assert.equal(badTick.ok, false);
  if (!badTick.ok) assert.equal(badTick.error.code, "UNTERMINATED_IDENTIFIER");

  const badBracket = processSql("SELECT [abc", {
    operation: "validate",
    dialect: "sqlserver",
  });
  assert.equal(badBracket.ok, false);
  if (!badBracket.ok)
    assert.equal(badBracket.error.code, "UNTERMINATED_IDENTIFIER");

  // Unterminated PostgreSQL dollar string & nested block comment
  const badDollar = processSql("SELECT $tag$hello", {
    operation: "validate",
    dialect: "postgresql",
  });
  assert.equal(badDollar.ok, false);
  if (!badDollar.ok) {
    assert.equal(badDollar.error.code, "UNTERMINATED_DOLLAR_STRING");
    assert.deepEqual(badDollar.error.position, { line: 1, column: 8 });
  }

  const badNestedComment = processSql("/* outer /* inner */", {
    operation: "validate",
    dialect: "postgresql",
  });
  assert.equal(badNestedComment.ok, false);
  if (!badNestedComment.ok) {
    assert.equal(badNestedComment.error.code, "UNTERMINATED_BLOCK_COMMENT");
    assert.deepEqual(badNestedComment.error.position, { line: 1, column: 1 });
  }

  // Unmatched close paren & unclosed open paren
  const extraClose = processSql("SELECT (1))", { operation: "validate" });
  assert.equal(extraClose.ok, false);
  if (!extraClose.ok) {
    assert.equal(extraClose.error.code, "UNMATCHED_CLOSE_PAREN");
    assert.deepEqual(extraClose.error.position, { line: 1, column: 11 });
  }

  const unclosedOpen = processSql("SELECT ((1)", { operation: "validate" });
  assert.equal(unclosedOpen.ok, false);
  if (!unclosedOpen.ok) {
    assert.equal(unclosedOpen.error.code, "UNCLOSED_OPEN_PAREN");
    assert.deepEqual(unclosedOpen.error.position, { line: 1, column: 8 });
  }

  // Unpaired UTF-16 surrogate
  const badSurrogate = processSql("SELECT '\uD800'", { operation: "validate" });
  assert.equal(badSurrogate.ok, false);
  if (!badSurrogate.ok) {
    assert.equal(badSurrogate.error.code, "INVALID_RAW_SURROGATE");
    assert.deepEqual(badSurrogate.error.position, { line: 1, column: 9 });
  }

  // A-013 limits: maxInputBytes & maxParenDepth
  const tooLarge = processSql("SELECT 1234567890", {
    operation: "format",
    limits: { maxInputBytes: 8 },
  });
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) {
    assert.equal(tooLarge.error.code, "INPUT_TOO_LARGE");
    assert.equal(tooLarge.error.category, "limit");
  }

  const tooDeep = processSql("SELECT (((1)))", {
    operation: "validate",
    limits: { maxParenDepth: 2 },
  });
  assert.equal(tooDeep.ok, false);
  if (!tooDeep.ok) {
    assert.equal(tooDeep.error.code, "MAX_DEPTH_EXCEEDED");
    assert.equal(tooDeep.error.category, "limit");
  }

  // Invalid option outside whitelist
  const badOpt = processSql("SELECT 1", {
    operation: "format",
    dialect: "unknown-db",
  });
  assert.equal(badOpt.ok, false);
  if (!badOpt.ok) assert.equal(badOpt.error.code, "INVALID_OPTION");

  // IT-T-30-C: Capability unavailable stops cleanly without fake success
  const noCap = processSql("SELECT 1", {
    operation: "format",
    capabilitiesOverride: { textEncoder: false },
  });
  assert.equal(noCap.ok, false);
  if (!noCap.ok) {
    assert.equal(noCap.error.code, "CAPABILITY_UNAVAILABLE");
    assert.equal(noCap.error.category, "capability");
  }
});

test("UT-T-30-E: SqlTaskController monotonic taskId invalidation drops stale tasks", () => {
  const queue = [];
  const controller = new SqlTaskController((fn) => {
    let cancelled = false;
    queue.push(() => {
      if (!cancelled) fn();
    });
    return () => {
      cancelled = true;
    };
  }, false);

  const completed = [];
  controller.submit(
    "select 1",
    { operation: "format" },
    {
      onComplete: (id, res) => completed.push({ id, res }),
    },
  );
  controller.submit(
    "select 2",
    { operation: "format" },
    {
      onComplete: (id, res) => completed.push({ id, res }),
    },
  );

  // Drain all queued tasks — only the second task should commit
  for (const run of queue) run();
  assert.equal(completed.length, 1);
  assert.equal(completed[0].res.ok, true);
  if (completed[0].res.ok) {
    assert.equal(completed[0].res.output, "SELECT\n  2");
  }
  controller.dispose();
});

test("UT-T-30-S: static privacy, security, and CSP audit (zero persistence, zero logging, zero network, zero eval, zero dangerouslySetInnerHTML)", () => {
  const filesToAudit = [
    "src/utils/sqlTool/types.ts",
    "src/utils/sqlTool/capabilities.ts",
    "src/utils/sqlTool/keywords.ts",
    "src/utils/sqlTool/lexer.ts",
    "src/utils/sqlTool/formatter.ts",
    "src/utils/sqlTool/highlighter.ts",
    "src/utils/sqlTool/index.ts",
    "src/utils/sqlTool/sqlWorker.ts",
    "src/features/sql-formatter/SqlFormatterPage.tsx",
    "src/features/sql-formatter/taskController.ts",
    "src/features/sql-formatter/i18n.ts",
    "src/features/sql-formatter/samples.ts",
  ];

  const forbiddenPatterns = [
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bconsole\.(log|info|warn|error|debug)\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bWebSocket\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\bdangerouslySetInnerHTML\b/,
  ];

  for (const filePath of filesToAudit) {
    const content = readFileSync(filePath, "utf8");
    for (const pattern of forbiddenPatterns) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} matched in ${filePath}`,
      );
    }
  }
});
