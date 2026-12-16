/**
 * @file Pure code generators for Gradient Studio (Phase 1 + Phase 2):
 * CSS (with optional @keyframes animation), Tailwind CSS, React TSX
 * (including zero-dependency native WebGL React component for Aurora/Liquid),
 * and standalone GLSL Fragment Shaders.
 *
 * 渐变实验室多格式代码生成引擎：支持 CSS（含动态 @keyframes）、Tailwind、React（极光/流体模式输出零依赖原生 WebGL React 组件）与 GLSL 片元着色器代码导出。
 */
import { hexToRgb } from "../../features/color-palette/colorMath.ts";
import type {
  GradientExportFormat,
  GradientStudioState,
  PreviewScene,
  SceneOverlayConfig,
} from "../../types/gradientStudio.ts";
import {
  buildBasicGradientCss,
  buildGrainSvgDataUri,
  buildMeshGradientLayers,
  buildTextGradientCss,
  getShaderColors,
  isShaderMode,
} from "./engine.ts";
import {
  AURORA_FRAGMENT_SHADER,
  buildStandaloneAuroraGlsl,
} from "./webgl/auroraShader.ts";
import {
  LIQUID_FRAGMENT_SHADER,
  buildStandaloneLiquidGlsl,
} from "./webgl/liquidShader.ts";

export const GRADIENT_EXPORT_FORMATS: readonly {
  id: GradientExportFormat;
  label: string;
}[] = [
  { id: "css", label: "CSS" },
  { id: "tailwind", label: "Tailwind" },
  { id: "react", label: "React" },
  { id: "glsl", label: "GLSL" },
  { id: "html", label: "HTML" },
] as const;

function getCssAnimationDuration(speed: number): string {
  const sec = Math.max(
    2,
    Math.min(24, Math.round((12 / Math.max(0.1, speed)) * 10) / 10),
  );
  return `${sec}s`;
}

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
  const animated = state.animation.enabled;
  const duration = getCssAnimationDuration(state.animation.speed);

  if (isShaderMode(state.mode)) {
    const gradient = buildBasicGradientCss("linear", state.angle, state.stops);
    lines.push(
      `/* Static CSS fallback for ${state.mode === "aurora" ? "Aurora" : "Liquid"} WebGL shader.`,
    );
    lines.push(
      ` * Switch to the React or GLSL tab for real-time GPU shader rendering. */`,
    );
    lines.push(`.gradient-bg {`);
    lines.push(`  position: relative;`);
    lines.push(`  overflow: hidden;`);
    lines.push(`  background-color: ${state.stops[0]?.color ?? "#050816"};`);
    lines.push(`  background-image: ${gradient};`);
    if (animated) {
      lines.push(`  background-size: 200% 200%;`);
      lines.push(`  animation: gradient-flow ${duration} ease infinite;`);
    }
    lines.push(`}`);
  } else if (state.mode === "mesh") {
    const layers = buildMeshGradientLayers(state.meshNodes);
    const formattedLayers = layers.map((layer) => `    ${layer}`).join(",\n");
    lines.push(`.gradient-bg {`);
    lines.push(`  position: relative;`);
    lines.push(`  overflow: hidden;`);
    lines.push(`  background-color: ${state.meshBaseColor};`);
    lines.push(`  background-image:\n${formattedLayers};`);
    if (animated) {
      lines.push(`  background-size: 135% 135%;`);
      lines.push(
        `  animation: mesh-breathe ${duration} ease-in-out infinite alternate;`,
      );
    }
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
    if (animated) {
      lines.push(`  background-size: 200% 200%;`);
      lines.push(`  animation: gradient-flow ${duration} ease infinite;`);
    }
    lines.push(`}`);
  }

  if (animated) {
    lines.push("");
    if (state.mode === "mesh") {
      lines.push(`@keyframes mesh-breathe {`);
      lines.push(`  0% { background-position: 0% 20%; }`);
      lines.push(`  50% { background-position: 100% 80%; }`);
      lines.push(`  100% { background-position: 20% 0%; }`);
      lines.push(`}`);
    } else {
      lines.push(`@keyframes gradient-flow {`);
      lines.push(`  0% { background-position: 0% 50%; }`);
      lines.push(`  50% { background-position: 100% 50%; }`);
      lines.push(`  100% { background-position: 0% 50%; }`);
      lines.push(`}`);
    }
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

  const animated = state.animation.enabled;
  const duration = getCssAnimationDuration(state.animation.speed);
  const animComment = animated
    ? `<!-- Add @keyframes gradient-flow in global CSS (duration: ${duration}) -->\n`
    : "";

  if (state.mode === "mesh") {
    const layers = buildMeshGradientLayers(state.meshNodes).join(", ");
    const animClass = animated ? " bg-[length:135%_135%]" : "";
    const animStyle = animated
      ? ` animation: mesh-breathe ${duration} ease-in-out infinite alternate;`
      : "";
    return `${animComment}<div
  class="relative overflow-hidden w-full min-h-[320px]${animClass}"
  style="background-color: ${state.meshBaseColor}; background-image: ${layers};${animStyle}"
>${grainLayer}
  <div class="relative z-10 p-8">
    <!-- Content -->
  </div>
</div>`;
  }

  const gradient = buildBasicGradientCss(
    isShaderMode(state.mode) ? "linear" : state.basicType,
    state.angle,
    state.stops,
  );
  const escaped = gradient.replace(/\s+/g, "_");
  const shaderHint = isShaderMode(state.mode)
    ? `<!-- Static Tailwind fallback; use the React or GLSL tab for live WebGL ${state.mode} shader -->\n`
    : animComment;

  const animClass = animated ? " bg-[length:200%_200%]" : "";
  const animStyleAttr = animated
    ? ` style="animation: gradient-flow ${duration} ease infinite;"`
    : "";

  if (state.grain.enabled && state.grain.opacity > 0) {
    return `${shaderHint}<div class="relative overflow-hidden w-full min-h-[320px] bg-[${escaped}]${animClass}"${animStyleAttr}>${grainLayer}
  <div class="relative z-10 p-8">
    <!-- Content -->
  </div>
</div>`;
  }

  return `${shaderHint}<div class="w-full min-h-[320px] bg-[${escaped}]${animClass}"${animStyleAttr}>
  <!-- Content -->
</div>`;
}

