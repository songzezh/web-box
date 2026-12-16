/**
 * @file Engineering-grade "Copy for AI" integration prompt generator for Gradient Studio.
 * Captures exact 4-decimal `time`, standard `ratio` index (0: 16:9, 1: 1:1, 2: 4:5, 3: 9:16),
 * `mix`, `paused`, and colors into a single-line SerializedGradientSnapshot JSON alongside
 * a self-contained zero-dependency React TSX component (with matching `initialTime` and `paused`
 * defaults), exclusive-create (`wx`) no-overwrite rules, and desktop/mobile verification checklist.
 *
 * 渐变实验室工程化「Copy for AI」提示词引擎：采集实时精确时间戳与画幅比例索引，内联标准化快照、带 `initialTime`/`paused` 的零依赖 TSX 组件及排他创建（防覆写）规范。
 */
import type {
  GradientRatioIndex,
  GradientStudioState,
  PreviewScene,
  SceneOverlayConfig,
  SerializedGradientSnapshot,
  WallpaperAspect,
} from "../../types/gradientStudio.ts";
import { generateGradientCode } from "./codeGenerator.ts";
import {
  aspectToRatioIndex,
  isShaderMode,
  ratioIndexToAspect,
  roundTime4,
} from "./engine.ts";
import { buildSerializedSnapshot, resolveGradientSlug } from "./urlState.ts";

export interface AiPromptOptions {
  lang?: "zh" | "en";
  slug?: string;
  aspectRatio?: WallpaperAspect;
  ratio?: GradientRatioIndex;
  time?: number;
  scene?: PreviewScene;
  overlay?: SceneOverlayConfig;
}

/**
 * Derive a deterministic, semantic React component name for the active gradient mode / preset.
 */
export function resolveSemanticComponentName(
  state: GradientStudioState,
  slug?: string,
): string {
  if (slug === "halo" && state.mode === "aurora") {
    return "HaloGradientBackground";
  }
  switch (state.mode) {
    case "aurora":
      return "AuroraGradientBackground";
    case "liquid":
      return "LiquidGradientBackground";
    case "mesh":
      return "MeshGradientBackground";
    case "text":
      return "GradientText";
    case "basic":
    default:
      if (state.basicType === "radial") return "RadialGradientBackground";
      if (state.basicType === "conic") return "ConicGradientBackground";
      return "LinearGradientBackground";
  }
}

/**
 * Build the standardized SerializedGradientSnapshot for Copy for AI.
 */
export function buildGradientAiSnapshot(
  state: GradientStudioState,
  options?: AiPromptOptions,
): SerializedGradientSnapshot {
  const slug = options?.slug || resolveGradientSlug(state);
  const ratio: GradientRatioIndex =
    options?.ratio !== undefined
      ? options.ratio
      : aspectToRatioIndex(options?.aspectRatio ?? "16:9");

  return buildSerializedSnapshot({
    state,
    slug,
    language: options?.lang ?? "en",
    ratio,
    time: roundTime4(options?.time ?? 0),
    scene: options?.scene,
    overlay: options?.overlay,
  });
}

function buildRenamedReactComponentSource(
  state: GradientStudioState,
  componentName: string,
  timeSeconds: number,
): string {
  let code = generateGradientCode(state, "react", { time: timeSeconds });
  const replacements: [RegExp, string][] = [
    [/\bAuroraGradientProps\b/g, `${componentName}Props`],
    [/\bAuroraGradient\b/g, componentName],
    [/\bLiquidGradientProps\b/g, `${componentName}Props`],
    [/\bLiquidGradient\b/g, componentName],
    [/\bGradientSurfaceProps\b/g, `${componentName}Props`],
    [/\bGradientSurface\b/g, componentName],
  ];
  for (const [pattern, target] of replacements) {
    code = code.replace(pattern, target);
  }
  if (!code.includes(`export default ${componentName}`)) {
    code = `${code}\n\nexport default ${componentName};`;
  }
  return code;
}

/**
 * Generate a 5-section engineering integration prompt ready to paste into AI coding
 * assistants (Cursor, Claude Code, etc.). Zero external API or MCP dependencies.
 */
