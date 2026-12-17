/**
 * @file Left fixed-width independently scrollable sidebar for Gradient Studio.
 * Houses a 2-tab switcher ("Parameters" | "Code & Export"), compact single-row
 * swatch strip with focused single-color editor, lightweight useColorTray dots,
 * mode/shader/grain/scene controls, multi-format export panel, and a sticky
 * bottom quick-action bar (Download PNG + Copy Code).
 *
 * 渐变实验室左边栏：顶部分段切换「参数调整 | 代码与下载」，内置单行缩略色块条与单色聚焦微调区、单色暂存条、全局/实景参数、代码与下载导出区及底部常驻快捷条。
 */
import { useRef, useState } from "react";
import {
  ArrowLeftRight,
  BookmarkCheck,
  BookmarkPlus,
  Code2,
  Dices,
  Moon,
  Pause,
  Pipette,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  SlidersHorizontal,
  Sun,
  Trash2,
} from "lucide-react";
import {
  normalizeHex,
  parseColorInput,
} from "../../color-palette/colorMath.ts";
import type { SavedSingleColor } from "../../color-palette/types.ts";
import type {
  AnimationConfig,
  BasicGradientType,
  GrainConfig,
  GradientExportFormat,
  GradientStudioState,
  GradientTextConfig,
  MeshNode,
  PreviewScene,
  SceneOverlayConfig,
  VideoDurationSeconds,
  WallpaperAspect,
} from "../../../types/gradientStudio.ts";
import {
  MAX_GRADIENT_STOPS,
  MAX_MESH_NODES,
  MAX_SHADER_COLORS,
  MIN_GRADIENT_STOPS,
  MIN_MESH_NODES,
  QUICK_ANGLES,
  isShaderMode,
} from "../../../utils/gradientStudio/engine.ts";
import { useGradientStudioTranslation } from "../i18n.ts";
import GradientQuickExport from "./GradientQuickExport.tsx";

interface EyeDropperResult {
  sRGBHex: string;
}

interface EyeDropperConstructor {
  new (): { open: () => Promise<EyeDropperResult> };
}

function getEyeDropperCtor(): EyeDropperConstructor | null {
  if (typeof window === "undefined") return null;
  const ctor = (window as unknown as { EyeDropper?: EyeDropperConstructor })
    .EyeDropper;
  return typeof ctor === "function" ? ctor : null;
}

export type LeftSidebarTab = "params" | "export";

export interface GradientControlPanelProps {
  state: GradientStudioState;
  scene: PreviewScene;
  sceneOverlay: SceneOverlayConfig;
  wallpaperAspect: WallpaperAspect;
  selectedStopIndex: number;
  selectedMeshIndex: number;
  trayColors: readonly SavedSingleColor[];
  isSavedInTray: (hex: string) => boolean;
  includeSceneInPng: boolean;
  videoDuration: VideoDurationSeconds;
  recordingProgress: { elapsed: number; total: number } | null;
  getCurrentTime: () => number;
  onSelectStopIndex: (index: number) => void;
  onSelectMeshIndex: (index: number) => void;
  onUpdateStop: (
    index: number,
    patch: { color?: string; position?: number },
  ) => void;
  onAddStop: (hex?: string) => void;
  onRemoveStop: (index: number) => void;
  onReverseStops: () => void;
  onUpdateBasicType: (type: BasicGradientType) => void;
  onUpdateAngle: (angle: number) => void;
  onUpdateMeshBaseColor: (hex: string) => void;
  onUpdateMeshNode: (index: number, patch: Partial<MeshNode>) => void;
  onAddMeshNode: (hex?: string) => void;
  onRemoveMeshNode: (index: number) => void;
  onShuffleMeshPositions: () => void;
  onRegenerateMeshFromColors: () => void;
  onUpdateGrain: (patch: Partial<GrainConfig>) => void;
  onUpdateAnimation: (patch: Partial<AnimationConfig>) => void;
  onUpdateMix: (mix: number) => void;
  onRandomizeSeed: () => void;
  onUpdateTextConfig: (patch: Partial<GradientTextConfig>) => void;
  onUpdateSceneOverlay: (patch: Partial<SceneOverlayConfig>) => void;
  onChangeWallpaperAspect: (aspect: WallpaperAspect) => void;
  onToggleIncludeSceneInPng: (value: boolean) => void;
  onChangeVideoDuration: (duration: VideoDurationSeconds) => void;
  onCopyCode: (code: string, formatLabel: string) => void;
  onCopyForAi: () => void;
  onDownloadHtml: (html: string) => void;
  onDownloadWallpaper: () => void;
  onCopyWallpaper: () => void;
  onStartVideoRecording: () => void;
  onCancelVideoRecording: () => void;
  onSaveToTray: (hex: string) => void;
}

