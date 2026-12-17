/**
 * @file Left fixed-width independently scrollable control panel for Gradient Studio.
 * Contains Color Stops / Mesh Nodes editor, lightweight useColorTray bar, mode-specific
 * parameters, Grainy / Noise toggle & sliders, and Curated Presets grid.
 *
 * 渐变实验室左侧控制面板：包含色标/弥散节点管理、单色暂存条联动、模式专属参数、噪点颗粒调节与精选预设网格（固定宽度 + 独立滚动 + scrollbar-gutter: stable）。
 */
import { useState } from "react";
import {
  ArrowLeftRight,
  BookmarkCheck,
  BookmarkPlus,
  Dices,
  Pause,
  Pipette,
  Play,
  Plus,
  RotateCcw,
  Shuffle,
  X,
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
  GradientPreset,
  GradientStudioState,
  GradientTextConfig,
  MeshNode,
  PreviewScene,
  SceneOverlayConfig,
} from "../../../types/gradientStudio.ts";
import {
  MAX_GRADIENT_STOPS,
  MAX_MESH_NODES,
  MAX_SHADER_COLORS,
  MIN_GRADIENT_STOPS,
  MIN_MESH_NODES,
  QUICK_ANGLES,
  buildBasicGradientCss,
  buildMeshGradientCssValue,
  isShaderMode,
} from "../../../utils/gradientStudio/engine.ts";
import { GRADIENT_PRESETS } from "../../../utils/gradientStudio/presets.ts";
import { useGradientStudioTranslation } from "../i18n.ts";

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

