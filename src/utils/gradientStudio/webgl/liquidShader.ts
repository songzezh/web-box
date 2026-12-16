/**
 * @file Native WebGL GLSL ES 1.00 Fragment Shader for Liquid Gradient mode.
 * Uses nested 2D Domain Warping (FBM) to fold 2..6 palette colors into organic
 * fluid silk, molten glass, or liquid ink surfaces with built-in film grain.
 *
 * 流体渐变（Liquid）原生 WebGL 片元着色器：基于分形布朗运动域扭曲（Domain Warping）将多色色组揉合为流动曲面，支持复杂度、缩放与内置颗粒噪点。
 */
import { hexToRgb } from "../../../features/color-palette/colorMath.ts";
import type {
  AnimationConfig,
  GrainConfig,
} from "../../../types/gradientStudio.ts";

export const LIQUID_FRAGMENT_SHADER = `precision highp float;

uniform float u_time;
uniform vec2 u_resolution;
uniform vec3 u_colors[6];
uniform int u_colorCount;
uniform float u_speed;
uniform float u_complexity;
uniform float u_scale;
uniform float u_seed;
uniform float u_zoom;
uniform float u_grainAmount;
uniform float u_grainScale;

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p = rot * p * 2.05 + vec2(5.2, 1.3);
    amp *= 0.5;
  }
  return value;
}

vec3 samplePalette(float t) {
  float c = clamp(t, 0.0, 1.0);
  int count = u_colorCount;
  if (count <= 1) return u_colors[0];
  float scaled = c * float(count - 1);
  vec3 col = u_colors[0];
  for (int i = 0; i < 5; i++) {
    if (i < count - 1) {
      float f = clamp(scaled - float(i), 0.0, 1.0);
      if (scaled >= float(i) && scaled <= float(i + 1)) {
        col = mix(u_colors[i], u_colors[i + 1], smoothstep(0.0, 1.0, f));
      }
    }
  }
  if (scaled >= float(count - 1)) {
    for (int i = 0; i < 6; i++) {
      if (i == count - 1) col = u_colors[i];
    }
  }
  return col;
}

void main() {
  vec2 rawUv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
  vec2 uv = (rawUv - 0.5) / max(u_zoom, 1.0) + 0.5;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5) * (1.8 * u_scale);

  float t = u_time * u_speed * 0.22 + u_seed * 0.191;
  float warpAmp = 0.65 + u_complexity * 0.38;

  // Two-stage FBM Domain Warping for organic liquid folds
  vec2 q = vec2(
    fbm(p + vec2(0.0, 0.0) + t * 0.35),
    fbm(p + vec2(5.2, 1.3) - t * 0.28)
  );
  vec2 r = vec2(
    fbm(p + warpAmp * q + vec2(1.7, 9.2) + t * 0.24),
    fbm(p + warpAmp * q + vec2(8.3, 2.8) - t * 0.31)
  );
  float f = fbm(p + warpAmp * r);

  float blendA = clamp(f * 1.15, 0.0, 1.0);
  float blendB = clamp(length(q) * 0.72, 0.0, 1.0);
  float blendC = clamp(0.5 + 0.5 * sin((r.x - r.y) * 3.14159 + t * 0.5), 0.0, 1.0);

  vec3 col = mix(samplePalette(blendA), samplePalette(blendB), 0.42);
  col = mix(col, samplePalette(blendC), 0.24 * smoothstep(0.2, 0.9, f));

  // Subtle specular ridge highlight
  float ridge = smoothstep(0.62, 0.92, f);
  col += ridge * 0.09;

  // Built-in film grain overlay
  if (u_grainAmount > 0.001) {
    vec2 grainCoord = floor(gl_FragCoord.xy / max(u_grainScale, 0.5));
    float g = hash21(grainCoord + fract(u_seed * 0.023)) - 0.5;
    col += g * u_grainAmount * 0.55;
  }

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

function formatVec3(hex: string): string {
  const { r, g, b } = hexToRgb(hex);
  return `vec3(${(r / 255).toFixed(3)}, ${(g / 255).toFixed(3)}, ${(b / 255).toFixed(3)})`;
}

/**
 * Build a self-contained GLSL Fragment Shader snippet (Shadertoy / WebGL ready)
 * for Liquid Domain Warping mode with current colors & parameters baked in.
 */
export function buildStandaloneLiquidGlsl(
  colors: readonly string[],
  animation: AnimationConfig,
  grain: GrainConfig,
): string {
  const safeColors = colors.slice(0, 6);
  const padded = Array.from({ length: 6 }, (_, i) =>
    formatVec3(safeColors[Math.min(i, safeColors.length - 1)] ?? "#0F62FE"),
  );
  const grainAmount = grain.enabled ? grain.opacity.toFixed(2) : "0.00";

  return `// Gradient Studio — Liquid Domain-Warping Fragment Shader (GLSL ES 1.00 / WebGL)
