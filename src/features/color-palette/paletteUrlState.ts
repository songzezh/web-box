/**
 * @file Compact URL state serialization protocol (`?p=HEX1-HEX2-...&r=rule`) for
 * Color Palette sharing. Strictly resilient against malformed or oversized params.
 *
 * 配色工具紧凑 URL 分享协议（`?p=HEX1-HEX2-...&r=rule`）：无持久化分享当前 2～8 色调色板与和谐规则，非法或超长参数安全回退。
 */
import { normalizeHex } from "./colorMath.ts";
import {
  ALL_HARMONY_MODAL_RULES,
  MAX_PALETTE_BARS,
  MIN_PALETTE_BARS,
  type WheelHarmonyModalRule,
} from "./colorWheelHarmony.ts";

const MAX_PALETTE_QUERY_LENGTH = 512;

export interface ParsedPaletteUrlState {
  colors: string[];
  rule?: WheelHarmonyModalRule;
  name?: string;
}

export function serializePaletteToQuery(params: {
  colors: readonly string[];
  rule?: WheelHarmonyModalRule;
  name?: string;
}): string {
  const valid = params.colors
    .map((c) => normalizeHex(c))
    .filter((c): c is string => Boolean(c))
    .slice(0, MAX_PALETTE_BARS);

  const search = new URLSearchParams();
  if (valid.length >= MIN_PALETTE_BARS) {
    search.set("p", valid.map((c) => c.slice(1)).join("-"));
  }
  if (params.rule && ALL_HARMONY_MODAL_RULES.includes(params.rule)) {
    search.set("r", params.rule);
  }
  const trimmedName = params.name?.trim();
  if (trimmedName) {
    search.set("n", trimmedName.slice(0, 64));
  }
  return search.toString();
}

export function buildShareablePaletteUrl(params: {
  colors: readonly string[];
  rule?: WheelHarmonyModalRule;
  name?: string;
}): string {
  const query = serializePaletteToQuery(params);
  if (typeof window === "undefined") {
    return `#/design/color-palette?${query}`;
  }
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#/design/color-palette?${query}`;
}

export function parsePaletteFromQuery(
  search: string,
): ParsedPaletteUrlState | null {
  try {
    if (!search || search.length > MAX_PALETTE_QUERY_LENGTH) return null;
    const cleaned = search.startsWith("?") ? search.slice(1) : search;
    const params = new URLSearchParams(cleaned);
    const rawColors = params.get("p");
    if (!rawColors) return null;

    const colors = rawColors
      .split("-")
      .map((part) => normalizeHex(part))
      .filter((c): c is string => Boolean(c))
      .slice(0, MAX_PALETTE_BARS);

    if (colors.length < MIN_PALETTE_BARS) return null;

    const rawRule = params.get("r");
    const rule =
      rawRule &&
      (ALL_HARMONY_MODAL_RULES as readonly string[]).includes(rawRule)
        ? (rawRule as WheelHarmonyModalRule)
        : undefined;

    const rawName = params.get("n")?.trim().slice(0, 64) || undefined;
    return { colors, rule, name: rawName };
  } catch {
    return null;
  }
}
