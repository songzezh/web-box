/** General image tasks; templates remain an orthogonal property.
 * 通用图像任务；模板属性与任务类型独立。 */
export type PromptSkillTask =
  | "generation"
  | "understanding"
  | "editing"
  | "transformation"
  | "enhancement"
  | "visual-design"
  | "asset-generation"
  | "preparation";
export type PromptInputType =
  | "text"
  | "single-image"
  | "multiple-images"
  | "image-and-text"
  | "sketch"
  | "mask"
  | "structured-data";
export type PromptOutputType =
  | "image"
  | "text"
  | "structured-data"
  | "prompt"
  | "code"
  | "multiple-images";
export interface PromptMedia {
  id: string;
  role: "input" | "reference" | "output" | "before" | "after" | "example";
  src: string;
  alt?: string;
  caption?: string;
}
export interface PromptVariable {
  key: string;
  label: string;
  description?: string;
  defaultValue?: string;
  required?: boolean;
}
export interface PromptParameters {
  aspectRatio?: string;
  width?: number;
  height?: number;
  seed?: number;
  custom?: Record<string, string | number | boolean>;
}
/** User text stays in its original language; bilingual seed metadata is optional.
 * 用户正文保持原文；内置双语元数据为可选字段。 */
export type PromptSkillDomain = "image-design" | "development";
export interface BaseResource {
  domain?: PromptSkillDomain;
  fileName?: string;
  language?: string;
  media?: PromptMedia[];
  id: string;
  title: string;
  titleZh?: string;
  description?: string;
  descriptionZh?: string;
  task: PromptSkillTask;
  categoryId: string;
  useCases: string[];
  styles: string[];
  tags: string[];
  inputTypes: PromptInputType[];
  outputTypes: PromptOutputType[];
  /** Original source or reference URL; optional for original prompts.
   * 提示词原始出处或参考资源 URL，原创提示词可不填写。 */
  sourceUrl?: string;
  notes?: string;
  notesZh?: string;
  createdAt: string;
  updatedAt: string;
}
/** Independent resource semantics; legacy metadata remains lossless.
 * 独立资源语义；完整保留原有元数据。 */
export type ResourceType = "prompt" | "skill" | "design";
export interface PromptResource extends BaseResource {
  type: "prompt";
  exampleOutput?: string;
  models?: string[];
  variables?: PromptVariable[];
  isTemplate?: boolean;
  prompt: string;
  usage?: string;
  negativePrompt?: string;
  inputInstructions?: string;
  outputInstructions?: string;
  parameters?: PromptParameters;
}
export interface SkillReference {
  name: string;
  url: string;
}
export interface SkillResource extends BaseResource {
  type: "skill";
  content: string;
  skillName?: string;
  platforms?: string[];
  dependencies?: string[];
  version?: string;
  references?: SkillReference[];
}
export interface DesignResource extends Omit<SkillResource, "type"> {
  type: "design";
}
export type PromptSkillResource =
  | PromptResource
  | SkillResource
  | DesignResource;
/** Overlay stores only user changes and tombstones, never bundled seeds.
 * 覆盖层只保存用户修改及删除标记，不复制内置数据。 */
export interface PromptSkillLibrary {
  version: 2;
  seedVersion: number;
  prompts: PromptSkillResource[];
  deletedIds: string[];
}
