import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { categories } from "../src/features/image-prompts/data/categories.ts";
import {
  validatePrompt,
  parseLibrary,
  extractVariables,
  renderTemplate,
  filterPrompts,
  emptyQuery,
} from "../src/features/image-prompts/domain.ts";
const path = new URL(
  "../src/features/image-prompts/data/prompts/",
  import.meta.url,
);
const seeds = readdirSync(path).flatMap((file) =>
  JSON.parse(readFileSync(new URL(file, path), "utf8")),
);
const sample = seeds.find((p) => p.task === "generation");

test("all eight tasks contain useful, valid bilingual seeds and unique IDs", () => {
  assert.equal(seeds.length, 41);
  assert.equal(new Set(seeds.map((p) => p.id)).size, seeds.length);
  for (const c of categories) assert.ok(seeds.some((p) => p.task === c.id));
  for (const p of seeds) {
    assert.deepEqual(validatePrompt(p), p);
    assert.ok(p.titleZh && p.descriptionZh && p.notesZh);
    assert.ok(p.prompt.length > 130);
    assert.equal(p.isTemplate, extractVariables(p.prompt).length > 0);
  }
  assert.ok(seeds.some((p) => p.inputTypes.includes("text")));
  assert.ok(
    seeds.some(
      (p) => p.outputTypes.includes("structured-data") && p.exampleOutput,
    ),
  );
});
test("template variables deduplicate, retain requirements/defaults, preserve unfilled tokens and literal replacement text", () => {
  const source = "{{ subject }} + {{subject}} / {{style}} / {{bad.expression}}";
  const defs = [
    { key: "subject", label: "Subject", defaultValue: "bird", required: false },
  ];
  assert.deepEqual(extractVariables(source, defs), [
    defs[0],
    { key: "style", label: "style", required: true },
  ]);
  assert.equal(
    renderTemplate(source, { subject: "$& <svg> ${value}" }),
    "$& <svg> ${value} + $& <svg> ${value} / {{style}} / {{bad.expression}}",
  );
  assert.equal(
    source,
    "{{ subject }} + {{subject}} / {{style}} / {{bad.expression}}",
  );
});
test("previewImage migration preserves media without mutating source", () => {
  const legacy = { ...sample, previewImage: "https://example.com/sample.png" };
  const result = parseLibrary({ version: 1, prompts: [legacy] });
  assert.equal(result.version, 2);
  assert.deepEqual(result.prompts[0].media, [
    { id: sample.id + "-legacy", role: "example", src: legacy.previewImage },
  ]);
  assert.ok(legacy.previewImage);
  assert.equal(result.prompts[0].previewImage, undefined);
});
test("versioned backups round-trip optional text, media, parameters, variables and tombstones", () => {
  const p = {
    ...sample,
    media: [
      {
        id: "a",
        src: "data:image/png;base64,AAAA",
        role: "reference",
        caption: "参考",
      },
    ],
    negativePrompt: "No artifacts",
    parameters: { aspectRatio: "4:3", custom: { quality: 2, alpha: true } },
    exampleOutput: "<svg/>",
    variables: [
      {
        key: "subject",
        label: "Subject",
        defaultValue: "a cup",
        required: true,
      },
    ],
  };
  const data = {
    version: 2,
    seedVersion: 1,
    prompts: [p],
    deletedIds: ["deleted"],
  };
  assert.deepEqual(parseLibrary(JSON.parse(JSON.stringify(data))), data);
});
test("rejects invalid and future backups atomically", () => {
  for (const data of [
    { version: 3, prompts: [] },
    { version: 2, prompts: [sample, sample] },
    { version: 2, prompts: [sample, { ...sample, id: "bad", task: "photo" }] },
    { version: 2, prompts: [], deletedIds: [null] },
  ])
    assert.throws(() => parseLibrary(data));
});
test("external data validation rejects malformed nested values and executable media", () => {
  for (const patch of [
    { categoryId: "unknown" },
    { inputTypes: [] },
    { outputTypes: ["video"] },
    { createdAt: "invalid" },
    { variables: [{ key: "x", label: "X", defaultValue: 42 }] },
    { parameters: { width: "100" } },
    { media: [{ id: "x", role: "example", src: "javascript:alert(1)" }] },
    { sourceUrl: "javascript:alert(1)" },
    { notes: 42 },
  ])
    assert.throws(() => validatePrompt({ ...sample, ...patch }));
});
test("global search includes full prompt, bilingual metadata and non-image outputs", () => {
  assert.ok(
    filterPrompts(seeds, { ...emptyQuery(), search: "结构化图像描述" }).length,
  );
  assert.ok(
    filterPrompts(seeds, { ...emptyQuery(), search: "without markdown" }).some(
      (p) => p.exampleOutput,
    ),
  );
  assert.ok(
    filterPrompts(seeds, { ...emptyQuery(), outputTypes: "text" }).every((p) =>
      p.outputTypes.includes("text"),
    ),
  );
});
test("navigation, subcategory, templates and advanced facets share one predicate", () => {
  const q = {
    ...emptyQuery(),
    task: "templates",
    useCases: "General Purpose",
    inputTypes: "text",
    hasVariables: "yes",
    hasExample: "no",
  };
  const results = filterPrompts(seeds, q);
  assert.ok(results.length);
  assert.ok(
    results.every(
      (p) =>
        p.isTemplate &&
        p.useCases.includes("General Purpose") &&
        p.inputTypes.includes("text") &&
        !p.media?.length &&
        !p.exampleOutput,
    ),
  );
  const sub = seeds.find((p) => p.task === "understanding");
  assert.ok(
    filterPrompts(seeds, {
      ...emptyQuery(),
      task: sub.task,
      categoryId: sub.categoryId,
    }).every((p) => p.categoryId === sub.categoryId),
  );
  assert.equal(
    filterPrompts(seeds, { ...emptyQuery(), search: "no-such-prompt-xyz" })
      .length,
    0,
  );
});
test("feature has no dependency on Resource repository or favorites", () => {
  for (const f of ["index.tsx", "storage.ts", "domain.ts"]) {
    const source = readFileSync(
      new URL("../src/features/image-prompts/" + f, import.meta.url),
      "utf8",
    );
    assert.doesNotMatch(
      source,
      /from ['"].*(?:resource\/repository|usePreference)/,
    );
    assert.doesNotMatch(source, /favorites|useFavorite/);
  }
});

test("source URLs are optional, trimmed and preserved through legacy/current snapshots", () => {
  const original = {
    ...sample,
    sourceUrl: "  https://example.com/prompts?q=%E5%9B%BE#section  ",
  };
  const validated = validatePrompt(original);
  assert.equal(validated.sourceUrl, original.sourceUrl.trim());
  assert.ok(original.sourceUrl.startsWith("  "));
  for (const version of [1, 2]) {
    const parsed = parseLibrary({ version, prompts: [original] });
    assert.equal(
      parseLibrary(JSON.parse(JSON.stringify(parsed))).prompts[0].sourceUrl,
      validated.sourceUrl,
    );
    assert.ok(
      !Object.hasOwn(
        parseLibrary({ version, prompts: [sample] }).prompts[0],
        "sourceUrl",
      ),
    );
  }
  for (const sourceUrl of ["", "  ", undefined])
    assert.ok(
      !Object.hasOwn(validatePrompt({ ...sample, sourceUrl }), "sourceUrl") ||
        sourceUrl === undefined,
    );
});
test("source validation rejects unsafe protocols and malformed HTTP addresses at import boundaries", async () => {
  const { isValidSourceUrl } =
    await import("../src/features/image-prompts/utils/sourceUrl.ts");
  for (const value of [
    "https://github.com/example/prompts",
    "http://example.com:8080/path?x=1&y=2#part",
    "https://example.com/" + "long/".repeat(100),
    "HTTPS://example.com/path",
    "https://example.com/中文",
  ]) {
    assert.equal(isValidSourceUrl(value), true, value);
    assert.equal(
      validatePrompt({ ...sample, sourceUrl: value }).sourceUrl,
      value,
    );
  }
  for (const value of [
    "javascript:alert(1)",
    "data:text/html,test",
    "file:///tmp/a",
    "ftp://example.com",
    "//example.com",
    "example.com",
    "https://",
    "https://?query",
    "https:///example.com",
    "http:example.com",
    "https://bad host/path",
    "https://example.com/line\nbreak",
    "https://user:pass@example.com",
    "https://example.com:bad/path",
  ]) {
    assert.equal(isValidSourceUrl(value), false, value);
    assert.throws(
      () =>
        parseLibrary({
          version: 2,
          prompts: [{ ...sample, sourceUrl: value }],
        }),
      /Invalid source/,
    );
  }
  for (const value of [null, 42, {}, []])
    assert.equal(isValidSourceUrl(value), false);
});
