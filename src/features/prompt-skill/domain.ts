import { categoriesFor, domainConfigs } from "./config.ts";
import type { PromptSkillDomain, DesignResource } from "./types.ts";
import { isValidSourceUrl } from "./utils/sourceUrl.ts";
import { inputTypes } from "./data/inputTypes.ts";
import { outputTypes } from "./data/outputTypes.ts";
import type {
  PromptResource,
  PromptSkillResource,
  SkillResource,
  PromptSkillLibrary,
  PromptVariable,
} from "./types.ts";
export const STORAGE_KEY = "web-box:image-prompts:v2";
export const emptyLibrary = (): PromptSkillLibrary => ({
  version: 2,
  seedVersion: 1,
  prompts: [],
  deletedIds: [],
});
/** Extract identifiers without executing code; replacement callbacks preserve dollar signs.
 * 提取标识符但绝不执行代码；回调替换保证美元符号等用户文本原样保留。 */
export function extractVariables(
  prompt: string,
  definitions: PromptVariable[] = [],
): PromptVariable[] {
  return [
    ...new Set(
      [...prompt.matchAll(/{{\s*([a-zA-Z_][\w-]*)\s*}}/g)].map((m) => m[1]),
    ),
  ].map(
    (key) =>
      definitions.find((v) => v.key === key) ?? {
        key,
        label: key,
        required: true,
      },
  );
}
export function renderTemplate(prompt: string, values: Record<string, string>) {
  return prompt.replace(/{{\s*([a-zA-Z_][\w-]*)\s*}}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? values[key] : match,
  );
}
export function safeMedia(src: string) {
  return (
    /^(https?:\/\/|blob:|idb:|data:image\/(png|jpeg|webp|gif);base64,)/i.test(
      src,
    ) || /^\/(?!\/)/.test(src)
  );
}
function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((x) => typeof x === "string");
}
/** Validate external data before committing. Legacy previewImage becomes example media.
 * 外部数据先校验再提交；旧 previewImage 映射为 example 媒体，不丢失原图。 */
