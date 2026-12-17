/**
 * @file Pure color math utilities: HEX/RGB/HSL/HSV/CMYK/OKLCH bidirectional conversion,
 * smart color input parsing (including CSS named colors & alpha), harmony palette
 * generation with lock preservation, tints/shades scale, and WCAG 2.1 contrast calculation.
 *
 * 纯函数色彩计算工具：支持 HEX/RGB/HSL/HSV/CMYK/OKLCH 全格式双向转换、智能粘贴解析（含透明度与 CSS 命名色）、五种色彩理论配色算法、锁定色块保持、9 阶明暗色带及 WCAG 2.1 对比度计算。
 */
import type {
  CmykColor,
  ColorPairing,
  ContrastResult,
  ConverterColorFormat,
  GradientDirection,
  HarmonyRule,
  HslColor,
  HsvColor,
  OklchColor,
  PaletteSwatch,
  ParsedColorResult,
  RgbColor,
  TintShadeStep,
  WcagLevel,
} from "./types.ts";

export const GRADIENT_DIRECTIONS: readonly GradientDirection[] = [
  "90deg",
  "135deg",
  "180deg",
  "radial",
] as const;

export const MIN_SWATCH_COUNT = 2;
export const MAX_SWATCH_COUNT = 8;
export const DEFAULT_SWATCH_COUNT = 5;
export const DEFAULT_BASE_COLOR = "#3B82F6";

export const HARMONY_RULES: readonly HarmonyRule[] = [
  "monochromatic",
  "analogous",
  "complementary",
  "split-complementary",
  "triadic",
  "tetradic",
  "compound",
  "shades",
] as const;

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalizeHue(hue: number): number {
  const mod = hue % 360;
  return mod < 0 ? mod + 360 : mod;
}

export function normalizeHex(hex: string): string | null {
  const cleaned = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split("")
      .map((ch) => ch + ch)
      .join("")
      .toUpperCase();
    return `#${expanded}`;
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  return null;
}

/**
 * Normalize 3/4/6/8-digit HEX strings (with or without leading `#`) into canonical
 * `#RRGGBB` and alpha in `[0, 1]`. Invalid strings return null.
 *
 * 规范化 3/4/6/8 位 HEX 字符串（可不带 `#`）为标准 `#RRGGBB` 及 `[0, 1]` 透明度；非法输入返回 null。
 */
export function normalizeHexWithAlpha(
  hex: string,
): { hex: string; alpha: number } | null {
  const cleaned = hex.trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split("")
      .map((ch) => ch + ch)
      .join("")
      .toUpperCase();
    return { hex: `#${expanded}`, alpha: 1 };
  }
  if (/^[0-9a-fA-F]{4}$/.test(cleaned)) {
    const [r, g, b, a] = cleaned.split("");
    const expanded = `${r}${r}${g}${g}${b}${b}`.toUpperCase();
    const alphaByte = Number.parseInt(`${a}${a}`, 16);
    return {
      hex: `#${expanded}`,
      alpha: Math.round((alphaByte / 255) * 1000) / 1000,
    };
  }
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return { hex: `#${cleaned.toUpperCase()}`, alpha: 1 };
  }
  if (/^[0-9a-fA-F]{8}$/.test(cleaned)) {
    const rgbHex = cleaned.slice(0, 6).toUpperCase();
    const alphaByte = Number.parseInt(cleaned.slice(6, 8), 16);
    return {
      hex: `#${rgbHex}`,
      alpha: Math.round((alphaByte / 255) * 1000) / 1000,
    };
  }
  return null;
}

function roundAlpha(alpha: number): number {
  return Math.round(clamp(alpha, 0, 1) * 100) / 100;
}

function hasTransparency(alpha?: number): alpha is number {
  return typeof alpha === "number" && Number.isFinite(alpha) && alpha < 0.999;
}

export function formatHex(hex: string, alpha?: number): string {
  const normalized = normalizeHex(hex) ?? DEFAULT_BASE_COLOR;
  if (!hasTransparency(alpha)) return normalized;
  const alphaByte = clamp(Math.round(alpha * 255), 0, 255)
    .toString(16)
    .padStart(2, "0")
    .toUpperCase();
  return `${normalized}${alphaByte}`;
}

export function hexToRgb(hex: string): RgbColor {
  const normalized = normalizeHex(hex) ?? DEFAULT_BASE_COLOR;
  const intVal = Number.parseInt(normalized.slice(1), 16);
  return {
    r: (intVal >> 16) & 255,
    g: (intVal >> 8) & 255,
    b: intVal & 255,
  };
}

