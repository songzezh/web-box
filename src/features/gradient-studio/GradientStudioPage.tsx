/**
 * @file Gradient Studio workbench page under the Design module (/design/gradient-studio).
 * Strictly follows DESIGN.md Content-First / Zero Layout Shift rules:
 * - No oversized visual heading (ToolPageLayout provides sr-only <h1>).
 * - Single-row compact toolbar with Mode switcher, Import Palette, Send to Color Palette,
 *   Random Preset, and unified ? ToolHelpButton.
 * - Desktop two-column workbench (Left: fixed-width scrollable control panel;
 *   Right: constant-position preview canvas + fixed-height Quick Export).
 * - Purely in-memory (zero localStorage persistence).
 *
 * 渐变实验室主页面：紧凑单行工具栏 + 左右双栏零抖动工作台，支持基础渐变、弥散网格、噪点质感、渐变文字、首屏预览、多比例高清壁纸导出、代码导出及与配色工具的双向联动。
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Blend,
  FolderInput,
  Grid2x2,
  LayoutGrid,
  Link2,
  Palette,
  RotateCcw,
  Sparkles,
  Type,
  Waves,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { generateRandomHex, normalizeHex } from "../color-palette/colorMath.ts";
import { useColorTray } from "../color-palette/useColorTray.ts";
import type {
  AnimationConfig,
  BasicGradientType,
  ColorPaletteRouteState,
  GrainConfig,
  GradientMode,
  GradientPreset,
  GradientStudioRouteState,
  GradientStudioState,
  GradientTextConfig,
  MeshNode,
  PreviewScene,
  SceneOverlayConfig,
  VideoDurationSeconds,
  WallpaperAspect,
} from "../../types/gradientStudio.ts";
import { generateAiIntegrationPrompt } from "../../utils/gradientStudio/aiPromptGenerator.ts";
import {
  MAX_GRADIENT_STOPS,
  MAX_MESH_NODES,
  MAX_SHADER_COLORS,
  MIN_GRADIENT_STOPS,
  MIN_MESH_NODES,
  applyPaletteColorsToState,
  aspectToRatioIndex,
  createGradientId,
  createMeshNodesFromColors,
  extractColorsForPalette,
  isShaderMode,
  normalizeAnimationConfig,
  normalizeGrainConfig,
  prefersReducedMotion,
  randomizeMeshPositions,
  reverseStops,
  roundTime4,
  stateFromPreset,
} from "../../utils/gradientStudio/engine.ts";
import {
  copyGradientWallpaperToClipboard,
  downloadGradientWallpaper,
} from "../../utils/gradientStudio/gradientImageExporter.ts";
import { GRADIENT_PRESETS } from "../../utils/gradientStudio/presets.ts";
import {
  buildShareableGradientUrl,
  parseGradientFromQuery,
  resolveGradientSlug,
} from "../../utils/gradientStudio/urlState.ts";
import {
  downloadVideoBlob,
  recordCanvasToWebM,
  type VideoRecordingHandle,
} from "../../utils/gradientStudio/videoRecorder.ts";
import GradientControlPanel from "./components/GradientControlPanel.tsx";
import GradientPresetsSidebar from "./components/GradientPresetsSidebar.tsx";
import GradientPreviewCanvas from "./components/GradientPreviewCanvas.tsx";
import ImportPaletteModal from "./components/ImportPaletteModal.tsx";
import { useGradientStudioTranslation } from "./i18n.ts";
import "./gradient-studio.css";

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      /* Fallback below */
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function GradientStudioPage() {
  const copy = useCatalogTranslation();
  const { isZh, label } = useGradientStudioTranslation();
  const { resolvedTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const colorTray = useColorTray();

  const initialHydration = (() => {
    const base = stateFromPreset(
      GRADIENT_PRESETS[0],
      undefined,
      prefersReducedMotion(),
    );
    const routeState = location.state as GradientStudioRouteState | null;
    if (routeState?.colors && routeState.colors.length >= 2) {
      const validColors = routeState.colors
        .map((c) => normalizeHex(c))
        .filter((c): c is string => Boolean(c));
      if (validColors.length >= 2) {
        return {
          state: applyPaletteColorsToState(base, validColors),
          presetId: GRADIENT_PRESETS[0].id,
          aspectRatio: "16:9" as WallpaperAspect,
          initialTime: 0,
          scene: "clean" as PreviewScene,
          overlayPatch: undefined as Partial<SceneOverlayConfig> | undefined,
        };
      }
    }
    const fromUrl = parseGradientFromQuery(location.search, base);
    if (fromUrl) {
      return {
        state: fromUrl.state,
        presetId: fromUrl.slug ?? GRADIENT_PRESETS[0].id,
        aspectRatio: fromUrl.aspectRatio ?? ("16:9" as WallpaperAspect),
        initialTime: fromUrl.initialTime ?? 0,
        scene: fromUrl.scene ?? ("clean" as PreviewScene),
        overlayPatch: fromUrl.overlayPatch,
      };
    }
    return {
      state: base,
      presetId: GRADIENT_PRESETS[0].id,
      aspectRatio: "16:9" as WallpaperAspect,
      initialTime: 0,
      scene: "clean" as PreviewScene,
      overlayPatch: undefined as Partial<SceneOverlayConfig> | undefined,
    };
  })();

  const [activePresetId, setActivePresetId] = useState<string>(
    () => initialHydration.presetId,
  );
  const [state, setState] = useState<GradientStudioState>(
    () => initialHydration.state,
  );
  const shaderTimeRef = useRef<number>(initialHydration.initialTime);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const recordingHandleRef = useRef<VideoRecordingHandle | null>(null);
  const [scene, setScene] = useState<PreviewScene>(
    () => initialHydration.scene,
  );
  const [sceneOverlay, setSceneOverlay] = useState<SceneOverlayConfig>(() => ({
    theme: initialHydration.overlayPatch?.theme ?? "light",
    title: label("heroHeadlineDefault"),
    subtitle: label("heroSubtitleDefault"),
    overlayOpacity: initialHydration.overlayPatch?.overlayOpacity ?? 0,
  }));
  const [includeSceneInPng, setIncludeSceneInPng] = useState<boolean>(false);
  const [videoDuration, setVideoDuration] = useState<VideoDurationSeconds>(5);
  const [recordingProgress, setRecordingProgress] = useState<{
    elapsed: number;
    total: number;
  } | null>(null);
  const [wallpaperAspect, setWallpaperAspect] = useState<WallpaperAspect>(
    () => initialHydration.aspectRatio,
  );
  const [selectedStopIndex, setSelectedStopIndex] = useState<number>(0);
  const [selectedMeshIndex, setSelectedMeshIndex] = useState<number>(0);
  const [showMeshHandles, setShowMeshHandles] = useState<boolean>(true);
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [presetsDrawerOpen, setPresetsDrawerOpen] = useState<boolean>(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(() => new Set());
  const [customFavorites, setCustomFavorites] = useState<GradientPreset[]>([]);

  const handleToggleFavorite = useCallback(
    (id: string) => {
      // If it's a custom favorite, remove it from customFavorites
      const isCustom = customFavorites.some((f) => f.id === id);
      if (isCustom) {
        setCustomFavorites((prev) => prev.filter((f) => f.id !== id));
        toast.info(label("presetsRemovedFavToast"));
        return;
      }
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) {
          next.delete(id);
          toast.info(label("presetsRemovedFavToast"));
        } else {
          next.add(id);
          toast.success(label("presetsAddedFavToast"));
        }
        return next;
      });
    },
    [customFavorites, label],
  );

  const handleSaveCurrentAsFavorite = useCallback(() => {
    const id = createGradientId("fav", customFavorites.length + 1);
    const num = customFavorites.length + 1;
    const savedPreset: GradientPreset = {
      id,
      name: {
        en: `Custom ${num}`,
        zh: `自定义收藏 ${num}`,
      },
      category:
        state.mode === "aurora"
          ? "aurora"
          : state.mode === "liquid"
            ? "liquid"
            : "mesh",
      mode: state.mode,
      basicType: state.basicType,
      angle: state.angle,
      stops: state.stops.map(({ color, position }) => ({ color, position })),
      meshBaseColor: state.meshBaseColor,
      meshNodes: state.meshNodes.map(({ color, x, y, spread }) => ({
        color,
        x,
        y,
        spread,
      })),
      grain: { ...state.grain },
      animation: { ...state.animation },
    };
    setCustomFavorites((prev) => [savedPreset, ...prev]);
    setActivePresetId(id);
    toast.success(label("presetsSavedToast"));
  }, [customFavorites.length, state, label]);

  const consumedRouteKeyRef = useRef<string | null>(null);

  // Notify user when navigated from Color Palette or ClassicPaletteDetailModal
  useEffect(() => {
    const routeState = location.state as GradientStudioRouteState | null;
    if (!routeState?.colors || routeState.colors.length < 2) return;
    const key = `${location.key}:${routeState.colors.join(",")}`;
    if (consumedRouteKeyRef.current === key) return;
    consumedRouteKeyRef.current = key;

    const validColors = routeState.colors
      .map((c) => normalizeHex(c))
      .filter((c): c is string => Boolean(c));
    if (validColors.length < 2) return;

    toast.success(
      routeState.paletteName
        ? label("appliedPaletteToast", { name: routeState.paletteName })
        : label("appliedColorsToast", { count: validColors.length }),
    );
  }, [location.key, location.state, label]);

  const handleModeChange = useCallback((nextMode: GradientMode) => {
    setState((prev) => ({
      ...prev,
      mode: nextMode,
      animation:
        isShaderMode(nextMode) && !isShaderMode(prev.mode)
          ? { ...prev.animation, enabled: !prefersReducedMotion() }
          : prev.animation,
    }));
  }, []);

  const handleUpdateStop = useCallback(
    (index: number, patch: { color?: string; position?: number }) => {
      setState((prev) => ({
        ...prev,
        mix: patch.color && prev.mix === 0 ? 100 : prev.mix,
        stops: prev.stops.map((stop, idx) =>
          idx === index
            ? {
                ...stop,
                color: patch.color
                  ? (normalizeHex(patch.color) ?? stop.color)
                  : stop.color,
                position:
                  typeof patch.position === "number"
                    ? patch.position
                    : stop.position,
              }
            : stop,
        ),
      }));
    },
    [],
  );

  const handleAddStop = useCallback(
    (hex?: string) => {
      const maxStops = isShaderMode(state.mode)
        ? MAX_SHADER_COLORS
        : MAX_GRADIENT_STOPS;
      if (state.stops.length >= maxStops) {
        toast.info(label("maxStopsToast", { max: maxStops }));
        return;
      }
      const nextColor = normalizeHex(hex ?? "") ?? generateRandomHex();
      setState((prev) => ({
        ...prev,
        stops: [
          ...prev.stops,
          {
            id: createGradientId("stop", prev.stops.length),
            color: nextColor,
            position: 50,
          },
        ],
      }));
      setSelectedStopIndex(state.stops.length);
    },
    [state.mode, state.stops.length, label],
  );

  const handleRemoveStop = useCallback(
    (index: number) => {
      if (state.stops.length <= MIN_GRADIENT_STOPS) {
        toast.info(label("minStopsToast", { min: MIN_GRADIENT_STOPS }));
        return;
      }
      setState((prev) => ({
        ...prev,
        stops: prev.stops.filter((_, idx) => idx !== index),
      }));
      setSelectedStopIndex((prev) =>
        Math.min(prev, Math.max(0, state.stops.length - 2)),
      );
    },
    [state.stops.length, label],
  );

  const handleReverseStops = useCallback(() => {
    setState((prev) => ({
      ...prev,
      stops: reverseStops(prev.stops),
    }));
  }, []);

  const handleUpdateBasicType = useCallback((basicType: BasicGradientType) => {
    setState((prev) => ({ ...prev, basicType }));
  }, []);

  const handleUpdateAngle = useCallback((angle: number) => {
    setState((prev) => ({ ...prev, angle }));
  }, []);

  const handleUpdateMeshBaseColor = useCallback((hex: string) => {
    const norm = normalizeHex(hex);
    if (!norm) return;
    setState((prev) => ({ ...prev, meshBaseColor: norm }));
  }, []);

  const handleUpdateMeshNode = useCallback(
    (index: number, patch: Partial<MeshNode>) => {
      setState((prev) => ({
        ...prev,
        meshNodes: prev.meshNodes.map((node, idx) =>
          idx === index
            ? {
                ...node,
                ...patch,
                color: patch.color
                  ? (normalizeHex(patch.color) ?? node.color)
                  : node.color,
              }
            : node,
        ),
      }));
    },
    [],
  );

  const handleMoveMeshNode = useCallback(
    (index: number, x: number, y: number) => {
      setState((prev) => ({
        ...prev,
        meshNodes: prev.meshNodes.map((node, idx) =>
          idx === index ? { ...node, x, y } : node,
        ),
      }));
    },
    [],
  );

  const handleAddMeshNode = useCallback(
    (hex?: string) => {
      if (state.meshNodes.length >= MAX_MESH_NODES) {
        toast.info(label("maxStopsToast", { max: MAX_MESH_NODES }));
        return;
      }
      const nextColor = normalizeHex(hex ?? "") ?? generateRandomHex();
      setState((prev) => ({
        ...prev,
        meshNodes: [
          ...prev.meshNodes,
          {
            id: createGradientId("mesh", prev.meshNodes.length),
            color: nextColor,
            x: Math.round(20 + Math.random() * 60),
            y: Math.round(20 + Math.random() * 60),
            spread: 56,
          },
        ],
      }));
      setSelectedMeshIndex(state.meshNodes.length);
    },
    [state.meshNodes.length, label],
  );

  const handleRemoveMeshNode = useCallback(
    (index: number) => {
      if (state.meshNodes.length <= MIN_MESH_NODES) {
        toast.info(label("minStopsToast", { min: MIN_MESH_NODES }));
        return;
      }
      setState((prev) => ({
        ...prev,
        meshNodes: prev.meshNodes.filter((_, idx) => idx !== index),
      }));
      setSelectedMeshIndex((prev) =>
        Math.min(prev, Math.max(0, state.meshNodes.length - 2)),
      );
    },
    [state.meshNodes.length, label],
  );

  const handleShuffleMeshPositions = useCallback(() => {
    setState((prev) => ({
      ...prev,
      meshNodes: randomizeMeshPositions(prev.meshNodes),
    }));
  }, []);

  const handleRegenerateMeshFromColors = useCallback(() => {
    setState((prev) => {
      const colors = [
        prev.meshBaseColor,
        ...prev.meshNodes.map((n) => n.color),
      ];
      const { meshBaseColor, meshNodes } = createMeshNodesFromColors(colors);
      return { ...prev, meshBaseColor, meshNodes };
    });
    setSelectedMeshIndex(0);
  }, []);

  const handleUpdateGrain = useCallback((patch: Partial<GrainConfig>) => {
    setState((prev) => ({
      ...prev,
      grain: normalizeGrainConfig({ ...prev.grain, ...patch }),
    }));
  }, []);

  const handleUpdateAnimation = useCallback(
    (patch: Partial<AnimationConfig>) => {
      setState((prev) => ({
        ...prev,
        animation: normalizeAnimationConfig(
          { ...prev.animation, ...patch },
          prev.animation,
        ),
      }));
    },
    [],
  );

  const handleRandomizeSeed = useCallback(() => {
    const nextSeed = Math.floor(Math.random() * 999);
    setState((prev) => ({
      ...prev,
      animation: { ...prev.animation, seed: nextSeed },
    }));
  }, []);

  const handleTogglePlay = useCallback(() => {
    setState((prev) => ({
      ...prev,
      animation: { ...prev.animation, enabled: !prev.animation.enabled },
    }));
  }, []);

  const handleShaderTimeUpdate = useCallback((timeSeconds: number) => {
    shaderTimeRef.current = timeSeconds;
  }, []);

  const getCurrentTime = useCallback(
    () => roundTime4(shaderTimeRef.current),
    [],
  );

  const handleUpdateMix = useCallback((mix: number) => {
    setState((prev) => ({
      ...prev,
      mix: Math.min(100, Math.max(0, Math.round(mix))),
    }));
  }, []);

  const handleWebGLCanvasReady = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      webglCanvasRef.current = canvas;
    },
    [],
  );

  const handleUpdateSceneOverlay = useCallback(
    (patch: Partial<SceneOverlayConfig>) => {
      setSceneOverlay((prev) => ({ ...prev, ...patch }));
    },
    [],
  );

  const handleResetCurrentPreset = useCallback(() => {
    const presetIdx = Math.max(
      0,
      GRADIENT_PRESETS.findIndex((p) => p.id === activePresetId),
    );
    const preset = GRADIENT_PRESETS[presetIdx] ?? GRADIENT_PRESETS[0];
    setState((prev) => {
      const reset = stateFromPreset(
        preset,
        prev.textConfig,
        prefersReducedMotion(),
        presetIdx,
      );
      return { ...reset, mode: prev.mode, mix: 0 };
    });
    setSceneOverlay((prev) => ({ ...prev, overlayOpacity: 0 }));
    setSelectedStopIndex(0);
    setSelectedMeshIndex(0);
    toast.success(label("resetToast"));
  }, [activePresetId, label]);

  const handleCopyShareLink = useCallback(async () => {
    const slug = resolveGradientSlug(state, activePresetId);
    const url = buildShareableGradientUrl({
      state,
      slug,
      language: isZh ? "zh" : "en",
      aspectRatio: wallpaperAspect,
      ratio: aspectToRatioIndex(wallpaperAspect),
      time: getCurrentTime(),
      scene,
      overlay: sceneOverlay,
    });
    const ok = await copyTextToClipboard(url);
    if (ok) {
      toast.success(label("copiedLink"));
    } else {
      toast.error(label("copyFailed"));
    }
  }, [
    state,
    activePresetId,
    isZh,
    wallpaperAspect,
    getCurrentTime,
    scene,
    sceneOverlay,
    label,
  ]);

  const handleCopyForAi = useCallback(async () => {
    const slug = resolveGradientSlug(state, activePresetId);
    const prompt = generateAiIntegrationPrompt(state, {
      lang: isZh ? "zh" : "en",
      slug,
      aspectRatio: wallpaperAspect,
      ratio: aspectToRatioIndex(wallpaperAspect),
      time: getCurrentTime(),
      scene,
      overlay: sceneOverlay,
    });
    const ok = await copyTextToClipboard(prompt);
    if (ok) {
      toast.success(label("copiedForAi"));
    } else {
      toast.error(label("copyFailed"));
    }
  }, [
    state,
    activePresetId,
    isZh,
    wallpaperAspect,
    getCurrentTime,
    scene,
    sceneOverlay,
    label,
  ]);

  const handleDownloadHtml = useCallback(
    (html: string) => {
      try {
        const fileName = `gradient-${state.mode}.html`;
        const blob = new Blob([html], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = fileName;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
        URL.revokeObjectURL(url);
        toast.success(label("downloadedHtml", { fileName }));
      } catch {
        toast.error(label("exportFailed"));
      }
    },
    [state.mode, label],
  );

  const handleStartVideoRecording = useCallback(() => {
    const canvas = webglCanvasRef.current;
    if (!canvas) {
      toast.error(label("videoUnsupported"));
      return;
    }
    if (!state.animation.enabled) {
      setState((prev) => ({
        ...prev,
        animation: { ...prev.animation, enabled: true },
      }));
    }
    const handle = recordCanvasToWebM(canvas, videoDuration, (elapsed, total) => {
      setRecordingProgress({ elapsed, total });
    });
    recordingHandleRef.current = handle;
    handle.promise
      .then((blob) => {
        const fileName = downloadVideoBlob(blob, state.mode, videoDuration);
        toast.success(label("videoDownloaded", { fileName }));
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.message === "RECORDING_CANCELLED") {
          return;
        }
        toast.error(label("videoFailed"));
      })
      .finally(() => {
        recordingHandleRef.current = null;
        setRecordingProgress(null);
      });
  }, [state.animation.enabled, state.mode, videoDuration, label]);

  const handleCancelVideoRecording = useCallback(() => {
    recordingHandleRef.current?.cancel();
    recordingHandleRef.current = null;
    setRecordingProgress(null);
  }, []);

  useEffect(() => {
    return () => {
      recordingHandleRef.current?.cancel();
    };
  }, []);

  const handleUpdateTextConfig = useCallback(
    (patch: Partial<GradientTextConfig>) => {
      setState((prev) => ({
        ...prev,
        textConfig: { ...prev.textConfig, ...patch },
      }));
    },
    [],
  );

  const handleApplyPreset = useCallback(
    (preset: GradientPreset) => {
      const idx = Math.max(
        0,
        GRADIENT_PRESETS.findIndex((p) => p.id === preset.id),
      );
      setActivePresetId(preset.id);
      setState((prev) =>
        stateFromPreset(preset, prev.textConfig, prefersReducedMotion(), idx),
      );
      setSelectedStopIndex(0);
      setSelectedMeshIndex(0);
      toast.success(
        label("appliedPaletteToast", {
          name: isZh ? preset.name.zh : preset.name.en,
        }),
      );
    },
    [isZh, label],
  );

  const handleRandomPreset = useCallback(() => {
    const preset =
      GRADIENT_PRESETS[Math.floor(Math.random() * GRADIENT_PRESETS.length)];
    handleApplyPreset(preset);
  }, [handleApplyPreset]);

  const handleApplyImportedColors = useCallback(
    (colors: string[], paletteName?: string) => {
      setState((prev) => applyPaletteColorsToState(prev, colors));
      setSelectedStopIndex(0);
      setSelectedMeshIndex(0);
      toast.success(
        paletteName
          ? label("appliedPaletteToast", { name: paletteName })
          : label("appliedColorsToast", { count: colors.length }),
      );
    },
    [label],
  );

  const handleSendToColorPalette = useCallback(() => {
    const colors = extractColorsForPalette(state);
    const navState: ColorPaletteRouteState = {
      importColors: colors,
      paletteName: copy.tool("gradient-studio", "name"),
      source: "gradient-studio",
    };
    navigate("/design/color-palette", { state: navState });
  }, [state, copy, navigate]);

  const handleSaveToTray = useCallback(
    (hex: string) => {
      const outcome = colorTray.addColor({
        hex,
        source: "gradient-studio",
      });
      if (outcome.status === "added" && outcome.item) {
        toast.success(label("trayAddedToast", { hex: outcome.item.hex }));
      } else if (outcome.status === "duplicate" && outcome.item) {
        toast.info(label("trayDuplicateToast", { hex: outcome.item.hex }));
      } else if (outcome.status === "full") {
        toast.warning(label("trayFullToast", { max: colorTray.maxColors }));
      }
    },
    [colorTray, label],
  );

  const handleCopyCode = useCallback(
    async (code: string, formatLabel: string) => {
      const ok = await copyTextToClipboard(code);
      if (ok) {
        toast.success(label("copiedCode", { format: formatLabel }));
      } else {
        toast.error(label("copyFailed"));
      }
    },
    [label],
  );

  const handleDownloadWallpaper = useCallback(async () => {
    try {
      const fileName = await downloadGradientWallpaper(
        state,
        wallpaperAspect,
        shaderTimeRef.current,
        includeSceneInPng ? { scene, overlay: sceneOverlay } : undefined,
      );
      toast.success(label("downloadedPng", { fileName }));
    } catch {
      toast.error(label("exportFailed"));
    }
  }, [state, wallpaperAspect, includeSceneInPng, scene, sceneOverlay, label]);

  const handleCopyWallpaper = useCallback(async () => {
    const result = await copyGradientWallpaperToClipboard(
      state,
      wallpaperAspect,
      shaderTimeRef.current,
      includeSceneInPng ? { scene, overlay: sceneOverlay } : undefined,
    );
    if (result === "copied") {
      toast.success(label("copiedImage"));
    } else if (result === "unsupported") {
      toast.info(label("copyImageUnsupported"));
    } else {
      toast.error(label("copyImageFailed"));
    }
  }, [state, wallpaperAspect, includeSceneInPng, scene, sceneOverlay, label]);

  return (
    <ToolPageLayout
      title={copy.tool("gradient-studio", "name")}
      description={copy.tool("gradient-studio", "description")}
    >
      <Toaster theme={resolvedTheme} position="bottom-right" />

      <div className="gs-workspace">
        {/* Top single-row compact toolbar */}
        <div className="gs-toolbar">
          <div
            className="gs-mode-tabs"
            role="tablist"
            aria-label={label("modeAriaLabel")}
          >
            <button
              type="button"
              role="tab"
              aria-selected={state.mode === "basic"}
              data-gs-mode="basic"
              className={`gs-mode-tab${state.mode === "basic" ? " is-active" : ""}`}
              onClick={() => handleModeChange("basic")}
            >
              <Blend size={14} aria-hidden="true" />
              <span>{label("modeBasic")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={state.mode === "mesh"}
              data-gs-mode="mesh"
              className={`gs-mode-tab${state.mode === "mesh" ? " is-active" : ""}`}
              onClick={() => handleModeChange("mesh")}
            >
              <Grid2x2 size={14} aria-hidden="true" />
              <span>{label("modeMesh")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={state.mode === "aurora"}
              data-gs-mode="aurora"
              className={`gs-mode-tab${state.mode === "aurora" ? " is-active" : ""}`}
              onClick={() => handleModeChange("aurora")}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>{label("modeAurora")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={state.mode === "liquid"}
              data-gs-mode="liquid"
              className={`gs-mode-tab${state.mode === "liquid" ? " is-active" : ""}`}
              onClick={() => handleModeChange("liquid")}
            >
              <Waves size={14} aria-hidden="true" />
              <span>{label("modeLiquid")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={state.mode === "text"}
              data-gs-mode="text"
              className={`gs-mode-tab${state.mode === "text" ? " is-active" : ""}`}
              onClick={() => handleModeChange("text")}
            >
              <Type size={14} aria-hidden="true" />
              <span>{label("modeText")}</span>
            </button>
          </div>

          <div className="gs-toolbar-actions">
            <button
              type="button"
              className="gs-toolbar-btn"
              onClick={() => setImportOpen(true)}
            >
              <FolderInput size={14} aria-hidden="true" />
              <span>{label("importPalette")}</span>
            </button>

            <button
              type="button"
              className="gs-toolbar-btn"
              onClick={handleSendToColorPalette}
            >
              <Palette size={14} aria-hidden="true" />
              <span>{label("sendToPalette")}</span>
            </button>

            <button
              type="button"
              className="gs-toolbar-btn"
              onClick={handleCopyShareLink}
              title={label("copyLink")}
            >
              <Link2 size={14} aria-hidden="true" />
              <span className="gs-hide-sm">{label("copyLink")}</span>
            </button>

            <button
              type="button"
              className="gs-toolbar-btn"
              onClick={handleResetCurrentPreset}
              title={label("resetBtn")}
            >
              <RotateCcw size={14} aria-hidden="true" />
              <span className="gs-hide-sm">{label("resetBtn")}</span>
            </button>

            <button
              type="button"
              className="gs-toolbar-btn gs-tablet-presets-btn"
              onClick={() => setPresetsDrawerOpen(true)}
              aria-expanded={presetsDrawerOpen}
            >
              <LayoutGrid size={14} aria-hidden="true" />
              <span>{label("presetsDrawerBtn")}</span>
            </button>

            <ToolHelpButton toolId="gradient-studio" />
          </div>
        </div>

        {/* Three-column desktop workbench (Left: Params/Export, Center: Preview Stage, Right: Presets Library) */}
        <div className="gs-workbench">
          <div className="gs-col-left">
            <GradientControlPanel
              state={state}
              scene={scene}
              sceneOverlay={sceneOverlay}
              wallpaperAspect={wallpaperAspect}
              selectedStopIndex={selectedStopIndex}
              selectedMeshIndex={selectedMeshIndex}
              trayColors={colorTray.colors}
              isSavedInTray={colorTray.hasHex}
              includeSceneInPng={includeSceneInPng}
              videoDuration={videoDuration}
              recordingProgress={recordingProgress}
              getCurrentTime={getCurrentTime}
              onSelectStopIndex={setSelectedStopIndex}
              onSelectMeshIndex={setSelectedMeshIndex}
              onUpdateStop={handleUpdateStop}
              onAddStop={handleAddStop}
              onRemoveStop={handleRemoveStop}
              onReverseStops={handleReverseStops}
              onUpdateBasicType={handleUpdateBasicType}
              onUpdateAngle={handleUpdateAngle}
              onUpdateMeshBaseColor={handleUpdateMeshBaseColor}
              onUpdateMeshNode={handleUpdateMeshNode}
              onAddMeshNode={handleAddMeshNode}
              onRemoveMeshNode={handleRemoveMeshNode}
              onShuffleMeshPositions={handleShuffleMeshPositions}
              onRegenerateMeshFromColors={handleRegenerateMeshFromColors}
              onUpdateGrain={handleUpdateGrain}
              onUpdateAnimation={handleUpdateAnimation}
              onUpdateMix={handleUpdateMix}
              onRandomizeSeed={handleRandomizeSeed}
              onUpdateTextConfig={handleUpdateTextConfig}
              onUpdateSceneOverlay={handleUpdateSceneOverlay}
              onChangeWallpaperAspect={setWallpaperAspect}
              onToggleIncludeSceneInPng={setIncludeSceneInPng}
              onChangeVideoDuration={setVideoDuration}
              onCopyCode={handleCopyCode}
              onCopyForAi={handleCopyForAi}
              onDownloadHtml={handleDownloadHtml}
              onDownloadWallpaper={handleDownloadWallpaper}
              onCopyWallpaper={handleCopyWallpaper}
              onStartVideoRecording={handleStartVideoRecording}
              onCancelVideoRecording={handleCancelVideoRecording}
              onSaveToTray={handleSaveToTray}
            />
          </div>

          <div className="gs-col-center">
            <GradientPreviewCanvas
              state={state}
              scene={scene}
              sceneOverlay={sceneOverlay}
              wallpaperAspect={wallpaperAspect}
              selectedMeshIndex={selectedMeshIndex}
              showMeshHandles={showMeshHandles}
              initialShaderTime={initialHydration.initialTime}
              onChangeScene={setScene}
              onUpdateSceneOverlay={handleUpdateSceneOverlay}
              onChangeWallpaperAspect={setWallpaperAspect}
              onToggleMeshHandles={() => setShowMeshHandles((v) => !v)}
              onSelectMeshIndex={setSelectedMeshIndex}
              onMoveMeshNode={handleMoveMeshNode}
              onTogglePlay={handleTogglePlay}
              onShaderTimeUpdate={handleShaderTimeUpdate}
              onWebGLCanvasReady={handleWebGLCanvasReady}
            />
          </div>

          <div className="gs-col-right">
            <GradientPresetsSidebar
              presets={GRADIENT_PRESETS}
              customFavorites={customFavorites}
              favoriteIds={favoriteIds}
              activePresetId={activePresetId}
              onApplyPreset={handleApplyPreset}
              onToggleFavorite={handleToggleFavorite}
              onSaveCurrentAsFavorite={handleSaveCurrentAsFavorite}
              onRandomPreset={handleRandomPreset}
              onOpenImportModal={() => setImportOpen(true)}
            />
          </div>
        </div>
      </div>

      {/* Tablet slide-over drawer for Presets Library (768px - 1279px) */}
      {presetsDrawerOpen && (
        <div
          className="gs-presets-drawer-backdrop"
          role="presentation"
          onClick={() => setPresetsDrawerOpen(false)}
        >
          <div
            className="gs-presets-drawer-panel"
            onClick={(e) => e.stopPropagation()}
          >
            <GradientPresetsSidebar
              presets={GRADIENT_PRESETS}
              customFavorites={customFavorites}
              favoriteIds={favoriteIds}
              activePresetId={activePresetId}
              onApplyPreset={(preset) => {
                handleApplyPreset(preset);
                setPresetsDrawerOpen(false);
              }}
              onToggleFavorite={handleToggleFavorite}
              onSaveCurrentAsFavorite={handleSaveCurrentAsFavorite}
              onRandomPreset={handleRandomPreset}
              onOpenImportModal={() => setImportOpen(true)}
              isDrawer
              onCloseDrawer={() => setPresetsDrawerOpen(false)}
            />
          </div>
        </div>
      )}

      {importOpen && (
        <ImportPaletteModal
          trayColors={colorTray.colors}
          onClose={() => setImportOpen(false)}
          onApplyColors={handleApplyImportedColors}
          onOpenColorPalette={() => navigate("/design/color-palette")}
        />
      )}
    </ToolPageLayout>
  );
}