export function validateResource(
  value: unknown,
  expectedDomain?: PromptSkillDomain,
): PromptSkillResource {
  if (!value || typeof value !== "object") throw new Error("Invalid resource");
  const rawDomain = (value as { domain?: string }).domain;
  const domain = (
    rawDomain === "image-design"
      ? "design"
      : (rawDomain ?? expectedDomain ?? "design")
  ) as PromptSkillDomain;
  if (!domainConfigs[domain] || (expectedDomain && domain !== expectedDomain))
    throw new Error("Invalid domain");
  const type = (value as { type?: string }).type ?? "prompt";
  if (!domainConfigs[domain].supportedTypes.includes(type as never))
    throw new Error("Unsupported domain/type");
  value = { ...value, domain };
  const fileName = (value as { fileName?: unknown }).fileName;
  if (
    fileName !== undefined &&
    // eslint-disable-next-line no-control-regex
    (typeof fileName !== "string" || /[\\/\x00-\x1f]/.test(fileName))
  )
    throw new Error("Invalid file name");

  if (
    value &&
    typeof value === "object" &&
    "type" in value &&
    (value.type === "skill" || value.type === "design")
  )
    return validateSkill(value);
  if (!value || typeof value !== "object") throw new Error("Invalid prompt");
  const p = structuredClone(value) as PromptResource & {
    previewImage?: string;
  };
  if (
    !p.id ||
    typeof p.id !== "string" ||
    typeof p.title !== "string" ||
    !p.title.trim() ||
    typeof p.prompt !== "string" ||
    !p.prompt.trim()
  )
    throw new Error("Missing prompt fields");
  if (p.type !== undefined && p.type !== "prompt")
    throw new Error("Invalid resource type");
  p.type = "prompt";
  const cat = categoriesFor(p.domain, p.type).find((c) => c.id === p.task);
  if (!cat?.children.some((c) => c.id === p.categoryId))
    throw new Error("Invalid category");
  for (const k of [
    "useCases",
    "styles",
    "tags",
    "inputTypes",
    "outputTypes",
  ] as const)
    if (!strings(p[k])) throw new Error("Invalid dimensions");
  if (
    !p.inputTypes.length ||
    !p.outputTypes.length ||
    p.inputTypes.some((x) => !inputTypes.some((v) => v.id === x)) ||
    p.outputTypes.some((x) => !outputTypes.some((v) => v.id === x))
  )
    throw new Error("Invalid input/output");
  for (const key of [
    "description",
    "titleZh",
    "descriptionZh",
    "usage",
    "negativePrompt",
    "inputInstructions",
    "outputInstructions",
    "language",
    "exampleOutput",
    "sourceUrl",
    "notes",
    "notesZh",
  ] as const)
    if (p[key] !== undefined && typeof p[key] !== "string")
      throw new Error("Invalid text");
  if (p.models !== undefined && !strings(p.models))
    throw new Error("Invalid models");
  if (p.isTemplate !== undefined && typeof p.isTemplate !== "boolean")
    throw new Error("Invalid template");
  if (
    p.variables !== undefined &&
    (!Array.isArray(p.variables) ||
      p.variables.some(
        (v) =>
          !v ||
          typeof v.key !== "string" ||
          typeof v.label !== "string" ||
          (v.defaultValue !== undefined &&
            typeof v.defaultValue !== "string") ||
          (v.required !== undefined && typeof v.required !== "boolean") ||
          (v.description !== undefined && typeof v.description !== "string"),
      ))
  )
    throw new Error("Invalid variables");
  if (p.parameters !== undefined) {
    if (
      !p.parameters ||
      typeof p.parameters !== "object" ||
      Array.isArray(p.parameters)
    )
      throw new Error("Invalid parameters");
    for (const key of ["width", "height", "seed"] as const)
      if (
        p.parameters[key] !== undefined &&
        (typeof p.parameters[key] !== "number" ||
          !Number.isFinite(p.parameters[key]))
      )
        throw new Error("Invalid numeric parameter");
    if (
      p.parameters.aspectRatio !== undefined &&
      typeof p.parameters.aspectRatio !== "string"
    )
      throw new Error("Invalid aspect ratio");
    if (
      p.parameters.custom !== undefined &&
      (!p.parameters.custom ||
        typeof p.parameters.custom !== "object" ||
        Array.isArray(p.parameters.custom) ||
        Object.values(p.parameters.custom).some(
          (v) => !["string", "number", "boolean"].includes(typeof v),
        ))
    )
      throw new Error("Invalid custom parameters");
  }
  if (p.previewImage) {
    if (typeof p.previewImage !== "string" || !safeMedia(p.previewImage))
      throw new Error("Invalid preview image");
    p.media = [
      ...(p.media ?? []),
      { id: p.id + "-legacy", role: "example", src: p.previewImage },
    ];
    delete p.previewImage;
  }
  if (
    p.media !== undefined &&
    (!Array.isArray(p.media) ||
      p.media.some(
        (m) =>
          !m ||
          typeof m.id !== "string" ||
          typeof m.src !== "string" ||
          !safeMedia(m.src) ||
          ![
            "input",
            "reference",
            "output",
            "before",
            "after",
            "example",
          ].includes(m.role) ||
          (m.alt !== undefined && typeof m.alt !== "string") ||
          (m.caption !== undefined && typeof m.caption !== "string"),
      ))
  )
    throw new Error("Invalid media");
  // Missing/cleared sources stay optional; the same guard also protects imported data.
  // 缺失或清空来源不影响旧记录；相同校验同时保护导入数据。
  if (p.sourceUrl !== undefined) {
    p.sourceUrl = p.sourceUrl.trim();
    if (!p.sourceUrl) delete p.sourceUrl;
    else if (!isValidSourceUrl(p.sourceUrl)) throw new Error("Invalid source");
  }
  if (
    typeof p.createdAt !== "string" ||
    !Number.isFinite(Date.parse(p.createdAt)) ||
    typeof p.updatedAt !== "string" ||
    !Number.isFinite(Date.parse(p.updatedAt))
  )
    throw new Error("Invalid dates");
  return p;
}
/** Accept v1 arrays/snapshots, reject future versions and duplicate IDs atomically.
 * 兼容 v1 数组及快照；原子拒绝未来版本和重复 ID，旧存储始终保留。 */
