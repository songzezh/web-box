/**
 * @file Compact, human-readable URL Query serializer & deserializer for Gradient Studio.
 * Encodes mode, colors, stop positions / mesh nodes, grain, animation, zoom, scene, and
 * overlay opacity into short query params so shared links restore 100% faithfully while
 * safely falling back on malformed or partial input.
 *
 * 渐变实验室紧凑 URL 参数序列化与反序列化引擎：支持一键复制分享链接与打开链接 100% 还原画面，非法参数安全降级不报错。
 */
import { clamp, normalizeHex } from "../../features/color-palette/colorMath.ts";
import type {
  BasicGradientType,
  GradientMode,
  GradientStudioState,
  PreviewScene,
  SceneOverlayConfig,
} from "../../types/gradientStudio.ts";
import {
  MAX_GRADIENT_STOPS,
  MAX_MESH_NODES,
  MIN_GRADIENT_STOPS,
  MIN_MESH_NODES,
  createGradientId,
  createMeshNodesFromColors,
  createStopsFromColors,
  normalizeAnimationConfig,
  normalizeGrainConfig,
} from "./engine.ts";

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
  "app",
  "poster",
]);

export interface ShareableGradientPayload {
  state: GradientStudioState;
  scene: PreviewScene;
  overlay: Pick<SceneOverlayConfig, "theme" | "overlayOpacity">;
}

function stripHash(hex: string): string {
  return (normalizeHex(hex) ?? "#0F62FE").slice(1);
}

/**
 * Serialize current Gradient Studio state into a compact URLSearchParams string.
 */
export function serializeGradientToQuery(
  payload: ShareableGradientPayload,
): string {
  const { state, scene, overlay } = payload;
  const params = new URLSearchParams();

  params.set("m", state.mode);
  if (state.mode === "basic") {
    params.set("bt", state.basicType);
    params.set("a", String(Math.round(state.angle)));
  } else if (state.mode === "text") {
    params.set("a", String(Math.round(state.textConfig.angle)));
  }

  params.set("c", state.stops.map((s) => stripHash(s.color)).join(","));
  params.set("p", state.stops.map((s) => Math.round(s.position)).join(","));

  if (state.mode === "mesh") {
    params.set("mb", stripHash(state.meshBaseColor));
    params.set(
      "mn",
      state.meshNodes
        .map(
          (n) =>
            `${stripHash(n.color)}:${Math.round(n.x)}:${Math.round(n.y)}:${Math.round(n.spread)}`,
        )
        .join(","),
    );
  }

  params.set(
    "g",
    `${state.grain.enabled ? 1 : 0},${state.grain.opacity.toFixed(2)},${state.grain.scale.toFixed(1)}`,
  );

  params.set(
    "an",
    [
      state.animation.enabled ? 1 : 0,
      state.animation.speed.toFixed(1),
      state.animation.complexity.toFixed(1),
      state.animation.scale.toFixed(1),
      Math.round(state.animation.seed),
      Math.round(state.animation.zoom),
    ].join(","),
  );

  if (scene !== "clean") {
    params.set("sc", scene);
  }
  if (overlay.overlayOpacity > 0) {
    params.set("ov", String(Math.round(overlay.overlayOpacity)));
  }
  if (overlay.theme === "dark") {
    params.set("ot", "d");
  }

  return params.toString();
}

/**
 * Build a full shareable URL respecting Web Box's HashRouter format.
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

/**
 * Parse URL query string back into a validated GradientStudioState + scene + overlay.
 * Returns null if no recognized gradient parameters exist. Never throws on invalid input.
 */
export function parseGradientFromQuery(
  search: string,
  fallbackState: GradientStudioState,
): {
  state: GradientStudioState;
  scene?: PreviewScene;
  overlayPatch?: Partial<SceneOverlayConfig>;
} | null {
  try {
    const cleaned = search.startsWith("?") ? search.slice(1) : search;
    if (!cleaned) return null;
    const params = new URLSearchParams(cleaned);

    const hasAnyKey = ["m", "c", "mn", "g", "an", "sc"].some((k) =>
      params.has(k),
    );
    if (!hasAnyKey) return null;

    const rawMode = params.get("m") as GradientMode | null;
    const mode: GradientMode =
      rawMode && VALID_MODES.has(rawMode) ? rawMode : fallbackState.mode;

    const rawBasicType = params.get("bt") as BasicGradientType | null;
    const basicType: BasicGradientType =
      rawBasicType && VALID_BASIC_TYPES.has(rawBasicType)
        ? rawBasicType
        : fallbackState.basicType;

    const angle = Math.round(
      clamp(
        safeFloat(params.get("a") ?? undefined, fallbackState.angle),
        0,
        360,
      ),
    );

    // Colors & positions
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

    // Mesh nodes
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

    // Grain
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

    // Animation & Zoom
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

    const rawScene = params.get("sc") as PreviewScene | null;
    const scene = rawScene && VALID_SCENES.has(rawScene) ? rawScene : undefined;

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

    return {
      state: {
        ...fallbackState,
        mode,
        basicType,
        angle,
        stops,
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
      overlayPatch:
        Object.keys(overlayPatch).length > 0 ? overlayPatch : undefined,
    };
  } catch {
    return null;
  }
}