const BASIC_TYPES: readonly {
  id: BasicGradientType;
  labelKey: "typeLinear" | "typeRadial" | "typeConic";
}[] = [
  { id: "linear", labelKey: "typeLinear" },
  { id: "radial", labelKey: "typeRadial" },
  { id: "conic", labelKey: "typeConic" },
];

const TEXT_WEIGHTS: readonly GradientTextConfig["fontWeight"][] = [
  300, 400, 600, 800,
];

export default function GradientControlPanel({
  state,
  scene,
  sceneOverlay,
  wallpaperAspect,
  selectedStopIndex,
  selectedMeshIndex,
  trayColors,
  isSavedInTray,
  includeSceneInPng,
  videoDuration,
  recordingProgress,
  getCurrentTime,
  onSelectStopIndex,
  onSelectMeshIndex,
  onUpdateStop,
  onAddStop,
  onRemoveStop,
  onReverseStops,
  onUpdateBasicType,
  onUpdateAngle,
  onUpdateMeshBaseColor,
  onUpdateMeshNode,
  onAddMeshNode,
  onRemoveMeshNode,
  onShuffleMeshPositions,
  onRegenerateMeshFromColors,
  onUpdateGrain,
  onUpdateAnimation,
  onUpdateMix,
  onRandomizeSeed,
  onUpdateTextConfig,
  onUpdateSceneOverlay,
  onChangeWallpaperAspect,
  onToggleIncludeSceneInPng,
  onChangeVideoDuration,
  onCopyCode,
  onCopyForAi,
  onDownloadHtml,
  onDownloadWallpaper,
  onCopyWallpaper,
  onStartVideoRecording,
  onCancelVideoRecording,
  onSaveToTray,
}: GradientControlPanelProps) {
  const { label } = useGradientStudioTranslation();
  const [activeTab, setActiveTab] = useState<LeftSidebarTab>("params");
  const [exportFormat, setExportFormat] = useState<GradientExportFormat>("css");
  const scrollRef = useRef<HTMLDivElement>(null);

  const eyeDropperCtor = getEyeDropperCtor();

  const isMesh = state.mode === "mesh";
  const isText = state.mode === "text";
  const isShader = isShaderMode(state.mode);
  const safeStopIdx = Math.min(
    Math.max(0, selectedStopIndex),
    Math.max(0, state.stops.length - 1),
  );
  const safeMeshIdx = Math.min(
    Math.max(0, selectedMeshIndex),
    Math.max(0, state.meshNodes.length - 1),
  );
  const activeStop = state.stops[safeStopIdx];
  const activeMesh = state.meshNodes[safeMeshIdx];
  const activeIndex = isMesh ? safeMeshIdx : safeStopIdx;
  const activeColorHex = isMesh
    ? (activeMesh?.color ?? "#6366F1")
    : (activeStop?.color ?? "#6366F1");

  const activeColorKey = `${state.mode}:${activeIndex}:${activeColorHex}`;
  const [hexDraftState, setHexDraftState] = useState<{
    key: string;
    value: string;
  } | null>(null);
  const hexDraft =
    hexDraftState && hexDraftState.key === activeColorKey
      ? hexDraftState.value
      : activeColorHex;

  const [baseHexDraftState, setBaseHexDraftState] = useState<{
    source: string;
    value: string;
  } | null>(null);
  const baseHexDraft =
    baseHexDraftState && baseHexDraftState.source === state.meshBaseColor
      ? baseHexDraftState.value
      : state.meshBaseColor;

  const handleSwitchTab = (tab: LeftSidebarTab) => {
    setActiveTab(tab);
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  };

  const handleApplyColorToActive = (hex: string) => {
    const norm = normalizeHex(hex);
    if (!norm) return;
    if (isMesh) {
      onUpdateMeshNode(safeMeshIdx, { color: norm });
    } else {
      onUpdateStop(safeStopIdx, { color: norm });
    }
  };

  const handleHexDraftCommit = (raw: string) => {
    setHexDraftState({ key: activeColorKey, value: raw });
    const parsed = parseColorInput(raw);
    if (parsed) {
      handleApplyColorToActive(parsed);
    }
  };

  const handleBaseHexCommit = (raw: string) => {
    setBaseHexDraftState({ source: state.meshBaseColor, value: raw });
    const parsed = parseColorInput(raw);
    if (parsed) {
      onUpdateMeshBaseColor(parsed);
    }
  };

  const handleEyeDropper = async () => {
    if (!eyeDropperCtor) return;
    try {
      const picker = new eyeDropperCtor();
      const result = await picker.open();
      if (result?.sRGBHex) {
        handleApplyColorToActive(result.sRGBHex);
      }
    } catch {
      /* User cancelled eyedropper */
    }
  };

  const maxStopLimit = isShader ? MAX_SHADER_COLORS : MAX_GRADIENT_STOPS;
  const canAdd = isMesh
    ? state.meshNodes.length < MAX_MESH_NODES
    : state.stops.length < maxStopLimit;
  const canRemove = isMesh
    ? state.meshNodes.length > MIN_MESH_NODES
    : state.stops.length > MIN_GRADIENT_STOPS;

  const getRoleMeta = (idx: number, item: { position?: number; x?: number; y?: number }) => {
    if (isMesh) {
      return `#${idx + 1} · ${Math.round(item.x ?? 50)}%, ${Math.round(item.y ?? 50)}%`;
    }
    if (isShader) {
      if (idx === 0) return label("roleShadows");
      if (idx === 1) return label("roleMidtones");
      if (idx === 2) return label("roleHighlights");
      return `#${idx + 1}`;
    }
    return `#${idx + 1} · ${Math.round(item.position ?? 0)}%`;
  };

  const activeInTray = isSavedInTray(activeColorHex);
  const activeRoleLabel = getRoleMeta(
    activeIndex,
    isMesh ? (activeMesh ?? {}) : (activeStop ?? {}),
  );

  const isRealWorldScene =
    !isText &&
    (scene === "hero" ||
      scene === "glass" ||
      scene === "droplet" ||
      scene === "pass" ||
      scene === "app" ||
      scene === "poster");

  return (
    <aside className="gs-control-panel" aria-label={label("modeAriaLabel")}>
      {/* Top 2-tab switcher: Parameters | Code & Export */}
      <div className="gs-left-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "params"}
          className={`gs-left-tab${activeTab === "params" ? " is-active" : ""}`}
          onClick={() => handleSwitchTab("params")}
        >
          <SlidersHorizontal size={13} aria-hidden="true" />
          <span>{label("leftTabParams")}</span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "export"}
          className={`gs-left-tab${activeTab === "export" ? " is-active" : ""}`}
          onClick={() => handleSwitchTab("export")}
        >
          <Code2 size={13} aria-hidden="true" />
          <span>{label("leftTabExport")}</span>
        </button>
      </div>

      {/* Independent scrollable panel body */}
      <div ref={scrollRef} className="gs-left-scroll">
        {activeTab === "export" ? (
          <GradientQuickExport
            state={state}
            scene={scene}
            format={exportFormat}
            wallpaperAspect={wallpaperAspect}
            includeSceneInPng={includeSceneInPng}
            videoDuration={videoDuration}
            recordingProgress={recordingProgress}
            getCurrentTime={getCurrentTime}
            onChangeFormat={setExportFormat}
            onChangeWallpaperAspect={onChangeWallpaperAspect}
            onToggleIncludeSceneInPng={onToggleIncludeSceneInPng}
            onChangeVideoDuration={onChangeVideoDuration}
            onCopyCode={onCopyCode}
            onCopyForAi={onCopyForAi}
            onDownloadHtml={onDownloadHtml}
            onDownloadWallpaper={onDownloadWallpaper}
            onCopyWallpaper={onCopyWallpaper}
            onStartVideoRecording={onStartVideoRecording}
            onCancelVideoRecording={onCancelVideoRecording}
          />
        ) : (
          <div className="gs-params-pane">
            {/* 1. Compact Swatch Strip + Focused Single-Color Editor */}
            <section className="gs-section">
              <div className="gs-section-head">
                <h2 className="gs-section-title">
                  {label("colorsCompactHeading")}
                  <span className="gs-count-badge">
                    {isMesh ? state.meshNodes.length : state.stops.length}
                  </span>
                </h2>
                <div className="gs-head-actions">
                  <button
                    type="button"
                    className="gs-icon-btn"
                    onClick={isMesh ? onShuffleMeshPositions : onReverseStops}
                    title={isMesh ? label("meshRandomPos") : label("reverseStops")}
                    aria-label={isMesh ? label("meshRandomPos") : label("reverseStops")}
                  >
                    {isMesh ? (
                      <Shuffle size={13} aria-hidden="true" />
                    ) : (
                      <ArrowLeftRight size={13} aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    className="gs-mini-btn"
                    disabled={!canAdd}
                    onClick={() => (isMesh ? onAddMeshNode() : onAddStop())}
                    title={label("addStop")}
                  >
                    <Plus size={12} aria-hidden="true" />
                    <span>{label("addStop")}</span>
                  </button>
                </div>
              </div>

              {/* Single-row compact swatch strip */}
              <div
                className="gs-swatch-strip"
                role="listbox"
                aria-label={label("colorsCompactHeading")}
              >
                {(isMesh ? state.meshNodes : state.stops).map((item, idx) => {
                  const isSelected = idx === activeIndex;
                  const roleHint = getRoleMeta(idx, item);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      className={`gs-swatch-dot${isSelected ? " is-selected" : ""}`}
                      style={{ backgroundColor: item.color }}
                      title={`${roleHint} · ${item.color}`}
                      aria-label={`${roleHint} ${item.color}`}
                      onClick={() =>
                        isMesh ? onSelectMeshIndex(idx) : onSelectStopIndex(idx)
                      }
                    />
                  );
                })}
              </div>

              {/* Fixed-structure Single-Color Focused Editor */}
              <div className="gs-active-color-card">
                <div className="gs-active-color-head">
                  <span className="gs-active-role-badge gs-mono">
                    {activeRoleLabel}
                  </span>
                  <div className="gs-head-actions">
                    <button
                      type="button"
                      className={`gs-icon-btn${activeInTray ? " is-saved" : ""}`}
                      onClick={() => onSaveToTray(activeColorHex)}
                      title={activeInTray ? label("savedInTray") : label("saveToTray")}
                      aria-label={`${label("saveToTray")} ${activeColorHex}`}
                    >
                      {activeInTray ? (
                        <BookmarkCheck size={13} aria-hidden="true" />
                      ) : (
                        <BookmarkPlus size={13} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      className="gs-icon-btn"
                      disabled={!canRemove}
                      onClick={() =>
                        isMesh
                          ? onRemoveMeshNode(safeMeshIdx)
                          : onRemoveStop(safeStopIdx)
                      }
                      aria-label={`Remove ${activeColorHex}`}
                    >
                      <Trash2 size={13} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="gs-color-editor-row">
                  <input
                    type="color"
                    className="gs-color-picker"
                    value={activeColorHex}
                    onChange={(e) => handleApplyColorToActive(e.target.value)}
                    aria-label="Color picker"
                  />
                  <input
                    type="text"
                    className="gs-text-input gs-mono"
                    value={hexDraft}
                    onChange={(e) => handleHexDraftCommit(e.target.value)}
                    onBlur={() => setHexDraftState(null)}
                    spellCheck={false}
                    aria-label="HEX value"
                  />
                  {eyeDropperCtor && (
                    <button
                      type="button"
                      className="gs-icon-btn-box"
                      onClick={handleEyeDropper}
                      title={label("eyedropper")}
                      aria-label={label("eyedropper")}
                    >
                      <Pipette size={14} aria-hidden="true" />
                    </button>
                  )}
                </div>

                {/* Single-color mode-specific slider(s) */}
                {state.mode === "basic" && activeStop && (
                  <div className="gs-field">
                    <div className="gs-slider-head">
                      <label className="gs-field-label" htmlFor="gs-stop-pos-slider">
                        {label("positionLabel")}
                      </label>
                      <span className="gs-mono gs-slider-val">
                        {Math.round(activeStop.position)}%
                      </span>
                    </div>
                    <input
                      id="gs-stop-pos-slider"
                      type="range"
                      min={0}
                      max={100}
                      step={1}
                      value={Math.round(activeStop.position)}
                      onChange={(e) =>
                        onUpdateStop(safeStopIdx, {
                          position: Number(e.target.value),
                        })
                      }
                      className="gs-range"
                    />
                  </div>
                )}

                {isMesh && activeMesh && (
                  <div className="gs-mesh-compact-sliders">
                    <div className="gs-field">
                      <div className="gs-slider-head">
                        <label className="gs-field-label" htmlFor="gs-mesh-x">
                          {label("meshXLabel")}
                        </label>
                        <span className="gs-mono gs-slider-val">
                          {Math.round(activeMesh.x)}%
                        </span>
                      </div>
                      <input
                        id="gs-mesh-x"
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(activeMesh.x)}
                        onChange={(e) =>
                          onUpdateMeshNode(safeMeshIdx, { x: Number(e.target.value) })
                        }
                        className="gs-range"
                      />
                    </div>
                    <div className="gs-field">
                      <div className="gs-slider-head">
                        <label className="gs-field-label" htmlFor="gs-mesh-y">
                          {label("meshYLabel")}
                        </label>
                        <span className="gs-mono gs-slider-val">
                          {Math.round(activeMesh.y)}%
                        </span>
                      </div>
                      <input
                        id="gs-mesh-y"
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={Math.round(activeMesh.y)}
                        onChange={(e) =>
                          onUpdateMeshNode(safeMeshIdx, { y: Number(e.target.value) })
                        }
                        className="gs-range"
                      />
                    </div>
                    <div className="gs-field">
                      <div className="gs-slider-head">
                        <label className="gs-field-label" htmlFor="gs-mesh-spread">
                          {label("meshSpreadLabel")}
                        </label>
                        <span className="gs-mono gs-slider-val">
                          {Math.round(activeMesh.spread)}%
                        </span>
                      </div>
                      <input
                        id="gs-mesh-spread"
                        type="range"
                        min={25}
                        max={85}
                        step={1}
                        value={Math.round(activeMesh.spread)}
                        onChange={(e) =>
                          onUpdateMeshNode(safeMeshIdx, {
                            spread: Number(e.target.value),
                          })
                        }
                        className="gs-range"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Compact Color Tray single-row dots */}
              <div className="gs-tray-strip">
                <div className="gs-tray-header">
                  <span className="gs-field-label">
                    {label("trayQuickTitle")} ({trayColors.length})
                  </span>
                </div>
                {trayColors.length === 0 ? (
                  <p className="gs-tray-empty">{label("trayEmpty")}</p>
                ) : (
                  <div className="gs-tray-swatches">
                    {trayColors.map((item) => (
                      <div key={item.id} className="gs-tray-chip-group">
                        <button
                          type="button"
                          className="gs-tray-chip"
                          style={{ backgroundColor: item.hex }}
                          title={`${item.name ? `${item.name} ` : ""}${item.hex}`}
                          aria-label={`Apply ${item.hex}`}
                          onClick={() => handleApplyColorToActive(item.hex)}
                        />
                        {canAdd && (
                          <button
                            type="button"
                            className="gs-tray-chip-add"
                            title={`${label("addStop")} ${item.hex}`}
                            aria-label={`${label("addStop")} ${item.hex}`}
                            onClick={() =>
                              isMesh ? onAddMeshNode(item.hex) : onAddStop(item.hex)
                            }
                          >
                            <Plus size={9} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* 2. Mode-Specific Global Parameters */}
            {state.mode === "basic" && (
              <section className="gs-section">
                <div className="gs-field">
                  <span className="gs-field-label">{label("basicTypeLabel")}</span>
                  <div className="gs-segmented" role="group">
                    {BASIC_TYPES.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`gs-seg-btn${state.basicType === t.id ? " is-active" : ""}`}
                        aria-pressed={state.basicType === t.id}
                        onClick={() => onUpdateBasicType(t.id)}
                      >
                        {label(t.labelKey)}
                      </button>
                    ))}
                  </div>
                </div>

                {state.basicType !== "radial" && (
                  <div className="gs-field">
                    <div className="gs-slider-head">
                      <label className="gs-field-label" htmlFor="gs-angle-slider">
                        {label("angleLabel")}
                      </label>
                      <span className="gs-mono gs-slider-val">{state.angle}°</span>
                    </div>
                    <input
                      id="gs-angle-slider"
                      type="range"
                      min={0}
                      max={360}
                      step={1}
                      value={state.angle}
                      onChange={(e) => onUpdateAngle(Number(e.target.value))}
                      className="gs-range"
                    />
                    <div className="gs-angle-pills">
                      {QUICK_ANGLES.map((deg) => (
                        <button
                          key={deg}
                          type="button"
                          className={`gs-angle-pill gs-mono${state.angle === deg ? " is-active" : ""}`}
                          onClick={() => onUpdateAngle(deg)}
                        >
                          {deg}°
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </section>
            )}

            {isMesh && (
              <section className="gs-section">
                <div className="gs-field">
                  <span className="gs-field-label">{label("meshBaseLabel")}</span>
                  <div className="gs-color-editor-row">
                    <input
                      type="color"
                      className="gs-color-picker"
                      value={state.meshBaseColor}
                      onChange={(e) => onUpdateMeshBaseColor(e.target.value)}
                      aria-label={label("meshBaseLabel")}
                    />
                    <input
                      type="text"
                      className="gs-text-input gs-mono"
                      value={baseHexDraft}
                      onChange={(e) => handleBaseHexCommit(e.target.value)}
                      onBlur={() => setBaseHexDraftState(null)}
                      spellCheck={false}
                      aria-label={label("meshBaseLabel")}
                    />
                  </div>
                </div>

                <div className="gs-mesh-btn-row">
                  <button
                    type="button"
                    className="gs-secondary-btn"
                    onClick={onShuffleMeshPositions}
                  >
                    <Shuffle size={12} aria-hidden="true" />
                    <span>{label("meshRandomPos")}</span>
                  </button>
                  <button
                    type="button"
                    className="gs-secondary-btn"
                    onClick={onRegenerateMeshFromColors}
                  >
                    <RotateCcw size={12} aria-hidden="true" />
                    <span>{label("meshRegenerate")}</span>
                  </button>
                </div>
              </section>
            )}

            {isText && (
              <section className="gs-section">
                <div className="gs-field">
                  <label className="gs-field-label" htmlFor="gs-text-input">
                    {label("textContentLabel")}
                  </label>
                  <input
                    id="gs-text-input"
                    type="text"
                    className="gs-text-input"
                    value={state.textConfig.text}
                    onChange={(e) => onUpdateTextConfig({ text: e.target.value })}
                  />
                </div>

                <div className="gs-field">
                  <div className="gs-slider-head">
                    <label className="gs-field-label" htmlFor="gs-text-size">
                      {label("textSizeLabel")}
                    </label>
                    <span className="gs-mono gs-slider-val">
                      {state.textConfig.fontSize}px
                    </span>
                  </div>
                  <input
                    id="gs-text-size"
                    type="range"
                    min={28}
                    max={96}
                    step={2}
                    value={state.textConfig.fontSize}
                    onChange={(e) =>
                      onUpdateTextConfig({ fontSize: Number(e.target.value) })
                    }
                    className="gs-range"
                  />
                </div>

                <div className="gs-field">
                  <span className="gs-field-label">{label("textWeightLabel")}</span>
                  <div className="gs-segmented" role="group">
                    {TEXT_WEIGHTS.map((w) => (
                      <button
                        key={w}
                        type="button"
                        className={`gs-seg-btn gs-mono${state.textConfig.fontWeight === w ? " is-active" : ""}`}
                        aria-pressed={state.textConfig.fontWeight === w}
                        onClick={() => onUpdateTextConfig({ fontWeight: w })}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="gs-field">
                  <div className="gs-slider-head">
                    <label className="gs-field-label" htmlFor="gs-text-angle">
                      {label("angleLabel")}
                    </label>
                    <span className="gs-mono gs-slider-val">
                      {state.textConfig.angle}°
                    </span>
                  </div>
                  <input
                    id="gs-text-angle"
                    type="range"
                    min={0}
                    max={360}
                    step={1}
                    value={state.textConfig.angle}
                    onChange={(e) =>
                      onUpdateTextConfig({ angle: Number(e.target.value) })
                    }
                    className="gs-range"
                  />
                </div>

                <div className="gs-field">
                  <span className="gs-field-label">{label("textBgLabel")}</span>
                  <div className="gs-segmented" role="group">
                    <button
                      type="button"
                      className={`gs-seg-btn${state.textConfig.canvasBg === "dark" ? " is-active" : ""}`}
                      aria-pressed={state.textConfig.canvasBg === "dark"}
                      onClick={() => onUpdateTextConfig({ canvasBg: "dark" })}
                    >
                      {label("textBgDark")}
                    </button>
                    <button
                      type="button"
                      className={`gs-seg-btn${state.textConfig.canvasBg === "light" ? " is-active" : ""}`}
                      aria-pressed={state.textConfig.canvasBg === "light"}
                      onClick={() => onUpdateTextConfig({ canvasBg: "light" })}
                    >
                      {label("textBgLight")}
                    </button>
                  </div>
                </div>
              </section>
            )}

            {/* 2b. Palette Mix + WebGL Aurora / Liquid Parameters */}
            {!isMesh && (
              <section className="gs-section">
                <div className="gs-field">
                  <div className="gs-slider-head">
                    <label className="gs-field-label" htmlFor="gs-color-mix">
                      {label("mixLabel")}
                    </label>
                    <div className="gs-head-actions">
                      <span className="gs-mono gs-slider-val">
                        {Math.round(state.mix)}%
                      </span>
                      {state.mix > 0 && (
                        <button
                          type="button"
                          className="gs-mini-btn"
                          onClick={() => onUpdateMix(0)}
                        >
                          {label("mixOriginal")}
                        </button>
                      )}
                    </div>
                  </div>
                  <input
                    id="gs-color-mix"
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    value={Math.round(state.mix)}
                    onChange={(e) => onUpdateMix(Number(e.target.value))}
                    className="gs-range"
                  />
                </div>

                {isShader && (
                  <>
                    <div className="gs-section-head">
                      <h2 className="gs-section-title">{label("animTitle")}</h2>
                      <button
                        type="button"
                        className={`gs-mini-btn${state.animation.enabled ? " is-primary" : ""}`}
                        onClick={() =>
                          onUpdateAnimation({ enabled: !state.animation.enabled })
                        }
                      >
                        {state.animation.enabled ? (
                          <Pause size={12} aria-hidden="true" />
                        ) : (
                          <Play size={12} aria-hidden="true" />
                        )}
                        <span>
                          {state.animation.enabled
                            ? label("animPause")
                            : label("animPlay")}
                        </span>
                      </button>
                    </div>

                    <div className="gs-field">
                      <div className="gs-slider-head">
                        <label className="gs-field-label" htmlFor="gs-anim-speed">
                          {label("animSpeed")}
                        </label>
                        <span className="gs-mono gs-slider-val">
                          {state.animation.speed.toFixed(1)}x
                        </span>
                      </div>
                      <input
                        id="gs-anim-speed"
                        type="range"
                        min={0.1}
                        max={3.0}
                        step={0.1}
                        value={state.animation.speed}
                        onChange={(e) =>
                          onUpdateAnimation({ speed: Number(e.target.value) })
                        }
                        className="gs-range"
                      />
                    </div>

                    <div className="gs-field">
                      <div className="gs-slider-head">
                        <label
                          className="gs-field-label"
                          htmlFor="gs-anim-complexity"
                        >
                          {label("animComplexity")}
                        </label>
                        <span className="gs-mono gs-slider-val">
                          {state.animation.complexity.toFixed(1)}
                        </span>
                      </div>
                      <input
                        id="gs-anim-complexity"
                        type="range"
                        min={1.0}
                        max={5.0}
                        step={0.1}
                        value={state.animation.complexity}
                        onChange={(e) =>
                          onUpdateAnimation({ complexity: Number(e.target.value) })
                        }
                        className="gs-range"
                      />
                    </div>

                    <div className="gs-field">
                      <div className="gs-slider-head">
                        <label className="gs-field-label" htmlFor="gs-anim-scale">
                          {label("animScale")}
                        </label>
                        <span className="gs-mono gs-slider-val">
                          {state.animation.scale.toFixed(1)}x
                        </span>
                      </div>
                      <input
                        id="gs-anim-scale"
                        type="range"
                        min={0.5}
                        max={2.5}
                        step={0.1}
                        value={state.animation.scale}
                        onChange={(e) =>
                          onUpdateAnimation({ scale: Number(e.target.value) })
                        }
                        className="gs-range"
                      />
                    </div>

                    <div className="gs-field">
                      <div className="gs-slider-head">
                        <label className="gs-field-label" htmlFor="gs-anim-zoom">
                          {label("animZoom")}
                        </label>
                        <span className="gs-mono gs-slider-val">
                          {Math.round(state.animation.zoom)}%
                        </span>
                      </div>
                      <input
                        id="gs-anim-zoom"
                        type="range"
                        min={100}
                        max={300}
                        step={5}
                        value={Math.round(state.animation.zoom)}
                        onChange={(e) =>
                          onUpdateAnimation({ zoom: Number(e.target.value) })
                        }
                        className="gs-range"
                      />
                    </div>

                    <div className="gs-section-head">
                      <span className="gs-field-label">
                        {label("animSeed")}:{" "}
                        <code className="gs-mono">#{state.animation.seed}</code>
                      </span>
                      <button
                        type="button"
                        className="gs-mini-btn"
                        onClick={onRandomizeSeed}
                      >
                        <Dices size={12} aria-hidden="true" />
                        <span>{label("animRandomSeed")}</span>
                      </button>
                    </div>
                  </>
                )}
              </section>
            )}

            {/* 2c. Lightweight Animated Background Toggle for Basic & Mesh */}
            {(state.mode === "basic" || isMesh) && (
              <section className="gs-section">
                <div className="gs-section-head">
                  <label className="gs-section-title" htmlFor="gs-basic-anim-toggle">
                    {label("animBasicTitle")}
                  </label>
                  <input
                    id="gs-basic-anim-toggle"
                    type="checkbox"
                    className="gs-switch"
                    checked={state.animation.enabled}
                    onChange={(e) =>
                      onUpdateAnimation({ enabled: e.target.checked })
                    }
                  />
                </div>
                {state.animation.enabled && (
                  <div className="gs-field">
                    <div className="gs-slider-head">
                      <label
                        className="gs-field-label"
                        htmlFor="gs-basic-anim-speed"
                      >
                        {label("animSpeed")}
                      </label>
                      <span className="gs-mono gs-slider-val">
                        {state.animation.speed.toFixed(1)}x
                      </span>
                    </div>
                    <input
                      id="gs-basic-anim-speed"
                      type="range"
                      min={0.1}
                      max={3.0}
                      step={0.1}
                      value={state.animation.speed}
                      onChange={(e) =>
                        onUpdateAnimation({ speed: Number(e.target.value) })
                      }
                      className="gs-range"
                    />
                  </div>
                )}
              </section>
            )}

            {/* 2d. Real-World Scene Overlay & Copy Controls */}
            {isRealWorldScene && (
              <section className="gs-section">
                <div className="gs-section-head">
                  <h2 className="gs-section-title">
                    {label("sceneOverlaySection")}
                  </h2>
                  <div className="gs-segmented gs-theme-mini" role="group">
                    <button
                      type="button"
                      className={`gs-seg-btn${sceneOverlay.theme === "light" ? " is-active" : ""}`}
                      aria-pressed={sceneOverlay.theme === "light"}
                      onClick={() => onUpdateSceneOverlay({ theme: "light" })}
                      title={label("heroLightText")}
                    >
                      <Sun size={12} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={`gs-seg-btn${sceneOverlay.theme === "dark" ? " is-active" : ""}`}
                      aria-pressed={sceneOverlay.theme === "dark"}
                      onClick={() => onUpdateSceneOverlay({ theme: "dark" })}
                      title={label("heroDarkText")}
                    >
                      <Moon size={12} aria-hidden="true" />
                    </button>
                  </div>
                </div>
                <div className="gs-field">
                  <div className="gs-slider-head">
                    <label
                      className="gs-field-label"
                      htmlFor="gs-overlay-opacity"
                    >
                      {label("overlayOpacityLabel")}
                    </label>
                    <span className="gs-mono gs-slider-val">
                      {Math.round(sceneOverlay.overlayOpacity)}%
                    </span>
                  </div>
                  <input
                    id="gs-overlay-opacity"
                    type="range"
                    min={0}
                    max={75}
                    step={1}
                    value={Math.round(sceneOverlay.overlayOpacity)}
                    onChange={(e) =>
                      onUpdateSceneOverlay({
                        overlayOpacity: Number(e.target.value),
                      })
                    }
                    className="gs-range"
                  />
                </div>
                <div className="gs-field">
                  <label className="gs-field-label" htmlFor="gs-scene-title">
                    {label("sceneTitleLabel")}
                  </label>
                  <input
                    id="gs-scene-title"
                    type="text"
                    className="gs-text-input"
                    value={sceneOverlay.title}
                    onChange={(e) =>
                      onUpdateSceneOverlay({ title: e.target.value })
                    }
                  />
                </div>
                <div className="gs-field">
                  <label className="gs-field-label" htmlFor="gs-scene-subtitle">
                    {label("sceneSubtitleLabel")}
                  </label>
                  <input
                    id="gs-scene-subtitle"
                    type="text"
                    className="gs-text-input"
                    value={sceneOverlay.subtitle}
                    onChange={(e) =>
                      onUpdateSceneOverlay({ subtitle: e.target.value })
                    }
                  />
                </div>
              </section>
            )}

            {/* 3. Global Grain / Noise Texture */}
            {!isText && (
              <section className="gs-section">
                <div className="gs-section-head">
                  <label className="gs-section-title" htmlFor="gs-grain-toggle">
                    {label("grainTitle")}
                  </label>
                  <input
                    id="gs-grain-toggle"
                    type="checkbox"
                    className="gs-switch"
                    checked={state.grain.enabled}
                    onChange={(e) =>
                      onUpdateGrain({ enabled: e.target.checked })
                    }
                  />
                </div>
                {state.grain.enabled && (
                  <div className="gs-grain-sliders">
                    <div className="gs-field">
                      <div className="gs-slider-head">
                        <label
                          className="gs-field-label"
                          htmlFor="gs-grain-opacity"
                        >
                          {label("grainOpacity")}
                        </label>
                        <span className="gs-mono gs-slider-val">
                          {Math.round(state.grain.opacity * 100)}%
                        </span>
                      </div>
                      <input
                        id="gs-grain-opacity"
                        type="range"
                        min={0}
                        max={0.45}
                        step={0.01}
                        value={state.grain.opacity}
                        onChange={(e) =>
                          onUpdateGrain({ opacity: Number(e.target.value) })
                        }
                        className="gs-range"
                      />
                    </div>
                    <div className="gs-field">
                      <div className="gs-slider-head">
                        <label
                          className="gs-field-label"
                          htmlFor="gs-grain-scale"
                        >
                          {label("grainScale")}
                        </label>
                        <span className="gs-mono gs-slider-val">
                          {state.grain.scale.toFixed(1)}x
                        </span>
                      </div>
                      <input
                        id="gs-grain-scale"
                        type="range"
                        min={0.5}
                        max={2.0}
                        step={0.1}
                        value={state.grain.scale}
                        onChange={(e) =>
                          onUpdateGrain({ scale: Number(e.target.value) })
                        }
                        className="gs-range"
                      />
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