precision highp float;

uniform float u_time;
uniform vec2 u_resolution;

const float SPEED = ${animation.speed.toFixed(2)};
const float COMPLEXITY = ${animation.complexity.toFixed(2)};
const float SCALE = ${animation.scale.toFixed(2)};
const float SEED = ${animation.seed.toFixed(1)};
const float ZOOM = ${(animation.zoom / 100).toFixed(2)};
const float GRAIN_AMOUNT = ${grainAmount};
const float GRAIN_SCALE = ${grain.scale.toFixed(2)};
const int COLOR_COUNT = ${safeColors.length};

vec3 getColor(int idx) {
  if (idx == 0) return ${padded[0]};
  if (idx == 1) return ${padded[1]};
  if (idx == 2) return ${padded[2]};
  if (idx == 3) return ${padded[3]};
  if (idx == 4) return ${padded[4]};
  return ${padded[5]};
}

float hash21(vec2 p) {
  p = fract(p * vec2(127.1, 311.7));
  p += dot(p, p + 34.53);
  return fract(p.x * p.y);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float value = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    value += amp * noise(p);
    p = rot * p * 2.05 + vec2(5.2, 1.3);
    amp *= 0.5;
  }
  return value;
}

vec3 samplePalette(float t) {
  float scaled = clamp(t, 0.0, 1.0) * float(COLOR_COUNT - 1);
  vec3 col = getColor(0);
  for (int i = 0; i < 5; i++) {
    if (i < COLOR_COUNT - 1 && scaled >= float(i) && scaled <= float(i + 1)) {
      col = mix(getColor(i), getColor(i + 1), smoothstep(0.0, 1.0, scaled - float(i)));
    }
  }
  return col;
}

void main() {
  vec2 rawUv = gl_FragCoord.xy / max(u_resolution, vec2(1.0));
  vec2 uv = (rawUv - 0.5) / max(ZOOM, 1.0) + 0.5;
  float aspect = u_resolution.x / max(u_resolution.y, 1.0);
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5) * (1.8 * SCALE);
  float t = u_time * SPEED * 0.22 + SEED * 0.191;
  float warpAmp = 0.65 + COMPLEXITY * 0.38;

  vec2 q = vec2(fbm(p + t * 0.35), fbm(p + vec2(5.2, 1.3) - t * 0.28));
  vec2 r = vec2(
    fbm(p + warpAmp * q + vec2(1.7, 9.2) + t * 0.24),
    fbm(p + warpAmp * q + vec2(8.3, 2.8) - t * 0.31)
  );
  float f = fbm(p + warpAmp * r);

  vec3 col = mix(samplePalette(f * 1.15), samplePalette(length(q) * 0.72), 0.42);
  col = mix(col, samplePalette(0.5 + 0.5 * sin((r.x - r.y) * 3.14159 + t * 0.5)), 0.24 * smoothstep(0.2, 0.9, f));
  col += smoothstep(0.62, 0.92, f) * 0.09;

  if (GRAIN_AMOUNT > 0.001) {
    float g = hash21(floor(gl_FragCoord.xy / max(GRAIN_SCALE, 0.5)) + fract(SEED * 0.023)) - 0.5;
    col += g * GRAIN_AMOUNT * 0.55;
  }
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
}