export interface GradientControlPanelProps {
  state: GradientStudioState;
  scene: PreviewScene;
  sceneOverlay: SceneOverlayConfig;
  selectedStopIndex: number;
  selectedMeshIndex: number;
  trayColors: readonly SavedSingleColor[];
  isSavedInTray: (hex: string) => boolean;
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
  onResetCurrentPreset: () => void;
  onApplyPreset: (preset: GradientPreset) => void;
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
  selectedStopIndex,
  selectedMeshIndex,
  trayColors,
  isSavedInTray,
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
  onResetCurrentPreset,
  onApplyPreset,
  onSaveToTray,
}: GradientControlPanelProps) {
  const { isZh, label } = useGradientStudioTranslation();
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
  const activeColorHex = isMesh
    ? (activeMesh?.color ?? state.meshBaseColor)
    : (activeStop?.color ?? "#0F62FE");

  const [hexDraftState, setHexDraftState] = useState<{
    source: string;
    value: string;
  } | null>(null);
  const [baseHexDraftState, setBaseHexDraftState] = useState<{
    source: string;
    value: string;
  } | null>(null);

  const hexDraft =
    hexDraftState && hexDraftState.source === activeColorHex
      ? hexDraftState.value
      : activeColorHex;
  const baseHexDraft =
    baseHexDraftState && baseHexDraftState.source === state.meshBaseColor
      ? baseHexDraftState.value
      : state.meshBaseColor;

  const eyeDropperCtor = getEyeDropperCtor();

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
    const parsed = parseColorInput(raw);
    if (parsed) {
      setHexDraftState(null);
      handleApplyColorToActive(parsed);
    } else {
      setHexDraftState({ source: activeColorHex, value: raw });
    }
  };

  const handleBaseHexCommit = (raw: string) => {
    const parsed = parseColorInput(raw);
    if (parsed) {
      setBaseHexDraftState(null);
      onUpdateMeshBaseColor(parsed);
    } else {
      setBaseHexDraftState({ source: state.meshBaseColor, value: raw });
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

  return (
    <aside className="gs-control-panel" aria-label={label("modeAriaLabel")}>
      {/* 1. Color Stops / Mesh Nodes Management */}
      <section className="gs-section">
        <div className="gs-section-head">
          <h2 className="gs-section-title">
            {isMesh
              ? label("nodesHeading")
              : isShader
                ? label("shaderColorsHeading")
                : label("stopsHeading")}
            <span className="gs-count-badge">
              {isMesh ? state.meshNodes.length : state.stops.length}
            </span>
          </h2>
          <div className="gs-head-actions">
            <button
              type="button"
              className="gs-mini-btn"
              onClick={onResetCurrentPreset}
              title={label("resetBtn")}
            >
              <RotateCcw size={12} aria-hidden="true" />
              <span>{label("resetBtn")}</span>
            </button>
            {!isMesh && (
              <button
                type="button"
                className="gs-mini-btn"
                onClick={onReverseStops}
                title={label("reverseStops")}
              >
                <ArrowLeftRight size={13} aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              className="gs-mini-btn"
              disabled={!canAdd}
              onClick={() => (isMesh ? onAddMeshNode() : onAddStop())}
            >
              <Plus size={13} aria-hidden="true" />
              <span>{label("addStop")}</span>
            </button>
          </div>
        </div>

        {/* Swatch chips list */}
        <div className="gs-node-list" role="listbox">
          {(isMesh ? state.meshNodes : state.stops).map((item, idx) => {
            const isSelected = isMesh
              ? idx === safeMeshIdx
              : idx === safeStopIdx;
            const inTray = isSavedInTray(item.color);
            return (
              <div
                key={item.id}
                role="option"
                aria-selected={isSelected}
                tabIndex={0}
                className={`gs-node-row${isSelected ? " is-selected" : ""}`}
                onClick={() =>
                  isMesh ? onSelectMeshIndex(idx) : onSelectStopIndex(idx)
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (isMesh) onSelectMeshIndex(idx);
                    else onSelectStopIndex(idx);
                  }
                }}
              >
                <span
                  className="gs-node-swatch"
                  style={{ backgroundColor: item.color }}
                  aria-hidden="true"
                />
                <span className="gs-node-hex gs-mono">{item.color}</span>
                <span className="gs-node-meta gs-mono">
                  {isMesh
                    ? `${Math.round((item as MeshNode).x)}%, ${Math.round((item as MeshNode).y)}%`
                    : isShader
                      ? idx === 0
                        ? label("roleShadows")
                        : idx === 1
                          ? label("roleMidtones")
                          : idx === 2
                            ? label("roleHighlights")
                            : `#${idx + 1}`
                      : `${Math.round((item as { position: number }).position)}%`}
                </span>
                <div className="gs-node-actions">
                  <button
                    type="button"
                    className={`gs-icon-btn${inTray ? " is-saved" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSaveToTray(item.color);
                    }}
                    title={inTray ? label("savedInTray") : label("saveToTray")}
                    aria-label={`${label("saveToTray")} ${item.color}`}
                  >
                    {inTray ? (
                      <BookmarkCheck size={13} aria-hidden="true" />
                    ) : (
                      <BookmarkPlus size={13} aria-hidden="true" />
                    )}
                  </button>
                  <button
                    type="button"
                    className="gs-icon-btn"
                    disabled={!canRemove}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (isMesh) onRemoveMeshNode(idx);
                      else onRemoveStop(idx);
                    }}
                    aria-label={`Remove ${item.color}`}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Active Node Color Picker + HEX Input + EyeDropper */}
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
              <Pipette size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Palette Mix slider (0% Original Preset <-> 100% Custom Colors) */}
        {!isMesh && (
          <div className="gs-field">
            <div className="gs-slider-head">
              <label className="gs-field-label" htmlFor="gs-color-mix">
                {label("mixLabel")}
              </label>
              <div style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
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
        )}

        {/* Lightweight Single Color Tray integration strip */}
        <div className="gs-tray-strip">
          <div className="gs-tray-header">
            <span className="gs-field-label">
              {label("trayQuickTitle")} ({trayColors.length})
            </span>
            {trayColors.length > 0 && (
              <span className="gs-tray-hint">{label("trayClickHint")}</span>
            )}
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
                      <Plus size={10} aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 2. Mode-Specific Parameters */}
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

          {activeStop && (
            <div className="gs-field">
              <div className="gs-slider-head">
                <label className="gs-field-label" htmlFor="gs-stop-pos-slider">
                  {label("positionLabel")} (#{safeStopIdx + 1})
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

          {activeMesh && (
            <>
              <div className="gs-field">
                <div className="gs-slider-head">
                  <label className="gs-field-label" htmlFor="gs-mesh-x">
                    {label("meshXLabel")} (#{safeMeshIdx + 1})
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
                    {label("meshYLabel")} (#{safeMeshIdx + 1})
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
            </>
          )}

          <div className="gs-mesh-btn-row">
            <button
              type="button"
              className="gs-secondary-btn"
              onClick={onShuffleMeshPositions}
            >
              <Shuffle size={13} aria-hidden="true" />
              <span>{label("meshRandomPos")}</span>
            </button>
            <button
              type="button"
              className="gs-secondary-btn"
              onClick={onRegenerateMeshFromColors}
            >
              <RotateCcw size={13} aria-hidden="true" />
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

      {/* 2b. WebGL Aurora / Liquid Dynamic & Shader Parameters */}
      {isShader && (
        <section className="gs-section">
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
                {state.animation.enabled ? label("animPause") : label("animPlay")}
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
              <label className="gs-field-label" htmlFor="gs-anim-complexity">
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
              <Dices size={13} aria-hidden="true" />
              <span>{label("animRandomSeed")}</span>
            </button>
          </div>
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
                <label className="gs-field-label" htmlFor="gs-basic-anim-speed">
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

      {/* 2d. Real-World Scene Overlay & Copy Controls (Hero / Glass / Droplet / Pass / App / Poster) */}
      {!isText &&
        (scene === "hero" ||
          scene === "glass" ||
          scene === "droplet" ||
          scene === "pass" ||
          scene === "app" ||
          scene === "poster") && (
          <section className="gs-section">
            <div className="gs-section-head">
              <h2 className="gs-section-title">{label("sceneOverlaySection")}</h2>
            </div>
            <div className="gs-field">
              <div className="gs-slider-head">
                <label className="gs-field-label" htmlFor="gs-overlay-opacity">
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

      {/* 3. Global Grain / Noise Texture (Basic, Mesh, Aurora, Liquid) */}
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
              onChange={(e) => onUpdateGrain({ enabled: e.target.checked })}
            />
          </div>
          {state.grain.enabled && (
            <div className="gs-grain-sliders">
              <div className="gs-field">
                <div className="gs-slider-head">
                  <label className="gs-field-label" htmlFor="gs-grain-opacity">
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
                  <label className="gs-field-label" htmlFor="gs-grain-scale">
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

      {/* 4. Curated Presets Grid */}
      <section className="gs-section">
        <div className="gs-section-head">
          <h2 className="gs-section-title">{label("presetsTitle")}</h2>
        </div>
        <div className="gs-presets-grid">
          {GRADIENT_PRESETS.map((preset) => {
            const presetName = isZh ? preset.name.zh : preset.name.en;
            const bgStyle =
              preset.mode === "mesh"
                ? {
                    backgroundColor: preset.meshBaseColor,
                    backgroundImage: buildMeshGradientCssValue(
                      preset.meshNodes.map((n, i) => ({
                        ...n,
                        id: `${preset.id}-${i}`,
                      })),
                    ),
                  }
                : {
                    backgroundImage: buildBasicGradientCss(
                      preset.basicType,
                      preset.angle,
                      preset.stops.map((s, i) => ({
                        ...s,
                        id: `${preset.id}-${i}`,
                      })),
                    ),
                  };

            return (
              <button
                key={preset.id}
                type="button"
                className="gs-preset-card"
                onClick={() => onApplyPreset(preset)}
                title={presetName}
                aria-label={presetName}
              >
                <span
                  className="gs-preset-thumb"
                  style={bgStyle}
                  aria-hidden="true"
                />
                <span className="gs-preset-name">{presetName}</span>
              </button>
            );
          })}
        </div>
      </section>
    </aside>
  );
}
