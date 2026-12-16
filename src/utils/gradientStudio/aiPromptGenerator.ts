/**
 * @file Engineering-grade "Copy for AI" integration prompt generator for Gradient Studio.
 * Produces a 5-section, self-contained prompt (Scope & Safety Guard, Single-Line JSON
 * Snapshot, Zero-Dependency TSX Component Source, Standard Mount & Layout Rules, and
 * Verification Checklist) in English or Chinese across all 5 gradient modes.
 *
 * 渐变实验室工程化「Copy for AI」提示词生成引擎：纯本地无外部 API 依赖，按 5 段式标准结构生成可直接交付 AI 编程助手落地的集成指令。
 */
import type {
  GradientStudioState,
  PreviewScene,
  SceneOverlayConfig,
  WallpaperAspect,
} from "../../types/gradientStudio.ts";
import { generateGradientCode } from "./codeGenerator.ts";
import { isShaderMode, sortStops } from "./engine.ts";

export interface AiPromptOptions {
  lang?: "zh" | "en";
  aspectRatio?: WallpaperAspect;
  scene?: PreviewScene;
  overlay?: SceneOverlayConfig;
}

export interface GradientAiSnapshot {
  mode: GradientStudioState["mode"];
  componentName: string;
  colors: string[];
  zoom: number;
  grain: number;
  speed: number;
  complexity: number;
  scale: number;
  seed: number;
  paused: boolean;
  aspectRatio: WallpaperAspect;
  basicType?: GradientStudioState["basicType"];
  angle?: number;
  meshBaseColor?: string;
  scene?: PreviewScene;
  overlayOpacity?: number;
}

/**
 * Derive a deterministic, semantic React component name for the active gradient mode.
 */
export function resolveSemanticComponentName(
  state: GradientStudioState,
): string {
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
 * Build a compact structured JSON snapshot object of the current canvas parameters.
 */
export function buildGradientAiSnapshot(
  state: GradientStudioState,
  options?: AiPromptOptions,
): GradientAiSnapshot {
  const componentName = resolveSemanticComponentName(state);
  const colors =
    state.mode === "mesh"
      ? [state.meshBaseColor, ...state.meshNodes.map((n) => n.color)]
      : sortStops(state.stops).map((s) => s.color);

  const snapshot: GradientAiSnapshot = {
    mode: state.mode,
    componentName,
    colors,
    zoom: Math.round(state.animation.zoom),
    grain: state.grain.enabled ? Math.round(state.grain.opacity * 100) : 0,
    speed: Number(state.animation.speed.toFixed(1)),
    complexity: Number(state.animation.complexity.toFixed(1)),
    scale: Number(state.animation.scale.toFixed(1)),
    seed: Math.round(state.animation.seed),
    paused: !state.animation.enabled,
    aspectRatio: options?.aspectRatio ?? "16:9",
  };

  if (state.mode === "basic") {
    snapshot.basicType = state.basicType;
    snapshot.angle = Math.round(state.angle);
  } else if (state.mode === "mesh") {
    snapshot.meshBaseColor = state.meshBaseColor;
  } else if (state.mode === "text") {
    snapshot.angle = Math.round(state.textConfig.angle);
  }

  if (options?.scene && options.scene !== "clean") {
    snapshot.scene = options.scene;
  }
  if (
    options?.overlay &&
    options.overlay.overlayOpacity > 0 &&
    options.scene &&
    options.scene !== "clean" &&
    options.scene !== "wallpaper"
  ) {
    snapshot.overlayOpacity = Math.round(options.overlay.overlayOpacity);
  }

  return snapshot;
}

/**
 * Adapt the generated React TSX source so its exported symbol and default export match
 * the semantic component name (`AuroraGradientBackground`, `MeshGradientBackground`, etc.).
 */
function buildRenamedReactComponentSource(
  state: GradientStudioState,
  componentName: string,
): string {
  let code = generateGradientCode(state, "react");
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
 * assistants (Cursor, Claude Code, etc.). Zero external API dependencies.
 */
export function generateAiIntegrationPrompt(
  state: GradientStudioState,
  options?: AiPromptOptions,
): string {
  const lang = options?.lang ?? "en";
  const componentName = resolveSemanticComponentName(state);
  const fileName = `${componentName}.tsx`;
  const snapshot = buildGradientAiSnapshot(state, options);
  const snapshotJson = JSON.stringify(snapshot);
  const componentCode = buildRenamedReactComponentSource(state, componentName);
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

// 将背景组件挂载于目标区块内容下方：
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
请将以下由 Gradient Studio 生成的 **${componentName}**（模式：\`${state.mode}\`）应用到我指定的 React ${isText ? "标题/文本" : "区块背景"}中。
- **防破坏约束**：Keep the existing layout, copy and links.（严格保留现有布局、文案、交互与链接不变。）
- **防重名覆盖**：在 \`src/components/\` 创建 \`${fileName}\`；若目标文件已存在，请自动选用新文件名并同步更新所有 \`import\` 路径，切勿静默覆盖既有组件。

## 2. 当前渐变结构化配置快照
\`\`\`json
${snapshotJson}
\`\`\`

## 3. 自包含组件落地方案（零外部依赖）
请在项目组件目录（如 \`src/components/${fileName}\`）新建文件并写入以下完整零依赖 TSX 源码：

\`\`\`tsx
${componentCode}
\`\`\`

## 4. 标准挂载与样式约束
${mountSection}

## 5. 验收自检清单
完成集成后请依次核验以下 3 项：
1. **响应式裁切与对比度**：检查桌面端与移动端下的画面裁切（cropping）及前景文字对比度（text contrast）是否清晰可读。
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

// Mount behind the target section content:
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
Apply the following Gradient Studio **${componentName}** (mode: \`${state.mode}\`) to the target React ${isText ? "heading/text" : "section background"}.
- **Non-destructive rule**: Keep the existing layout, copy and links.
- **No-overwrite rule**: Create \`${fileName}\` under \`src/components/\`; if \`${fileName}\` already exists, pick a new filename and update the \`import\` path accordingly instead of overwriting it.

## 2. Gradient Configuration Snapshot
\`\`\`json
${snapshotJson}
\`\`\`

## 3. Zero-Dependency Component Installation
Create \`src/components/${fileName}\` with the complete self-contained TSX source below (zero third-party runtime dependencies):

\`\`\`tsx
${componentCode}
\`\`\`

## 4. Standard Integration & Layout
${mountSectionEn}

## 5. Verification Checklist
Before finishing, verify all 3 items:
1. **Responsive cropping & text contrast**: Check desktop and mobile cropping and confirm foreground text contrast remains legible.
2. **Resource & animation cleanup**: Verify ${isWebGL ? "`requestAnimationFrame`, `ResizeObserver`, and WebGL resources (`deleteProgram` / `deleteShader` / `deleteBuffer`)" : "animations and listeners"} clean up cleanly on route navigation or component unmount with zero leaks.
3. **Fallback handling**: If integration is constrained or ${isWebGL ? "WebGL is unavailable" : "motion is restricted"}, explain why and fall back to this static CSS gradient:

\`\`\`css
${cssFallback}
\`\`\``;
}
