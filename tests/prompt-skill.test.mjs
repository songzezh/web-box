import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { categories } from "../src/features/prompt-skill/data/categories.ts";
import {
  validateResource,
  parseResourceLibrary,
  extractVariables,
  renderTemplate,
  filterResources,
  emptyQuery,
} from "../src/features/prompt-skill/domain.ts";
const path = new URL(
  "../src/features/prompt-skill/data/prompts/",
  import.meta.url,
);
const seeds = readdirSync(path).flatMap((file) =>
  JSON.parse(readFileSync(new URL(file, path), "utf8")),
);
const sample = seeds.find((p) => p.task === "generation");

test("all seven tasks contain useful, valid bilingual seeds and unique IDs", () => {
  assert.equal(categories.length, 7);
  assert.ok(!categories.some((c) => c.id === "visual-design"));
  assert.equal(seeds.length, 36);
  assert.equal(new Set(seeds.map((p) => p.id)).size, seeds.length);
  for (const c of categories) assert.ok(seeds.some((p) => p.task === c.id));
  for (const p of seeds) {
    assert.deepEqual(validateResource(p), {...p, domain: "design"});
    assert.ok(p.titleZh && p.descriptionZh && p.notesZh);
    assert.ok(p.prompt.length > 130);
    assert.equal(p.isTemplate, extractVariables(p.prompt).length > 0);
  }
  assert.throws(() =>
    validateResource({
      ...sample,
      task: "visual-design",
      categoryId: "visual-design/poster-design",
    }),
  );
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
  const result = parseResourceLibrary({ version: 1, prompts: [legacy] });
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
  assert.deepEqual(
    parseResourceLibrary(JSON.parse(JSON.stringify(data))),
    {...data, prompts: [{...p, domain: "design"}]},
  );
});
test("rejects invalid and future backups atomically", () => {
  for (const data of [
    { version: 3, prompts: [] },
    { version: 2, prompts: [sample, sample] },
    { version: 2, prompts: [sample, { ...sample, id: "bad", task: "photo" }] },
    { version: 2, prompts: [], deletedIds: [null] },
  ])
    assert.throws(() => parseResourceLibrary(data));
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
    assert.throws(() => validateResource({ ...sample, ...patch }));
});
test("global search includes full prompt, bilingual metadata and non-image outputs", () => {
  assert.ok(
    filterResources(seeds, { ...emptyQuery(), search: "结构化图像描述" })
      .length,
  );
  assert.ok(
    filterResources(seeds, {
      ...emptyQuery(),
      search: "without markdown",
    }).some((p) => p.exampleOutput),
  );
  assert.ok(
    filterResources(seeds, { ...emptyQuery(), outputTypes: "text" }).every(
      (p) => p.outputTypes.includes("text"),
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
  const results = filterResources(seeds, q);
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
    filterResources(seeds, {
      ...emptyQuery(),
      task: sub.task,
      categoryId: sub.categoryId,
    }).every((p) => p.categoryId === sub.categoryId),
  );
  assert.equal(
    filterResources(seeds, { ...emptyQuery(), search: "no-such-prompt-xyz" })
      .length,
    0,
  );
});
test("feature has no dependency on Resource repository or favorites", () => {
  for (const f of ["index.tsx", "storage.ts", "domain.ts"]) {
    const source = readFileSync(
      new URL("../src/features/prompt-skill/" + f, import.meta.url),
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
  const validated = validateResource(original);
  assert.equal(validated.sourceUrl, original.sourceUrl.trim());
  assert.ok(original.sourceUrl.startsWith("  "));
  for (const version of [1, 2]) {
    const parsed = parseResourceLibrary({ version, prompts: [original] });
    assert.equal(
      parseResourceLibrary(JSON.parse(JSON.stringify(parsed))).prompts[0]
        .sourceUrl,
      validated.sourceUrl,
    );
    assert.ok(
      !Object.hasOwn(
        parseResourceLibrary({ version, prompts: [sample] }).prompts[0],
        "sourceUrl",
      ),
    );
  }
  for (const sourceUrl of ["", "  ", undefined])
    assert.ok(
      !Object.hasOwn(validateResource({ ...sample, sourceUrl }), "sourceUrl") ||
        sourceUrl === undefined,
    );
});
test("source validation rejects unsafe protocols and malformed HTTP addresses at import boundaries", async () => {
  const { isValidSourceUrl } =
    await import("../src/features/prompt-skill/utils/sourceUrl.ts");
  for (const value of [
    "https://github.com/example/prompts",
    "http://example.com:8080/path?x=1&y=2#part",
    "https://example.com/" + "long/".repeat(100),
    "HTTPS://example.com/path",
    "https://example.com/中文",
  ]) {
    assert.equal(isValidSourceUrl(value), true, value);
    assert.equal(
      validateResource({ ...sample, sourceUrl: value }).sourceUrl,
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
        parseResourceLibrary({
          version: 2,
          prompts: [{ ...sample, sourceUrl: value }],
        }),
      /Invalid source/,
    );
  }
  for (const value of [null, 42, {}, []])
    assert.equal(isValidSourceUrl(value), false);
});

const skill = JSON.parse(readFileSync(new URL("../src/features/prompt-skill/data/skills/assessment.json", import.meta.url), "utf8"))[0];

test("legacy resources gain a prompt discriminator idempotently without changing business data", () => {
  const { type, ...legacy } = sample;
  assert.equal(type, "prompt");
  const original = structuredClone(legacy);
  for (const snapshot of [[legacy], {version: 1, prompts: [legacy]}, {version: 2, prompts: [legacy]}]) {
    const migrated = parseResourceLibrary(snapshot);
    assert.deepEqual(migrated.prompts[0], {...legacy, type: "prompt", domain: "design"});
    assert.deepEqual(parseResourceLibrary(migrated), migrated);
    assert.equal(migrated.prompts.length, 1);
  }
  assert.deepEqual(legacy, original);
});

test("mixed resources combine type, full text, category and tags filters", () => {
  const all = [...seeds, skill];
  assert.equal(filterResources(all, emptyQuery()).length, 37);
  assert.deepEqual(filterResources(all, {...emptyQuery(), resourceType: "skill", search: "sharpness", task: skill.task, categoryId: skill.categoryId, tags: "quality"}), [skill]);
  assert.equal(filterResources(all, {...emptyQuery(), resourceType: "prompt"}).length, 36);
  assert.equal(filterResources(all, {...emptyQuery(), resourceType: "skill", task: "generation"}).length, 0);
});

test("skill backups preserve exact Markdown and validate optional semantic fields and links", () => {
  const content = '---\r\nname: test\r\n---\r\n\r\n# 质量\r\n```sh\r\necho "$HOME"\r\n```\r\n';
  const p = {...skill, content, platforms: ["Agent"], dependencies: ["ImageMagick"], version: "1.0", references: [{name: "Docs", url: "https://example.com/docs"}], sourceUrl: "https://example.com/skill"};
  const parsed = parseResourceLibrary({version: 2, prompts: [sample, p]});
  assert.deepEqual(parseResourceLibrary(JSON.parse(JSON.stringify(parsed))), parsed);
  assert.equal(parsed.prompts[1].content, content);
  assert.equal(Object.hasOwn(parsed.prompts[1], "prompt"), false);
  for (const patch of [{content: ""}, {content: 42}, {skillName: []}, {version: 1}, {platforms: [1]}, {dependencies: "shell"}, {references: [{name: "bad", url: "javascript:alert(1)"}]}, {sourceUrl: "file:///a"}, {type: "executable"}])
    assert.throws(() => validateResource({...p, ...patch}));
});


test("development validates domain/type combinations and rejects migrated Design type", async () => {
  const { categoriesFor } = await import("../src/features/prompt-skill/config.ts");
  const { importMarkdown } = await import("../src/features/prompt-skill/markdownFile.ts");
  const content = "---\r\nname: code-review\r\n---\r\n# Code Review\r\n```ts\r\nexport const ok = true;\r\n```\r\n";
  const imported = await importMarkdown({ name: "review.markdown", size: 100, text: async () => content });
  const devSkill = {
    ...skill,
    ...imported,
    domain: "development",
    type: "skill",
    task: "preparation",
    categoryId: categoriesFor("development", "skill")[0].children[0].id,
  };
  assert.equal(validateResource(devSkill, "development").content, content);
  assert.equal(
    parseResourceLibrary({ version: 2, prompts: [devSkill] }, "development").prompts[0].fileName,
    "review.markdown",
  );
  assert.equal(
    validateResource({ ...sample, domain: "image-design" }, "design").domain,
    "design",
  );
  assert.throws(() => validateResource({ ...sample, domain: "image-design" }, "development"));
  assert.throws(() => validateResource(devSkill, "design"));
  assert.throws(() => validateResource({ ...devSkill, type: "design" }, "development"));
  assert.throws(() => validateResource({ ...devSkill, sourceUrl: "javascript:alert(1)" }));
  await assert.rejects(importMarkdown({ name: "bad.txt", size: 10, text: async () => content }));
  await assert.rejects(importMarkdown({ name: "large.md", size: 3000000, text: async () => content }));
  await assert.rejects(importMarkdown({ name: "empty.md", size: 0, text: async () => "" }));
});

test("development built-in frontend visual and motion skills are valid, unique, bilingual and searchable", () => {
  const devSkillsDir = new URL(
    "../src/features/prompt-skill/data/development/skills/",
    import.meta.url,
  );
  const devSkills = readdirSync(devSkillsDir).flatMap((file) =>
    JSON.parse(readFileSync(new URL(file, devSkillsDir), "utf8")),
  );
  const expectedIds = [
    "unslop",
    "impeccable",
    "dimensional-drawing",
    "shadcn-ui",
    "canvas-ui",
    "liquid-glass",
    "looseleaf",
    "gsap",
    "tegaki",
    "hairline",
    "ascii-rest",
    "css-doodle",
    "spectral-js",
    "glsl-studies",
    "map-to-poster",
    "three-js",
    "pixelcore",
    "anatomy",
    "cloud-lab",
  ];
  assert.equal(devSkills.length, 19);
  assert.deepEqual(
    devSkills.map((item) => item.id),
    expectedIds,
  );
  assert.equal(new Set(devSkills.map((item) => item.id)).size, devSkills.length);
  const designIds = new Set([...seeds, skill].map((item) => item.id));
  for (const item of devSkills) {
    assert.equal(designIds.has(item.id), false);
    assert.deepEqual(validateResource(item, "development"), item);
    assert.equal(item.domain, "development");
    assert.equal(item.type, "skill");
    assert.equal(item.categoryId, "development/frontend-development");
    assert.ok(item.title && item.titleZh);
    assert.ok(item.description && item.descriptionZh);
    assert.ok(item.tags.length >= 2);
    assert.match(item.sourceUrl, /^https:\/\/github\.com\/[^/]+\/[^/]+$/);
    assert.ok(item.content.startsWith(`---\nname: ${item.skillName}\n`));
  }
  assert.equal(
    filterResources(devSkills, { ...emptyQuery(), search: "液态" }).map(
      (item) => item.id,
    )[0],
    "liquid-glass",
  );
  assert.equal(
    filterResources(devSkills, { ...emptyQuery(), search: "Raymarching" }).map(
      (item) => item.id,
    )[0],
    "cloud-lab",
  );
  assert.equal(
    filterResources(devSkills, { ...emptyQuery(), tags: "着色器" }).map(
      (item) => item.id,
    )[0],
    "glsl-studies",
  );
  assert.equal(
    filterResources(devSkills, {
      ...emptyQuery(),
      resourceType: "skill",
      task: "preparation",
      categoryId: "development/frontend-development",
    }).length,
    19,
  );
});
