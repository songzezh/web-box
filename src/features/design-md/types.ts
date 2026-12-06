/**
 * @file Core data types for the Design.md Generator tool.
 *
 * Design.md 生成工具核心数据类型定义；通过可扩展的模式枚举（DesignMdMode）
 * 将“记录 Design.md”作为铺底类型，方便后续平滑接入自动生成等新模式。
 */

/**
 * Document creation/source modes supported by the Design.md Generator.
 * "record" is the default foundational mode migrated from Prompt & Skill.
 *
 * Design.md 生成工具支持的文档模式；"record" 为从 Prompt & Skill 迁移而来的默认铺底类型。
 */
export type DesignMdMode = "record";

export interface DesignMdCategory {
  id: string;
  en: string;
  zh: string;
}

export interface DesignMdModeDefinition {
  id: DesignMdMode;
  labelKey: string;
  descriptionKey: string;
  defaultFileName: string;
  enabled: boolean;
}

export interface DesignMdRecord {
  id: string;
  mode: DesignMdMode;
  title: string;
  titleZh?: string;
  description?: string;
  descriptionZh?: string;
  categoryId: string;
  tags: string[];
  fileName?: string;
  content: string;
  sourceUrl?: string;
  notes?: string;
  notesZh?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DesignMdLibrary {
  version: 1;
  records: DesignMdRecord[];
  deletedIds: string[];
  migratedLegacyIds: string[];
}

export interface DesignMdQuery {
  mode: "all" | DesignMdMode;
  search: string;
  categoryId: string;
  tag: string;
}
