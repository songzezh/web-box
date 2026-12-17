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
import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Blend,
  FolderInput,
  Grid2x2,
  ImagePlus,
  LayoutGrid,
  Link2,
  Palette,
  Redo2,
  RotateCcw,
  Sparkles,
  Type,
  Undo2,
  Waves,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import ImagePaletteExtractorModal from "../../components/ui/ImagePaletteExtractorModal.tsx";
import { useTheme } from "../../hooks/useTheme";
import {
  isEditableKeyboardTarget,
} from "../../hooks/useUndoRedo.ts";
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
import { copyTextToClipboard } from "../../utils/browser/clipboard.ts";
import { downloadBlob } from "../../utils/browser/fileExport.ts";
import GradientControlPanel from "./components/GradientControlPanel.tsx";
import GradientPresetsSidebar from "./components/GradientPresetsSidebar.tsx";
import GradientPreviewCanvas from "./components/GradientPreviewCanvas.tsx";
import ImportPaletteModal from "./components/ImportPaletteModal.tsx";
import { useGradientStudioTranslation } from "./i18n.ts";
import "./gradient-studio.css";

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
  interface GradientHistoryState {
    present: GradientStudioState;
    past: GradientStudioState[];
    future: GradientStudioState[];
    lastPushAt: number;
  }

  type GradientHistoryAction =
    | GradientStudioState
    | ((prev: GradientStudioState) => GradientStudioState)
    | { readonly __historyAction: "undo" | "redo" };

  const [historyState, setState] = useReducer(
    (
      curr: GradientHistoryState,
      action: GradientHistoryAction,
    ): GradientHistoryState => {
      if (
        typeof action === "object" &&
        action !== null &&
        "__historyAction" in action
      ) {
        if (action.__historyAction === "undo") {
          if (curr.past.length === 0) return curr;
          const previous = curr.past[curr.past.length - 1];
          return {
            present: previous,
            past: curr.past.slice(0, -1),
            future: [...curr.future, curr.present].slice(-30),
            lastPushAt: 0,
          };
        }
        if (curr.future.length === 0) return curr;
        const next = curr.future[curr.future.length - 1];
        return {
          present: next,
          past: [...curr.past, curr.present].slice(-30),
          future: curr.future.slice(0, -1),
          lastPushAt: 0,
        };
      }
      const next = typeof action === "function" ? action(curr.present) : action;
      if (next === curr.present) return curr;
      const now = Date.now();
      const shouldPush = now - curr.lastPushAt >= 350;
      return {
        present: next,
        past: shouldPush
          ? [...curr.past, curr.present].slice(-30)
          : curr.past,
        future: [],
        lastPushAt: shouldPush ? now : curr.lastPushAt,
      };
    },
    initialHydration.state,
    (initial): GradientHistoryState => ({
      present: initial,
      past: [],
      future: [],
      lastPushAt: 0,
    }),
  );

  const state = historyState.present;
  const canUndo = historyState.past.length > 0;
  const canRedo = historyState.future.length > 0;

  const handleUndo = useCallback(() => {
    setState({ __historyAction: "undo" });
  }, []);

  const handleRedo = useCallback(() => {
    setState({ __historyAction: "redo" });
  }, []);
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
  const [showMeshHandles, setShowMeshHandles] = useState<boolean>(false);
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [imageExtractorOpen, setImageExtractorOpen] = useState<boolean>(false);
  const [presetsDrawerOpen, setPresetsDrawerOpen] = useState<boolean>(false);
  const [shaderTimeSeed, setShaderTimeSeed] = useState<number>(
    () => initialHydration.initialTime,
  );

  const consumedRouteKeyRef = useRef<string | null>(null);
  const pngExportBusyRef = useRef<boolean>(false);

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
    const reducedMotion = prefersReducedMotion();
    setState((prev) => {
      const reset = stateFromPreset(
        preset,
        prev.textConfig,
        reducedMotion,
        presetIdx,
      );
      return {
        ...reset,
        mode: prev.mode,
        mix: 0,
        animation: isShaderMode(prev.mode)
          ? { ...reset.animation, enabled: !reducedMotion }
          : reset.animation,
      };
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
        downloadBlob(blob, fileName);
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

  // Cancel active WebM recording if user leaves shader mode or swaps scene
  useEffect(() => {
    if (recordingHandleRef.current) {
      recordingHandleRef.current.cancel();
      recordingHandleRef.current = null;
      setRecordingProgress(null);
    }
  }, [state.mode, scene]);

  // Close tablet presets slide-over drawer on Escape
  useEffect(() => {
    if (!presetsDrawerOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPresetsDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [presetsDrawerOpen]);

  // Global Undo / Redo keyboard shortcuts (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y)
  useEffect(() => {
    if (importOpen || imageExtractorOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      if (
        typeof document !== "undefined" &&
        document.querySelector("dialog[open]")
      ) {
        return;
      }
      if (isEditableKeyboardTarget(e.target)) return;
      const lower = e.key.toLowerCase();
      if (lower === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((lower === "z" && e.shiftKey) || lower === "y") {
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [importOpen, imageExtractorOpen, handleUndo, handleRedo]);

  const handleChangeScene = useCallback((nextScene: PreviewScene) => {
    setShaderTimeSeed(shaderTimeRef.current);
    setScene(nextScene);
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
    if (pngExportBusyRef.current) return;
    pngExportBusyRef.current = true;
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
    } finally {
      pngExportBusyRef.current = false;
    }
  }, [state, wallpaperAspect, includeSceneInPng, scene, sceneOverlay, label]);

  const handleCopyWallpaper = useCallback(async () => {
    if (pngExportBusyRef.current) return;
    pngExportBusyRef.current = true;
    try {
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
    } finally {
      pngExportBusyRef.current = false;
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
              onClick={handleUndo}
              disabled={!canUndo}
              title={label("undoAction")}
              aria-label={label("undoAction")}
            >
              <Undo2 size={14} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="gs-toolbar-btn"
              onClick={handleRedo}
              disabled={!canRedo}
              title={label("redoAction")}
              aria-label={label("redoAction")}
            >
              <Redo2 size={14} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="gs-toolbar-btn"
              onClick={() => setImageExtractorOpen(true)}
              title={label("extractFromImage")}
              aria-label={label("extractFromImage")}
            >
              <ImagePlus size={14} aria-hidden="true" />
              <span className="gs-hide-sm">{label("extractFromImage")}</span>
            </button>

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
              initialShaderTime={shaderTimeSeed}
              onChangeScene={handleChangeScene}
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
              activePresetId={activePresetId}
              onApplyPreset={handleApplyPreset}
              onRandomPreset={handleRandomPreset}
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
              activePresetId={activePresetId}
              onApplyPreset={(preset) => {
                handleApplyPreset(preset);
                setPresetsDrawerOpen(false);
              }}
              onRandomPreset={handleRandomPreset}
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

      {imageExtractorOpen && (
        <ImagePaletteExtractorModal
          isZh={isZh}
          applyLabel={label("applyExtractedGradient")}
          initialCount={Math.max(3, Math.min(6, state.stops.length))}
          onApplyColors={handleApplyImportedColors}
          onClose={() => setImageExtractorOpen(false)}
        />
      )}
    </ToolPageLayout>
  );
}
