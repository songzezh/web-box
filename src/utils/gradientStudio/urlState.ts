/**
 * @file UTF-8 safe Base64URL state serialization protocol (`?edit=<base64url>`) for
 * Gradient Studio. Encodes `{ slug, language, params: { uniforms, preset, mix, colors,
 * zoom, grain, speed }, paused, ratio, time }` compactly and restores state faithfully
 * while keeping backward compatibility with legacy `?m=...` query links.
 *
 * 渐变实验室 Base64URL 状态编解码协议（`?edit=<base64url>`）：UTF-8 安全编解码完整快照（含精确 time、ratio、mix、colors、zoom、grain、speed、paused），非法输入安全回退绝不抛错。
 */
import { clamp, normalizeHex } from "../../features/color-palette/colorMath.ts";
import type {
  BasicGradientType,
  GradientMode,
  GradientRatioIndex,
  GradientStudioState,
  PreviewScene,
  SceneOverlayConfig,
  SerializedGradientSnapshot,
  WallpaperAspect,
} from "../../types/gradientStudio.ts";
import {
  MAX_GRADIENT_STOPS,
  MAX_MESH_NODES,
  MIN_GRADIENT_STOPS,
  MIN_MESH_NODES,
  aspectToRatioIndex,
  createGradientId,
  createMeshNodesFromColors,
  createStopsFromColors,
  normalizeAnimationConfig,
  normalizeGrainConfig,
  ratioIndexToAspect,
  roundTime4,
} from "./engine.ts";
import { GRADIENT_PRESETS } from "./presets.ts";

const VALID_MODES = new Set<GradientMode>([
  "basic",
  "mesh",
  "aurora",
  "liquid",
  "text",
]);
const VALID_BASIC_TYPES = new Set<BasicGradientType>([
  "linear",
  "radial",
  "conic",
]);
const VALID_SCENES = new Set<PreviewScene>([
  "clean",
  "hero",
  "wallpaper",
  "glass",
  "droplet",
  "pass",
  "app",
  "poster",
]);

export interface ShareableGradientPayload {
  state: GradientStudioState;
  slug?: string;
  language?: "zh" | "en";
  aspectRatio?: WallpaperAspect;
  ratio?: GradientRatioIndex;
  time?: number;
  scene?: PreviewScene;
  overlay?: Pick<SceneOverlayConfig, "theme" | "overlayOpacity">;
}

/** UTF-8 safe Base64URL encoder (zero external dependencies). */
export function encodeBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

const MAX_ENCODED_QUERY_LENGTH = 8192;

