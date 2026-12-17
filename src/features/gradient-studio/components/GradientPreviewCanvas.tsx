/**
 * @file Right-column fixed-height interactive Preview Canvas for Gradient Studio.
 * Features:
 * - Dynamic ResizeObserver overflow scene bar: shows all 7 scenes inline when space
 *   allows (no More button), and smoothly overflows excess scenes into an accessible
 *   custom popover menu (icons, active checkmark, active trigger label, Esc/outside-click,
 *   ArrowUp/ArrowDown keyboard nav, fixed positioning to prevent clipping).
 * - Clean Canvas, Website Hero, Wallpaper, Glass Card, 3D Dev Pass Ticket, App Frame,
 *   and Editorial Poster scenes + Overlay scrim + live WCAG 2.1 badge + Fullscreen HUD.
 *
 * 渐变实验室右侧定高预览画布：支持基于容器宽度的自适应溢出「更多」浮层菜单、3D 通行证（Pass）等 7 种预览场景、Overlay 遮罩与原生全屏沉浸预览。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Check,
  ChevronDown,
  Droplet,
  Eye,
  EyeOff,
  FileImage,
  Image,
  Layers,
  Layout,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Smartphone,
  Sparkles,
  Sun,
  Ticket,
} from "lucide-react";
import { clamp } from "../../color-palette/colorMath.ts";
import type {
  GradientStudioState,
  PreviewScene,
  SceneOverlayConfig,
  WallpaperAspect,
} from "../../../types/gradientStudio.ts";
import {
  buildGrainSvgDataUri,
  evaluateHeroContrast,
  getActiveGradientBackground,
  getWallpaperResolution,
  isShaderMode,
} from "../../../utils/gradientStudio/engine.ts";
import {
  useGradientStudioTranslation,
  type GradientStudioMessageKey,
} from "../i18n.ts";
import { AppPhoneMockup } from "./AppPhoneMockup.tsx";
import DevPassTicket from "./DevPassTicket.tsx";
import { DropletPreview } from "./DropletPreview.tsx";
import WebGLShaderCanvas from "./WebGLShaderCanvas.tsx";

interface SceneMeta {
  id: PreviewScene;
  labelKey: GradientStudioMessageKey;
  Icon: typeof Sparkles;
}

const ALL_SCENES: readonly SceneMeta[] = [
  { id: "clean", labelKey: "sceneClean", Icon: Sparkles },
  { id: "hero", labelKey: "sceneHero", Icon: Layout },
  { id: "wallpaper", labelKey: "sceneWallpaper", Icon: Image },
  { id: "glass", labelKey: "sceneGlass", Icon: Layers },
  { id: "droplet", labelKey: "sceneDroplet", Icon: Droplet },
  { id: "pass", labelKey: "scenePass", Icon: Ticket },
  { id: "app", labelKey: "sceneApp", Icon: Smartphone },
  { id: "poster", labelKey: "scenePoster", Icon: FileImage },
] as const;

export interface GradientPreviewCanvasProps {
  state: GradientStudioState;
  scene: PreviewScene;
  sceneOverlay: SceneOverlayConfig;
  wallpaperAspect: WallpaperAspect;
  selectedMeshIndex: number;
  showMeshHandles: boolean;
  initialShaderTime?: number;
  onChangeScene: (scene: PreviewScene) => void;
  onUpdateSceneOverlay: (patch: Partial<SceneOverlayConfig>) => void;
  onChangeWallpaperAspect: (aspect: WallpaperAspect) => void;
  onToggleMeshHandles: () => void;
  onSelectMeshIndex: (index: number) => void;
  onMoveMeshNode: (index: number, x: number, y: number) => void;
  onTogglePlay: () => void;
  onShaderTimeUpdate: (timeSeconds: number) => void;
  onWebGLCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

export default function GradientPreviewCanvas({
  state,
  scene,
  sceneOverlay,
  wallpaperAspect,
  selectedMeshIndex,
  showMeshHandles,
  initialShaderTime = 0,
  onChangeScene,
  onUpdateSceneOverlay,
  onChangeWallpaperAspect,
  onToggleMeshHandles,
  onSelectMeshIndex,
  onMoveMeshNode,
  onTogglePlay,
  onShaderTimeUpdate,
  onWebGLCanvasReady,
}: GradientPreviewCanvasProps) {
  const { label } = useGradientStudioTranslation();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const tabsContainerRef = useRef<HTMLDivElement>(null);
  const measureLayerRef = useRef<HTMLDivElement>(null);
  const moreTriggerRef = useRef<HTMLButtonElement>(null);
  const moreMenuRef = useRef<HTMLDivElement>(null);
  const draggingIdxRef = useRef<number | null>(null);
  const fsTimerRef = useRef<number | null>(null);

  const [visibleCount, setVisibleCount] = useState<number>(ALL_SCENES.length);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(
    null,
  );
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsHudVisible, setFsHudVisible] = useState(true);
  const ASPECT_BAR_OPTIONS: readonly WallpaperAspect[] = [
    "16:9",
    "1:1",
    "4:5",
    "9:16",
    "4k",
  ];

  const isTextMode = state.mode === "text";
  const isShader = isShaderMode(state.mode);
  const isRealWorldScene =
    scene === "hero" ||
    scene === "glass" ||
    scene === "droplet" ||
    scene === "pass" ||
    scene === "app" ||
    scene === "poster";

  // Dynamically measure available scene-bar width via ResizeObserver (0 flicker)
  const recomputeVisibleScenes = useCallback(() => {
    const container = tabsContainerRef.current;
    const measureLayer = measureLayerRef.current;
    if (!container || !measureLayer) return;

    const availableWidth = container.clientWidth;
    if (availableWidth <= 0) return;

    const itemNodes = measureLayer.querySelectorAll<HTMLElement>(
      "[data-measure-scene]",
    );
    const moreNode = measureLayer.querySelector<HTMLElement>(
      "[data-measure-more]",
    );
    if (itemNodes.length !== ALL_SCENES.length) return;

    const gap = 4;
    const widths = Array.from(itemNodes).map((el) => el.offsetWidth);
    const totalAll =
      widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1);

    if (totalAll <= availableWidth) {
      setVisibleCount(ALL_SCENES.length);
      return;
    }

    const moreReserve = Math.max(moreNode?.offsetWidth ?? 84, 104) + gap;
    let used = 0;
    let count = 0;
    for (let i = 0; i < widths.length; i += 1) {
      const nextUsed = used + widths[i] + (i > 0 ? gap : 0);
      if (nextUsed + moreReserve <= availableWidth) {
        used = nextUsed;
        count = i + 1;
      } else {
        break;
      }
    }
    setVisibleCount(Math.max(1, count));
  }, []);

  useEffect(() => {
    if (isTextMode) return;
    const container = tabsContainerRef.current;
    if (!container) return;

    recomputeVisibleScenes();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      recomputeVisibleScenes();
    });
    ro.observe(container);
    return () => ro.disconnect();
  }, [isTextMode, recomputeVisibleScenes, label]);

  const visibleScenes = useMemo(
    () => ALL_SCENES.slice(0, visibleCount),
    [visibleCount],
  );
  const overflowScenes = useMemo(
    () => ALL_SCENES.slice(visibleCount),
    [visibleCount],
  );
  const activeOverflowMeta = useMemo(
    () => overflowScenes.find((s) => s.id === scene) ?? null,
    [overflowScenes, scene],
  );

  // Close popover if overflow disappears or on outside click / Esc / scroll
  const closeMoreMenu = useCallback((returnFocus = false) => {
    setMoreMenuOpen(false);
    if (returnFocus) {
      moreTriggerRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        target &&
        !moreMenuRef.current?.contains(target) &&
        !moreTriggerRef.current?.contains(target)
      ) {
        closeMoreMenu(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeMoreMenu(true);
      }
    };
    const handleScrollOrResize = () => closeMoreMenu(false);

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("resize", handleScrollOrResize);
    window.addEventListener("scroll", handleScrollOrResize, {
      passive: true,
      capture: true,
    });
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("resize", handleScrollOrResize);
      window.removeEventListener("scroll", handleScrollOrResize, true);
    };
  }, [moreMenuOpen, closeMoreMenu]);

  const handleToggleMoreMenu = () => {
    if (moreMenuOpen) {
      closeMoreMenu(false);
      return;
    }
    const rect = moreTriggerRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = 176;
      const maxLeft = Math.max(8, window.innerWidth - menuWidth - 12);
      const preferredLeft = Math.min(rect.left, maxLeft);
      setMenuPos({
        top: rect.bottom + 6,
        left: Math.max(8, preferredLeft),
      });
    }
    setMoreMenuOpen(true);
  };

  const handleMenuKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const items = Array.from(
      moreMenuRef.current?.querySelectorAll<HTMLButtonElement>(
        '[role="menuitem"]',
      ) ?? [],
    );
    if (items.length === 0) return;
    const activeIdx = items.indexOf(
      document.activeElement as HTMLButtonElement,
    );
    if (e.key === "ArrowDown") {
      e.preventDefault();
      items[(activeIdx + 1) % items.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      items[(activeIdx - 1 + items.length) % items.length]?.focus();
    } else if (e.key === "Home") {
      e.preventDefault();
      items[0]?.focus();
    } else if (e.key === "End") {
      e.preventDefault();
      items[items.length - 1]?.focus();
    }
  };

  const bgProps = useMemo(() => getActiveGradientBackground(state), [state]);
  const grainUri = useMemo(
    () =>
      state.grain.enabled ? buildGrainSvgDataUri(state.grain.scale) : undefined,
    [state.grain.enabled, state.grain.scale],
  );

  const sceneContrast = useMemo(
    () =>
      evaluateHeroContrast(
        state,
        sceneOverlay.theme,
        sceneOverlay.overlayOpacity,
      ),
    [state, sceneOverlay.theme, sceneOverlay.overlayOpacity],
  );

  const wallpaperRes = useMemo(
    () => getWallpaperResolution(wallpaperAspect),
    [wallpaperAspect],
  );

  useEffect(() => {
    const onFsChange = () => {
      const active = document.fullscreenElement === stageRef.current;
      setIsFullscreen(active);
      if (active) {
        setFsHudVisible(true);
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      if (fsTimerRef.current !== null) {
        window.clearTimeout(fsTimerRef.current);
      }
    };
  }, []);

  const handleToggleFullscreen = async () => {
    const el = stageRef.current;
    if (!el) return;
    try {
      if (document.fullscreenElement === el) {
        await document.exitFullscreen();
      } else if (typeof el.requestFullscreen === "function") {
        await el.requestFullscreen();
      }
    } catch {
      /* Fullscreen blocked or unsupported */
    }
  };

  const handleFullscreenMouseMove = () => {
    if (!isFullscreen) return;
    setFsHudVisible(true);
    if (fsTimerRef.current !== null) {
      window.clearTimeout(fsTimerRef.current);
    }
    fsTimerRef.current = window.setTimeout(() => {
      setFsHudVisible(false);
      fsTimerRef.current = null;
    }, 2000);
  };

  const updatePointerCoords = (clientX: number, clientY: number, idx: number) => {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.round(clamp(((clientX - rect.left) / rect.width) * 100, 0, 100));
    const y = Math.round(clamp(((clientY - rect.top) / rect.height) * 100, 0, 100));
    onMoveMeshNode(idx, x, y);
  };

  const handlePointerDown = (
    event: ReactPointerEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    draggingIdxRef.current = idx;
    onSelectMeshIndex(idx);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Ignore synthetic pointer events */
    }
    updatePointerCoords(event.clientX, event.clientY, idx);
  };

  const dragRafRef = useRef<number | null>(null);
  const pendingDragRef = useRef<{
    clientX: number;
    clientY: number;
    idx: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (dragRafRef.current !== null) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
    };
  }, []);

  const handlePointerMove = (
    event: ReactPointerEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    if (draggingIdxRef.current !== idx) return;
    event.preventDefault();
    pendingDragRef.current = {
      clientX: event.clientX,
      clientY: event.clientY,
      idx,
    };
    if (dragRafRef.current !== null) return;
    dragRafRef.current = requestAnimationFrame(() => {
      dragRafRef.current = null;
      const latest = pendingDragRef.current;
      if (!latest || draggingIdxRef.current !== latest.idx) return;
      updatePointerCoords(latest.clientX, latest.clientY, latest.idx);
    });
  };

  const handlePointerUp = (
    event: ReactPointerEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    if (draggingIdxRef.current !== idx) return;
    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    pendingDragRef.current = null;
    draggingIdxRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* Ignore synthetic pointer events */
    }
  };

  const animDurationSec = Math.max(
    2,
    Math.min(
      24,
      Math.round((12 / Math.max(0.1, state.animation.speed)) * 10) / 10,
    ),
  );
  const cssAnimClass =
    !isShader && !isTextMode && state.animation.enabled
      ? state.mode === "mesh"
        ? " is-animated-mesh"
        : " is-animated-basic"
      : "";
  const cssAnimVars = {
    "--gs-anim-duration": `${animDurationSec}s`,
  } as CSSProperties;

  const scrimAlpha = clamp(sceneOverlay.overlayOpacity, 0, 75) / 100;
  const scrimColor =
    sceneOverlay.theme === "light"
      ? `rgba(0, 0, 0, ${scrimAlpha.toFixed(3)})`
      : `rgba(255, 255, 255, ${scrimAlpha.toFixed(3)})`;

  return (
    <div className="gs-preview-card">
      {/* Compact single-row dynamic overflow scene switcher bar */}
      <div className="gs-scene-bar">
        {!isTextMode ? (
          <div ref={tabsContainerRef} className="gs-scene-tabs-container">
            {/* Hidden off-flow width measurement strip (0 flicker) */}
            <div
              ref={measureLayerRef}
              className="gs-scene-measure-layer"
              aria-hidden="true"
            >
              {ALL_SCENES.map((item) => {
                const IconComp = item.Icon;
                return (
                  <span
                    key={`m-${item.id}`}
                    data-measure-scene={item.id}
                    className="gs-scene-tab"
                  >
                    <IconComp size={13} />
                    <span>{label(item.labelKey)}</span>
                  </span>
                );
              })}
              <span data-measure-more className="gs-scene-tab">
                <span>{label("moreScenes")}</span>
                <ChevronDown size={13} />
              </span>
            </div>

            <div
              className="gs-scene-tabs"
              role="tablist"
              aria-label={label("sceneAriaLabel")}
            >
              {visibleScenes.map((item) => {
                const IconComp = item.Icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={scene === item.id}
                    className={`gs-scene-tab${scene === item.id ? " is-active" : ""}`}
                    onClick={() => {
                      onChangeScene(item.id);
                      closeMoreMenu(false);
                    }}
                  >
                    <IconComp size={13} aria-hidden="true" />
                    <span>{label(item.labelKey)}</span>
                  </button>
                );
              })}

              {overflowScenes.length > 0 && (
                <div className="gs-more-scenes-wrap">
                  <button
                    ref={moreTriggerRef}
                    type="button"
                    className={`gs-scene-tab${activeOverflowMeta ? " is-active" : ""}`}
                    aria-expanded={moreMenuOpen}
                    aria-haspopup="menu"
                    onClick={handleToggleMoreMenu}
                  >
                    {activeOverflowMeta ? (
                      <>
                        <activeOverflowMeta.Icon size={13} aria-hidden="true" />
                        <span>{label(activeOverflowMeta.labelKey)}</span>
                      </>
                    ) : (
                      <span>{label("moreScenes")}</span>
                    )}
                    <ChevronDown
                      size={13}
                      aria-hidden="true"
                      className={`gs-more-chevron${moreMenuOpen ? " is-open" : ""}`}
                    />
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="gs-scene-title-chip">
            <Sparkles size={13} aria-hidden="true" />
            <span>{label("modeText")}</span>
          </div>
        )}

        <div className="gs-scene-right">
          {!isTextMode && (isShader || state.animation.enabled) && (
            <button
              type="button"
              className={`gs-scene-action-btn${state.animation.enabled ? " is-active" : ""}`}
              onClick={onTogglePlay}
              title={
                state.animation.enabled ? label("animPause") : label("animPlay")
              }
              aria-label={
                state.animation.enabled ? label("animPause") : label("animPlay")
              }
              aria-pressed={state.animation.enabled}
            >
              {state.animation.enabled ? (
                <Pause size={13} aria-hidden="true" />
              ) : (
                <Play size={13} aria-hidden="true" />
              )}
              <span className="gs-hide-sm">
                {state.animation.enabled ? label("animPause") : label("animPlay")}
              </span>
            </button>
          )}

          {!isTextMode && state.mode === "mesh" && scene === "clean" && (
            <button
              type="button"
              className={`gs-scene-action-btn${showMeshHandles ? " is-active" : ""}`}
              onClick={onToggleMeshHandles}
              aria-pressed={showMeshHandles}
              title={
                showMeshHandles ? label("hideHandles") : label("showHandlesHint")
              }
            >
              {showMeshHandles ? (
                <Eye size={13} aria-hidden="true" />
              ) : (
                <EyeOff size={13} aria-hidden="true" />
              )}
              <span>{label("showHandles")}</span>
            </button>
          )}

          {!isTextMode && isRealWorldScene && (
            <>
              <span
                className={`gs-wcag-badge is-${sceneContrast.result.level.toLowerCase()}`}
                title={`${label("heroContrastRef")}: ${sceneContrast.result.ratio}:1 (${sceneContrast.avgBgHex})`}
              >
                {sceneContrast.result.level === "Fail"
                  ? label("heroContrastLow")
                  : sceneContrast.result.level}{" "}
                · {sceneContrast.result.ratio}:1
              </span>
              <button
                type="button"
                className="gs-scene-action-btn"
                onClick={() =>
                  onUpdateSceneOverlay({
                    theme: sceneOverlay.theme === "light" ? "dark" : "light",
                  })
                }
              >
                {sceneOverlay.theme === "light" ? (
                  <Sun size={13} aria-hidden="true" />
                ) : (
                  <Moon size={13} aria-hidden="true" />
                )}
                <span className="gs-hide-sm">
                  {sceneOverlay.theme === "light"
                    ? label("heroLightText")
                    : label("heroDarkText")}
                </span>
              </button>
            </>
          )}

          <button
            type="button"
            className="gs-scene-action-btn"
            onClick={handleToggleFullscreen}
            title={label("fullScreen")}
            aria-label={label("fullScreen")}
          >
            <Maximize2 size={13} aria-hidden="true" />
            <span className="gs-hide-sm">{label("fullScreen")}</span>
          </button>
        </div>
      </div>

      {/* Fixed-position custom popover menu (never clipped by parent overflow) */}
      {moreMenuOpen && overflowScenes.length > 0 && menuPos && (
        <div
          ref={moreMenuRef}
          className="gs-more-scenes-popover"
          role="menu"
          style={{ top: menuPos.top, left: menuPos.left }}
          onKeyDown={handleMenuKeyDown}
        >
          {overflowScenes.map((item) => {
            const IconComp = item.Icon;
            const isActive = scene === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="menuitem"
                className={`gs-more-scene-item${isActive ? " is-active" : ""}`}
                onClick={() => {
                  onChangeScene(item.id);
                  closeMoreMenu(false);
                }}
              >
                <span className="gs-more-scene-item-left">
                  <IconComp size={14} aria-hidden="true" />
                  <span>{label(item.labelKey)}</span>
                </span>
                {isActive && <Check size={14} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      )}

      {/* Fixed-height preview stage (also Fullscreen target) */}
      <div
        ref={stageRef}
        className={`gs-canvas-stage${isFullscreen ? " is-fullscreen" : ""}`}
        onMouseMove={handleFullscreenMouseMove}
      >
        {isTextMode ? (
          <div
            className={`gs-text-stage is-${state.textConfig.canvasBg}`}
            role="img"
            aria-label={state.textConfig.text}
          >
            <span
              className="gs-gradient-text-sample"
              style={{
                backgroundImage: bgProps.backgroundImage,
                fontSize: `${state.textConfig.fontSize}px`,
                fontWeight: state.textConfig.fontWeight,
              }}
            >
              {state.textConfig.text || "Gradient Studio"}
            </span>
          </div>
        ) : scene === "wallpaper" ? (
          <div className="gs-wallpaper-stage">
            <div
              className={`gs-wallpaper-frame${cssAnimClass}`}
              style={{
                aspectRatio: `${wallpaperRes.width} / ${wallpaperRes.height}`,
                backgroundColor: bgProps.backgroundColor,
                backgroundImage: isShader ? undefined : bgProps.backgroundImage,
                ...cssAnimVars,
              }}
            >
              {isShader ? (
                <WebGLShaderCanvas
                  mode={state.mode as "aurora" | "liquid"}
                  state={state}
                  initialTime={initialShaderTime}
                  onTimeUpdate={onShaderTimeUpdate}
                  onCanvasReady={onWebGLCanvasReady}
                />
              ) : (
                grainUri && (
                  <span
                    className="gs-grain-overlay"
                    aria-hidden="true"
                    style={{
                      backgroundImage: `url("${grainUri}")`,
                      opacity: state.grain.opacity,
                    }}
                  />
                )
              )}
              <span className="gs-wallpaper-badge gs-mono">
                {wallpaperRes.width} × {wallpaperRes.height}
              </span>
            </div>
          </div>
        ) : (
          <div
            ref={canvasRef}
            className={`gs-live-canvas${cssAnimClass}`}
            style={{
              backgroundColor: bgProps.backgroundColor,
              backgroundImage: isShader ? undefined : bgProps.backgroundImage,
              ...cssAnimVars,
            }}
          >
            {isShader ? (
              <WebGLShaderCanvas
                mode={state.mode as "aurora" | "liquid"}
                state={state}
                initialTime={initialShaderTime}
                onTimeUpdate={onShaderTimeUpdate}
                onCanvasReady={onWebGLCanvasReady}
              />
            ) : (
              grainUri && (
                <span
                  className="gs-grain-overlay"
                  aria-hidden="true"
                  style={{
                    backgroundImage: `url("${grainUri}")`,
                    opacity: state.grain.opacity,
                  }}
                />
              )
            )}

            {/* Overlay Scrim between gradient and real-world UI (App scene renders scrim inside phone screen) */}
            {isRealWorldScene && scene !== "app" && scrimAlpha > 0.001 && (
              <span
                className="gs-scene-scrim"
                aria-hidden="true"
                style={{ backgroundColor: scrimColor }}
              />
            )}

            {/* Interactive Mesh Control Points */}
            {state.mode === "mesh" &&
              scene === "clean" &&
              showMeshHandles &&
              state.meshNodes.map((node, idx) => {
                const isSelected = idx === selectedMeshIndex;
                return (
                  <button
                    key={node.id}
                    type="button"
                    className={`gs-mesh-handle${isSelected ? " is-selected" : ""}`}
                    style={{
                      left: `${node.x}%`,
                      top: `${node.y}%`,
                      backgroundColor: node.color,
                    }}
                    aria-label={label("dragHandleHint", {
                      index: idx + 1,
                      hex: node.color,
                    })}
                    onPointerDown={(e) => handlePointerDown(e, idx)}
                    onPointerMove={(e) => handlePointerMove(e, idx)}
                    onPointerUp={(e) => handlePointerUp(e, idx)}
                    onPointerCancel={(e) => handlePointerUp(e, idx)}
                  >
                    <span className="gs-mesh-handle-idx">{idx + 1}</span>
                  </button>
                );
              })}

            {/* Website Hero Overlay */}
            {scene === "hero" && (
              <div className={`gs-hero-overlay is-${sceneOverlay.theme}`}>
                <span className="gs-hero-badge">
                  {label("heroBadgeDefault")}
                </span>
                <h2 className="gs-hero-headline">{sceneOverlay.title}</h2>
                <p className="gs-hero-subtitle">{sceneOverlay.subtitle}</p>
                <div className="gs-hero-ctas">
                  <span className="gs-hero-cta-primary">
                    {label("heroPrimaryCta")}
                  </span>
                  <span className="gs-hero-cta-secondary">
                    {label("heroSecondaryCta")}
                  </span>
                </div>
              </div>
            )}

            {/* Glassmorphism Card Overlay */}
            {scene === "glass" && (
              <div className={`gs-scene-center-wrap is-${sceneOverlay.theme}`}>
                <div className="gs-glass-card">
                  <span className="gs-hero-badge">{label("sceneGlass")}</span>
                  <h2 className="gs-glass-title">{sceneOverlay.title}</h2>
                  <p className="gs-glass-sub">{sceneOverlay.subtitle}</p>
                </div>
              </div>
            )}

            {/* Transparent Refractive Droplet Overlay */}
            {scene === "droplet" && <DropletPreview overlay={sceneOverlay} />}

            {/* 3D Developer Pass Ticket Overlay */}
            {scene === "pass" && (
              <DevPassTicket state={state} overlay={sceneOverlay} />
            )}

            {/* Realistic Interactive Phone Mockup Overlay */}
            {scene === "app" && (
              <AppPhoneMockup
                state={state}
                overlay={sceneOverlay}
                scrimAlpha={scrimAlpha}
                scrimColor={scrimColor}
              />
            )}

            {/* Editorial Poster Overlay */}
            {scene === "poster" && (
              <div className={`gs-poster-overlay is-${sceneOverlay.theme}`}>
                <span className="gs-poster-eyebrow gs-mono">
                  GRADIENT STUDIO · EDITION
                </span>
                <div className="gs-poster-main">
                  <h2 className="gs-poster-title">{sceneOverlay.title}</h2>
                  <p className="gs-poster-sub">{sceneOverlay.subtitle}</p>
                </div>
                <span className="gs-poster-foot gs-mono">WEB BOX / DESIGN</span>
              </div>
            )}
          </div>
        )}

        {/* Auto-fading Fullscreen HUD */}
        {isFullscreen && (
          <div className={`gs-fs-hud${fsHudVisible ? " is-visible" : ""}`}>
            {!isTextMode && (
              <button
                type="button"
                className="gs-fs-btn"
                onClick={onTogglePlay}
              >
                {state.animation.enabled ? (
                  <Pause size={14} aria-hidden="true" />
                ) : (
                  <Play size={14} aria-hidden="true" />
                )}
                <span>
                  {state.animation.enabled
                    ? label("animPause")
                    : label("animPlay")}
                </span>
              </button>
            )}
            <button
              type="button"
              className="gs-fs-btn"
              onClick={handleToggleFullscreen}
            >
              <Minimize2 size={14} aria-hidden="true" />
              <span>{label("exitFullScreen")}</span>
            </button>
          </div>
        )}
      </div>

      {/* Bottom compact aspect ratio & target export pixel bar */}
      <div className="gs-aspect-bar">
        <div
          className="gs-aspect-group"
          role="group"
          aria-label={label("sceneWallpaper")}
        >
          {ASPECT_BAR_OPTIONS.map((aspect) => (
            <button
              key={aspect}
              type="button"
              className={`gs-aspect-btn gs-mono${wallpaperAspect === aspect ? " is-active" : ""}`}
              aria-pressed={wallpaperAspect === aspect}
              onClick={() => onChangeWallpaperAspect(aspect)}
            >
              {aspect.toUpperCase()}
            </button>
          ))}
        </div>
        <span className="gs-aspect-meta gs-mono">
          {label("aspectOutputPng", {
            width: wallpaperRes.width,
            height: wallpaperRes.height,
          })}
        </span>
      </div>
    </div>
  );
}
