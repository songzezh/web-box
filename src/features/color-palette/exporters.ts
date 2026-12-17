/**
 * @file Multi-format palette exporters for CSS Variables, Tailwind Config, SCSS Variables,
 * and JSON.
 *
 * 多格式导出工具：将当前配色方案格式化为 CSS 变量、Tailwind 配置、SCSS 变量或 JSON，并支持生成下载文件名。
 */
import { formatHsl, formatRgb } from "./colorMath.ts";
import type { ExportFormat, HarmonyRule } from "./types.ts";

export const EXPORT_FORMATS: readonly ExportFormat[] = [
  "css",
  "tailwind",
  "scss",
  "json",
] as const;

const SEMANTIC_TOKEN_NAMES = [
  "primary",
  "secondary",
  "accent",
  "surface",
  "muted",
  "highlight",
] as const;

export function getSwatchTokenName(index: number): string {
  return SEMANTIC_TOKEN_NAMES[index] ?? `color-${index + 1}`;
}

export function sanitizeSlug(value: string): string {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "palette";
}

export interface ExportContext {
  name?: string;
  harmony: HarmonyRule;
  baseColor: string;
  colors: string[];
}

export function formatPaletteExport(
  context: ExportContext,
  format: ExportFormat,
): string {
  const { colors, harmony, baseColor } = context;
  const label = context.name?.trim() || "Color Palette";

  switch (format) {
    case "css": {
      const lines = colors.map(
        (hex, idx) => `  --color-${getSwatchTokenName(idx)}: ${hex};`,
      );
      return `/* ${label} (${harmony}) */\n:root {\n${lines.join("\n")}\n}`;
    }

    case "tailwind": {
      const entries = colors.map((hex, idx) => {
        const token = getSwatchTokenName(idx);
        const key = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(token)
          ? token
          : `"${token}"`;
        return `        ${key}: "${hex}",`;
      });
      return [
        `// ${label} (${harmony})`,
        "export default {",
        "  theme: {",
        "    extend: {",
        "      colors: {",
        "        palette: {",
        ...entries,
        "        },",
        "      },",
        "    },",
        "  },",
        "};",
      ].join("\n");
    }

    case "scss": {
      const vars = colors.map(
        (hex, idx) => `$color-${getSwatchTokenName(idx)}: ${hex};`,
      );
      const mapItems = colors.map(
        (hex, idx) => `  "${getSwatchTokenName(idx)}": ${hex},`,
      );
      return [
        `// ${label} (${harmony})`,
        ...vars,
        "",
        "$palette: (",
        ...mapItems,
        ");",
      ].join("\n");
    }

    case "json": {
      return JSON.stringify(
        {
          name: label,
          harmony,
          baseColor,
          colors: colors.map((hex, idx) => ({
            token: getSwatchTokenName(idx),
            hex,
            rgb: formatRgb(hex),
            hsl: formatHsl(hex),
          })),
        },
        null,
        2,
      );
    }
  }
}

export function getExportFileMeta(
  format: ExportFormat,
  paletteName?: string,
): { fileName: string; mimeType: string } {
  const slug = sanitizeSlug(paletteName ?? "color-palette");
  switch (format) {
    case "css":
      return { fileName: `${slug}.css`, mimeType: "text/css;charset=utf-8" };
    case "tailwind":
      return {
        fileName: `${slug}.tailwind.config.js`,
        mimeType: "text/javascript;charset=utf-8",
      };
    case "scss":
      return {
        fileName: `${slug}.scss`,
        mimeType: "text/x-scss;charset=utf-8",
      };
    case "json":
      return {
        fileName: `${slug}.json`,
        mimeType: "application/json;charset=utf-8",
      };
  }
}
