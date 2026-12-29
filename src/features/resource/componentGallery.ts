import seed from "./data/component-gallery.json";
import { applyResourceSeed } from "./seedIntegration.ts";
import { resourceUrlKey } from "./urlIdentity.ts";
import type { Category, Library } from "./types.ts";

const SOURCE_PREFIX = "source:component-gallery:";
const SPACE_ID = "software-engineering";

const ZH_LABELS = new Map<string, string>([
  ["Development", "开发"],
  ["Design Systems", "设计系统"],
  ["React", "React"],
  ["Web Components", "Web Components"],
  ["Vue & Angular & Others", "Vue / Angular 及其他"],
  ["CSS & Framework-Agnostic", "CSS / 通用"],
  ["Archived & Unmaintained", "已停更 / 归档"],
]);

function normalizeName(value: string) {
  return value.trim().toLowerCase().replace(/[\s_&-]+/g, "");
}

function findChildCategory(
  db: Library,
  parentId: string | null,
  enName: string,
  preferredId?: string,
): Category | undefined {
  if (preferredId) {
    const byId = db.categories.find(
      (c) => c.id === preferredId && c.spaceId === SPACE_ID,
    );
    if (byId) return byId;
  }
  const target = normalizeName(enName);
  return db.categories.find(
    (c) =>
      c.spaceId === SPACE_ID &&
      c.parentId === parentId &&
      normalizeName(c.name.en) === target,
  );
}

function findDevelopmentRoot(db: Library): Category | undefined {
  return (
    db.categories.find(
      (c) =>
        c.spaceId === SPACE_ID &&
        c.parentId === null &&
        normalizeName(c.name.en) === "development",
    ) ??
    db.categories.find(
      (c) =>
        c.spaceId === SPACE_ID &&
        (normalizeName(c.name.en) === "development" ||
          c.name.en.includes("Development") ||
          c.name.zh?.includes("开发技术")),
    )
  );
}

function ensureCategoryTree(db: Library): Map<string, string> {
  const idMap = new Map<string, string>();

  // Prefer the real "01 - 开发技术 Development" category under Software Engineer
  const realDevNode =
    db.categories.find(
      (c) =>
        c.spaceId === SPACE_ID &&
        c.parentId !== null &&
        (normalizeName(c.name.en) === "development" ||
          c.name.en.includes("Development") ||
          c.name.zh?.includes("开发技术")),
    ) ?? findDevelopmentRoot(db);

  const ensureChild = (
    parentId: string | null,
    leaf: string,
    overrideId?: string,
  ): Category => {
    const existing = findChildCategory(db, parentId, leaf, overrideId);
    if (existing) return existing;

    const id =
      overrideId ??
      `cat:${encodeURIComponent(JSON.stringify([SPACE_ID, parentId ?? "root", leaf]))}`;
    const siblingCount = db.categories.filter(
      (c) => c.spaceId === SPACE_ID && c.parentId === parentId,
    ).length;

    const node: Category = {
      id,
      spaceId: SPACE_ID,
      parentId,
      name: { en: leaf, zh: ZH_LABELS.get(leaf) ?? leaf },
      order: siblingCount,
    };
    db.categories.push(node);
    return node;
  };

  const devNode = realDevNode ?? ensureChild(null, "Development");

  // Re-parent any existing Design Systems node under the real Development node
  const dsExisting = db.categories.find(
    (c) =>
      c.spaceId === SPACE_ID && normalizeName(c.name.en) === "designsystems",
  );
  const dsNode = dsExisting
    ? ((dsExisting.parentId = devNode.id), dsExisting)
    : ensureChild(devNode.id, "Design Systems");

  for (const cp of seed.categoryPaths) {
    const leaf = cp.path[cp.path.length - 1];
    const node = ensureChild(dsNode.id, leaf, cp.id);
    if (node.parentId !== dsNode.id) {
      node.parentId = dsNode.id;
    }
    idMap.set(cp.id, node.id);
  }

  // Clean up stray empty root "Development" created by earlier revision 7
  const strayDev = db.categories.find(
    (c) =>
      c.spaceId === SPACE_ID &&
      c.parentId === null &&
      c.id !== devNode.id &&
      normalizeName(c.name.en) === "development",
  );
  if (strayDev) {
    const hasChildren = db.categories.some((c) => c.parentId === strayDev.id);
    const hasResources = db.categoryRelations.some(
      (r) => r.categoryId === strayDev.id,
    );
    if (!hasChildren && !hasResources) {
      db.categories = db.categories.filter((c) => c.id !== strayDev.id);
    }
  }

  return idMap;
}

/**
 * Re-assign any previously imported Component Gallery resources (from earlier v6 run)
 * from the fallback parent into their target Design Systems subcategory.
 */
function repairExistingRelations(db: Library, idMap: Map<string, string>) {
  const devNode = findChildCategory(db, null, "Development");
  const urlToTargetCat = new Map<string, string>();
  for (const entry of seed.resources) {
    const key = resourceUrlKey(entry.url, { preserveProtocol: true });
    const targetCatId = idMap.get(entry.categoryIds[0]);
    if (key && targetCatId) {
      urlToTargetCat.set(key, targetCatId);
    }
  }

  for (const resource of db.resources) {
    if (!resource.url) continue;
    const key = resourceUrlKey(resource.url, { preserveProtocol: true });
    if (!key) continue;
    const targetCatId = urlToTargetCat.get(key);
    if (!targetCatId) continue;

    const existingRels = db.categoryRelations.filter(
      (rel) => rel.resourceId === resource.id,
    );
    const alreadyAssigned = existingRels.some(
      (rel) => rel.categoryId === targetCatId,
    );
    if (!alreadyAssigned) {
      if (devNode) {
        db.categoryRelations = db.categoryRelations.filter(
          (rel) =>
            !(
              rel.resourceId === resource.id &&
              rel.categoryId === devNode.id
            ),
        );
      }
      const nextOrder = db.categoryRelations.filter(
        (rel) => rel.categoryId === targetCatId,
      ).length;
      db.categoryRelations.push({
        resourceId: resource.id,
        categoryId: targetCatId,
        order: nextOrder,
      });
    }
  }
}

/** Revision 8 places Design Systems under Software Engineer -> 01 - 开发技术 Development. */
export function addComponentGallery(db: Library) {
  const idMap = ensureCategoryTree(db);
  repairExistingRelations(db, idMap);
  return applyResourceSeed(
    db,
    seed,
    8,
    "The Component Gallery (catalog.json)",
    SOURCE_PREFIX,
  );
}