/** UTF-8 safe Base64URL decoder; returns null on malformed or oversized input. */
export function decodeBase64Url(encoded: string): string | null {
  try {
    const cleaned = encoded.trim();
    if (
      !cleaned ||
      cleaned.length > MAX_ENCODED_QUERY_LENGTH ||
      !/^[A-Za-z0-9\-_]+$/.test(cleaned)
    ) {
      return null;
    }
    const base64 = cleaned.replace(/-/g, "+").replace(/_/g, "/");
    const pad = base64.length % 4 === 0 ? "" : "=".repeat(4 - (base64.length % 4));
    const binary = atob(base64 + pad);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export function resolveGradientSlug(
  state: GradientStudioState,
  activePresetId?: string,
): string {
  if (activePresetId === "halo" && state.mode === "aurora") return "halo";
  if (state.mode === "aurora") return activePresetId || "aurora";
  if (state.mode === "liquid") return activePresetId || "liquid";
  if (state.mode === "mesh") return "mesh";
  if (state.mode === "text") return "text";
  return `basic-${state.basicType}`;
}

function inferModeFromSlug(slug: string, fallback: GradientMode): GradientMode {
  const lower = slug.toLowerCase();
  if (lower === "halo" || lower.includes("aurora")) return "aurora";
  if (lower.includes("liquid")) return "liquid";
  if (lower.includes("mesh")) return "mesh";
  if (lower === "text" || lower.includes("text")) return "text";
  if (lower.startsWith("basic")) return "basic";
  return fallback;
}

/**
 * Build the standardized SerializedGradientSnapshot from live Gradient Studio state.
 */
export function buildSerializedSnapshot(
  payload: ShareableGradientPayload,
): SerializedGradientSnapshot {
  const { state } = payload;
  const colors =
    state.mode === "mesh"
      ? [state.meshBaseColor, ...state.meshNodes.map((n) => n.color)]
      : state.stops.map((s) => s.color);

  const ratio: GradientRatioIndex =
    payload.ratio !== undefined
      ? payload.ratio
      : aspectToRatioIndex(payload.aspectRatio ?? "16:9");

  const grainPct = state.grain.enabled
    ? Math.round(clamp((state.grain.opacity / 0.45) * 100, 0, 100))
    : 0;

  return {
    slug: payload.slug || resolveGradientSlug(state),
    language: payload.language ?? "en",
    params: {
      uniforms: {
        complexity: Number(state.animation.complexity.toFixed(2)),
        scale: Number(state.animation.scale.toFixed(2)),
        seed: Math.round(state.animation.seed),
        angle: Math.round(state.angle),
      },
      preset: Math.max(0, Math.round(state.presetIndex ?? 0)),
      mix: Math.round(clamp(state.mix ?? 0, 0, 100)),
      colors,
      zoom: Math.round(clamp(state.animation.zoom, 100, 300)),
      grain: grainPct,
      speed: Math.round(clamp(state.animation.speed * 100, 0, 300)),
    },
    paused: !state.animation.enabled,
    ratio,
    time: roundTime4(payload.time ?? 0),
  };
}

export function encodeSnapshotToBase64Url(
  snapshot: SerializedGradientSnapshot,
): string {
  return encodeBase64Url(JSON.stringify(snapshot));
}

export function decodeSnapshotFromBase64Url(
  encoded: string,
): SerializedGradientSnapshot | null {
  const json = decodeBase64Url(encoded);
  if (!json) return null;
  try {
    const raw = JSON.parse(json) as Partial<SerializedGradientSnapshot>;
    if (!raw || typeof raw !== "object" || !raw.params || typeof raw.params !== "object") {
      return null;
    }
    const p = raw.params;
    const rawColors = Array.isArray(p.colors)
      ? p.colors
          .map((c) => (typeof c === "string" ? normalizeHex(c) : null))
          .filter((c): c is string => Boolean(c))
          .slice(0, MAX_GRADIENT_STOPS)
      : [];
    if (rawColors.length < MIN_GRADIENT_STOPS) return null;

    const rawRatio = Number(raw.ratio);
    const ratio: GradientRatioIndex =
      rawRatio === 1 || rawRatio === 2 || rawRatio === 3 ? rawRatio : 0;

    return {
      slug: typeof raw.slug === "string" && raw.slug.trim() ? raw.slug.trim() : "aurora",
      language: raw.language === "zh" ? "zh" : "en",
      params: {
        uniforms:
          p.uniforms && typeof p.uniforms === "object"
            ? Object.fromEntries(
                Object.entries(p.uniforms)
                  .filter(([, v]) => typeof v === "number" && Number.isFinite(v))
                  .map(([k, v]) => [k, v as number]),
              )
            : {},
        preset: Number.isFinite(Number(p.preset))
          ? Math.max(0, Math.round(Number(p.preset)))
          : 0,
        mix: Number.isFinite(Number(p.mix))
          ? Math.round(clamp(Number(p.mix), 0, 100))
          : 0,
        colors: rawColors,
        zoom: Number.isFinite(Number(p.zoom))
          ? Math.round(clamp(Number(p.zoom), 100, 300))
          : 100,
        grain: Number.isFinite(Number(p.grain))
          ? Math.round(clamp(Number(p.grain), 0, 100))
          : 0,
        speed: Number.isFinite(Number(p.speed))
          ? Math.round(clamp(Number(p.speed), 0, 300))
          : 100,
      },
      paused: Boolean(raw.paused),
      ratio,
      time: roundTime4(Number(raw.time ?? 0)),
    };
  } catch {
    return null;
  }
}

/**
 * Serialize current Gradient Studio state into `?edit=<base64url>` query string.
 */
export function serializeGradientToQuery(
  payload: ShareableGradientPayload,
): string {
  const snapshot = buildSerializedSnapshot(payload);
  const params = new URLSearchParams();
  params.set("edit", encodeSnapshotToBase64Url(snapshot));
  if (payload.scene && payload.scene !== "clean") {
    params.set("sc", payload.scene);
  }
  if (payload.overlay && payload.overlay.overlayOpacity > 0) {
    params.set("ov", String(Math.round(payload.overlay.overlayOpacity)));
  }
  if (payload.overlay?.theme === "dark") {
    params.set("ot", "d");
  }
  return params.toString();
}

/**
 * Build a full shareable URL respecting Web Box's HashRouter format (`#/design/gradient-studio?edit=...`).
 */
export function buildShareableGradientUrl(
  payload: ShareableGradientPayload,
  originAndPath?: string,
): string {
  const query = serializeGradientToQuery(payload);
  const base =
    originAndPath ??
    (typeof window !== "undefined"
      ? `${window.location.origin}${window.location.pathname}`
      : "");
  return `${base}#/design/gradient-studio?${query}`;
}

function safeFloat(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw === "") return fallback;
  const n = Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

export interface ParsedGradientQueryResult {
  state: GradientStudioState;
  slug?: string;
  aspectRatio?: WallpaperAspect;
  ratio?: GradientRatioIndex;
  initialTime?: number;
  scene?: PreviewScene;
  overlayPatch?: Partial<SceneOverlayConfig>;
}

/**
 * Parse URL query string (`?edit=<base64url>` or legacy `?m=...`) into a validated
 * GradientStudioState + ratio + initialTime + scene + overlay. Never throws on invalid input.
 */
export function parseGradientFromQuery(
  search: string,
  fallbackState: GradientStudioState,
): ParsedGradientQueryResult | null {
  try {
    const cleaned = search.startsWith("?") ? search.slice(1) : search;
    if (!cleaned) return null;
    const params = new URLSearchParams(cleaned);

    const rawScene = params.get("sc") as PreviewScene | null;
    const scene =
      rawScene && VALID_SCENES.has(rawScene) ? rawScene : undefined;

    const overlayPatch: Partial<SceneOverlayConfig> = {};
    if (params.has("ov")) {
      overlayPatch.overlayOpacity = Math.round(
        clamp(safeFloat(params.get("ov") ?? undefined, 0), 0, 75),
      );
    }
    if (params.get("ot") === "d") {
      overlayPatch.theme = "dark";
    } else if (params.get("ot") === "l") {
      overlayPatch.theme = "light";
    }
    const cleanOverlayPatch =
      Object.keys(overlayPatch).length > 0 ? overlayPatch : undefined;

    // 1. Primary protocol: ?edit=<base64url>
    const editToken = params.get("edit");
    if (editToken) {
      const snapshot = decodeSnapshotFromBase64Url(editToken);
      if (!snapshot) return null;

      const mode = inferModeFromSlug(snapshot.slug, fallbackState.mode);
      const basicType: BasicGradientType =
        snapshot.slug === "basic-radial"
          ? "radial"
          : snapshot.slug === "basic-conic"
            ? "conic"
            : fallbackState.basicType;

      const presetObj =
        GRADIENT_PRESETS.find((p) => p.id === snapshot.slug) ??
        GRADIENT_PRESETS[snapshot.params.preset] ??
        GRADIENT_PRESETS[0];
      const presetBaseColors = presetObj.stops.map((s) => s.color);

      const stops = createStopsFromColors(snapshot.params.colors);
      const { meshBaseColor, meshNodes } = createMeshNodesFromColors(
        snapshot.params.colors,
      );
      const grainOpacity =
        snapshot.params.grain > 0
          ? Math.round((snapshot.params.grain / 100) * 0.45 * 100) / 100
          : 0;

      const u = snapshot.params.uniforms;
      const angle = Math.round(
        clamp(u.angle ?? fallbackState.angle, 0, 360),
      );

      return {
        state: {
          ...fallbackState,
          mode,
          basicType,
          angle,
          stops,
          presetBaseColors,
          mix: snapshot.params.mix,
          presetIndex: snapshot.params.preset,
          meshBaseColor,
          meshNodes,
          grain: normalizeGrainConfig({
            enabled: snapshot.params.grain > 0,
            opacity: grainOpacity > 0 ? grainOpacity : fallbackState.grain.opacity,
            scale: fallbackState.grain.scale,
          }),
          animation: normalizeAnimationConfig(
            {
              enabled: !snapshot.paused,
              speed: clamp(snapshot.params.speed / 100, 0.1, 3.0),
              complexity: u.complexity ?? fallbackState.animation.complexity,
              scale: u.scale ?? fallbackState.animation.scale,
              seed: u.seed ?? fallbackState.animation.seed,
              zoom: snapshot.params.zoom,
            },
            fallbackState.animation,
          ),
          textConfig: {
            ...fallbackState.textConfig,
            angle: mode === "text" ? angle : fallbackState.textConfig.angle,
          },
        },
        slug: snapshot.slug,
        ratio: snapshot.ratio,
        aspectRatio: ratioIndexToAspect(snapshot.ratio),
        initialTime: snapshot.time,
        scene,
        overlayPatch: cleanOverlayPatch,
      };
    }

    // 2. Legacy protocol fallback: ?m=...&c=...
    const hasLegacyKey = ["m", "c", "mn", "g", "an", "sc"].some((k) =>
      params.has(k),
    );
    if (!hasLegacyKey) return null;

    const rawMode = params.get("m") as GradientMode | null;
    const mode: GradientMode =
      rawMode && VALID_MODES.has(rawMode) ? rawMode : fallbackState.mode;

    const rawBasicType = params.get("bt") as BasicGradientType | null;
    const basicType: BasicGradientType =
      rawBasicType && VALID_BASIC_TYPES.has(rawBasicType)
        ? rawBasicType
        : fallbackState.basicType;

    const angle = Math.round(
      clamp(safeFloat(params.get("a") ?? undefined, fallbackState.angle), 0, 360),
    );

    let stops = fallbackState.stops;
    const rawColors = params.get("c");
    if (rawColors) {
      const hexList = rawColors
        .split(",")
        .map((token) => normalizeHex(token))
        .filter((h): h is string => Boolean(h))
        .slice(0, MAX_GRADIENT_STOPS);

      if (hexList.length >= MIN_GRADIENT_STOPS) {
        const rawPos = params.get("p")?.split(",") ?? [];
        stops = createStopsFromColors(hexList).map((stop, idx) => ({
          ...stop,
          position:
            rawPos[idx] !== undefined
              ? Math.round(clamp(safeFloat(rawPos[idx], stop.position), 0, 100))
              : stop.position,
        }));
      }
    }

    let meshBaseColor = fallbackState.meshBaseColor;
    let meshNodes = fallbackState.meshNodes;
    const rawMeshBase = params.get("mb");
    if (rawMeshBase) {
      const norm = normalizeHex(rawMeshBase);
      if (norm) meshBaseColor = norm;
    }
    const rawMeshNodes = params.get("mn");
    if (rawMeshNodes) {
      const parsedNodes = rawMeshNodes
        .split(",")
        .map((token, idx) => {
          const [hexRaw, xRaw, yRaw, sRaw] = token.split(":");
          const color = normalizeHex(hexRaw ?? "");
          if (!color) return null;
          return {
            id: createGradientId("mesh", idx),
            color,
            x: Math.round(clamp(safeFloat(xRaw, 50), 0, 100)),
            y: Math.round(clamp(safeFloat(yRaw, 50), 0, 100)),
            spread: Math.round(clamp(safeFloat(sRaw, 56), 25, 85)),
          };
        })
        .filter((n): n is NonNullable<typeof n> => Boolean(n))
        .slice(0, MAX_MESH_NODES);

      if (parsedNodes.length >= MIN_MESH_NODES) {
        meshNodes = parsedNodes;
      }
    } else if (rawColors) {
      const generated = createMeshNodesFromColors(stops.map((s) => s.color));
      if (!rawMeshBase) meshBaseColor = generated.meshBaseColor;
      meshNodes = generated.meshNodes;
    }

    let grain = fallbackState.grain;
    const rawGrain = params.get("g");
    if (rawGrain) {
      const [enRaw, opRaw, scRaw] = rawGrain.split(",");
      grain = normalizeGrainConfig({
        enabled: enRaw === "1",
        opacity: safeFloat(opRaw, fallbackState.grain.opacity),
        scale: safeFloat(scRaw, fallbackState.grain.scale),
      });
    }

    let animation = fallbackState.animation;
    const rawAnim = params.get("an");
    if (rawAnim) {
      const [enRaw, spRaw, cxRaw, scRaw, sdRaw, zmRaw] = rawAnim.split(",");
      animation = normalizeAnimationConfig(
        {
          enabled: enRaw === "1",
          speed: safeFloat(spRaw, fallbackState.animation.speed),
          complexity: safeFloat(cxRaw, fallbackState.animation.complexity),
          scale: safeFloat(scRaw, fallbackState.animation.scale),
          seed: safeFloat(sdRaw, fallbackState.animation.seed),
          zoom: safeFloat(zmRaw, fallbackState.animation.zoom),
        },
        fallbackState.animation,
      );
    }

    return {
      state: {
        ...fallbackState,
        mode,
        basicType,
        angle,
        stops,
        mix: rawColors ? 100 : fallbackState.mix,
        meshBaseColor,
        meshNodes,
        grain,
        animation,
        textConfig: {
          ...fallbackState.textConfig,
          angle: mode === "text" ? angle : fallbackState.textConfig.angle,
        },
      },
      scene,
      overlayPatch: cleanOverlayPatch,
    };
  } catch {
    return null;
  }
}
