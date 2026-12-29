import assert from "node:assert/strict";
import test from "node:test";
import {
  decodeHtmlEntities,
  normalizeDate,
  normalizeUrl,
  parseDesignSystemsHtml,
  parseTagList,
} from "../scripts/parse-design-systems.mjs";
import {
  computeFacetCounts,
  DEFAULT_DESIGN_SYSTEM_FILTERS,
  filterDesignSystems,
  formatDesignSystemMarkdown,
} from "../src/utils/designSystems/filterCatalog.ts";

test("parseDesignSystemsHtml handles edge cases cleanly", () => {
  const sampleHtml = `
    <ul id="design-systems">
      <li
        data-name="Pajamas &amp; Co"
        data-tech="false"
        data-features="Open source, Unmaintained"
        data-platforms="GitHub"
        data-component-count="42"
        data-date="Fri Feb 16 2024 12:00:00 GMT+0000 (Coordinated Universal Time)"
      >
        <img src="/_astro/broken-thumb.webp" alt="" />
        <h2><a href="https://design.gitlab.com/?a=1&amp;b=2" class="primary-link">Pajamas &amp; Co</a
        ></h2>
        <a href="http://figma.com/@gitlab"><svg data-icon="figma"></svg></a>
        <a href="https://gitlab.com/gitlab-org/pajamas"><svg data-icon="gitlab"></svg></a>
        <a href="https://gitlab-org.gitlab.io/gitlab-ui/"><svg data-icon="storybook"></svg></a>
        <p>   </p>
      </li>
      <li
        data-name="Alpha System"
        data-tech="React, Web Components"
        data-features="Open source, Accessibility"
        data-platforms="GitHub"
        data-component-count="15"
        data-date="2026-05-01"
      >
        <h2><a href="https://alpha.example.com/" class="primary-link">Alpha System</a></h2>
        <a href="https://github.com/alpha/ds"><svg data-icon="github"></svg></a>
        <p>Alpha Org</p>
      </li>
    </ul>
  `;

  const items = parseDesignSystemsHtml(sampleHtml);
  assert.equal(items.length, 2);

  const [pajamas, alpha] = items;
  assert.equal(pajamas.name, "Pajamas & Co");
  assert.equal(pajamas.id, "pajamas-and-co");
  assert.equal(pajamas.organization, undefined);
  assert.deepEqual(pajamas.tech, []);
  assert.equal(pajamas.links.website, "https://design.gitlab.com/?a=1&b=2");
  assert.equal(pajamas.links.figma, "https://figma.com/@gitlab");
  assert.equal(pajamas.links.gitlab, "https://gitlab.com/gitlab-org/pajamas");
  assert.equal(pajamas.links.github, undefined);
  assert.deepEqual(pajamas.platforms, ["gitlab", "figma", "storybook"]);
  assert.equal(pajamas.componentCount, 42);
  assert.equal(pajamas.updatedAt, "2024-02-16");
  assert.equal("image" in pajamas, false);

  assert.equal(alpha.organization, "Alpha Org");
  assert.deepEqual(alpha.platforms, ["github"]);
  assert.deepEqual(alpha.tech, ["React", "Web Components"]);
});

test("parser helpers decode entities, clean false tags, and normalize dates/urls", () => {
  assert.equal(decodeHtmlEntities("A &amp; B &lt;C&gt;"), "A & B <C>");
  assert.deepEqual(parseTagList("false"), []);
  assert.deepEqual(parseTagList("React, false, React, Vue"), ["React", "Vue"]);
  assert.equal(normalizeUrl("http://figma.com/@shopify"), "https://figma.com/@shopify");
  assert.equal(normalizeDate("invalid-date"), "");
  assert.equal(normalizeDate("2026-12-21T00:00:00Z"), "2026-12-21");
});

test("filterDesignSystems applies strict AND intersection, hideUnmaintained, and sorting", () => {
  const catalog = [
    {
      id: "a",
      name: "Zeta",
      organization: "Org A",
      links: { website: "https://zeta.example.com", github: "https://github.com/a/z" },
      platforms: ["github"],
      tech: ["React", "Vue"],
      features: ["Open source", "Unmaintained"],
      componentCount: 50,
      updatedAt: "2023-01-01",
    },
    {
      id: "b",
      name: "Beta",
      organization: "Org B",
      links: {
        website: "https://beta.example.com",
        github: "https://github.com/b/b",
        figma: "https://figma.com/@b",
      },
      platforms: ["github", "figma"],
      tech: ["React", "Tailwind CSS"],
      features: ["Open source", "Accessibility"],
      componentCount: 30,
      updatedAt: "2026-06-01",
    },
  ];

  // Default sort: component-count desc
  assert.deepEqual(
    filterDesignSystems(catalog, DEFAULT_DESIGN_SYSTEM_FILTERS).map((x) => x.id),
    ["a", "b"],
  );

  // Date desc
  assert.deepEqual(
    filterDesignSystems(catalog, {
      ...DEFAULT_DESIGN_SYSTEM_FILTERS,
      sortBy: "date",
    }).map((x) => x.id),
    ["b", "a"],
  );

  // Name asc
  assert.deepEqual(
    filterDesignSystems(catalog, {
      ...DEFAULT_DESIGN_SYSTEM_FILTERS,
      sortBy: "name",
    }).map((x) => x.id),
    ["b", "a"],
  );

  // hideUnmaintained
  assert.deepEqual(
    filterDesignSystems(catalog, {
      ...DEFAULT_DESIGN_SYSTEM_FILTERS,
      hideUnmaintained: true,
    }).map((x) => x.id),
    ["b"],
  );

  // Cross-dimension AND + query
  assert.deepEqual(
    filterDesignSystems(catalog, {
      ...DEFAULT_DESIGN_SYSTEM_FILTERS,
      query: "org b",
      platforms: ["github", "figma"],
      tech: ["React"],
      features: ["Accessibility"],
    }).map((x) => x.id),
    ["b"],
  );

  // Facets
  const facets = computeFacetCounts(catalog);
  assert.equal(facets.platforms.find((p) => p.value === "github")?.count, 2);
  assert.equal(facets.tech.find((t) => t.value === "React")?.count, 2);

  // Markdown reference
  const md = formatDesignSystemMarkdown(catalog[1]);
  assert.match(md, /\*\*Beta\*\* \(Org B\)/);
  assert.match(md, /\[Figma\]\(https:\/\/figma\.com\/@b\)/);
});
