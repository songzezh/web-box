/**
 * @file Unified export of all built-in preset resource collections (decoupled from UI).
 *
 * 内置预设资源库统一导出入口（与 UI 组件完全解耦）。
 */
import type { ResourceCollection } from "../../types/resource.ts";
import { dailyLifeCollection } from "./dailyLife.ts";
import { softwareEngineerCollection } from "./softwareEngineer.ts";
import { photographerCollection } from "./photographer.ts";
import { curatedCollection } from "./curated.ts";

export {
  dailyLifeCollection,
  softwareEngineerCollection,
  photographerCollection,
  curatedCollection,
};

export const PRESET_COLLECTIONS: readonly ResourceCollection[] = [
  dailyLifeCollection,
  softwareEngineerCollection,
  photographerCollection,
  curatedCollection,
];
