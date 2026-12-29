import type { DesignSystemItem } from "../../types/designSystems";
import rawCatalog from "./catalog.json";

export const designSystemsCatalog: readonly DesignSystemItem[] =
  rawCatalog as DesignSystemItem[];
