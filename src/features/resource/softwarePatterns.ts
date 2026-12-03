import seed from "./data/software-patterns.json";
import { applyResourceSeed } from "./seedIntegration.ts";
import type { Library } from "./types.ts";

/** Revision 2 uses the shared incremental merge; existing records remain untouched. */
export function addSoftwarePatterns(db: Library) {
  return applyResourceSeed(
    db,
    seed,
    2,
    "Awesome Software and Architectural Design Patterns/README.md",
    "source:software-patterns:",
  );
}