export function generateAiIntegrationPrompt(
  state: GradientStudioState,
  options?: AiPromptOptions,
): string {
  const lang = options?.lang ?? "en";
  const slug = options?.slug || resolveGradientSlug(state);
  const componentName = resolveSemanticComponentName(state, slug);
  const fileName = `${componentName}.tsx`;
  const capturedTime = roundTime4(options?.time ?? 0);
  const ratio: GradientRatioIndex =
    options?.ratio !== undefined
      ? options.ratio
      : aspectToRatioIndex(options?.aspectRatio ?? "16:9");
  const ratioLabel = ratioIndexToAspect(ratio);

  const snapshot = buildGradientAiSnapshot(state, {
    ...options,
    slug,
    ratio,
    time: capturedTime,
  });
  const snapshotJson = JSON.stringify(snapshot);
  const componentCode = buildRenamedReactComponentSource(
    state,
    componentName,
    capturedTime,
  );
  const cssFallback = generateGradientCode(state, "css");
  const isText = state.mode === "text";
  const isWebGL = isShaderMode(state.mode);

  if (lang === "zh") {
    const mountSection = isText
      ? `\`\`\`tsx
import ${componentName} from "./${componentName}";

// 将目标标题或文本直接包裹在渐变文字组件中，不改动原有排版与语义标签：
<h1>
  <${componentName}>${state.textConfig.text || "Your Heading"}</${componentName}>
</h1>
\`\`\``
      : `\`\`\`tsx
import ${componentName} from "./${componentName}";

// 将背景组件挂载于目标区块内容下方（首帧精确从 initialTime=${capturedTime} 起步）：
<section style={{ position: "relative", overflow: "hidden", minHeight: "360px" }}>
  <${componentName}
    style={{ position: "absolute", inset: 0, height: "100%", pointerEvents: "none" }}
  />
  <div style={{ position: "relative", zIndex: 1 }}>
    {/* 保留原有前景内容、文案与交互链接 */}
  </div>
</section>
\`\`\`
- 确保父容器具备明确尺寸并设置 \`position: relative\` 与 \`overflow: hidden\`，前景内容层级高于背景层（\`z-index: 1\`）。`;

    return `## 1. 任务目标与安全边界
请将以下由 Gradient Studio 生成的 **${componentName}**（slug：\`${slug}\`，模式：\`${state.mode}\`，画幅：\`${ratioLabel}\` / \`ratio=${ratio}\`）应用到我指定的 React ${isText ? "标题/文本" : "区块背景"}中。
- **防破坏约束**：Keep the existing layout, copy and links.（严格保留现有布局、文案、交互与链接不变。）
- **排他创建防覆写（\`wx\` 语义）**：在 \`src/components/\` 创建 \`${fileName}\`；**严禁覆盖已存在文件**（等价于 Node \`writeFileSync(..., { flag: "wx" })\` 安全保护语义），若 \`${fileName}\` 已存在，请自动选用不冲突的新文件名并同步更新所有 \`import\` 路径。

## 2. 当前渐变精确配置快照（含实时帧时间戳）
\`\`\`json
${snapshotJson}
\`\`\`

## 3. 自包含组件落地方案（零外部依赖 / 精确首帧复现）
请在项目组件目录（如 \`src/components/${fileName}\`）新建文件并写入以下完整零依赖 TSX 源码（已内置 \`initialTime = ${capturedTime}\` 与 \`paused = ${snapshot.paused}\`）：

\`\`\`tsx
${componentCode}
\`\`\`

## 4. 标准挂载与样式约束
${mountSection}

## 5. 验收自检清单
完成集成后请依次核验以下 3 项：
1. **响应式裁切与对比度（当前画幅 \`${ratioLabel}\`）**：分别检查桌面端与移动端下该比例的画面裁切（cropping）及前景文字对比度（text contrast）是否清晰可读。
2. **资源与动画清理**：验证路由跳转或组件卸载时 ${isWebGL ? "`requestAnimationFrame`、`ResizeObserver` 与 WebGL 上下文资源（`deleteProgram` / `deleteShader` / `deleteBuffer`）" : "动画与事件监听"} 均正确清理无内存泄漏。
3. **异常兜底**：若当前运行环境受限或${isWebGL ? "不支持 WebGL" : "无法启用动态效果"}，请说明原因并安全回退至以下静态 CSS 渐变方案：

\`\`\`css
${cssFallback}
\`\`\``;
  }

  const mountSectionEn = isText
    ? `\`\`\`tsx
import ${componentName} from "./${componentName}";

// Wrap the target heading or copy directly without altering surrounding layout or semantics:
<h1>
  <${componentName}>${state.textConfig.text || "Your Heading"}</${componentName}>
</h1>
\`\`\``
    : `\`\`\`tsx
import ${componentName} from "./${componentName}";

// Mount behind the target section content (starts directly at initialTime=${capturedTime}):
<section style={{ position: "relative", overflow: "hidden", minHeight: "360px" }}>
  <${componentName}
    style={{ position: "absolute", inset: 0, height: "100%", pointerEvents: "none" }}
  />
  <div style={{ position: "relative", zIndex: 1 }}>
    {/* Existing foreground content */}
  </div>
</section>
\`\`\`
- Ensure the parent container has explicit dimensions with \`position: relative\` and \`overflow: hidden\`, and keep foreground content layered above the background (\`z-index: 1\`).`;

  return `## 1. Scope & Safety Guard
Apply the following Gradient Studio **${componentName}** (slug: \`${slug}\`, mode: \`${state.mode}\`, ratio: \`${ratioLabel}\` / \`${ratio}\`) to the target React ${isText ? "heading/text" : "section background"}.
- **Non-destructive rule**: Keep the existing layout, copy and links.
- **Exclusive-create no-overwrite rule (\`wx\` semantics)**: Create \`${fileName}\` under \`src/components/\` without overwriting any existing file (equivalent to \`writeFileSync(..., { flag: "wx" })\`); if \`${fileName}\` already exists, pick a new non-conflicting filename and update the \`import\` path accordingly.

## 2. Exact Gradient Configuration Snapshot
\`\`\`json
${snapshotJson}
\`\`\`

## 3. Zero-Dependency Component Installation (Exact Frame Reproduction)
Create \`src/components/${fileName}\` with the complete self-contained TSX source below (defaults: \`initialTime = ${capturedTime}\`, \`paused = ${snapshot.paused}\`, zero external dependencies or remote calls):

\`\`\`tsx
${componentCode}
\`\`\`

## 4. Standard Integration & Layout
${mountSectionEn}

## 5. Verification Checklist
Before finishing, verify all 3 items:
1. **Responsive cropping & text contrast (target ratio \`${ratioLabel}\`)**: Check desktop and mobile cropping for this aspect ratio and confirm foreground text contrast remains legible.
2. **Resource & animation cleanup**: Verify ${isWebGL ? "`requestAnimationFrame`, `ResizeObserver`, and WebGL resources (`deleteProgram` / `deleteShader` / `deleteBuffer`)" : "animations and listeners"} clean up cleanly on route navigation or component unmount with zero leaks.
3. **Fallback handling**: If integration is constrained or ${isWebGL ? "WebGL is unavailable" : "motion is restricted"}, explain why and fall back to this static CSS gradient:

\`\`\`css
${cssFallback}
\`\`\``;
}
