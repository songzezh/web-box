/**
 * @file Right-column fixed-height interactive Preview Canvas for Gradient Studio.
 * Supports Clean Canvas (with 60fps pointer-draggable Mesh handles), Website Hero
 * (with inline editable copy & live WCAG 2.1 contrast badge), Wallpaper aspect-ratio
 * preview, and Gradient Text canvas. Zero vertical shift across mode/scene switches.
 *
 * 渐变实验室右侧定高预览画布：支持纯净画布（含弥散网格 60fps 拖拽控制点）、网站首屏 Hero（可点击编辑文案 + WCAG 对比度徽章）、多比例壁纸裁切预览及渐变文字画布。
 */
import {
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Copy,
  Download,
  Eye,
  EyeOff,
  Image,
  Layout,
  Pause,
  Play,
  Sparkles,
  Sun,
  Moon,
} from "lucide-react";
import { clamp } from "../../color-palette/colorMath.ts";
import type {
  GradientStudioState,
  PreviewScene,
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

export interface GradientPreviewCanvasProps {
  state: GradientStudioState;
  scene: PreviewScene;
  wallpaperAspect: WallpaperAspect;
  selectedMeshIndex: number;
  showMeshHandles: boolean;
  onChangeScene: (scene: PreviewScene) => void;
  onChangeWallpaperAspect: (aspect: WallpaperAspect) => void;
  onToggleMeshHandles: () => void;
  onSelectMeshIndex: (index: number) => void;
  onMoveMeshNode: (index: number, x: number, y: number) => void;
  onTogglePlay: () => void;
  onShaderTimeUpdate: (timeSeconds: number) => void;
  onDownloadWallpaper: () => void;
  onCopyWallpaper: () => void;
}

export default function GradientPreviewCanvas({
  state,
  scene,
  wallpaperAspect,
  selectedMeshIndex,
  showMeshHandles,
  onChangeScene,
  onChangeWallpaperAspect,
  onToggleMeshHandles,
  onSelectMeshIndex,
  onMoveMeshNode,
  onTogglePlay,
  onShaderTimeUpdate,
  onDownloadWallpaper,
  onCopyWallpaper,
}: GradientPreviewCanvasProps) {
  const { label } = useGradientStudioTranslation();
  const canvasRef = useRef<HTMLDivElement>(null);
  const draggingIdxRef = useRef<number | null>(null);
  const [heroTheme, setHeroTheme] = useState<"light" | "dark">("light");

  const bgProps = useMemo(() => getActiveGradientBackground(state), [state]);
  const grainUri = useMemo(
    () =>
      state.grain.enabled ? buildGrainSvgDataUri(state.grain.scale) : undefined,
    [state.grain.enabled, state.grain.scale],
  );

  const heroContrast = useMemo(
    () => evaluateHeroContrast(state, heroTheme),
    [state, heroTheme],
  );

  const wallpaperRes = useMemo(
    () => getWallpaperResolution(wallpaperAspect),
    [wallpaperAspect],
  );

  const updatePointerCoords = (
    clientX: number,
    clientY: number,
    idx: number,
  ) => {
    const el = canvasRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const x = Math.round(
      clamp(((clientX - rect.left) / rect.width) * 100, 0, 100),
    );
    const y = Math.round(
      clamp(((clientY - rect.top) / rect.height) * 100, 0, 100),
    );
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
              onClick={() => onChangeScene("clean")}
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>{label("sceneClean")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scene === "hero"}
              className={`gs-scene-tab${scene === "hero" ? " is-active" : ""}`}
              onClick={() => onChangeScene("hero")}
            >
              <Layout size={13} aria-hidden="true" />
              <span>{label("sceneHero")}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={scene === "wallpaper"}
              className={`gs-scene-tab${scene === "wallpaper" ? " is-active" : ""}`}
              onClick={() => onChangeScene("wallpaper")}
            >
              <Image size={13} aria-hidden="true" />
              <span>{label("sceneWallpaper")}</span>
            </button>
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

          {!isTextMode && scene === "hero" && (
            <>
              <span
                className={`gs-wcag-badge is-${heroContrast.result.level.toLowerCase()}`}
                title={`${label("heroContrastRef")}: ${heroContrast.result.ratio}:1 (${heroContrast.avgBgHex})`}
              >
                {heroContrast.result.level === "Fail"
                  ? label("heroContrastLow")
                  : heroContrast.result.level}{" "}
                · {heroContrast.result.ratio}:1
              </span>
              <button
                type="button"
                className="gs-scene-action-btn"
                onClick={() =>
                  setHeroTheme((prev) => (prev === "light" ? "dark" : "light"))
                }
              >
                {heroTheme === "light" ? (
                  <Sun size={13} aria-hidden="true" />
                ) : (
                  <Moon size={13} aria-hidden="true" />
                )}
                <span>
                  {heroTheme === "light"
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
        </div>
      </div>

      {/* Fixed-height preview stage */}
      <div className="gs-canvas-stage">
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
                  onTimeUpdate={onShaderTimeUpdate}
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
                onTimeUpdate={onShaderTimeUpdate}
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
              <div className={`gs-hero-overlay is-${heroTheme}`}>
                <span
                  className="gs-hero-badge"
                  contentEditable
                  suppressContentEditableWarning
                >
                  {label("heroBadgeDefault")}
                </span>
                <h2
                  className="gs-hero-headline"
                  contentEditable
                  suppressContentEditableWarning
                >
                  {label("heroHeadlineDefault")}
                </h2>
                <p
                  className="gs-hero-subtitle"
                  contentEditable
                  suppressContentEditableWarning
                >
                  {label("heroSubtitleDefault")}
                </p>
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
          </div>
        )}
      </div>
    </div>
  );
}