export function rgbToHex({ r, g, b }: RgbColor): string {
  const toByte = (n: number) =>
    clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`.toUpperCase();
}

export function rgbToHsl({ r, g, b }: RgbColor): HslColor {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  const l = (max + min) / 2;

  let h = 0;
  let s = 0;

  if (delta !== 0) {
    s = delta / (1 - Math.abs(2 * l - 1));
    switch (max) {
      case rn:
        h = 60 * (((gn - bn) / delta) % 6);
        break;
      case gn:
        h = 60 * ((bn - rn) / delta + 2);
        break;
      default:
        h = 60 * ((rn - gn) / delta + 4);
        break;
    }
  }

  return {
    h: Math.round(normalizeHue(h)) % 360,
    s: Math.round(clamp(s * 100, 0, 100)),
    l: Math.round(clamp(l * 100, 0, 100)),
  };
}

export function hslToRgb({ h, s, l }: HslColor): RgbColor {
  const hn = normalizeHue(h);
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;

  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hn < 60) {
    r1 = c;
    g1 = x;
  } else if (hn < 120) {
    r1 = x;
    g1 = c;
  } else if (hn < 180) {
    g1 = c;
    b1 = x;
  } else if (hn < 240) {
    g1 = x;
    b1 = c;
  } else if (hn < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function hexToHsl(hex: string): HslColor {
  return rgbToHsl(hexToRgb(hex));
}

export function hslToHex(hsl: HslColor): string {
  return rgbToHex(hslToRgb(hsl));
}

export function formatRgb(hex: string, alpha?: number): string {
  const { r, g, b } = hexToRgb(hex);
  if (hasTransparency(alpha)) {
    return `rgba(${r}, ${g}, ${b}, ${roundAlpha(alpha)})`;
  }
  return `rgb(${r}, ${g}, ${b})`;
}

export function formatHsl(hex: string, alpha?: number): string {
  const { h, s, l } = hexToHsl(hex);
  if (hasTransparency(alpha)) {
    return `hsla(${h}, ${s}%, ${l}%, ${roundAlpha(alpha)})`;
  }
  return `hsl(${h}, ${s}%, ${l}%)`;
}

export function rgbToHsv({ r, g, b }: RgbColor): HsvColor {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;

  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;

  let h = 0;
  if (delta !== 0) {
    switch (max) {
      case rn:
        h = 60 * (((gn - bn) / delta) % 6);
        break;
      case gn:
        h = 60 * ((bn - rn) / delta + 2);
        break;
      default:
        h = 60 * ((rn - gn) / delta + 4);
        break;
    }
  }

  const s = max === 0 ? 0 : delta / max;
  const v = max;

  return {
    h: Math.round(normalizeHue(h)) % 360,
    s: Math.round(clamp(s * 100, 0, 100)),
    v: Math.round(clamp(v * 100, 0, 100)),
  };
}

export function hsvToRgb({ h, s, v }: HsvColor): RgbColor {
  const hn = normalizeHue(h);
  const sn = clamp(s, 0, 100) / 100;
  const vn = clamp(v, 0, 100) / 100;

  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;

  let r1 = 0;
  let g1 = 0;
  let b1 = 0;

  if (hn < 60) {
    r1 = c;
    g1 = x;
  } else if (hn < 120) {
    r1 = x;
    g1 = c;
  } else if (hn < 180) {
    g1 = c;
    b1 = x;
  } else if (hn < 240) {
    g1 = x;
    b1 = c;
  } else if (hn < 300) {
    r1 = x;
    b1 = c;
  } else {
    r1 = c;
    b1 = x;
  }

  return {
    r: clamp(Math.round((r1 + m) * 255), 0, 255),
    g: clamp(Math.round((g1 + m) * 255), 0, 255),
    b: clamp(Math.round((b1 + m) * 255), 0, 255),
  };
}

export function hexToHsv(hex: string): HsvColor {
  return rgbToHsv(hexToRgb(hex));
}

export function hsvToHex(hsv: HsvColor): string {
  return rgbToHex(hsvToRgb(hsv));
}

export function formatHsv(hex: string): string {
  const { h, s, v } = hexToHsv(hex);
  return `hsv(${h}, ${s}%, ${v}%)`;
}

export function rgbToCmyk({ r, g, b }: RgbColor): CmykColor {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;
  const k = 1 - Math.max(rn, gn, bn);
  if (k >= 1) {
    return { c: 0, m: 0, y: 0, k: 100 };
  }
  const denom = 1 - k;
  return {
    c: Math.round(clamp(((1 - rn - k) / denom) * 100, 0, 100)),
    m: Math.round(clamp(((1 - gn - k) / denom) * 100, 0, 100)),
    y: Math.round(clamp(((1 - bn - k) / denom) * 100, 0, 100)),
    k: Math.round(clamp(k * 100, 0, 100)),
  };
}

export function cmykToRgb({ c, m, y, k }: CmykColor): RgbColor {
  const cn = clamp(c, 0, 100) / 100;
  const mn = clamp(m, 0, 100) / 100;
  const yn = clamp(y, 0, 100) / 100;
  const kn = clamp(k, 0, 100) / 100;
  return {
    r: clamp(Math.round(255 * (1 - cn) * (1 - kn)), 0, 255),
    g: clamp(Math.round(255 * (1 - mn) * (1 - kn)), 0, 255),
    b: clamp(Math.round(255 * (1 - yn) * (1 - kn)), 0, 255),
  };
}

export function hexToCmyk(hex: string): CmykColor {
  return rgbToCmyk(hexToRgb(hex));
}

export function cmykToHex(cmyk: CmykColor): string {
  return rgbToHex(cmykToRgb(cmyk));
}

export function formatCmyk(hex: string): string {
  const { c, m, y, k } = hexToCmyk(hex);
  return `cmyk(${c}%, ${m}%, ${y}%, ${k}%)`;
}

function srgbChannelToLinear(channel: number): number {
  const v = clamp(channel, 0, 255) / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearChannelToSrgb(linear: number): number {
  const clamped = clamp(linear, 0, 1);
  const gamma =
    clamped <= 0.0031308
      ? 12.92 * clamped
      : 1.055 * Math.pow(clamped, 1 / 2.4) - 0.055;
  return clamp(Math.round(gamma * 255), 0, 255);
}

/**
 * Convert sRGB to OKLCH using Björn Ottosson's Oklab matrices.
 *
 * 按 Oklab 标准矩阵将 sRGB 转换至 OKLCH 色彩空间。
 */
export function rgbToOklch({ r, g, b }: RgbColor): OklchColor {
  const lr = srgbChannelToLinear(r);
  const lg = srgbChannelToLinear(g);
  const lb = srgbChannelToLinear(b);

  const l = 0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb;
  const m = 0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb;
  const s = 0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb;

  const lRoot = Math.cbrt(l);
  const mRoot = Math.cbrt(m);
  const sRoot = Math.cbrt(s);

  const L =
    0.2104542553 * lRoot + 0.793617785 * mRoot - 0.0040720468 * sRoot;
  const a =
    1.9779984951 * lRoot - 2.428592205 * mRoot + 0.4505937099 * sRoot;
  const bVal =
    0.0259040371 * lRoot + 0.7827717662 * mRoot - 0.808675766 * sRoot;

  const C = Math.sqrt(a * a + bVal * bVal);
  const H =
    C < 1e-5 ? 0 : normalizeHue((Math.atan2(bVal, a) * 180) / Math.PI);

  return {
    l: Math.round(clamp(L, 0, 1) * 1000) / 1000,
    c: Math.round(Math.max(0, C) * 1000) / 1000,
    h: C < 1e-5 ? 0 : Math.round(H * 10) / 10 % 360,
  };
}

export function oklchToRgb({ l, c, h }: OklchColor): RgbColor {
  const ln = clamp(l, 0, 1);
  const cn = Math.max(0, c);
  const rad = (normalizeHue(h) * Math.PI) / 180;
  const a = cn * Math.cos(rad);
  const bVal = cn * Math.sin(rad);

  const lRoot = ln + 0.3963377774 * a + 0.2158037573 * bVal;
  const mRoot = ln - 0.1055613458 * a - 0.0638541728 * bVal;
  const sRoot = ln - 0.0894841775 * a - 1.291485548 * bVal;

  const l3 = lRoot * lRoot * lRoot;
  const m3 = mRoot * mRoot * mRoot;
  const s3 = sRoot * sRoot * sRoot;

  const lr = +4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  const lg = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  const lb = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;

  return {
    r: linearChannelToSrgb(lr),
    g: linearChannelToSrgb(lg),
    b: linearChannelToSrgb(lb),
  };
}

export function hexToOklch(hex: string): OklchColor {
  return rgbToOklch(hexToRgb(hex));
}

export function oklchToHex(oklch: OklchColor): string {
  return rgbToHex(oklchToRgb(oklch));
}

export function formatOklch(hex: string, alpha?: number): string {
  const { l, c, h } = hexToOklch(hex);
  const lStr = Number(l.toFixed(3));
  const cStr = Number(c.toFixed(3));
  const hStr = Math.round(h);
  if (hasTransparency(alpha)) {
    return `oklch(${lStr} ${cStr} ${hStr} / ${roundAlpha(alpha)})`;
  }
  return `oklch(${lStr} ${cStr} ${hStr})`;
}

export function formatColorBySpace(
  hex: string,
  format: ConverterColorFormat,
  alpha?: number,
): string {
  switch (format) {
    case "hex":
      return formatHex(hex, alpha);
    case "rgb":
      return formatRgb(hex, alpha);
    case "hsl":
      return formatHsl(hex, alpha);
    case "hsv":
      return formatHsv(hex);
    case "cmyk":
      return formatCmyk(hex);
    case "oklch":
      return formatOklch(hex, alpha);
  }
}

/**
 * Standard CSS Color Module Level 4 named colors (lowercase -> uppercase #RRGGBB).
 *
 * 标准 CSS Color Level 4 命名色查找表。
 */
export const CSS_NAMED_COLORS: Readonly<Record<string, string>> = {
  aliceblue: "#F0F8FF",
  antiquewhite: "#FAEBD7",
  aqua: "#00FFFF",
  aquamarine: "#7FFFD4",
  azure: "#F0FFFF",
  beige: "#F5F5DC",
  bisque: "#FFE4C4",
  black: "#000000",
  blanchedalmond: "#FFEBCD",
  blue: "#0000FF",
  blueviolet: "#8A2BE2",
  brown: "#A52A2A",
  burlywood: "#DEB887",
  cadetblue: "#5F9EA0",
  chartreuse: "#7FFF00",
  chocolate: "#D2691E",
  coral: "#FF7F50",
  cornflowerblue: "#6495ED",
  cornsilk: "#FFF8DC",
  crimson: "#DC143C",
  cyan: "#00FFFF",
  darkblue: "#00008B",
  darkcyan: "#008B8B",
  darkgoldenrod: "#B8860B",
  darkgray: "#A9A9A9",
  darkgreen: "#006400",
  darkgrey: "#A9A9A9",
  darkkhaki: "#BDB76B",
  darkmagenta: "#8B008B",
  darkolivegreen: "#556B2F",
  darkorange: "#FF8C00",
  darkorchid: "#9932CC",
  darkred: "#8B0000",
  darksalmon: "#E9967A",
  darkseagreen: "#8FBC8F",
  darkslateblue: "#483D8B",
  darkslategray: "#2F4F4F",
  darkslategrey: "#2F4F4F",
  darkturquoise: "#00CED1",
  darkviolet: "#9400D3",
  deeppink: "#FF1493",
  deepskyblue: "#00BFFF",
  dimgray: "#696969",
  dimgrey: "#696969",
  dodgerblue: "#1E90FF",
  firebrick: "#B22222",
  floralwhite: "#FFFAF0",
  forestgreen: "#228B22",
  fuchsia: "#FF00FF",
  gainsboro: "#DCDCDC",
  ghostwhite: "#F8F8FF",
  gold: "#FFD700",
  goldenrod: "#DAA520",
  gray: "#808080",
  green: "#008000",
  greenyellow: "#ADFF2F",
  grey: "#808080",
  honeydew: "#F0FFF0",
  hotpink: "#FF69B4",
  indianred: "#CD5C5C",
  indigo: "#4B0082",
  ivory: "#FFFFF0",
  khaki: "#F0E68C",
  lavender: "#E6E6FA",
  lavenderblush: "#FFF0F5",
  lawngreen: "#7CFC00",
  lemonchiffon: "#FFFACD",
  lightblue: "#ADD8E6",
  lightcoral: "#F08080",
  lightcyan: "#E0FFFF",
  lightgoldenrodyellow: "#FAFAD2",
  lightgray: "#D3D3D3",
  lightgreen: "#90EE90",
  lightgrey: "#D3D3D3",
  lightpink: "#FFB6C1",
  lightsalmon: "#FFA07A",
  lightseagreen: "#20B2AA",
  lightskyblue: "#87CEFA",
  lightslategray: "#778899",
  lightslategrey: "#778899",
  lightsteelblue: "#B0C4DE",
  lightyellow: "#FFFFE0",
  lime: "#00FF00",
  limegreen: "#32CD32",
  linen: "#FAF0E6",
  magenta: "#FF00FF",
  maroon: "#800000",
  mediumaquamarine: "#66CDAA",
  mediumblue: "#0000CD",
  mediumorchid: "#BA55D3",
  mediumpurple: "#9370DB",
  mediumseagreen: "#3CB371",
  mediumslateblue: "#7B68EE",
  mediumspringgreen: "#00FA9A",
  mediumturquoise: "#48D1CC",
  mediumvioletred: "#C71585",
  midnightblue: "#191970",
  mintcream: "#F5FFFA",
  mistyrose: "#FFE4E1",
  moccasin: "#FFE4B5",
  navajowhite: "#FFDEAD",
  navy: "#000080",
  oldlace: "#FDF5E6",
  olive: "#808000",
  olivedrab: "#6B8E23",
  orange: "#FFA500",
  orangered: "#FF4500",
  orchid: "#DA70D6",
  palegoldenrod: "#EEE8AA",
  palegreen: "#98FB98",
  paleturquoise: "#AFEEEE",
  palevioletred: "#DB7093",
  papayawhip: "#FFEFD5",
  peachpuff: "#FFDAB9",
  peru: "#CD853F",
  pink: "#FFC0CB",
  plum: "#DDA0DD",
  powderblue: "#B0E0E6",
  purple: "#800080",
  rebeccapurple: "#663399",
  red: "#FF0000",
  rosybrown: "#BC8F8F",
  royalblue: "#4169E1",
  saddlebrown: "#8B4513",
  salmon: "#FA8072",
  sandybrown: "#F4A460",
  seagreen: "#2E8B57",
  seashell: "#FFF5EE",
  sienna: "#A0522D",
  silver: "#C0C0C0",
  skyblue: "#87CEEB",
  slateblue: "#6A5ACD",
  slategray: "#708090",
  slategrey: "#708090",
  snow: "#FFFAFA",
  springgreen: "#00FF7F",
  steelblue: "#4682B4",
  tan: "#D2B48C",
  teal: "#008080",
  thistle: "#D8BFD8",
  tomato: "#FF6347",
  turquoise: "#40E0D0",
  violet: "#EE82EE",
  wheat: "#F5DEB3",
  white: "#FFFFFF",
  whitesmoke: "#F5F5F5",
  yellow: "#FFFF00",
  yellowgreen: "#9ACD32",
};

function parseAlphaToken(raw?: string): number | null {
  if (raw === undefined) return 1;
  const token = raw.trim();
  if (!token) return 1;
  if (token.endsWith("%")) {
    const pct = Number(token.slice(0, -1));
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) return null;
    return Math.round((pct / 100) * 1000) / 1000;
  }
  const num = Number(token);
  if (!Number.isFinite(num) || num < 0 || num > 1) return null;
  return Math.round(num * 1000) / 1000;
}

/**
 * Smart color parser supporting HEX (3/4/6/8 digits, with/without `#`), RGB/RGBA,
 * HSL/HSLA, HSV/HSB, CMYK, OKLCH, and CSS named colors. Returns canonical `#RRGGBB`,
 * alpha in `[0, 1]`, and detected format; returns null on invalid input.
 *
 * 智能色彩解析入口：支持 3/4/6/8 位 HEX（可不带 `#`）、RGB/RGBA、HSL/HSLA、HSV/HSB、CMYK、OKLCH 及 CSS 命名色，返回规范 `#RRGGBB`、透明度与识别格式；非法输入返回 null。
 */
export function parseColorSmart(raw: string): ParsedColorResult | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // 1. CSS named colors (strict alphabetic token)
  if (/^[a-zA-Z]+$/.test(trimmed)) {
    const namedHex = CSS_NAMED_COLORS[trimmed.toLowerCase()];
    if (namedHex) {
      return { hex: namedHex, alpha: 1, format: "named" };
    }
  }

  // 2. HEX (3, 4, 6, or 8 digits with optional #)
  const hexParsed = normalizeHexWithAlpha(trimmed);
  if (hexParsed) {
    return { hex: hexParsed.hex, alpha: hexParsed.alpha, format: "hex" };
  }

  // 3. RGB / RGBA (comma or space-separated, optional alpha via `,` or `/`)
  const rgbMatch = trimmed.match(
    /^rgba?\(\s*(\d{1,3}(?:\.\d+)?)\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)\s*[,\s]\s*(\d{1,3}(?:\.\d+)?)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i,
  );
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    const alpha = parseAlphaToken(rgbMatch[4]);
    if (
      alpha !== null &&
      r >= 0 &&
      r <= 255 &&
      g >= 0 &&
      g <= 255 &&
      b >= 0 &&
      b <= 255
    ) {
      return { hex: rgbToHex({ r, g, b }), alpha, format: "rgb" };
    }
    return null;
  }

  // 4. HSL / HSLA
  const hslMatch = trimmed.match(
    /^hsla?\(\s*(-?\d+(?:\.\d+)?)(?:deg)?\s*[,\s]\s*(\d+(?:\.\d+)?)%?\s*[,\s]\s*(\d+(?:\.\d+)?)%?(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i,
  );
  if (hslMatch) {
    const h = Number(hslMatch[1]);
    const s = Number(hslMatch[2]);
    const l = Number(hslMatch[3]);
    const alpha = parseAlphaToken(hslMatch[4]);
    if (alpha !== null && s >= 0 && s <= 100 && l >= 0 && l <= 100) {
      return { hex: hslToHex({ h, s, l }), alpha, format: "hsl" };
    }
    return null;
  }

  // 5. HSV / HSB
  const hsvMatch = trimmed.match(
    /^hs[vb]a?\(\s*(-?\d+(?:\.\d+)?)(?:deg)?\s*[,\s]\s*(\d+(?:\.\d+)?)%?\s*[,\s]\s*(\d+(?:\.\d+)?)%?(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i,
  );
  if (hsvMatch) {
    const h = Number(hsvMatch[1]);
    const s = Number(hsvMatch[2]);
    const v = Number(hsvMatch[3]);
    const alpha = parseAlphaToken(hsvMatch[4]);
    if (alpha !== null && s >= 0 && s <= 100 && v >= 0 && v <= 100) {
      return { hex: hsvToHex({ h, s, v }), alpha, format: "hsv" };
    }
    return null;
  }

  // 6. CMYK
  const cmykMatch = trimmed.match(
    /^cmyk\(\s*(\d+(?:\.\d+)?)%?\s*[,\s]\s*(\d+(?:\.\d+)?)%?\s*[,\s]\s*(\d+(?:\.\d+)?)%?\s*[,\s]\s*(\d+(?:\.\d+)?)%?\s*\)$/i,
  );
  if (cmykMatch) {
    const c = Number(cmykMatch[1]);
    const m = Number(cmykMatch[2]);
    const y = Number(cmykMatch[3]);
    const k = Number(cmykMatch[4]);
    if (
      c >= 0 &&
      c <= 100 &&
      m >= 0 &&
      m <= 100 &&
      y >= 0 &&
      y <= 100 &&
      k >= 0 &&
      k <= 100
    ) {
      return { hex: cmykToHex({ c, m, y, k }), alpha: 1, format: "cmyk" };
    }
    return null;
  }

  // 7. OKLCH (supports decimal L in 0..1 or percentage L in 0%..100%)
  const oklchMatch = trimmed.match(
    /^oklch\(\s*(\d*\.?\d+%?)\s*[,\s]\s*(\d*\.?\d+)\s*[,\s]\s*(-?\d+(?:\.\d+)?)(?:deg)?(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/i,
  );
  if (oklchMatch) {
    const rawL = oklchMatch[1];
    const l = rawL.endsWith("%") ? Number(rawL.slice(0, -1)) / 100 : Number(rawL);
    const c = Number(oklchMatch[2]);
    const h = Number(oklchMatch[3]);
    const alpha = parseAlphaToken(oklchMatch[4]);
    if (
      alpha !== null &&
      Number.isFinite(l) &&
      l >= 0 &&
      l <= 1 &&
      Number.isFinite(c) &&
      c >= 0 &&
      c <= 0.5 &&
      Number.isFinite(h)
    ) {
      return { hex: oklchToHex({ l, c, h }), alpha, format: "oklch" };
    }
    return null;
  }

  return null;
}

/**
 * Parse HEX, RGB, HSL, HSV, CMYK, OKLCH, or CSS named color strings into a canonical
 * `#RRGGBB` value; invalid strings return null.
 *
 * 解析用户输入的各格式颜色字符串并规范化为 #RRGGBB；无效时返回 null。
 */
export function parseColorInput(raw: string): string | null {
  return parseColorSmart(raw)?.hex ?? null;
}

/**
 * Generate a 9-step tints & shades ramp (100..900) anchored on the current color's
 * hue & saturation, inserting the exact input color at its nearest lightness slot.
 *
 * 生成以当前色相/饱和度为锚点的 9 阶明暗色带（100～900），并将当前颜色精准落位至最接近的明度阶梯。
 */
export function generateTintsAndShades(hex: string): TintShadeStep[] {
  const normalized = normalizeHex(hex) ?? DEFAULT_BASE_COLOR;
  const hsl = hexToHsl(normalized);
  const targetLightnesses = [95, 86, 74, 62, 50, 38, 26, 16, 8];

  let closestIndex = 0;
  let closestDist = Number.POSITIVE_INFINITY;
  targetLightnesses.forEach((lVal, idx) => {
    const dist = Math.abs(lVal - hsl.l);
    if (dist < closestDist) {
      closestDist = dist;
      closestIndex = idx;
    }
  });

  return targetLightnesses.map((lVal, idx) => {
    if (idx === closestIndex) {
      return {
        hex: normalized,
        step: (idx + 1) * 100,
        isCurrent: true,
      };
    }
    const satAdjust = lVal >= 86 ? -8 : lVal <= 16 ? 4 : 0;
    const stepHex = hslToHex({
      h: hsl.h,
      s: hsl.s === 0 ? 0 : clamp(hsl.s + satAdjust, 4, 100),
      l: lVal,
    });
    return {
      hex: stepHex,
      step: (idx + 1) * 100,
      isCurrent: false,
    };
  });
}

/**
 * WCAG 2.1 relative luminance for an sRGB color.
 *
 * 按 WCAG 2.1 规范计算 sRGB 相对亮度。
 */
export function getRelativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const linearize = (channel: number) => {
    const srgb = channel / 255;
    return srgb <= 0.03928
      ? srgb / 12.92
      : Math.pow((srgb + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

/**
 * WCAG 2.1 contrast ratio between two HEX colors, rounded to 2 decimals.
 *
 * 计算两个 HEX 颜色之间的 WCAG 2.1 对比度。
 */
export function getContrastRatio(
  foregroundHex: string,
  backgroundHex: string,
): number {
  const l1 = getRelativeLuminance(foregroundHex);
  const l2 = getRelativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function evaluateWcag(
  foregroundHex: string,
  backgroundHex: string,
): ContrastResult {
  const ratio = getContrastRatio(foregroundHex, backgroundHex);
  const aaaNormal = ratio >= 7;
  const aaNormal = ratio >= 4.5;
  const aaaLarge = ratio >= 4.5;
  const aaLarge = ratio >= 3;

  let level: WcagLevel = "Fail";
  if (aaaNormal) level = "AAA";
  else if (aaNormal) level = "AA";
  else if (aaLarge) level = "AA-Large";

  return {
    ratio,
    aaNormal,
    aaaNormal,
    aaLarge,
    aaaLarge,
    level,
  };
}

/**
 * Pick high-contrast ink color (#1C1917 or #FFFFFF) for labels placed on top of a swatch.
 *
 * 为色块上的前景文字自动选择对比度更高的深色或白色。
 */
export function getReadableTextColor(
  backgroundHex: string,
): "#FFFFFF" | "#1C1917" {
  const whiteContrast = getContrastRatio("#FFFFFF", backgroundHex);
  const darkContrast = getContrastRatio("#1C1917", backgroundHex);
  return whiteContrast >= darkContrast ? "#FFFFFF" : "#1C1917";
}

/**
 * Generate a balanced color palette using classical color harmony rules.
 *
 * 基于指定主色、配色理论与色块数量生成协调色板（支持 3～6 个色块）。
 */
export function generateHarmonyColors(
  baseHex: string,
  rule: HarmonyRule,
  count: number = DEFAULT_SWATCH_COUNT,
): string[] {
  const targetCount = clamp(
    Math.round(count),
    MIN_SWATCH_COUNT,
    MAX_SWATCH_COUNT,
  );
  const normalizedBase = normalizeHex(baseHex) ?? DEFAULT_BASE_COLOR;
  const base = hexToHsl(normalizedBase);
  const safeS = base.s < 8 ? 12 : base.s;

  const make = (hOffset: number, sDelta: number, lValue: number): string =>
    hslToHex({
      h: normalizeHue(base.h + hOffset),
      s: clamp(safeS + sDelta, 8, 96),
      l: clamp(lValue, 12, 92),
    });

  let candidates: string[];

  switch (rule) {
    case "monochromatic": {
      const lStepsByCount: Record<number, number[]> = {
        2: [base.l, clamp(base.l > 55 ? base.l - 28 : base.l + 28, 16, 88)],
        3: [clamp(base.l - 22, 14, 42), base.l, clamp(base.l + 24, 58, 90)],
        4: [
          clamp(base.l - 26, 14, 34),
          clamp(base.l - 10, 26, 48),
          base.l,
          clamp(base.l + 24, 62, 90),
        ],
        5: [
          clamp(base.l - 28, 12, 30),
          clamp(base.l - 14, 24, 44),
          base.l,
          clamp(base.l + 16, 56, 78),
          clamp(base.l + 30, 74, 92),
        ],
        6: [
          clamp(base.l - 30, 12, 26),
          clamp(base.l - 18, 22, 38),
          clamp(base.l - 6, 34, 50),
          base.l,
          clamp(base.l + 16, 58, 76),
          clamp(base.l + 30, 76, 92),
        ],
        7: [
          clamp(base.l - 34, 12, 24),
          clamp(base.l - 22, 20, 34),
          clamp(base.l - 10, 30, 46),
          base.l,
          clamp(base.l + 12, 54, 70),
          clamp(base.l + 24, 68, 82),
          clamp(base.l + 34, 80, 93),
        ],
        8: [
          clamp(base.l - 36, 12, 22),
          clamp(base.l - 26, 18, 30),
          clamp(base.l - 16, 26, 40),
          clamp(base.l - 6, 36, 50),
          base.l,
          clamp(base.l + 12, 56, 70),
          clamp(base.l + 24, 70, 82),
          clamp(base.l + 34, 82, 93),
        ],
      };
      const steps = lStepsByCount[targetCount];
      candidates = steps.map((lVal, index) => {
        if (
          Math.abs(lVal - base.l) < 1 &&
          index === Math.floor(steps.length / 2)
        ) {
          return normalizedBase;
        }
        const sShift = lVal > 75 ? -10 : lVal < 25 ? 6 : 0;
        return hslToHex({
          h: base.h,
          s: clamp(base.s + sShift, 4, 98),
          l: lVal,
        });
      });
      // Ensure exact base color appears cleanly.
      const baseIndex = targetCount === 2 ? 0 : Math.floor(targetCount / 2);
      candidates[baseIndex] = normalizedBase;
      return candidates;
    }

    case "analogous": {
      const offsets: Record<number, number[]> = {
        2: [0, 30],
        3: [-30, 0, 30],
        4: [-36, -12, 12, 36],
        5: [-40, -20, 0, 20, 40],
        6: [-45, -27, -9, 9, 27, 45],
        7: [-48, -32, -16, 0, 16, 32, 48],
        8: [-52, -37, -22, -7, 8, 23, 38, 53],
      };
      const hues = offsets[targetCount];
      candidates = hues.map((offset, idx) => {
        if (offset === 0) return normalizedBase;
        const lAdjust = idx % 2 === 0 ? -4 : 6;
        return make(
          offset,
          idx === 0 || idx === hues.length - 1 ? -6 : 2,
          base.l + lAdjust,
        );
      });
      if (targetCount === 4) candidates[1] = normalizedBase;
      if (targetCount === 6) candidates[2] = normalizedBase;
      if (targetCount === 8) candidates[3] = normalizedBase;
      return candidates;
    }

    case "complementary": {
      const baseLight = make(0, -10, clamp(base.l + 24, 66, 90));
      const baseDark = make(0, 6, clamp(base.l - 18, 16, 40));
      const compMain = make(180, 0, clamp(base.l, 32, 62));
      const compLight = make(180, -8, clamp(base.l + 22, 66, 88));
      const compDark = make(180, 6, clamp(base.l - 18, 18, 42));
      const baseSoft = make(0, -22, clamp(base.l + 32, 78, 93));
      const compSoft = make(180, -20, clamp(base.l + 30, 76, 92));
      const full =
        targetCount === 2
          ? [normalizedBase, compMain]
          : [
              normalizedBase,
              baseLight,
              compMain,
              compLight,
              baseDark,
              compDark,
              baseSoft,
              compSoft,
            ];
      return full.slice(0, targetCount);
    }

    case "split-complementary": {
      const splitA = make(150, 0, clamp(base.l, 34, 64));
      const splitB = make(210, 0, clamp(base.l, 34, 64));
      const baseTint = make(0, -12, clamp(base.l + 24, 68, 90));
      const baseShade = make(0, 6, clamp(base.l - 20, 16, 38));
      const splitATint = make(150, -10, clamp(base.l + 20, 64, 86));
      const splitBTint = make(210, -10, clamp(base.l + 20, 64, 86));
      const splitAShade = make(150, 4, clamp(base.l - 18, 18, 40));
      const full = [
        normalizedBase,
        splitA,
        splitB,
        baseTint,
        baseShade,
        splitATint,
        splitBTint,
        splitAShade,
      ];
      return full.slice(0, targetCount);
    }

    case "triadic": {
      const triadA = make(120, 0, clamp(base.l, 34, 64));
      const triadB = make(240, 0, clamp(base.l, 34, 64));
      const baseTint = make(0, -10, clamp(base.l + 24, 68, 90));
      const triadATint = make(120, -10, clamp(base.l + 20, 64, 86));
      const triadBShade = make(240, 4, clamp(base.l - 18, 18, 42));
      const baseShade = make(0, 6, clamp(base.l - 20, 16, 38));
      const triadBTint = make(240, -10, clamp(base.l + 22, 66, 88));
      const full = [
        normalizedBase,
        triadA,
        triadB,
        baseTint,
        triadATint,
        triadBShade,
        baseShade,
        triadBTint,
      ];
      return full.slice(0, targetCount);
    }

    case "tetradic": {
      const quadA = make(90, -4, clamp(base.l + 4, 34, 68));
      const quadB = make(180, -4, clamp(base.l, 32, 64));
      const quadC = make(270, -4, clamp(base.l - 4, 28, 62));
      const baseTint = make(0, -12, clamp(base.l + 24, 68, 90));
      const compShade = make(180, 4, clamp(base.l - 18, 18, 42));
      const quadATint = make(90, -12, clamp(base.l + 22, 66, 88));
      const quadCShade = make(270, 4, clamp(base.l - 20, 16, 38));
      const full = [
        normalizedBase,
        quadA,
        quadB,
        quadC,
        baseTint,
        compShade,
        quadATint,
        quadCShade,
      ];
      return full.slice(0, targetCount);
    }

    case "compound": {
      const adj = make(30, -4, clamp(base.l + 6, 36, 70));
      const flankA = make(150, -4, clamp(base.l + 2, 34, 66));
      const flankB = make(195, -6, clamp(base.l - 6, 26, 60));
      const baseTint = make(0, -14, clamp(base.l + 24, 70, 92));
      const deepAnchor = make(195, 2, clamp(base.l - 22, 16, 38));
      const adjTint = make(30, -12, clamp(base.l + 22, 68, 90));
      const flankATint = make(150, -10, clamp(base.l + 20, 66, 88));
      const full = [
        normalizedBase,
        adj,
        flankA,
        flankB,
        baseTint,
        deepAnchor,
        adjTint,
        flankATint,
      ];
      return full.slice(0, targetCount);
    }

    case "shades": {
      const lStepsByCount: Record<number, number[]> = {
        2: [base.l, clamp(base.l > 55 ? base.l - 26 : base.l + 26, 14, 88)],
        3: [clamp(base.l + 24, 68, 90), base.l, clamp(base.l - 24, 14, 38)],
        4: [
          clamp(base.l + 26, 72, 92),
          base.l,
          clamp(base.l - 14, 28, 48),
          clamp(base.l - 28, 12, 30),
        ],
        5: [
          clamp(base.l + 30, 78, 92),
          clamp(base.l + 15, 60, 76),
          base.l,
          clamp(base.l - 16, 26, 44),
          clamp(base.l - 30, 12, 26),
        ],
        6: [
          clamp(base.l + 32, 80, 93),
          clamp(base.l + 18, 64, 78),
          base.l,
          clamp(base.l - 10, 34, 50),
          clamp(base.l - 22, 22, 36),
          clamp(base.l - 32, 11, 24),
        ],
        7: [
          clamp(base.l + 34, 82, 94),
          clamp(base.l + 22, 70, 82),
          clamp(base.l + 10, 56, 68),
          base.l,
          clamp(base.l - 12, 32, 46),
          clamp(base.l - 24, 20, 34),
          clamp(base.l - 34, 10, 22),
        ],
        8: [
          clamp(base.l + 36, 84, 94),
          clamp(base.l + 26, 74, 84),
          clamp(base.l + 16, 62, 74),
          clamp(base.l + 6, 52, 62),
          base.l,
          clamp(base.l - 12, 32, 46),
          clamp(base.l - 24, 20, 34),
          clamp(base.l - 34, 10, 22),
        ],
      };
      const steps = lStepsByCount[targetCount];
      const baseIndex = targetCount === 2 ? 0 : Math.floor(targetCount / 2);
      candidates = steps.map((lVal, idx) =>
        idx === baseIndex
          ? normalizedBase
          : hslToHex({ h: base.h, s: base.s, l: Math.round(lVal) }),
      );
      return candidates;
    }
  }
}

/**
 * Generate a vibrant, well-balanced random HEX color suitable as a palette seed.
 *
 * 生成饱和度与亮度均衡的随机主色，避免过灰或纯黑/纯白。
 */
export function generateRandomHex(random: () => number = Math.random): string {
  const h = Math.floor(random() * 360);
  const s = Math.floor(42 + random() * 44);
  const l = Math.floor(34 + random() * 28);
  return hslToHex({ h, s, l });
}

export function createSwatchId(index: number): string {
  return `swatch-${index + 1}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Regenerate palette swatches while preserving any locked swatches in place.
 *
 * 根据主色、配色方案和目标数量刷新色板，同时保留已锁定色块的颜色与锁定状态。
 */
export function applyHarmonyWithLocks(
  baseHex: string,
  rule: HarmonyRule,
  current: PaletteSwatch[],
  targetCount: number = current.length || DEFAULT_SWATCH_COUNT,
): PaletteSwatch[] {
  const count = clamp(targetCount, MIN_SWATCH_COUNT, MAX_SWATCH_COUNT);
  const generated = generateHarmonyColors(baseHex, rule, count);

  return generated.map((hex, idx) => {
    const existing = current[idx];
    if (existing?.locked) {
      return existing;
    }
    return {
      id: existing?.id ?? createSwatchId(idx),
      hex,
      locked: false,
    };
  });
}

/**
 * Resize the current palette between 3 and 6 swatches while keeping existing swatches intact.
 *
 * 调整色板色块数量（3～6 个），尽量保留现有色块与锁定状态。
 */
export function resizeSwatches(
  current: PaletteSwatch[],
  targetCount: number,
  baseHex: string,
  rule: HarmonyRule,
): PaletteSwatch[] {
  const count = clamp(targetCount, MIN_SWATCH_COUNT, MAX_SWATCH_COUNT);
  if (count === current.length) return current;
  if (count < current.length) {
    return current.slice(0, count);
  }
  const generated = generateHarmonyColors(baseHex, rule, count);
  const next = [...current];
  for (let idx = current.length; idx < count; idx++) {
    next.push({
      id: createSwatchId(idx),
      hex: generated[idx] ?? generateRandomHex(),
      locked: false,
    });
  }
  return next;
}

/**
 * Build a CSS gradient value (linear or radial) for an ordered list of HEX colors.
 *
 * 根据颜色列表、方向/类型及是否反转，生成 CSS `linear-gradient` 或 `radial-gradient` 表达式。
 */
export function buildGradientValue(
  colors: readonly string[],
  direction: GradientDirection = "135deg",
  reversed = false,
): string {
  const ordered = reversed ? [...colors].reverse() : [...colors];
  const stops = ordered.length > 0 ? ordered : [DEFAULT_BASE_COLOR];
  if (stops.length === 1) return stops[0];
  if (direction === "radial") {
    return `radial-gradient(circle, ${stops.join(", ")})`;
  }
  return `linear-gradient(${direction}, ${stops.join(", ")})`;
}

export function buildGradientCss(
  colors: readonly string[],
  direction: GradientDirection = "135deg",
  reversed = false,
): string {
  return `background: ${buildGradientValue(colors, direction, reversed)};`;
}

/**
 * Interpolate `steps` discrete HEX colors between `startHex` and `endHex` (clamped 2..12).
 * Uses smooth sRGB linear interpolation or shortest-arc HSL interpolation.
 *
 * 在起止色之间生成指定阶数的离散过渡色（默认 sRGB 线性插值，可选最短弧 HSL 插值）。
 */
export function interpolateHexColors(
  startHex: string,
  endHex: string,
  steps = 7,
  mode: "rgb" | "hsl" = "rgb",
): string[] {
  const count = clamp(Math.round(steps), 2, 12);
  const startNorm = normalizeHex(startHex) ?? DEFAULT_BASE_COLOR;
  const endNorm = normalizeHex(endHex) ?? DEFAULT_BASE_COLOR;

  if (mode === "hsl") {
    const a = hexToHsl(startNorm);
    const b = hexToHsl(endNorm);
    let deltaH = b.h - a.h;
    if (deltaH > 180) deltaH -= 360;
    if (deltaH < -180) deltaH += 360;

    return Array.from({ length: count }, (_, idx) => {
      if (idx === 0) return startNorm;
      if (idx === count - 1) return endNorm;
      const t = idx / (count - 1);
      return hslToHex({
        h: normalizeHue(a.h + deltaH * t),
        s: a.s + (b.s - a.s) * t,
        l: a.l + (b.l - a.l) * t,
      });
    });
  }

  const a = hexToRgb(startNorm);
  const b = hexToRgb(endNorm);
  return Array.from({ length: count }, (_, idx) => {
    if (idx === 0) return startNorm;
    if (idx === count - 1) return endNorm;
    const t = idx / (count - 1);
    return rgbToHex({
      r: a.r + (b.r - a.r) * t,
      g: a.g + (b.g - a.g) * t,
      b: a.b + (b.b - a.b) * t,
    });
  });
}

/**
 * Generate all ordered foreground/background pairings within a palette, evaluated with
 * WCAG 2.1 contrast and sorted from highest contrast ratio to lowest.
 *
 * 枚举色板内全部两两前景/背景组合并计算 WCAG 2.1 对比度，按对比度从高到低排序。
 */
export function generateColorPairings(
  colors: readonly { hex: string; name?: string }[],
): ColorPairing[] {
  const normalized = colors.map((item) => ({
    hex: normalizeHex(item.hex) ?? DEFAULT_BASE_COLOR,
    name: item.name,
  }));
  const pairings: ColorPairing[] = [];
  for (let bgIdx = 0; bgIdx < normalized.length; bgIdx++) {
    for (let fgIdx = 0; fgIdx < normalized.length; fgIdx++) {
      if (bgIdx === fgIdx) continue;
      const bg = normalized[bgIdx];
      const fg = normalized[fgIdx];
      pairings.push({
        fg: fg.hex,
        bg: bg.hex,
        fgName: fg.name,
        bgName: bg.name,
        contrast: evaluateWcag(fg.hex, bg.hex),
        cssSnippet: `background-color: ${bg.hex};\ncolor: ${fg.hex};`,
      });
    }
  }
  return pairings.sort((a, b) => b.contrast.ratio - a.contrast.ratio);
}