function generateReactShaderComponent(state: GradientStudioState): string {
  const isLiquid = state.mode === "liquid";
  const compName = isLiquid ? "LiquidGradient" : "AuroraGradient";
  const colors = getShaderColors(state);
  const fragSource = isLiquid ? LIQUID_FRAGMENT_SHADER : AURORA_FRAGMENT_SHADER;
  const grainOpacity = state.grain.enabled ? state.grain.opacity : 0;

  return `import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";

interface ${compName}Props {
  colors?: string[];
  speed?: number;
  complexity?: number;
  scale?: number;
  seed?: number;
  zoom?: number;
  grainOpacity?: number;
  grainScale?: number;
  playing?: boolean;
  className?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

const VERT_SRC = \`attribute vec2 a_position;
void main() { gl_Position = vec4(a_position, 0.0, 1.0); }\`;

const FRAG_SRC = ${JSON.stringify(fragSource)};

function hexToRgb01(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const n = parseInt(clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean, 16) || 0;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export function ${compName}({
  colors = ${JSON.stringify(colors)},
  speed = ${state.animation.speed.toFixed(1)},
  complexity = ${state.animation.complexity.toFixed(1)},
  scale = ${state.animation.scale.toFixed(1)},
  seed = ${state.animation.seed},
  zoom = ${(state.animation.zoom / 100).toFixed(2)},
  grainOpacity = ${grainOpacity.toFixed(2)},
  grainScale = ${state.grain.scale.toFixed(1)},
  playing = ${state.animation.enabled ? "true" : "false"},
  className = "",
  style,
  children,
}: ${compName}Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    if (!gl) return;

    const compile = (type: number, src: string) => {
      const s = gl.createShader(type);
      if (!s) return null;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
    };
    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    const prog = vs && fs ? gl.createProgram() : null;
    if (!vs || !fs || !prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(prog, "a_position");

    const colorData = new Float32Array(18);
    const count = Math.min(6, Math.max(1, colors.length));
    for (let i = 0; i < 6; i++) {
      const [r, g, b] = hexToRgb01(colors[Math.min(i, count - 1)] || "#0F62FE");
      colorData[i * 3] = r; colorData[i * 3 + 1] = g; colorData[i * 3 + 2] = b;
    }

    let raf = 0;
    let t = 0;
    let last = performance.now();

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const draw = () => {
      gl.useProgram(prog);
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.enableVertexAttribArray(pos);
      gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
      gl.uniform1f(gl.getUniformLocation(prog, "u_time"), t);
      gl.uniform2f(gl.getUniformLocation(prog, "u_resolution"), canvas.width, canvas.height);
      gl.uniform3fv(gl.getUniformLocation(prog, "u_colors[0]"), colorData);
      gl.uniform1i(gl.getUniformLocation(prog, "u_colorCount"), count);
      gl.uniform1f(gl.getUniformLocation(prog, "u_speed"), speed);
      gl.uniform1f(gl.getUniformLocation(prog, "u_complexity"), complexity);
      gl.uniform1f(gl.getUniformLocation(prog, "u_scale"), scale);
      gl.uniform1f(gl.getUniformLocation(prog, "u_seed"), seed);
      gl.uniform1f(gl.getUniformLocation(prog, "u_zoom"), Math.max(1, zoom));
      gl.uniform1f(gl.getUniformLocation(prog, "u_grainAmount"), grainOpacity);
      gl.uniform1f(gl.getUniformLocation(prog, "u_grainScale"), grainScale);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    const loop = (now: number) => {
      if (document.visibilityState !== "hidden") {
        t += Math.min(0.1, (now - last) / 1000);
        draw();
      }
      last = now;
      if (playing) raf = requestAnimationFrame(loop);
    };

    const ro = new ResizeObserver(() => { resize(); draw(); });
    ro.observe(canvas);
    resize();
    draw();
    if (playing) raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      gl.deleteBuffer(buf);
    };
  }, [colors, speed, complexity, scale, seed, zoom, grainOpacity, grainScale, playing]);

  return (
    <div className={className} style={{ position: "relative", overflow: "hidden", ...style }}>
      <canvas ref={canvasRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }} />
      <div style={{ position: "relative", zIndex: 1 }}>{children}</div>
    </div>
  );
}`;
}

