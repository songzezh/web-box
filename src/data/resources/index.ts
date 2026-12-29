/**
 * @file Unified Usage Scope registry for the Resource navigation module.
 * Each JSON file matches the exact format output by src/utils/resourceBookmarkImporter.ts.
 *
 * 按「使用范围（Usage Scope）」组织的资源数据统一注册入口。
 * 每个 JSON 文件均与导入解析器输出的格式 100% 一致，维护者可直接替换或新增 JSON 文件后在此注册。
 */
import type { ResourceScope } from "../../types/resource.ts";
import dailyLifeData from "./daily-life.json" with { type: "json" };
import softwareEngineeringData from "./software-engineering.json" with { type: "json" };
import photographerData from "./photographer.json" with { type: "json" };
import videoEditingData from "./video-editing.json" with { type: "json" };

export const dailyLifeScope: ResourceScope = dailyLifeData as ResourceScope;
export const softwareEngineeringScope: ResourceScope =
  softwareEngineeringData as ResourceScope;
/** @deprecated Use softwareEngineeringScope */
export const softwareEngineerScope: ResourceScope = softwareEngineeringScope;
export const photographerScope: ResourceScope =
  photographerData as ResourceScope;
export const videoEditingScope: ResourceScope =
  videoEditingData as ResourceScope;

export const RESOURCE_SCOPES: readonly ResourceScope[] = [
  dailyLifeScope,
  softwareEngineeringScope,
  photographerScope,
  videoEditingScope,
];