export function parseResourceLibrary(
  value: unknown,
  domain?: PromptSkillDomain,
): PromptSkillLibrary {
  const obj = value as Partial<PromptSkillLibrary>;
  if (
    !Array.isArray(value) &&
    (!obj || (obj.version !== 2 && Number(obj.version) !== 1))
  )
    throw new Error("Unsupported version");
  const entries = Array.isArray(value) ? value : obj.prompts;
  if (!Array.isArray(entries)) throw new Error("Invalid prompts");
  const prompts = entries.map((p) => validateResource(p, domain));
  if (new Set(prompts.map((p) => p.id)).size !== prompts.length)
    throw new Error("Duplicate IDs");
  if (obj.deletedIds !== undefined && !strings(obj.deletedIds))
    throw new Error("Invalid deletions");
  return {
    version: 2,
    seedVersion: 1,
    prompts,
    deletedIds: obj.deletedIds ?? [],
  };
}
export interface ResourceQuery {
  resourceType?: string;
  search: string;
  task: string;
  categoryId: string;
  useCases: string;
  styles: string;
  inputTypes: string;
  outputTypes: string;
  models: string;
  tags: string;
  language: string;
  hasExample: string;
  hasVariables: string;
}
export const emptyQuery = (): ResourceQuery => ({
  resourceType: "all",
  search: "",
  task: "all",
  categoryId: "",
  useCases: "",
  styles: "",
  inputTypes: "",
  outputTypes: "",
  models: "",
  tags: "",
  language: "",
  hasExample: "",
  hasVariables: "",
});
/** One predicate combines navigation and advanced filters, including original full text.
 * 单一谓词统一导航与高级筛选，搜索涵盖原始完整正文。 */
export function filterResources(
  prompts: PromptSkillResource[],
  q: ResourceQuery,
) {
  const words = q.search
    .toLocaleLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return prompts.filter(
    (p) =>
      (!q.resourceType ||
        q.resourceType === "all" ||
        p.type === q.resourceType) &&
      (q.task === "all" ||
        (q.task === "templates"
          ? p.type === "prompt" && p.isTemplate
          : p.task === q.task)) &&
      (!q.categoryId || p.categoryId === q.categoryId) &&
      words.every((w) =>
        [
          p.title,
          p.titleZh,
          p.description,
          p.descriptionZh,
          p.type === "prompt" ? p.prompt : p.content,
          p.type === "prompt" ? p.negativePrompt : p.skillName,
          p.notes,
          p.fileName,
          p.sourceUrl,
          p.type === "prompt" ? p.exampleOutput : undefined,
          p.task,
          p.categoryId,
          ...p.tags,
          ...p.useCases,
          ...p.styles,
          ...(p.type === "prompt" ? (p.models ?? []) : (p.platforms ?? [])),
        ]
          .join(" ")
          .toLocaleLowerCase()
          .includes(w),
      ) &&
      (
        ["useCases", "styles", "inputTypes", "outputTypes", "tags"] as const
      ).every((k) => !q[k] || p[k]?.includes(q[k] as never)) &&
      (!q.models || (p.type === "prompt" && p.models?.includes(q.models))) &&
      (!q.language || p.language === q.language) &&
      (!q.hasExample ||
        Boolean(p.media?.length || (p.type === "prompt" && p.exampleOutput)) ===
          (q.hasExample === "yes")) &&
      (!q.hasVariables ||
        Boolean(
          extractVariables(p.type === "prompt" ? p.prompt : "").length,
        ) ===
          (q.hasVariables === "yes")),
  );
}

/** Validate inert skill data without interpreting YAML or running instructions.
 * 校验静态技能数据，不解释 YAML 或执行指令。 */
function validateSkill(value: unknown): SkillResource | DesignResource {
  const p = structuredClone(value) as SkillResource | DesignResource;
  if (typeof p.content !== "string" || !p.content.trim())
    throw new Error("Missing skill content");
  const {
    content,
    skillName,
    platforms,
    dependencies,
    version,
    references,
    ...base
  } = p;
  void content;
  validateResource({
    ...base,
    type: "prompt",
    categoryId:
      p.type === "design"
        ? categoriesFor(p.domain, "prompt")[0].children[0].id
        : p.categoryId,
    prompt: "validation",
  });
  if (
    !categoriesFor(p.domain, p.type).some(
      (c) => c.id === p.task && c.children.some((x) => x.id === p.categoryId),
    )
  )
    throw new Error("Invalid category");
  for (const v of [skillName, version])
    if (v !== undefined && typeof v !== "string")
      throw new Error("Invalid skill text");
  for (const v of [platforms, dependencies])
    if (v !== undefined && !strings(v)) throw new Error("Invalid skill list");
  if (
    references !== undefined &&
    (!Array.isArray(references) ||
      references.some(
        (r) => !r || typeof r.name !== "string" || !isValidSourceUrl(r.url),
      ))
  )
    throw new Error("Invalid references");
  if (p.sourceUrl !== undefined) {
    p.sourceUrl = p.sourceUrl.trim();
    if (!p.sourceUrl) delete p.sourceUrl;
  }
  return p;
}
export const resourceContent = (p: PromptSkillResource) =>
  p.type !== "prompt" ? p.content : p.prompt;
