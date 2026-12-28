/**
 * @file Comprehensive unit, boundary, security (XXE / Billion Laughs / XInclude),
 * mixed-content preservation, race-protection, and static privacy audit tests
 * for T-27 XML Formatter / Minifier / Validator (FEAT-T-27).
 *
 * Covers UT-T-27-N, UT-T-27-B, UT-T-27-E, UT-T-27-S, and IT-T-27-C from SDD-T27.
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  XML_CANDIDATE_WHITELIST,
  XML_TOOL_LIMITS,
  parseXmlDocument,
  processXml,
} from "../src/utils/xmlTool/index.ts";
import { XmlTaskController } from "../src/features/xml-formatter/taskController.ts";

test("UT-T-27-N: tree fidelity, formatting whitelist (2/4 spaces + LF), self-closing, namespaces, attributes, comments, CDATA, and PIs", () => {
  // Core candidate test vector from SRS-03: `<a><b/></a>` formatted and re-parsed has `b` under `a`
  const simpleFmt = processXml("<a><b/></a>", { operation: "format", indent: 2 });
  assert.equal(simpleFmt.ok, true);
  if (!simpleFmt.ok) return;
  assert.equal(simpleFmt.output, "<a>\n  <b/>\n</a>");
  assert.equal(simpleFmt.output.includes("\r"), false);

  const reparsed = parseXmlDocument(simpleFmt.output, XML_TOOL_LIMITS);
  assert.equal(reparsed.ok, true);
  if (!reparsed.ok) return;
  assert.equal(reparsed.document.rootElement.name, "a");
  const childElements = reparsed.document.rootElement.children.filter(
    (c) => c.type === "element",
  );
  assert.equal(childElements.length, 1);
  assert.equal(childElements[0].name, "b");
  assert.equal(childElements[0].selfClosing, true);

  // 4-space indent whitelist
  const fmt4 = processXml("<a><b/></a>", { operation: "format", indent: 4 });
  assert.equal(fmt4.ok, true);
  if (fmt4.ok) {
    assert.equal(fmt4.output, "<a>\n    <b/>\n</a>");
  }

  // Candidate whitelist metadata check
  assert.equal(XML_CANDIDATE_WHITELIST.standard, "XML 1.0");
  assert.deepEqual(XML_CANDIDATE_WHITELIST.indentOptions, [2, 4]);
  assert.equal(XML_CANDIDATE_WHITELIST.defaultIndent, 2);
  assert.equal(XML_CANDIDATE_WHITELIST.lineEnding, "LF");
  assert.equal(XML_CANDIDATE_WHITELIST.freezeStatus, "candidate-unfrozen");

  // Rich XML document: XML decl, PI, comment, namespaces, attribute order & quotes, entity escapes, CDATA, self-closing
  const richXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<?xml-stylesheet type="text/xsl" href="style.xsl"?>',
    "<!-- top comment -->",
    "<ns:root xmlns:ns='https://example.invalid/ns' b=\"2\" a='1 &amp; &#x26;'>",
    "<!-- inner comment -->",
    "<empty/>",
    "<text>Tom &amp; Jerry &lt;3&gt;</text>",
    "<raw><![CDATA[  raw <tag> & text  ]]></raw>",
    "</ns:root>",
  ].join("");

  const richFmt = processXml(richXml, { operation: "format", indent: 2 });
  assert.equal(richFmt.ok, true);
  if (!richFmt.ok) return;
  assert.ok(richFmt.output.startsWith('<?xml version="1.0" encoding="UTF-8"?>\n'));
  assert.ok(richFmt.output.includes('<?xml-stylesheet type="text/xsl" href="style.xsl"?>'));
  assert.ok(richFmt.output.includes("<!-- top comment -->"));
  assert.ok(richFmt.output.includes("<ns:root xmlns:ns='https://example.invalid/ns' b=\"2\" a='1 &amp; &#x26;'>"));
  assert.ok(richFmt.output.includes("  <empty/>"));
  assert.ok(richFmt.output.includes("  <text>Tom &amp; Jerry &lt;3&gt;</text>"));
  assert.ok(richFmt.output.includes("  <raw><![CDATA[  raw <tag> & text  ]]></raw>"));

  // Minify removes only inter-element formatting whitespace in pure containers
  const minified = processXml(richFmt.output, { operation: "minify" });
  assert.equal(minified.ok, true);
  if (!minified.ok) return;
  assert.equal(minified.output, richXml);
  assert.ok((minified.outputBytes ?? 0) < minified.inputBytes);

  // Validate-only returns ok without generating output text
  const validated = processXml(richXml, { operation: "validate" });
  assert.equal(validated.ok, true);
  if (validated.ok) {
    assert.equal(validated.output, undefined);
    assert.equal(validated.stats.elementCount, 4);
    assert.equal(validated.stats.maxDepth, 2);
  }
});

test("UT-T-27-N: mixed content and xml:space='preserve' whitespace protection in both format and minify", () => {
  const mixedXml = "<doc><p>Hello <b>world</b> !</p><pre xml:space=\"preserve\">\n  keep  \n    indent\n</pre></doc>";

  const formatted = processXml(mixedXml, { operation: "format", indent: 2 });
  assert.equal(formatted.ok, true);
  if (!formatted.ok) return;
  assert.ok(formatted.output.includes("  <p>Hello <b>world</b> !</p>"));
  assert.ok(
    formatted.output.includes('  <pre xml:space="preserve">\n  keep  \n    indent\n</pre>'),
  );
  assert.equal(formatted.stats.mixedContentCount, 1);
  assert.equal(formatted.stats.xmlSpacePreserveCount, 1);

  const minified = processXml(formatted.output, { operation: "minify" });
  assert.equal(minified.ok, true);
  if (!minified.ok) return;
  assert.equal(minified.output, mixedXml);

  // Leaf text whitespace is also never trimmed
  const leafWs = "<root>\n  <label>  padded text  </label>\n</root>";
  const leafMin = processXml(leafWs, { operation: "minify" });
  assert.equal(leafMin.ok, true);
  if (leafMin.ok) {
    assert.equal(leafMin.output, "<root><label>  padded text  </label></root>");
  }
});

test("UT-T-27-S: hard blocks XXE, external DTD, parameter entities, Billion Laughs, and external XInclude without false positives in comments/CDATA", () => {
  const secret = "TOP_SECRET_CREDENTIAL_XYZ_999";

  // 1. Classic XXE external entity SYSTEM
  const xxeSystem = `<!DOCTYPE foo [<!ENTITY xxe SYSTEM "http://example.com/xxe?s=${secret}">]><root>&xxe;</root>`;
  const r1 = processXml(xxeSystem, { operation: "format" });
  assert.equal(r1.ok, false);
  if (!r1.ok) {
    assert.equal(r1.error.category, "security");
    assert.equal(r1.error.code, "XXE_EXTERNAL_ENTITY_BLOCKED");
    assert.equal(JSON.stringify(r1).includes(secret), false);
  }

  // 2. External DTD PUBLIC
  const extDtdPublic = '<!DOCTYPE root PUBLIC "-//Example//DTD//EN" "http://example.com/a.dtd"><root/>';
  const r2 = processXml(extDtdPublic, { operation: "validate" });
  assert.equal(r2.ok, false);
  if (!r2.ok) {
    assert.equal(r2.error.category, "security");
    assert.equal(r2.error.code, "XXE_EXTERNAL_DTD_BLOCKED");
  }

  // 3. External DTD SYSTEM
  const extDtdSystem = '<!DOCTYPE root SYSTEM "http://example.com/evil.dtd"><root/>';
  const r3 = processXml(extDtdSystem, { operation: "minify" });
  assert.equal(r3.ok, false);
  if (!r3.ok) {
    assert.equal(r3.error.category, "security");
    assert.equal(r3.error.code, "XXE_EXTERNAL_DTD_BLOCKED");
  }

  // 4. Parameter entity declaration / reference
  const paramEntity = '<!DOCTYPE root [<!ENTITY % pe SYSTEM "http://example.com/p.dtd">%pe;]><root/>';
  const r4 = processXml(paramEntity, { operation: "format" });
  assert.equal(r4.ok, false);
  if (!r4.ok) {
    assert.equal(r4.error.category, "security");
    assert.equal(r4.error.code, "XXE_PARAMETER_ENTITY_BLOCKED");
  }

  // 5. Billion Laughs (internal recursive entity expansion bomb)
  const billionLaughs = [
    "<!DOCTYPE lolz [",
    '  <!ENTITY lol "lol">',
    '  <!ENTITY lol2 "&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;">',
    '  <!ENTITY lol3 "&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;">',
    "]>",
    "<lolz>&lol3;</lolz>",
  ].join("\n");
  const r5 = processXml(billionLaughs, { operation: "format" });
  assert.equal(r5.ok, false);
  if (!r5.ok) {
    assert.equal(r5.error.category, "security");
    assert.equal(r5.error.code, "XXE_CUSTOM_ENTITY_BLOCKED");
  }

  // 6. External XInclude href
  const xinclude =
    '<root xmlns:xi="http://www.w3.org/2001/XInclude"><xi:include href="http://example.com/secret.xml"/></root>';
  const r6 = processXml(xinclude, { operation: "format" });
  assert.equal(r6.ok, false);
  if (!r6.ok) {
    assert.equal(r6.error.category, "security");
    assert.equal(r6.error.code, "XXE_EXTERNAL_XINCLUDE_BLOCKED");
  }

  // 7. Legitimate comments and CDATA containing literal `<!ENTITY SYSTEM` MUST NOT be false-flagged
  const safeWithLiterals = [
    "<doc>",
    '  <!-- Example doc: <!ENTITY xxe SYSTEM "http://example.com/xxe"> -->',
    '  <example><![CDATA[<!DOCTYPE foo [<!ENTITY xxe SYSTEM "http://example.com/xxe">]>]]></example>',
    "</doc>",
  ].join("\n");
  const rSafe = processXml(safeWithLiterals, { operation: "format", indent: 2 });
  assert.equal(rSafe.ok, true);
  if (rSafe.ok) {
    assert.ok(rSafe.output.includes('<!ENTITY xxe SYSTEM "http://example.com/xxe">'));
  }
});

test("UT-T-27-B & UT-T-27-E: empty, whitespace, BOM, CJK/CRLF line-column precision, unpaired surrogates, A-013 limits, and capability missing", () => {
  // Empty input
  const emptyRes = processXml("", { operation: "format" });
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) {
    assert.equal(emptyRes.error.category, "empty");
    assert.equal(emptyRes.error.code, "EMPTY_INPUT");
  }

  // Whitespace-only input
  const wsRes = processXml("   \r\n\t  ", { operation: "validate" });
  assert.equal(wsRes.ok, false);
  if (!wsRes.ok) {
    assert.equal(wsRes.error.category, "empty");
    assert.equal(wsRes.error.code, "MISSING_XML_CONTENT");
  }

  // Leading BOM (U+FEFF): accepted with notice, output excludes BOM, col 1 is BOM
  const bomRes = processXml("\uFEFF<a><b/></a>", { operation: "format", indent: 2 });
  assert.equal(bomRes.ok, true);
  if (bomRes.ok) {
    assert.equal(bomRes.bomIgnored, true);
    assert.notEqual(bomRes.output.charCodeAt(0), 0xfeff);
    assert.equal(bomRes.output, "<a>\n  <b/>\n</a>");
  }

  // Exact 1-based Unicode code-point position with CJK + emoji + CRLF
  const badCjkCrlf = "<根>\r\n  <项>中文🚀</错>\r\n</根>";
  const posErr = processXml(badCjkCrlf, { operation: "validate" });
  assert.equal(posErr.ok, false);
  if (!posErr.ok) {
    assert.equal(posErr.error.code, "MISMATCHED_CLOSING_TAG");
    // Line 2: "  <项>中文🚀</错>" -> 2 spaces + 3 (<项>) + 2 (中文) + 1 (🚀) = 8 cols before "</错>", so col 9
    assert.deepEqual(posErr.error.position, { line: 2, column: 9 });
  }

  // Duplicate attribute & multiple roots & unescaped ampersand
  const dupAttr = '<a x="1" x="2"/>';
  const rDup = processXml(dupAttr, { operation: "validate" });
  assert.equal(rDup.ok, false);
  if (!rDup.ok) assert.equal(rDup.error.code, "DUPLICATE_ATTRIBUTE");

  const multiRoot = "<a/><b/>";
  const rMulti = processXml(multiRoot, { operation: "validate" });
  assert.equal(rMulti.ok, false);
  if (!rMulti.ok) assert.equal(rMulti.error.code, "MULTIPLE_ROOT_ELEMENTS");

  const bareAmp = "<a>Tom & Jerry</a>";
  const rAmp = processXml(bareAmp, { operation: "validate" });
  assert.equal(rAmp.ok, false);
  if (!rAmp.ok) assert.equal(rAmp.error.code, "UNESCAPED_AMPERSAND");

  // Unpaired UTF-16 surrogate
  const badSurrogate = "<a>\uD800</a>";
  const rSurr = processXml(badSurrogate, { operation: "validate" });
  assert.equal(rSurr.ok, false);
  if (!rSurr.ok) {
    assert.equal(rSurr.error.code, "INVALID_RAW_SURROGATE");
    assert.deepEqual(rSurr.error.position, { line: 1, column: 4 });
  }

  // Illegal XML 1.0 control char (0x01)
  const badCtrl = "<a>\u0001</a>";
  const rCtrl = processXml(badCtrl, { operation: "validate" });
  assert.equal(rCtrl.ok, false);
  if (!rCtrl.ok) assert.equal(rCtrl.error.code, "INVALID_XML_CHAR");

  // A-013 byte size limit
  const overBytes = processXml("<root>1234567890</root>", {
    operation: "format",
    maxInputBytes: 10,
  });
  assert.equal(overBytes.ok, false);
  if (!overBytes.ok) {
    assert.equal(overBytes.error.category, "limit");
    assert.equal(overBytes.error.code, "INPUT_TOO_LARGE");
    assert.equal(overBytes.error.maxBytes, 10);
  }

  // A-013 max depth limit
  const deepXml = "<a>".repeat(12) + "</a>".repeat(12);
  const overDepth = processXml(deepXml, { operation: "validate", maxDepth: 8 });
  assert.equal(overDepth.ok, false);
  if (!overDepth.ok) {
    assert.equal(overDepth.error.category, "limit");
    assert.equal(overDepth.error.code, "MAX_DEPTH_EXCEEDED");
    assert.equal(overDepth.error.maxDepth, 8);
  }

  // IT-T-27-C: simulated missing browser capability -> stops cleanly, no fake output
  const noCap = processXml("<a><b/></a>", {
    operation: "format",
    capabilities: { textEncoder: false },
  });
  assert.equal(noCap.ok, false);
  if (!noCap.ok) {
    assert.equal(noCap.error.category, "capability");
    assert.equal(noCap.error.code, "CAPABILITY_UNAVAILABLE");
  }
});

test("UT-T-27-E: XmlTaskController discards stale tasks on superseding submit or invalidate", () => {
  const queue = [];
  const controller = new XmlTaskController((fn) => {
    let cancelled = false;
    queue.push(() => {
      if (!cancelled) fn();
    });
    return () => {
      cancelled = true;
    };
  }, false);

  const completed = [];
  controller.submit("<a><b/></a>", { operation: "format", indent: 2 }, {
    onComplete: (id, res) => completed.push({ id, res }),
  });
  controller.submit("<x><y/></x>", { operation: "format", indent: 4 }, {
    onComplete: (id, res) => completed.push({ id, res }),
  });

  for (const run of queue) run();
  assert.equal(completed.length, 1);
  assert.equal(completed[0].res.ok, true);
  if (completed[0].res.ok) {
    assert.equal(completed[0].res.output, "<x>\n    <y/>\n</x>");
  }

  // Invalidate discards queued task
  controller.submit("<z/>", { operation: "minify" }, {
    onComplete: (id, res) => completed.push({ id, res }),
  });
  controller.invalidate();
  for (const run of queue) run();
  assert.equal(completed.length, 1);
});

test("UT-T-27-S: static privacy, zero-persistence, zero-network, and zero-DOMParser audit of T-27 source files", () => {
  const files = [
    "src/utils/xmlTool/types.ts",
    "src/utils/xmlTool/capabilities.ts",
    "src/utils/xmlTool/parser.ts",
    "src/utils/xmlTool/serializer.ts",
    "src/utils/xmlTool/index.ts",
    "src/utils/xmlTool/xmlWorker.ts",
    "src/features/xml-formatter/taskController.ts",
    "src/features/xml-formatter/XmlFormatterPage.tsx",
    "src/features/xml-formatter/i18n.ts",
    "src/features/xml-formatter/sample.ts",
  ];

  const forbidden = [
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bconsole\.log\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\beval\s*\(/,
    /\bnew\s+Function\b/,
    /\bnew\s+DOMParser\b/,
  ];

  for (const file of files) {
    const content = readFileSync(file, "utf8");
    for (const pattern of forbidden) {
      assert.equal(
        pattern.test(content),
        false,
        `Forbidden pattern ${pattern} found in ${file}`,
      );
    }
  }
});
