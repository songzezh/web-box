import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "vite";
import { readFileSync } from "node:fs";

test("taxonomy preserves every ID and metadata, counts real memberships, and is idempotent", async () => {
  const server = await createServer({
    server: { middlewareMode: true, hmr: false, ws: false },
  });
  try {
    const { applyTaxonomyRevision } = await server.ssrLoadModule(
      "/src/features/resource/taxonomy.ts",
    );
    const { createLibrary, validateLibrary } = await server.ssrLoadModule(
      "/src/features/resource/repository.ts",
    );
    const { addSoftwarePatterns } = await server.ssrLoadModule(
      "/src/features/resource/softwarePatterns.ts",
    );
    const { addDesignSystems } = await server.ssrLoadModule(
      "/src/features/resource/designSystems.ts",
    );
    const { countResourceMemberships, filterResources } =
      await server.ssrLoadModule("/src/features/resource/domain.ts");
    const before = createLibrary();
    addSoftwarePatterns(before);
    addDesignSystems(before);
    const after = structuredClone(before);
    applyTaxonomyRevision(after);
    validateLibrary(after);
    const review = JSON.parse(
      readFileSync("src/features/resource/data/taxonomy-review.json", "utf8"),
    );
    const removedIds = new Set([
      ...(review.removals ?? []).map((r) => r.id),
      ...(review.merges ?? []).map((m) => m.fromId),
    ]);
    assert.equal(after.resources.length, 635);
    assert.equal(
      after.resources.some((r) => r.id === "url:https%3A%2F%2Fwww.mozilla.org%2F"),
      false,
    );
    // Zero duplicate titles remain after semantic duplicate merges.
    assert.equal(
      new Set(after.resources.map((r) => r.title)).size,
      after.resources.length,
    );
    const mdn = after.resources.find((r) => r.id === "mdn");
    assert.equal(mdn.url, "https://developer.mozilla.org/en-US/");
    assert.equal(
      mdn.description,
      "Reference and guides for HTML, CSS, JavaScript, and Web APIs.",
    );
    assert.deepEqual(
      after.categoryRelations
        .filter((x) => x.resourceId === "mdn")
        .map((x) => x.categoryId)
        .sort(),
      ["ext-learning", "taxonomy:software-engineering:web-platform"],
    );
    assert.equal(
      after.sources.filter((s) => s.resourceId === "mdn").length,
      2,
    );
    const todoist = after.resources.find(
      (r) => r.id === "url:https%3A%2F%2Ftodoist.com%2F",
    );
    assert.equal(
      after.categoryRelations.filter((x) => x.resourceId === todoist.id).length,
      2,
    );
    assert.equal(
      after.sources.filter((s) => s.resourceId === todoist.id).length,
      2,
    );
    const gmaps = after.resources.find(
      (r) => r.id === "url:https%3A%2F%2Fwww.google.com%2Fmaps",
    );
    assert.equal(
      after.categoryRelations.filter((x) => x.resourceId === gmaps.id).length,
      3,
    );
    assert.equal(
      after.sources.filter((s) => s.resourceId === gmaps.id).length,
      3,
    );
    const mergedTargetIds = new Set((review.merges ?? []).map((m) => m.intoId));
    assert.deepEqual(
      after.resources
        .filter((r) => !mergedTargetIds.has(r.id))
        .map((r) => ({ ...r, type: undefined, accessModes: undefined })),
      before.resources
        .filter((r) => !removedIds.has(r.id) && !mergedTargetIds.has(r.id))
        .map((r) => ({ ...r, type: undefined, accessModes: undefined })),
    );
    // Every remaining reviewed seed resource must be applied cleanly (including URL-less bundled fonts).
    for (const entry of review.resources) {
      if (removedIds.has(entry.id)) continue;
      const migrated = after.resources.find((r) => r.id === entry.id);
      assert.ok(migrated, `missing ${entry.id}`);
      assert.equal(migrated.type, entry.type, `type mismatch for ${entry.id}`);
      if (entry.accessModes)
        assert.deepEqual(migrated.accessModes, entry.accessModes);
    }
    const fontLight = after.resources.find(
      (r) => r.id === "font:ibm-plex-light",
    );
    assert.equal(fontLight.type, "asset");
    assert.equal(fontLight.font?.family, "IBM Plex Sans");
    const jmeter = after.resources.find(
      (r) => r.url === "https://jmeter.apache.org/",
    );
    assert.equal(jmeter.type, "desktop-app");
    assert.deepEqual(jmeter.accessModes, ["installation", "command-line"]);
    for (const key of ["tags", "tagRelations", "spaces", "collections", "collectionRelations"])
      assert.deepEqual(after[key], before[key]);
    // Only the removed Pocket/Mozilla source is dropped; all merged sources stay attached.
    assert.equal(after.sources.length, before.sources.length - 1);
    const counts = countResourceMemberships(after);
    for (const c of after.categories) {
      assert.equal(
        counts.categories.get(c.id),
        filterResources(after, { category: c.id }).length,
      );
      if (c.id.startsWith("taxonomy:"))
        assert.ok(counts.categories.get(c.id) > 0);
    }
    for (const r of after.resources)
      assert.ok(after.categoryRelations.some((x) => x.resourceId === r.id));
    const snapshot = structuredClone(after);
    applyTaxonomyRevision(after);
    assert.deepEqual(after, snapshot);

    // Invalid accessModes must fail repository validation.
    for (const badModes of [[], ["invalid-mode"], ["browser", "browser"]]) {
      const invalid = structuredClone(after);
      invalid.resources[0].accessModes = badModes;
      assert.throws(() => validateLibrary(invalid), /Invalid access modes/);
    }

    const edited = structuredClone(before);
    const candidates = review.resources.filter((r) => r.moves.length);
    const [changed, moved, deleted, typed] = candidates;
    edited.resources.find((r) => r.id === changed.id).description =
      "User notes";
    edited.resources.find((r) => r.id === typed.id).type = "other";
    edited.categoryRelations = edited.categoryRelations.filter(
      (r) => r.resourceId !== moved.id,
    );
    edited.resources = edited.resources.filter((r) => r.id !== deleted.id);
    edited.categoryRelations = edited.categoryRelations.filter(
      (r) => r.resourceId !== deleted.id,
    );
    edited.sources = edited.sources.filter((r) => r.resourceId !== deleted.id);
    edited.tagRelations = edited.tagRelations.filter(
      (r) => r.resourceId !== deleted.id,
    );
    const modified = structuredClone(edited);
    applyTaxonomyRevision(edited);
    validateLibrary(edited);
    assert.deepEqual(
      edited.resources.find((r) => r.id === changed.id),
      modified.resources.find((r) => r.id === changed.id),
    );
    assert.equal(edited.resources.find((r) => r.id === typed.id).type, "other");
    assert.equal(
      edited.resources.some((r) => r.id === deleted.id),
      false,
    );
    assert.equal(
      edited.categoryRelations.some((r) => r.resourceId === moved.id),
      false,
    );
    const deletedParent = structuredClone(before);
    const parent = review.parents[0].id;
    deletedParent.categories.find((c) => c.id === parent).name.en =
      "My renamed category";
    applyTaxonomyRevision(deletedParent);
    assert.ok(
      !deletedParent.categories.some(
        (c) => c.id.startsWith("taxonomy:") && c.parentId === parent,
      ),
    );

    // User-customized Pocket / Mozilla must not be removed; merging must preserve tags and visits.
    const customized = structuredClone(before);
    customized.resources.find(
      (r) => r.id === "url:https%3A%2F%2Fwww.mozilla.org%2F",
    ).description = "Keep my note";
    const dupTodoist = customized.resources.find(
      (r) => r.id === "url:https%3A%2F%2Fwww.todoist.com%2F",
    );
    dupTodoist.visitCount = 5;
    customized.tagRelations.push({
      resourceId: dupTodoist.id,
      tagId: customized.tags[0].id,
    });
    applyTaxonomyRevision(customized);
    validateLibrary(customized);
    assert.ok(
      customized.resources.some(
        (r) => r.id === "url:https%3A%2F%2Fwww.mozilla.org%2F",
      ),
    );
    const mergedTodoist = customized.resources.find(
      (r) => r.id === "url:https%3A%2F%2Ftodoist.com%2F",
    );
    assert.equal(mergedTodoist.visitCount, 5);
    assert.ok(
      customized.tagRelations.some(
        (t) =>
          t.resourceId === mergedTodoist.id && t.tagId === customized.tags[0].id,
      ),
    );
  } finally {
    await server.close();
  }
});
