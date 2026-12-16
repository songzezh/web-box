/**
 * @file Right-column fixed-height interactive Preview Canvas for Gradient Studio.
 * Supports Clean Canvas (with 60fps pointer-draggable Mesh handles), Website Hero,
 * Wallpaper aspect-ratio preview, Glass Card, App Mobile Frame, and Editorial Poster
 * scenes, plus Overlay scrim blending, live WCAG 2.1 contrast badge, and native
 * Fullscreen immersive preview with auto-fading controls.
 *
 * 渐变实验室右侧定高预览画布：支持纯净画布、网站首屏、壁纸比例及更多实景（毛玻璃卡片 / App / 海报）、Overlay 遮罩与原生全屏沉浸预览。
 */
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  ChevronDown,
  Copy,
  Download,
  Eye,
  EyeOff,
  Image,
  Layout,
  Maximize2,
  Minimize2,
  Moon,
  Pause,
  Play,
  Sparkles,
  Sun,
} from "lucide-react";
import { clamp } from "../../color-palette/colorMath.ts";
import type {
  GradientStudioState,
  PreviewScene,
  SceneOverlayConfig,
  WallpaperAspect,
} from "../../../types/gradientStudio.ts";
import {
  WALLPAPER_RESOLUTIONS,
  buildGrainSvgDataUri,
  evaluateHeroContrast,
  getActiveGradientBackground,
  getWallpaperResolution,
  isShaderMode,
} from "../../../utils/gradientStudio/engine.ts";
import { useGradientStudioTranslation } from "../i18n.ts";
import WebGLShaderCanvas from "./WebGLShaderCanvas.tsx";

const EXTRA_SCENES: readonly {
  id: Extract<PreviewScene, "glass" | "app" | "poster">;
  labelKey: "sceneGlass" | "sceneApp" | "scenePoster";
}[] = [
  { id: "glass", labelKey: "sceneGlass" },
  { id: "app", labelKey: "sceneApp" },
  { id: "poster", labelKey: "scenePoster" },
];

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
  onDownloadWallpaper: () => void;
  onCopyWallpaper: () => void;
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
  onDownloadWallpaper,
  onCopyWallpaper,
}: GradientPreviewCanvasProps) {
  const { label } = useGradientStudioTranslation();
  const stageRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const draggingIdxRef = useRef<number | null>(null);
  const fsTimerRef = useRef<number | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [fsHudVisible, setFsHudVisible] = useState(true);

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

  const handlePointerMove = (
    event: ReactPointerEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    if (draggingIdxRef.current !== idx) return;
    event.preventDefault();
    updatePointerCoords(event.clientX, event.clientY, idx);
  };

  const handlePointerUp = (
    event: ReactPointerEvent<HTMLButtonElement>,
    idx: number,
  ) => {
    if (draggingIdxRef.current !== idx) return;
    draggingIdxRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      /* Ignore synthetic pointer events */
    }
  };

  const isTextMode = state.mode === "text";
  const isShader = isShaderMode(state.mode);
  const isRealWorldScene =
    scene === "hero" ||
    scene === "glass" ||
    scene === "app" ||
    scene === "poster";
  const isExtraScene =
    scene === "glass" || scene === "app" || scene === "poster";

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
      {/* Compact single-row scene switcher bar */}
      <div className="gs-scene-bar">
        {!isTextMode ? (
          <div
            className="gs-scene-tabs"
            role="tablist"
            aria-label={label("sceneAriaLabel")}
          >
            <button
              type="button"
              role="tab"
              aria-selected={scene === "clean"}
              className={`gs-scene-tab${scene === "clean" ? " is-active" : ""}`}
              onClick={() => {
                onChangeScene("clean");
                setMoreMenuOpen(false);
              }}
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>{label("sceneClean")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scene === "hero"}
              className={`gs-scene-tab${scene === "hero" ? " is-active" : ""}`}
              onClick={() => {
                onChangeScene("hero");
                setMoreMenuOpen(false);
              }}
            >
              <Layout size={13} aria-hidden="true" />
              <span>{label("sceneHero")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scene === "wallpaper"}
              className={`gs-scene-tab${scene === "wallpaper" ? " is-active" : ""}`}
              onClick={() => {
                onChangeScene("wallpaper");
                setMoreMenuOpen(false);
              }}
            >
              <Image size={13} aria-hidden="true" />
              <span>{label("sceneWallpaper")}</span>
            </button>

            {/* Compact More Scenes dropdown (Glass / App / Poster) */}
            <div className="gs-more-scenes-wrap">
              <button
                type="button"
                className={`gs-scene-tab${isExtraScene ? " is-active" : ""}`}
                aria-expanded={moreMenuOpen}
                aria-haspopup="menu"
                onClick={() => setMoreMenuOpen((v) => !v)}
              >
                <span>
                  {isExtraScene
                    ? label(
                        EXTRA_SCENES.find((s) => s.id === scene)!.labelKey,
                      )
                    : label("moreScenes")}
                </span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {moreMenuOpen && (
                <div className="gs-more-scenes-menu" role="menu">
                  {EXTRA_SCENES.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="menuitem"
                      className={`gs-more-scene-item${scene === item.id ? " is-active" : ""}`}
                      onClick={() => {
                        onChangeScene(item.id);
                        setMoreMenuOpen(false);
                      }}
                    >
                      {label(item.labelKey)}
                    </button>
                  ))}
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
            >
              {showMeshHandles ? (
                <Eye size={13} aria-hidden="true" />
              ) : (
                <EyeOff size={13} aria-hidden="true" />
              )}
              <span>
                {showMeshHandles ? label("showHandles") : label("hideHandles")}
              </span>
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

          {(!isTextMode && scene === "wallpaper") || isTextMode ? (
            <div className="gs-wallpaper-toolbar">
              <div className="gs-aspect-group" role="group">
                {WALLPAPER_RESOLUTIONS.map((res) => (
                  <button
                    key={res.aspect}
                    type="button"
                    className={`gs-aspect-btn gs-mono${wallpaperAspect === res.aspect ? " is-active" : ""}`}
                    aria-pressed={wallpaperAspect === res.aspect}
                    onClick={() => onChangeWallpaperAspect(res.aspect)}
                  >
                    {res.aspect.toUpperCase()}
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="gs-scene-action-btn"
                onClick={onCopyWallpaper}
                title={label("copyImage")}
              >
                <Copy size={13} aria-hidden="true" />
                <span className="gs-hide-sm">{label("copyImage")}</span>
              </button>
              <button
                type="button"
                className="gs-scene-action-btn is-primary"
                onClick={onDownloadWallpaper}
                title={label("downloadPng")}
              >
                <Download size={13} aria-hidden="true" />
                <span className="gs-hide-sm">{label("downloadPng")}</span>
              </button>
            </div>
          ) : null}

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

            {/* Overlay Scrim between gradient and real-world UI */}
            {isRealWorldScene && scrimAlpha > 0.001 && (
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

            {/* Minimal Mobile App Frame Overlay */}
            {scene === "app" && (
              <div className={`gs-scene-center-wrap is-${sceneOverlay.theme}`}>
                <div className="gs-app-frame">
                  <div className="gs-app-notch" aria-hidden="true" />
                  <div className="gs-app-content">
                    <span className="gs-hero-badge">APP</span>
                    <h2 className="gs-app-title">{sceneOverlay.title}</h2>
                    <p className="gs-app-sub">{sceneOverlay.subtitle}</p>
                  </div>
                </div>
              </div>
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
    </div>
  );
}
