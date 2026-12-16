/**
 * @file Native WebGL GLSL ES 1.00 Fragment Shader for Aurora Gradient mode.
 * Renders luminous drifting aurora curtains via layered sine waves + 2D value noise,
 * multi-color palette sampling (2..6 stops), and built-in film grain dithering.
 *
 * 极光渐变（Aurora）原生 WebGL 片元着色器：基于多层正弦幕帘与轻量 2D 噪声叠加渲染发光极光带，支持 2~6 色实时平滑插值与着色器内胶片噪点。
 */
import { hexToRgb } from "../../../features/color-palette/colorMath.ts";
import type {
  AnimationConfig,
  GrainConfig,
} from "../../../types/gradientStudio.ts";

export const AURORA_FRAGMENT_SHADER = `precision highp float;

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
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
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
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * noise(p);
    p = rot * p * 2.02 + vec2(13.7, 7.3);
    amp *= 0.5;
  }
  return v;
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
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5) * u_scale;

  float t = u_time * u_speed * 0.28 + u_seed * 0.137;

  // Base atmospheric gradient anchored on first color
  vec3 baseCol = mix(u_colors[0], samplePalette(0.18), uv.y * 0.65);

  // Layered luminous aurora curtains
  vec3 accum = vec3(0.0);
  float totalGlow = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float freq = (1.35 + fi * 0.55) * (0.65 + u_complexity * 0.22);
    float wave = sin(p.x * freq + t * (1.0 + fi * 0.25) + fi * 2.1);
    float n = fbm(vec2(p.x * freq * 0.65 + t * 0.35 + fi * 3.1, p.y * 1.15 - t * 0.22));
    float ribbonCenter = wave * 0.22 + (n - 0.5) * (0.42 + u_complexity * 0.06) + (fi - 1.0) * 0.14;
    float dist = abs(p.y - ribbonCenter);
    float curtain = exp(-dist * (3.6 - fi * 0.45));
    float verticalFade = smoothstep(-0.65, 0.35, p.y + 0.25);
    float intensity = curtain * (0.55 + 0.55 * n) * verticalFade;

    float palettePos = clamp(0.22 + fi * 0.34 + 0.16 * sin(p.x * 0.9 + t + fi), 0.0, 1.0);
    vec3 ribbonCol = samplePalette(palettePos);
    accum += ribbonCol * intensity;
    totalGlow += intensity;
  }

  vec3 col = mix(baseCol, accum / max(totalGlow, 0.85), clamp(totalGlow * 0.78, 0.0, 1.0));
  col += accum * 0.24;

  // Built-in film grain overlay
  if (u_grainAmount > 0.001) {
    vec2 grainCoord = floor(gl_FragCoord.xy / max(u_grainScale, 0.5));
    float g = hash21(grainCoord + fract(u_seed * 0.017)) - 0.5;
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
 * with current normalized colors and parameters baked in.
 */
export function buildStandaloneAuroraGlsl(
  colors: readonly string[],
  animation: AnimationConfig,
  grain: GrainConfig,
): string {
  const safeColors = colors.slice(0, 6);
  const padded = Array.from({ length: 6 }, (_, i) =>
    formatVec3(safeColors[Math.min(i, safeColors.length - 1)] ?? "#0F62FE"),
  );
  const grainAmount = grain.enabled ? grain.opacity.toFixed(2) : "0.00";

  return `// Gradient Studio — Aurora Fragment Shader (GLSL ES 1.00 / WebGL)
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
  p = fract(p * vec2(234.34, 435.345));
  p += dot(p, p + 34.23);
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
  float v = 0.0;
  float amp = 0.5;
  mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
  for (int i = 0; i < 4; i++) {
    v += amp * noise(p);
    p = rot * p * 2.02 + vec2(13.7, 7.3);
    amp *= 0.5;
  }
  return v;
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
  vec2 p = vec2((uv.x - 0.5) * aspect, uv.y - 0.5) * SCALE;
  float t = u_time * SPEED * 0.28 + SEED * 0.137;

  vec3 baseCol = mix(getColor(0), samplePalette(0.18), uv.y * 0.65);
  vec3 accum = vec3(0.0);
  float totalGlow = 0.0;

  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float freq = (1.35 + fi * 0.55) * (0.65 + COMPLEXITY * 0.22);
    float wave = sin(p.x * freq + t * (1.0 + fi * 0.25) + fi * 2.1);
    float n = fbm(vec2(p.x * freq * 0.65 + t * 0.35 + fi * 3.1, p.y * 1.15 - t * 0.22));
    float center = wave * 0.22 + (n - 0.5) * (0.42 + COMPLEXITY * 0.06) + (fi - 1.0) * 0.14;
    float curtain = exp(-abs(p.y - center) * (3.6 - fi * 0.45));
    float intensity = curtain * (0.55 + 0.55 * n) * smoothstep(-0.65, 0.35, p.y + 0.25);
    accum += samplePalette(0.22 + fi * 0.34 + 0.16 * sin(p.x * 0.9 + t + fi)) * intensity;
    totalGlow += intensity;
  }

  vec3 col = mix(baseCol, accum / max(totalGlow, 0.85), clamp(totalGlow * 0.78, 0.0, 1.0)) + accum * 0.24;
  if (GRAIN_AMOUNT > 0.001) {
    float g = hash21(floor(gl_FragCoord.xy / max(GRAIN_SCALE, 0.5)) + fract(SEED * 0.017)) - 0.5;
    col += g * GRAIN_AMOUNT * 0.55;
  }
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;
}
