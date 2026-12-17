/**
 * @file High-DPI interactive HTML5 Canvas Color Wheel with SVG harmony geometry overlay
 * and Pointer Events dragging. Supports both Harmony mode (linked geometric rotation)
 * and Free Pick mode (click-to-add up to 8 numbered points, independent dragging,
 * right-click / double-click deletion, and keyboard nudging).
 *
 * 高 DPI 交互式色轮组件：支持「和谐规则」模式（SVG 几何连线、主控点拖拽与联动点反向旋转）与「自由多点」模式（点击空白处新增编号色点、单点独立拖拽、右键/双击删除与键盘微调），保持 60fps 流畅响应与零滚动穿透。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from "react";
import {
  clamp,
  getReadableTextColor,
  hslToRgb,
  normalizeHue,
} from "../colorMath.ts";
import {
  cartesianToHueSaturation,
  hueSaturationToCartesian,
  type WheelHarmonySwatch,
  type WheelMode,
} from "../colorWheelHarmony.ts";
import type { HarmonyRule, HslColor } from "../types.ts";

export interface ColorWheelProps {
  mode?: WheelMode;
  baseHsl: HslColor;
  displayLightness?: number;
  harmony: HarmonyRule;
  swatches: readonly WheelHarmonySwatch[];
  activeSwatchId?: string | null;
  size?: number;
  ariaLabel: string;
  onChangeHueSaturation: (h: number, s: number) => void;
  onSelectSwatch?: (swatch: WheelHarmonySwatch) => void;
  onFreeAddPoint?: (h: number, s: number) => string | null;
  onFreeDragPoint?: (id: string, h: number, s: number) => void;
  onFreeRemovePoint?: (id: string) => void;
}

const WHEEL_PADDING = 16;

function drawColorWheelCanvas(
  canvas: HTMLCanvasElement,
  logicalSize: number,
  lightness: number,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const dpr =
    typeof window !== "undefined"
      ? clamp(window.devicePixelRatio || 1, 1, 3)
      : 1;
  const pixelSize = Math.round(logicalSize * dpr);

  if (canvas.width !== pixelSize || canvas.height !== pixelSize) {
    canvas.width = pixelSize;
    canvas.height = pixelSize;
  }

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, logicalSize, logicalSize);

  const cx = logicalSize / 2;
  const cy = logicalSize / 2;
  const radius = Math.max(1, logicalSize / 2 - WHEEL_PADDING);
  const safeL = clamp(Math.round(lightness), 0, 100);

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  if (typeof ctx.createConicGradient === "function") {
    // 0° at 12 o'clock (-Math.PI / 2), increasing clockwise
    const conic = ctx.createConicGradient(-Math.PI / 2, cx, cy);
    const stops = 24;
    for (let i = 0; i <= stops; i++) {
      const t = i / stops;
      const deg = Math.round(t * 360);
      conic.addColorStop(t, `hsl(${deg}, 100%, ${safeL}%)`);
    }
    ctx.fillStyle = conic;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);

    // Exact HSL saturation interpolation from center (S=0%) to rim (S=100%)
    const radial = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    radial.addColorStop(0, `hsla(0, 0%, ${safeL}%, 1)`);
    radial.addColorStop(1, `hsla(0, 0%, ${safeL}%, 0)`);
    ctx.fillStyle = radial;
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  } else if (typeof ctx.createImageData === "function") {
    const img = ctx.createImageData(pixelSize, pixelSize);
    const data = img.data;
    const pCenter = pixelSize / 2;
    const pRadius = radius * dpr;

    for (let py = 0; py < pixelSize; py++) {
      for (let px = 0; px < pixelSize; px++) {
        const dx = px - pCenter;
        const dy = py - pCenter;
        const dist = Math.hypot(dx, dy);
        if (dist > pRadius + 1) continue;
        const sat = clamp((dist / pRadius) * 100, 0, 100);
        const deg = normalizeHue((Math.atan2(dy, dx) * 180) / Math.PI + 90);
        const rgb = hslToRgb({ h: deg, s: sat, l: safeL });
        const idx = (py * pixelSize + px) * 4;
        data[idx] = rgb.r;
        data[idx + 1] = rgb.g;
        data[idx + 2] = rgb.b;
        data[idx + 3] =
          dist <= pRadius
            ? 255
            : Math.round(clamp(1 - (dist - pRadius), 0, 1) * 255);
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  ctx.restore();
}

export default function ColorWheel({
  mode = "harmony",
  baseHsl,
  displayLightness,
  harmony,
  swatches,
  activeSwatchId,
  size = 264,
  ariaLabel,
  onChangeHueSaturation,
  onSelectSwatch,
  onFreeAddPoint,
  onFreeDragPoint,
  onFreeRemovePoint,
}: ColorWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    mode: WheelMode;
    hueOffset: number;
    targetId: string | null;
    swatch: WheelHarmonySwatch | null;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  const cx = size / 2;
  const cy = size / 2;
  const radius = Math.max(1, size / 2 - WHEEL_PADDING);
  const effectiveLightness =
    typeof displayLightness === "number" && Number.isFinite(displayLightness)
      ? displayLightness
      : baseHsl.l;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawColorWheelCanvas(canvas, size, effectiveLightness);
  }, [size, effectiveLightness]);

  const wheelNodes = useMemo(
    () =>
      swatches
        .filter((swatch) => swatch.showOnWheel)
        .map((swatch, idx) => ({
          swatch,
          index: idx,
          point: hueSaturationToCartesian(
            swatch.hsl.h,
            swatch.hsl.s,
            cx,
            cy,
            radius,
          ),
        })),
    [swatches, cx, cy, radius],
  );

  // Build geometric polygon path only in Harmony mode for multi-angle harmonies
  const polygonPoints = useMemo(() => {
    if (mode !== "harmony") return "";
    if (
      harmony !== "triadic" &&
      harmony !== "split-complementary" &&
      harmony !== "tetradic" &&
      harmony !== "compound"
    ) {
      return "";
    }
    if (wheelNodes.length < 3) return "";
    return wheelNodes
      .map((node) => `${node.point.x.toFixed(1)},${node.point.y.toFixed(1)}`)
      .join(" ");
  }, [mode, harmony, wheelNodes]);

  const clientToLocal = useCallback(
    (clientX: number, clientY: number) => {
      const stage = stageRef.current;
      if (!stage) return null;
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const localX = ((clientX - rect.left) * size) / rect.width;
      const localY = ((clientY - rect.top) * size) / rect.height;
      return {
        localX,
        localY,
        dist: Math.hypot(localX - cx, localY - cy),
      };
    },
    [size, cx, cy],
  );

  const updateHarmonyFromClient = useCallback(
    (clientX: number, clientY: number, hueOffset: number) => {
      const pos = clientToLocal(clientX, clientY);
      if (!pos) return;
      const { h, s } = cartesianToHueSaturation(
        pos.localX,
        pos.localY,
        cx,
        cy,
        radius,
        normalizeHue(baseHsl.h + hueOffset),
      );
      const nextBaseHue = Math.round(normalizeHue(h - hueOffset)) % 360;
      onChangeHueSaturation(nextBaseHue, s);
    },
    [clientToLocal, cx, cy, radius, baseHsl.h, onChangeHueSaturation],
  );

  const updateFreePointFromClient = useCallback(
    (clientX: number, clientY: number, targetId: string, fallbackHue: number) => {
      const pos = clientToLocal(clientX, clientY);
      if (!pos) return;
      const { h, s } = cartesianToHueSaturation(
        pos.localX,
        pos.localY,
        cx,
        cy,
        radius,
        fallbackHue,
      );
      onFreeDragPoint?.(targetId, h, s);
    },
    [clientToLocal, cx, cy, radius, onFreeDragPoint],
  );

  const handleStagePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.preventDefault();

    const target = event.target as HTMLElement | null;
    const handleBtn = target?.closest<HTMLElement>("[data-wheel-swatch-id]");
    const swatchId = handleBtn?.getAttribute("data-wheel-swatch-id");
    const matchedSwatch = swatchId
      ? swatches.find((item) => item.id === swatchId) ?? null
      : null;

    if (mode === "free") {
      if (matchedSwatch) {
        onSelectSwatch?.(matchedSwatch);
        if (matchedSwatch.locked) return;
        dragRef.current = {
          pointerId: event.pointerId,
          mode: "free",
          hueOffset: 0,
          targetId: matchedSwatch.id,
          swatch: matchedSwatch,
          startX: event.clientX,
          startY: event.clientY,
          moved: false,
        };
        setDragging(true);
      } else {
        const pos = clientToLocal(event.clientX, event.clientY);
        if (!pos || pos.dist > radius + 14) return;
        const { h, s } = cartesianToHueSaturation(
          pos.localX,
          pos.localY,
          cx,
          cy,
          radius,
          baseHsl.h,
        );
        const createdId = onFreeAddPoint?.(h, s) ?? null;
        if (createdId) {
          dragRef.current = {
            pointerId: event.pointerId,
            mode: "free",
            hueOffset: 0,
            targetId: createdId,
            swatch: null,
            startX: event.clientX,
            startY: event.clientY,
            moved: false,
          };
          setDragging(true);
        }
      }
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        /* Ignore synthetic PointerEvent capture errors in tests. */
      }
      return;
    }

    // Harmony mode
    const hueOffset = matchedSwatch ? matchedSwatch.hueOffset : 0;
    dragRef.current = {
      pointerId: event.pointerId,
      mode: "harmony",
      hueOffset,
      targetId: matchedSwatch?.id ?? null,
      swatch: matchedSwatch,
      startX: event.clientX,
      startY: event.clientY,
      moved: false,
    };
    setDragging(true);

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* Ignore synthetic PointerEvent capture errors in tests. */
    }

    if (!matchedSwatch || matchedSwatch.isBase) {
      updateHarmonyFromClient(event.clientX, event.clientY, 0);
    }
  };

  const dragRafRef = useRef<number | null>(null);
  const pendingDragPointRef = useRef<{
    clientX: number;
    clientY: number;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (dragRafRef.current !== null) {
        cancelAnimationFrame(dragRafRef.current);
        dragRafRef.current = null;
      }
    };
  }, []);

  const handleStagePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const activeDrag = dragRef.current;
    if (!activeDrag || activeDrag.pointerId !== event.pointerId) return;
    event.preventDefault();

    const dist = Math.hypot(
      event.clientX - activeDrag.startX,
      event.clientY - activeDrag.startY,
    );
    if (dist >= 3) {
      activeDrag.moved = true;
    }

    pendingDragPointRef.current = {
      clientX: event.clientX,
      clientY: event.clientY,
    };

    if (dragRafRef.current !== null) return;

    dragRafRef.current = requestAnimationFrame(() => {
      dragRafRef.current = null;
      const latestDrag = dragRef.current;
      const latestPoint = pendingDragPointRef.current;
      if (!latestDrag || !latestPoint) return;

      if (latestDrag.mode === "free") {
        if (latestDrag.moved && latestDrag.targetId) {
          updateFreePointFromClient(
            latestPoint.clientX,
            latestPoint.clientY,
            latestDrag.targetId,
            latestDrag.swatch?.hsl.h ?? baseHsl.h,
          );
        }
        return;
      }

      if (latestDrag.moved || !latestDrag.swatch || latestDrag.swatch.isBase) {
        updateHarmonyFromClient(
          latestPoint.clientX,
          latestPoint.clientY,
          latestDrag.hueOffset,
        );
      }
    });
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    const activeDrag = dragRef.current;
    if (!activeDrag || activeDrag.pointerId !== event.pointerId) return;

    if (dragRafRef.current !== null) {
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = null;
    }
    pendingDragPointRef.current = null;

    if (
      activeDrag.mode === "harmony" &&
      !activeDrag.moved &&
      activeDrag.swatch &&
      onSelectSwatch
    ) {
      onSelectSwatch(activeDrag.swatch);
    }

    dragRef.current = null;
    setDragging(false);

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      /* Ignore synthetic release errors. */
    }
  };

  const handleHandleKeyDown = (
    event: KeyboardEvent<HTMLButtonElement>,
    swatch: WheelHarmonySwatch,
  ) => {
    const step = event.shiftKey ? 15 : 5;
    if (mode === "free") {
      if (event.key === "ArrowRight") {
        event.preventDefault();
        onFreeDragPoint?.(
          swatch.id,
          normalizeHue(swatch.hsl.h + step),
          swatch.hsl.s,
        );
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        onFreeDragPoint?.(
          swatch.id,
          normalizeHue(swatch.hsl.h - step),
          swatch.hsl.s,
        );
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        onFreeDragPoint?.(
          swatch.id,
          swatch.hsl.h,
          clamp(swatch.hsl.s + step, 0, 100),
        );
      } else if (event.key === "ArrowDown") {
        event.preventDefault();
        onFreeDragPoint?.(
          swatch.id,
          swatch.hsl.h,
          clamp(swatch.hsl.s - step, 0, 100),
        );
      } else if (event.key === "Delete" || event.key === "Backspace") {
        event.preventDefault();
        onFreeRemovePoint?.(swatch.id);
      }
      return;
    }

    if (!swatch.isBase) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      onChangeHueSaturation(normalizeHue(baseHsl.h + step), baseHsl.s);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      onChangeHueSaturation(normalizeHue(baseHsl.h - step), baseHsl.s);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      onChangeHueSaturation(baseHsl.h, clamp(baseHsl.s + step, 0, 100));
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      onChangeHueSaturation(baseHsl.h, clamp(baseHsl.s - step, 0, 100));
    }
  };

  const handleHandleContextMenu = (
    event: MouseEvent<HTMLButtonElement>,
    swatch: WheelHarmonySwatch,
  ) => {
    if (mode !== "free" || swatch.locked) return;
    event.preventDefault();
    event.stopPropagation();
    onFreeRemovePoint?.(swatch.id);
  };

  const handleHandleDoubleClick = (
    event: MouseEvent<HTMLButtonElement>,
    swatch: WheelHarmonySwatch,
  ) => {
    if (mode !== "free" || swatch.locked) return;
    event.preventDefault();
    event.stopPropagation();
    onFreeRemovePoint?.(swatch.id);
  };

  return (
    <div
      ref={stageRef}
      className={`cp-wheel-stage${dragging ? " is-dragging" : ""}${mode === "free" ? " is-free-mode" : ""}`}
      style={{ width: `${size}px`, height: `${size}px` }}
      role="application"
      aria-label={ariaLabel}
      data-wheel-mode={mode}
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={finishDrag}
      onPointerCancel={finishDrag}
    >
      <div
        className="cp-wheel-disc-frame"
        style={{
          width: `${radius * 2}px`,
          height: `${radius * 2}px`,
        }}
        aria-hidden="true"
      />
      <canvas
        ref={canvasRef}
        className="cp-wheel-canvas"
        style={{ width: `${size}px`, height: `${size}px` }}
        aria-hidden="true"
      />

      <svg
        className="cp-wheel-overlay"
        viewBox={`0 0 ${size} ${size}`}
        width={size}
        height={size}
        aria-hidden="true"
      >
        {mode === "harmony" && polygonPoints && (
          <>
            <polygon points={polygonPoints} className="cp-wheel-poly-shadow" />
            <polygon points={polygonPoints} className="cp-wheel-poly" />
          </>
        )}

        {mode === "harmony" &&
          wheelNodes.map(({ swatch, point }) => (
            <g key={swatch.id}>
              <line
                x1={cx}
                y1={cy}
                x2={point.x}
                y2={point.y}
                className={`cp-wheel-spoke-shadow${swatch.isBase ? " is-base" : ""}`}
              />
              <line
                x1={cx}
                y1={cy}
                x2={point.x}
                y2={point.y}
                className={`cp-wheel-spoke${swatch.isBase ? " is-base" : ""}`}
              />
            </g>
          ))}

        {/* Center anchor dot */}
        <circle cx={cx} cy={cy} r={3.5} className="cp-wheel-center-dot" />
      </svg>

      {/* Interactive handle controls */}
      {wheelNodes.map(({ swatch, index, point }) => {
        const isSelected = activeSwatchId === swatch.id;
        const isFree = mode === "free";
        const ink = isFree ? getReadableTextColor(swatch.hex) : undefined;
        return (
          <button
            key={swatch.id}
            type="button"
            className={`cp-wheel-handle${isFree ? " is-free" : swatch.isBase ? " is-base" : " is-harmony"}${isSelected ? " is-selected" : ""}${swatch.locked ? " is-locked" : ""}`}
            data-wheel-swatch-id={swatch.id}
            data-wheel-hex={swatch.hex}
            data-wheel-index={index + 1}
            data-wheel-locked={swatch.locked ? "true" : undefined}
            style={{
              left: `${(point.x / size) * 100}%`,
              top: `${(point.y / size) * 100}%`,
              backgroundColor: swatch.hex,
              color: ink,
            }}
            aria-label={
              isFree
                ? `#${index + 1} ${swatch.hex} (H ${swatch.hsl.h}°, S ${swatch.hsl.s}%, L ${swatch.hsl.l}%)`
                : `${swatch.hex} (H ${swatch.hsl.h}°, S ${swatch.hsl.s}%, L ${swatch.hsl.l}%)`
            }
            title={
              isFree
                ? `#${index + 1} · ${swatch.hex} · hsl(${swatch.hsl.h}, ${swatch.hsl.s}%, ${swatch.hsl.l}%)`
                : `${swatch.hex} · hsl(${swatch.hsl.h}, ${swatch.hsl.s}%, ${swatch.hsl.l}%)`
            }
            onKeyDown={(e) => handleHandleKeyDown(e, swatch)}
            onContextMenu={(e) => handleHandleContextMenu(e, swatch)}
            onDoubleClick={(e) => handleHandleDoubleClick(e, swatch)}
            onClick={(e) => {
              if (e.detail === 0 && onSelectSwatch) {
                onSelectSwatch(swatch);
              }
            }}
          >
            {isFree && (
              <span className="cp-wheel-handle-num" aria-hidden="true">
                {index + 1}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
