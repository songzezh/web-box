import seed from "./data/design-systems.json";
import { applyResourceSeed } from "./seedIntegration.ts";
import type { Library } from "./types.ts";

/** Revision 3 retains one primary record per purpose; related URLs live in existing notes. */
export function addDesignSystems(db: Library) {
  return applyResourceSeed(
    db,
    seed,
    3,
    "Awesome Design Systems/README (1).md",
    "source:design-systems:",
  );
}