function generateReactCode(state: GradientStudioState): string {
  if (isShaderMode(state.mode)) {
    return generateReactShaderComponent(state);
  }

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
  const animated = state.animation.enabled;
  const duration = getCssAnimationDuration(state.animation.speed);
  const keyframeName = state.mode === "mesh" ? "mesh-breathe" : "gradient-flow";
  const keyframeCss =
    state.mode === "mesh"
      ? `@keyframes mesh-breathe { 0% { background-position: 0% 20%; } 50% { background-position: 100% 80%; } 100% { background-position: 20% 0%; } }`
      : `@keyframes gradient-flow { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }`;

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
        backgroundImage: "${bgImage}",${
          animated
            ? `
        backgroundSize: "${state.mode === "mesh" ? "135% 135%" : "200% 200%"}",
        animation: "${keyframeName} ${duration} ease infinite",`
            : ""
        }
        ...style,
      }}
    >${animated ? `\n      <style>{\`${keyframeCss}\`}</style>` : ""}${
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

function generateGlslCode(state: GradientStudioState): string {
  const colors = getShaderColors(state);
  if (state.mode === "aurora") {
    return buildStandaloneAuroraGlsl(colors, state.animation, state.grain);
  }
  if (state.mode === "liquid") {
    return buildStandaloneLiquidGlsl(colors, state.animation, state.grain);
  }

  const fmtVec3 = (hex: string) => {
    const { r, g, b } = hexToRgb(hex);
    return `vec3(${(r / 255).toFixed(3)}, ${(g / 255).toFixed(3)}, ${(b / 255).toFixed(3)})`;
  };
  const c0 = fmtVec3(colors[0] ?? "#0F62FE");
  const c1 = fmtVec3(colors[colors.length - 1] ?? "#8B5CF6");
  const rad = (((state.angle - 90) * Math.PI) / 180).toFixed(3);

  return `// Equivalent GLSL linear gradient snippet.
// Tip: Switch to Aurora or Liquid mode for full animated GPU shaders.
precision highp float;

uniform vec2 u_resolution;

void main() {
  vec2 uv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
  vec2 dir = vec2(cos(${rad}), sin(${rad}));
  float t = clamp(dot(uv - 0.5, dir) + 0.5, 0.0, 1.0);
  vec3 col = mix(${c0}, ${c1}, t);
  gl_FragColor = vec4(col, 1.0);
}`;
}

function generateHtmlCode(state: GradientStudioState): string {
  if (isShaderMode(state.mode)) {
    const colors = getShaderColors(state);
    const fragSource =
      state.mode === "liquid" ? LIQUID_FRAGMENT_SHADER : AURORA_FRAGMENT_SHADER;
    const grainOpacity = state.grain.enabled ? state.grain.opacity : 0;

    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Gradient Studio — ${state.mode === "aurora" ? "Aurora" : "Liquid"} Shader</title>
  <style>
    html, body { margin: 0; width: 100%; height: 100%; overflow: hidden; background: ${colors[0] ?? "#050816"}; }
    canvas { display: block; width: 100vw; height: 100vh; }
  </style>
</head>
<body>
  <canvas id="gradient-canvas"></canvas>
  <script>
    const canvas = document.getElementById("gradient-canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl");
    const VERT = "attribute vec2 a_position; void main() { gl_Position = vec4(a_position, 0.0, 1.0); }";
    const FRAG = ${JSON.stringify(fragSource)};
    const COLORS = ${JSON.stringify(colors)};
    const CFG = {
      speed: ${state.animation.speed.toFixed(2)},
      complexity: ${state.animation.complexity.toFixed(2)},
      scale: ${state.animation.scale.toFixed(2)},
      seed: ${Math.round(state.animation.seed)},
      zoom: ${(state.animation.zoom / 100).toFixed(2)},
      grainAmount: ${grainOpacity.toFixed(2)},
      grainScale: ${state.grain.scale.toFixed(2)},
      playing: ${state.animation.enabled ? "true" : "false"}
    };
    if (gl) {
      const compile = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
      const prog = gl.createProgram();
      gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
      gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
      gl.linkProgram(prog);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
      const pos = gl.getAttribLocation(prog, "a_position");
      const colorData = new Float32Array(18);
      for (let i = 0; i < 6; i++) {
        const hex = (COLORS[Math.min(i, COLORS.length - 1)] || "#0F62FE").replace("#", "");
        const n = parseInt(hex, 16) || 0;
        colorData[i*3] = ((n >> 16) & 255) / 255;
        colorData[i*3+1] = ((n >> 8) & 255) / 255;
        colorData[i*3+2] = (n & 255) / 255;
      }
      let t = 0, last = performance.now();
      const resize = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.max(1, Math.round(window.innerWidth * dpr));
        canvas.height = Math.max(1, Math.round(window.innerHeight * dpr));
        gl.viewport(0, 0, canvas.width, canvas.height);
      };
      const draw = () => {
        gl.useProgram(prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        gl.enableVertexAttribArray(pos);
        gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
        gl.uniform1f(gl.getUniformLocation(prog, "u_time"), t);
        gl.uniform2f(gl.getUniformLocation(prog, "u_resolution"), canvas.width, canvas.height);
        gl.uniform3fv(gl.getUniformLocation(prog, "u_colors[0]"), colorData);
        gl.uniform1i(gl.getUniformLocation(prog, "u_colorCount"), Math.min(6, COLORS.length));
        gl.uniform1f(gl.getUniformLocation(prog, "u_speed"), CFG.speed);
        gl.uniform1f(gl.getUniformLocation(prog, "u_complexity"), CFG.complexity);
        gl.uniform1f(gl.getUniformLocation(prog, "u_scale"), CFG.scale);
        gl.uniform1f(gl.getUniformLocation(prog, "u_seed"), CFG.seed);
        gl.uniform1f(gl.getUniformLocation(prog, "u_zoom"), CFG.zoom);
        gl.uniform1f(gl.getUniformLocation(prog, "u_grainAmount"), CFG.grainAmount);
        gl.uniform1f(gl.getUniformLocation(prog, "u_grainScale"), CFG.grainScale);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
      };
      const loop = (now) => {
        if (document.visibilityState !== "hidden") { t += Math.min(0.1, (now - last) / 1000); draw(); }
        last = now;
        if (CFG.playing) requestAnimationFrame(loop);
      };
      window.addEventListener("resize", () => { resize(); draw(); });
      resize(); draw();
      if (CFG.playing) requestAnimationFrame(loop);
    }
  </script>
</body>
</html>`;
  }

  const css = generateCssCode(state);
  const bodyContent =
    state.mode === "text"
      ? `<h1 class="gradient-text">${state.textConfig.text}</h1>`
      : `<div class="gradient-bg" style="width:100vw;height:100vh;"></div>`;
  const pageBg =
    state.mode === "text"
      ? state.textConfig.canvasBg === "dark"
        ? "#141311"
        : "#FFFFFF"
      : "#09090B";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Gradient Studio Export</title>
  <style>
    * { box-sizing: border-box; }
    html, body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: ${pageBg}; font-family: system-ui, -apple-system, sans-serif; }
${css
  .split("\n")
  .map((l) => `    ${l}`)
  .join("\n")}
  </style>
</head>
<body>
  ${bodyContent}
</body>
</html>`;
}

/**
 * Build a structured prompt ready to paste into AI coding assistants with
 * current gradient specifications, parameters, and self-contained implementation code.
 */
export function buildAiIntegrationPrompt(
  state: GradientStudioState,
  scene: PreviewScene,
  overlay: SceneOverlayConfig,
): string {
  const colors =
    state.mode === "mesh"
      ? [state.meshBaseColor, ...state.meshNodes.map((n) => n.color)]
      : state.stops.map((s) => s.color);
  const reactCode = generateReactCode(state);
  const cssCode = generateCssCode(state);

  return `# Gradient Studio Integration Prompt

Implement the following gradient surface in my project without adding heavy 3D libraries:

## Visual Specification
- **Mode**: \`${state.mode}\`${state.mode === "basic" ? ` (${state.basicType}, ${state.angle}°)` : ""}
- **Colors (HEX)**: ${colors.map((c) => `\`${c}\``).join(", ")}
- **Grain / Noise**: ${state.grain.enabled ? `Enabled (opacity: ${state.grain.opacity.toFixed(2)}, scale: ${state.grain.scale.toFixed(1)}x)` : "Disabled"}
- **Motion & Shader**: ${state.animation.enabled ? `Animated (speed: ${state.animation.speed.toFixed(1)}x)` : "Static / Paused"}${isShaderMode(state.mode) ? `, complexity: ${state.animation.complexity.toFixed(1)}, scale: ${state.animation.scale.toFixed(1)}x, zoom: ${state.animation.zoom}%, seed: ${state.animation.seed}` : ""}
- **Preview Scene**: \`${scene}\`${scene !== "clean" && scene !== "wallpaper" ? ` (text theme: ${overlay.theme}, overlay scrim: ${overlay.overlayOpacity}%)` : ""}

## Reference React (TSX) Implementation
\`\`\`tsx
${reactCode}
\`\`\`

## Equivalent CSS Reference
\`\`\`css
${cssCode}
\`\`\`

## Integration Notes
- Keep the component responsive with \`position: relative; overflow: hidden;\` and place foreground content inside a \`z-index: 1\` wrapper.
- Respect \`prefers-reduced-motion: reduce\` and pause \`requestAnimationFrame\` when \`document.visibilityState === "hidden"\`.`;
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
    case "glsl":
      return generateGlslCode(state);
    case "html":
      return generateHtmlCode(state);
    case "css":
    default:
      return generateCssCode(state);
  }
}
