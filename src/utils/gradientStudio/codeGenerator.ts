/**
 * @file Pure code generators for Gradient Studio: CSS, Tailwind CSS, and React (TSX).
 * Architecture reserves format extension for Phase 2 GLSL / WebGL Shader output.
 *
 * 渐变实验室多格式代码生成引擎：纯函数输出可直接运行的 CSS、Tailwind 及 React (TSX) 组件代码，预留二期 GLSL 扩展位。
 */
import type {
  GradientExportFormat,
  GradientStudioState,
} from "../../types/gradientStudio.ts";
import {
  buildBasicGradientCss,
  buildGrainSvgDataUri,
  buildMeshGradientLayers,
  buildTextGradientCss,
} from "./engine.ts";

export const GRADIENT_EXPORT_FORMATS: readonly {
  id: GradientExportFormat;
  label: string;
}[] = [
  { id: "css", label: "CSS" },
  { id: "tailwind", label: "Tailwind" },
  { id: "react", label: "React" },
] as const;

function generateCssCode(state: GradientStudioState): string {
  if (state.mode === "text") {
    const gradient = buildTextGradientCss(state.textConfig.angle, state.stops);
    return `.gradient-text {
  background-image: ${gradient};
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  font-size: ${state.textConfig.fontSize}px;
  font-weight: ${state.textConfig.fontWeight};
  line-height: 1.15;
}`;
  }

  const lines: string[] = [];
  if (state.mode === "mesh") {
    const layers = buildMeshGradientLayers(state.meshNodes);
    const formattedLayers = layers.map((layer) => `    ${layer}`).join(",\n");
    lines.push(`.gradient-bg {`);
    lines.push(`  position: relative;`);
    lines.push(`  overflow: hidden;`);
    lines.push(`  background-color: ${state.meshBaseColor};`);
    lines.push(`  background-image:\n${formattedLayers};`);
    lines.push(`}`);
  } else {
    const gradient = buildBasicGradientCss(
      state.basicType,
      state.angle,
      state.stops,
    );
    lines.push(`.gradient-bg {`);
    if (state.grain.enabled) {
      lines.push(`  position: relative;`);
      lines.push(`  overflow: hidden;`);
    }
    lines.push(`  background-color: ${state.stops[0]?.color ?? "#0F62FE"};`);
    lines.push(`  background-image: ${gradient};`);
    lines.push(`}`);
  }

  if (state.grain.enabled && state.grain.opacity > 0) {
    const noiseUri = buildGrainSvgDataUri(state.grain.scale);
    lines.push("");
    lines.push(`.gradient-bg::after {`);
    lines.push(`  content: "";`);
    lines.push(`  position: absolute;`);
    lines.push(`  inset: 0;`);
    lines.push(`  pointer-events: none;`);
    lines.push(`  background-image: url("${noiseUri}");`);
    lines.push(`  opacity: ${state.grain.opacity.toFixed(2)};`);
    lines.push(`  mix-blend-mode: overlay;`);
    lines.push(`}`);
  }

  return lines.join("\n");
}

function generateTailwindCode(state: GradientStudioState): string {
  if (state.mode === "text") {
    const gradient = buildTextGradientCss(state.textConfig.angle, state.stops);
    const escaped = gradient.replace(/\s+/g, "_");
    const weightClass =
      state.textConfig.fontWeight === 300
        ? "font-light"
        : state.textConfig.fontWeight === 400
          ? "font-normal"
          : state.textConfig.fontWeight === 800
            ? "font-extrabold"
            : "font-semibold";

    return `<h1 class="inline-block bg-clip-text text-transparent ${weightClass} leading-tight text-[${state.textConfig.fontSize}px] bg-[${escaped}]">
  ${state.textConfig.text}
</h1>`;
  }

  const grainLayer =
    state.grain.enabled && state.grain.opacity > 0
      ? `\n  <span
    aria-hidden="true"
    class="pointer-events-none absolute inset-0 mix-blend-overlay"
    style="opacity: ${state.grain.opacity.toFixed(2)}; background-image: url('${buildGrainSvgDataUri(state.grain.scale)}');"
  />`
      : "";

  if (state.mode === "mesh") {
    const layers = buildMeshGradientLayers(state.meshNodes).join(", ");
    return `<div
  class="relative overflow-hidden w-full min-h-[320px]"
  style="background-color: ${state.meshBaseColor}; background-image: ${layers};"
>${grainLayer}
  <div class="relative z-10 p-8">
    <!-- Content -->
  </div>
</div>`;
  }

  const gradient = buildBasicGradientCss(
    state.basicType,
    state.angle,
    state.stops,
  );
  const escaped = gradient.replace(/\s+/g, "_");

  if (state.grain.enabled && state.grain.opacity > 0) {
    return `<div class="relative overflow-hidden w-full min-h-[320px] bg-[${escaped}]">${grainLayer}
  <div class="relative z-10 p-8">
    <!-- Content -->
  </div>
</div>`;
  }

  return `<div class="w-full min-h-[320px] bg-[${escaped}]">
  <!-- Content -->
</div>`;
}

function generateReactCode(state: GradientStudioState): string {
  if (state.mode === "text") {
    const gradient = buildTextGradientCss(state.textConfig.angle, state.stops);
    return `import type { CSSProperties, ReactNode } from "react";

interface GradientTextProps {
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function GradientText({
  children = ${JSON.stringify(state.textConfig.text)},
  className = "",
  style,
}: GradientTextProps) {
  return (
    <span
      className={className}
      style={{
        display: "inline-block",
        backgroundImage: "${gradient}",
        WebkitBackgroundClip: "text",
        backgroundClip: "text",
        color: "transparent",
        fontSize: ${state.textConfig.fontSize},
        fontWeight: ${state.textConfig.fontWeight},
        lineHeight: 1.15,
        ...style,
      }}
    >
      {children}
    </span>
  );
}`;
  }

  const bgColor =
    state.mode === "mesh"
      ? state.meshBaseColor
      : (state.stops[0]?.color ?? "#0F62FE");
  const bgImage =
    state.mode === "mesh"
      ? buildMeshGradientLayers(state.meshNodes).join(", ")
      : buildBasicGradientCss(state.basicType, state.angle, state.stops);

  const hasGrain = state.grain.enabled && state.grain.opacity > 0;
  const noiseUri = hasGrain ? buildGrainSvgDataUri(state.grain.scale) : "";

  return `import type { CSSProperties, ReactNode } from "react";

interface GradientSurfaceProps {
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export function GradientSurface({
  children,
  className = "",
  style,
}: GradientSurfaceProps) {
  return (
    <div
      className={className}
      style={{
        position: "relative",
        overflow: "hidden",
        backgroundColor: "${bgColor}",
        backgroundImage: "${bgImage}",
        ...style,
      }}
    >${
      hasGrain
        ? `
      <span
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: 0,
          pointerEvents: "none",
          backgroundImage: \`url("${noiseUri}")\`,
          opacity: ${state.grain.opacity.toFixed(2)},
          mixBlendMode: "overlay",
        }}
      />`
        : ""
    }
      <div style={{ position: "relative", zIndex: 1 }}>{children}</div>
    </div>
  );
}`;
}

export function generateGradientCode(
  state: GradientStudioState,
  format: GradientExportFormat,
): string {
  switch (format) {
    case "tailwind":
      return generateTailwindCode(state);
    case "react":
      return generateReactCode(state);
    case "css":
    default:
      return generateCssCode(state);
  }
}
