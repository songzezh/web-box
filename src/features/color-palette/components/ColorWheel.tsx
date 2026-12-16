/**
 * @file High-DPI interactive HTML5 Canvas Color Wheel with SVG harmony geometry overlay
 * and Pointer Events dragging. Supports smooth 60fps base-handle dragging, reverse-rotating
 * harmony handles, click-to-inspect/copy, and keyboard nudging without scroll bleed.
 *
 * 高 DPI 交互式色轮组件：基于原生 HTML5 Canvas 2D（适配 devicePixelRatio）绘制连续 360° 色相/饱和度色轮，叠加 SVG 和谐几何连线与主/联动控制点，支持 Pointer Events 60fps 平滑拖拽、联动点反向旋转与键盘微调。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from "react";
import { clamp, hslToRgb, normalizeHue } from "../colorMath.ts";
import {
  cartesianToHueSaturation,
  hueSaturationToCartesian,
  type WheelHarmonySwatch,
} from "../colorWheelHarmony.ts";
import type { HarmonyRule, HslColor } from "../types.ts";

export interface ColorWheelProps {
  baseHsl: HslColor;
  harmony: HarmonyRule;
  swatches: readonly WheelHarmonySwatch[];
  activeSwatchId?: string | null;
  size?: number;
  ariaLabel: string;
  onChangeHueSaturation: (h: number, s: number) => void;
  onSelectSwatch?: (swatch: WheelHarmonySwatch) => void;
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
    // Fallback for environments without createConicGradient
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
  baseHsl,
  harmony,
  swatches,
  activeSwatchId,
  size = 264,
  ariaLabel,
  onChangeHueSaturation,
  onSelectSwatch,
}: ColorWheelProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    hueOffset: number;
    swatch: WheelHarmonySwatch | null;
    startX: number;
    startY: number;
    moved: boolean;
  } | null>(null);
  const [dragging, setDragging] = useState(false);

  const cx = size / 2;
  const cy = size / 2;
  const radius = Math.max(1, size / 2 - WHEEL_PADDING);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    drawColorWheelCanvas(canvas, size, baseHsl.l);
  }, [size, baseHsl.l]);

  const wheelNodes = useMemo(
    () =>
      swatches
        .filter((swatch) => swatch.showOnWheel)
        .map((swatch) => ({
          swatch,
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

  // Build geometric polygon path for multi-angle harmonies (triadic / split-complementary / tetradic)
  const polygonPoints = useMemo(() => {
    if (
      harmony !== "triadic" &&
      harmony !== "split-complementary" &&
      harmony !== "tetradic"
    ) {
      return "";
    }
    if (wheelNodes.length < 3) return "";
    return wheelNodes
      .map((node) => `${node.point.x.toFixed(1)},${node.point.y.toFixed(1)}`)
      .join(" ");
  }, [harmony, wheelNodes]);

  const updateFromClientPoint = useCallback(
    (clientX: number, clientY: number, hueOffset: number) => {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const scaleX = size / rect.width;
      const scaleY = size / rect.height;
      const localX = (clientX - rect.left) * scaleX;
      const localY = (clientY - rect.top) * scaleY;

      const { h, s } = cartesianToHueSaturation(
        localX,
        localY,
        cx,
        cy,
        radius,
        normalizeHue(baseHsl.h + hueOffset),
      );
      const nextBaseHue = Math.round(normalizeHue(h - hueOffset)) % 360;
      onChangeHueSaturation(nextBaseHue, s);
    },
    [size, cx, cy, radius, baseHsl.h, onChangeHueSaturation],
  );

  const handleStagePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === "mouse") return;
    event.preventDefault();

    const target = event.target as HTMLElement | null;
    const handleBtn = target?.closest<HTMLElement>("[data-wheel-swatch-id]");
    const swatchId = handleBtn?.getAttribute("data-wheel-swatch-id");
    const matchedSwatch = swatchId
      ? (swatches.find((item) => item.id === swatchId) ?? null)
      : null;

    const hueOffset = matchedSwatch ? matchedSwatch.hueOffset : 0;

    dragRef.current = {
      pointerId: event.pointerId,
      hueOffset,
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

    // Clicking directly on the wheel surface (outside a harmony handle) immediately moves base color
    if (!matchedSwatch || matchedSwatch.isBase) {
      updateFromClientPoint(event.clientX, event.clientY, 0);
    }
  };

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

    if (activeDrag.moved || !activeDrag.swatch || activeDrag.swatch.isBase) {
      updateFromClientPoint(event.clientX, event.clientY, activeDrag.hueOffset);
    }
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>) => {
    const activeDrag = dragRef.current;
    if (!activeDrag || activeDrag.pointerId !== event.pointerId) return;

    if (!activeDrag.moved && activeDrag.swatch && onSelectSwatch) {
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

  const handleBaseKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const step = event.shiftKey ? 15 : 5;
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

  return (
    <div
      ref={stageRef}
      className={`cp-wheel-stage${dragging ? " is-dragging" : ""}`}
      style={{ width: `${size}px`, height: `${size}px` }}
      role="application"
      aria-label={ariaLabel}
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
        {/* Connecting polygon for geometric harmony rules */}
        {polygonPoints && (
          <>
            <polygon points={polygonPoints} className="cp-wheel-poly-shadow" />
            <polygon points={polygonPoints} className="cp-wheel-poly" />
          </>
        )}

        {/* Radial spokes from center to each harmony point */}
        {wheelNodes.map(({ swatch, point }) => (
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
      {wheelNodes.map(({ swatch, point }) => {
        const isSelected = activeSwatchId === swatch.id;
        return (
          <button
            key={swatch.id}
            type="button"
            className={`cp-wheel-handle${swatch.isBase ? " is-base" : " is-harmony"}${isSelected ? " is-selected" : ""}`}
            data-wheel-swatch-id={swatch.id}
            data-wheel-hex={swatch.hex}
            style={{
              left: `${(point.x / size) * 100}%`,
              top: `${(point.y / size) * 100}%`,
              backgroundColor: swatch.hex,
            }}
            aria-label={`${swatch.hex} (H ${swatch.hsl.h}°, S ${swatch.hsl.s}%, L ${swatch.hsl.l}%)`}
            title={`${swatch.hex} · hsl(${swatch.hsl.h}, ${swatch.hsl.s}%, ${swatch.hsl.l}%)`}
            onKeyDown={swatch.isBase ? handleBaseKeyDown : undefined}
            onClick={(e) => {
              // Keyboard activation (Enter/Space) triggers click with detail === 0
              if (e.detail === 0 && onSelectSwatch) {
                onSelectSwatch(swatch);
              }
            }}
          />
        );
      })}
    </div>
  );
}
