/**
 * @file Zero-dependency HTML5 Canvas 2D high-resolution wallpaper renderer & exporter
 * for Gradient Studio. Reuses blob/clipboard helpers from paletteImageExporter.ts.
 *
 * 渐变实验室原生 Canvas 高清壁纸导出引擎：支持 16:9 / 4K / 9:16 / 1:1 / 3:4 全分辨率渲染，精准还原基础渐变、弥散网格多层叠加、渐变文字及离屏噪点颗粒纹理，复用剪贴板与 Blob 下载封装。
 */
import {
  clamp,
  DEFAULT_BASE_COLOR,
  hexToRgb,
  normalizeHex,
} from "../../features/color-palette/colorMath.ts";
import {
  copyBlobImageToClipboard,
  downloadBlob,
  isClipboardImageSupported,
  releaseCanvas,
} from "../browser/fileExport.ts";
import {
  exportPaletteCanvasToBlob,
  type CopyImageResult,
} from "../../features/color-palette/paletteImageExporter.ts";
import type {
  GradientStudioState,
  PreviewScene,
  SceneOverlayConfig,
  WallpaperAspect,
} from "../../types/gradientStudio.ts";
import { getEffectiveStops, getWallpaperResolution, isShaderMode, sortStops } from "./engine.ts";
import { renderShaderToOffscreenCanvas } from "./webgl/shaderRenderer.ts";

export interface SceneExportOptions {
  scene: PreviewScene;
  overlay: SceneOverlayConfig;
}

export { isClipboardImageSupported };
export type { CopyImageResult };

export function getWallpaperFileName(
  mode: GradientStudioState["mode"],
  aspect: WallpaperAspect,
): string {
  const ratioSlug = aspect.replace(":", "x");
  return `gradient-${mode}-${ratioSlug}.png`;
}

/**
 * Compute start & end coordinates matching CSS `linear-gradient(<angle>deg, ...)`.
 */
function computeLinearGradientCoords(
  width: number,
  height: number,
  angleDeg: number,
): [number, number, number, number] {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const halfLen = (Math.abs(width * cos) + Math.abs(height * sin)) / 2;
  const cx = width / 2;
  const cy = height / 2;
  return [
    cx - cos * halfLen,
    cy - sin * halfLen,
    cx + cos * halfLen,
    cy + sin * halfLen,
  ];
}

/**
 * Create a fast tileable offscreen grayscale noise texture for Canvas grain compositing.
 */
function createGrainTileCanvas(scale: number): HTMLCanvasElement {
  const tileSize = Math.round(clamp(160 * scale, 96, 320));
  const noiseCanvas = document.createElement("canvas");
  noiseCanvas.width = tileSize;
  noiseCanvas.height = tileSize;
  const nCtx = noiseCanvas.getContext("2d");
  if (!nCtx) return noiseCanvas;

  const imageData = nCtx.createImageData(tileSize, tileSize);
  const data = imageData.data;
  // Deterministic fast LCG PRNG so exports stay crisp and flicker-free
  let seed = 0x9e3779b9;
  for (let i = 0; i < data.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const v = (seed >>> 24) & 0xff;
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 255;
  }
  nCtx.putImageData(imageData, 0, 0);
  return noiseCanvas;
}

function drawGrainOverlay(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  opacity: number,
  scale: number,
): void {
  if (opacity <= 0) return;
  const tile = createGrainTileCanvas(scale);
  try {
    const pattern = ctx.createPattern(tile, "repeat");
    if (!pattern) return;

    ctx.save();
    ctx.globalAlpha = clamp(opacity, 0, 0.45);
    ctx.globalCompositeOperation = "overlay";
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  } finally {
    releaseCanvas(tile);
  }
}

/**
 * Render the active GradientStudioState onto an HTMLCanvasElement at the exact target resolution.
 */
export function renderGradientToCanvas(
  state: GradientStudioState,
  aspect: WallpaperAspect = "16:9",
): HTMLCanvasElement {
  const { width, height } = getWallpaperResolution(aspect);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  if (state.mode === "mesh") {
    ctx.fillStyle = normalizeHex(state.meshBaseColor) ?? "#0F172A";
    ctx.fillRect(0, 0, width, height);

    const diag = Math.hypot(width, height);
    // CSS background-image stacks index 0 on top, so draw from last to first
    for (let idx = state.meshNodes.length - 1; idx >= 0; idx -= 1) {
      const node = state.meshNodes[idx];
      const hex = normalizeHex(node.color) ?? DEFAULT_BASE_COLOR;
      const { r, g, b } = hexToRgb(hex);
      const cx = (clamp(node.x, 0, 100) / 100) * width;
      const cy = (clamp(node.y, 0, 100) / 100) * height;
      const radius = Math.max(
        10,
        (clamp(node.spread, 25, 85) / 100) * diag * 0.62,
      );

      const radial = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      radial.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
      radial.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.45)`);
      radial.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);

      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, width, height);
    }

    if (state.grain.enabled) {
      drawGrainOverlay(
        ctx,
        width,
        height,
        state.grain.opacity,
        state.grain.scale,
      );
    }
    return canvas;
  }

  const ordered = sortStops(getEffectiveStops(state));

  if (state.mode === "text") {
    ctx.fillStyle =
      state.textConfig.canvasBg === "dark" ? "#141311" : "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    const [x0, y0, x1, y1] = computeLinearGradientCoords(
      width,
      height,
      state.textConfig.angle,
    );
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const stop of ordered) {
      grad.addColorStop(
        clamp(stop.position, 0, 100) / 100,
        normalizeHex(stop.color) ?? DEFAULT_BASE_COLOR,
      );
    }

    const scaledFontSize = Math.round(
      (state.textConfig.fontSize / 56) * Math.min(width, height) * 0.14,
    );
    ctx.font = `${state.textConfig.fontWeight} ${scaledFontSize}px "IBM Plex Sans", system-ui, -apple-system, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = grad;
    ctx.fillText(
      state.textConfig.text || "Gradient Studio",
      width / 2,
      height / 2,
      width * 0.86,
    );
    return canvas;
  }

  // Basic gradient: linear / radial / conic
  if (state.basicType === "radial") {
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.hypot(width, height) / 2;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    for (const stop of ordered) {
      grad.addColorStop(
        clamp(stop.position, 0, 100) / 100,
        normalizeHex(stop.color) ?? DEFAULT_BASE_COLOR,
      );
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else if (
    state.basicType === "conic" &&
    typeof ctx.createConicGradient === "function"
  ) {
    const startAngleRad = ((state.angle - 90) * Math.PI) / 180;
    const grad = ctx.createConicGradient(startAngleRad, width / 2, height / 2);
    for (const stop of ordered) {
      grad.addColorStop(
        clamp(stop.position, 0, 100) / 100,
        normalizeHex(stop.color) ?? DEFAULT_BASE_COLOR,
      );
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  } else {
    const [x0, y0, x1, y1] = computeLinearGradientCoords(
      width,
      height,
      state.angle,
    );
    const grad = ctx.createLinearGradient(x0, y0, x1, y1);
    for (const stop of ordered) {
      grad.addColorStop(
        clamp(stop.position, 0, 100) / 100,
        normalizeHex(stop.color) ?? DEFAULT_BASE_COLOR,
      );
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  if (state.grain.enabled) {
    drawGrainOverlay(
      ctx,
      width,
      height,
      state.grain.opacity,
      state.grain.scale,
    );
  }

  return canvas;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

/**
 * Composite real-world scene UI (Overlay scrim + Hero / Glass / App / Poster typography)
 * onto an exported high-res PNG canvas using native Canvas 2D API.
 */
function drawSceneOverlayOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  scene: PreviewScene,
  overlay: SceneOverlayConfig,
  accentHex: string = "#7C3AED",
): void {
  const isLightText = overlay.theme === "light";
  const ink = isLightText ? "#FFFFFF" : "#161616";
  const subInk = isLightText
    ? "rgba(255, 255, 255, 0.86)"
    : "rgba(22, 22, 22, 0.8)";
  const scrimAlpha = clamp(overlay.overlayOpacity, 0, 75) / 100;

  // For 'app' scene, scrim is applied strictly inside the phone screen viewport
  if (scene !== "app" && scrimAlpha > 0.001) {
    ctx.fillStyle = isLightText
      ? `rgba(0, 0, 0, ${scrimAlpha.toFixed(3)})`
      : `rgba(255, 255, 255, ${scrimAlpha.toFixed(3)})`;
    ctx.fillRect(0, 0, width, height);
  }

  const minSide = Math.min(width, height);
  const title = overlay.title.trim() || "Gradient Studio";
  const subtitle = overlay.subtitle.trim();
  const fontStack =
    '"IBM Plex Sans", system-ui, -apple-system, BlinkMacSystemFont, sans-serif';

  ctx.save();
  if (scene === "glass") {
    const cardW = Math.round(width * 0.62);
    const cardH = Math.round(height * 0.48);
    const cardX = Math.round((width - cardW) / 2);
    const cardY = Math.round((height - cardH) / 2);

    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, Math.round(minSide * 0.03));
    ctx.fillStyle = isLightText
      ? "rgba(255, 255, 255, 0.16)"
      : "rgba(255, 255, 255, 0.56)";
    ctx.fill();
    ctx.lineWidth = Math.max(2, Math.round(minSide * 0.002));
    ctx.strokeStyle = isLightText
      ? "rgba(255, 255, 255, 0.38)"
      : "rgba(22, 22, 22, 0.18)";
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ink;
    ctx.font = `600 ${Math.round(minSide * 0.052)}px ${fontStack}`;
    ctx.fillText(title, width / 2, cardY + cardH * 0.42, cardW * 0.84);
    if (subtitle) {
      ctx.fillStyle = subInk;
      ctx.font = `400 ${Math.round(minSide * 0.026)}px ${fontStack}`;
      ctx.fillText(subtitle, width / 2, cardY + cardH * 0.62, cardW * 0.82);
    }
  } else if (scene === "droplet") {
    // Organic transparent refractive droplet contour + outer shadow + inner rim highlight + 2 specular spots
    const dropSize = Math.round(minSide * 0.56);
    const cx = width / 2;
    const cy = height / 2;
    const r = dropSize / 2;

    const traceDropletPath = () => {
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.02, cy - r * 0.98);
      ctx.bezierCurveTo(
        cx + r * 0.72,
        cy - r * 0.98,
        cx + r * 1.02,
        cy - r * 0.22,
        cx + r * 0.94,
        cy + r * 0.28,
      );
      ctx.bezierCurveTo(
        cx + r * 0.86,
        cy + r * 0.86,
        cx + r * 0.34,
        cy + r * 1.02,
        cx - r * 0.14,
        cy + r * 0.96,
      );
      ctx.bezierCurveTo(
        cx - r * 0.82,
        cy + r * 0.9,
        cx - r * 1.04,
        cy + r * 0.24,
        cx - r * 0.92,
        cy - r * 0.36,
      );
      ctx.bezierCurveTo(
        cx - r * 0.8,
        cy - r * 0.86,
        cx - r * 0.44,
        cy - r * 0.98,
        cx + r * 0.02,
        cy - r * 0.98,
      );
      ctx.closePath();
    };

    // 1. Soft drop shadow beneath droplet
    ctx.save();
    traceDropletPath();
    ctx.shadowColor = isLightText
      ? "rgba(0, 0, 0, 0.48)"
      : "rgba(0, 0, 0, 0.3)";
    ctx.shadowBlur = Math.round(dropSize * 0.14);
    ctx.shadowOffsetX = Math.round(dropSize * 0.055);
    ctx.shadowOffsetY = Math.round(dropSize * 0.065);
    ctx.fillStyle = "rgba(255, 255, 255, 0.04)";
    ctx.fill();
    ctx.restore();

    // 2. Clipped interior: subtle inner dark top-left vignette + bright bottom-right rim highlight
    ctx.save();
    traceDropletPath();
    ctx.clip();

    const innerDark = ctx.createRadialGradient(
      cx - r * 0.55,
      cy - r * 0.55,
      r * 0.1,
      cx - r * 0.2,
      cy - r * 0.2,
      r * 1.35,
    );
    innerDark.addColorStop(0, "rgba(0, 0, 0, 0.16)");
    innerDark.addColorStop(0.55, "rgba(0, 0, 0, 0.02)");
    innerDark.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = innerDark;
    ctx.fillRect(cx - r * 1.2, cy - r * 1.2, dropSize * 1.2, dropSize * 1.2);

    const innerLight = ctx.createRadialGradient(
      cx + r * 0.52,
      cy + r * 0.55,
      r * 0.08,
      cx + r * 0.2,
      cy + r * 0.2,
      r * 1.15,
    );
    innerLight.addColorStop(0, "rgba(255, 255, 255, 0.58)");
    innerLight.addColorStop(0.5, "rgba(255, 255, 255, 0.14)");
    innerLight.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = innerLight;
    ctx.fillRect(cx - r * 1.2, cy - r * 1.2, dropSize * 1.2, dropSize * 1.2);

    // Inner bright specular rim stroke
    traceDropletPath();
    ctx.lineWidth = Math.max(4, Math.round(dropSize * 0.045));
    ctx.strokeStyle = "rgba(255, 255, 255, 0.52)";
    ctx.stroke();

    // 3. Two top-left white specular reflection spots
    ctx.fillStyle = "rgba(255, 255, 255, 0.86)";
    ctx.beginPath();
    ctx.ellipse(
      cx - r * 0.3,
      cy - r * 0.52,
      r * 0.1,
      r * 0.095,
      -0.25,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(
      cx - r * 0.54,
      cy - r * 0.48,
      r * 0.052,
      r * 0.048,
      0.2,
      0,
      Math.PI * 2,
    );
    ctx.fill();

    // 4. Optional centered title & subtitle (if non-empty)
    const rawTitle = overlay.title.trim();
    const rawSub = overlay.subtitle.trim();
    if (rawTitle || rawSub) {
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (rawTitle) {
        ctx.fillStyle = ink;
        ctx.font = `600 ${Math.round(dropSize * 0.08)}px ${fontStack}`;
        ctx.fillText(
          rawTitle,
          cx,
          rawSub ? cy - dropSize * 0.035 : cy,
          dropSize * 0.72,
        );
      }
      if (rawSub) {
        ctx.fillStyle = subInk;
        ctx.font = `400 ${Math.round(dropSize * 0.052)}px ${fontStack}`;
        ctx.fillText(
          rawSub,
          cx,
          rawTitle ? cy + dropSize * 0.065 : cy,
          dropSize * 0.68,
        );
      }
    }
    ctx.restore();
  } else if (scene === "pass") {
    // 3D Dev Pass Ticket vector rendering (notch card + perforation + details + barcode + seat)
    const isDarkCard = overlay.theme === "light";
    const cardBg = isDarkCard ? "#1E1E24" : "#FFFFFF";
    const cardBorder = isDarkCard
      ? "rgba(255, 255, 255, 0.14)"
      : "rgba(22, 22, 22, 0.14)";
    const cardInk = isDarkCard ? "#FFFFFF" : "#161616";
    const cardMuted = isDarkCard
      ? "rgba(255, 255, 255, 0.62)"
      : "rgba(22, 22, 22, 0.6)";

    const cardH = Math.round(height * 0.78);
    const cardW = Math.round(Math.min(width * 0.44, cardH * 0.64));
    const cardX = Math.round((width - cardW) / 2);
    const cardY = Math.round((height - cardH) / 2);
    const radius = Math.round(cardW * 0.06);
    const perfY = Math.round(cardY + cardH * 0.72);
    const notchR = Math.round(cardW * 0.045);

    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, radius);
    ctx.fillStyle = cardBg;
    ctx.fill();
    ctx.lineWidth = Math.max(2, Math.round(minSide * 0.002));
    ctx.strokeStyle = cardBorder;
    ctx.stroke();

    // Subtle top ambient accent glow inside ticket
    const glow = ctx.createRadialGradient(
      cardX + cardW * 0.5,
      cardY + cardH * 0.12,
      0,
      cardX + cardW * 0.5,
      cardY + cardH * 0.12,
      cardW * 0.75,
    );
    const { r: ar, g: ag, b: ab } = hexToRgb(accentHex);
    glow.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, 0.22)`);
    glow.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
    ctx.save();
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, radius);
    ctx.clip();
    ctx.fillStyle = glow;
    ctx.fillRect(cardX, cardY, cardW, cardH * 0.55);
    ctx.restore();

    // Header: logo + Dev Pass pill
    const padX = Math.round(cardW * 0.09);
    const topY = Math.round(cardY + cardH * 0.08);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = cardInk;
    ctx.font = `700 ${Math.round(cardW * 0.048)}px ${fontStack}`;
    ctx.fillText("WEB BOX", cardX + padX, topY);

    ctx.textAlign = "right";
    ctx.fillStyle = accentHex;
    ctx.font = `600 ${Math.round(cardW * 0.042)}px ${fontStack}`;
    ctx.fillText("DEV PASS", cardX + cardW - padX, topY);

    // Title & Subtitle
    ctx.textAlign = "left";
    ctx.fillStyle = cardInk;
    ctx.font = `700 ${Math.round(cardW * 0.11)}px ${fontStack}`;
    ctx.fillText(title, cardX + padX, Math.round(cardY + cardH * 0.27), cardW - padX * 2);
    if (subtitle) {
      ctx.fillStyle = cardMuted;
      ctx.font = `400 ${Math.round(cardW * 0.048)}px ${fontStack}`;
      ctx.fillText(
        subtitle,
        cardX + padX,
        Math.round(cardY + cardH * 0.37),
        cardW - padX * 2,
      );
    }

    // 2x2 Info Grid
    const infoItems = [
      ["NAME", "Alex Developer"],
      ["DATE", "Oct 24, 2026"],
      ["VENUE", "Neon Nexus Arena"],
      ["GATEWAY", "Sector 7G"],
    ];
    infoItems.forEach(([k, v], idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const ix = cardX + padX + col * Math.round((cardW - padX * 2) * 0.52);
      const iy = Math.round(cardY + cardH * (0.49 + row * 0.1));
      ctx.fillStyle = cardMuted;
      ctx.font = `600 ${Math.round(cardW * 0.032)}px ${fontStack}`;
      ctx.fillText(k, ix, iy);
      ctx.fillStyle = cardInk;
      ctx.font = `500 ${Math.round(cardW * 0.042)}px ${fontStack}`;
      ctx.fillText(v, ix, iy + Math.round(cardH * 0.036), Math.round(cardW * 0.42));
    });

    // Perforation dashed line & side notches
    ctx.save();
    ctx.setLineDash([Math.round(cardW * 0.025), Math.round(cardW * 0.02)]);
    ctx.strokeStyle = cardBorder;
    ctx.lineWidth = Math.max(2, Math.round(minSide * 0.002));
    ctx.beginPath();
    ctx.moveTo(cardX + notchR, perfY);
    ctx.lineTo(cardX + cardW - notchR, perfY);
    ctx.stroke();
    ctx.restore();

    // Stub: Barcode bars + Seat 42
    const stubY = Math.round(perfY + (cardY + cardH - perfY) * 0.34);
    const barH = Math.round((cardY + cardH - perfY) * 0.34);
    const barWidths = [3, 2, 5, 2, 4, 2, 3, 5, 2, 3, 4, 2, 5, 2, 3];
    let bx = cardX + padX;
    const unit = Math.max(2, Math.round(cardW * 0.008));
    ctx.fillStyle = cardInk;
    for (let i = 0; i < barWidths.length; i += 1) {
      const bw = barWidths[i] * unit;
      ctx.fillRect(bx, stubY, bw, barH);
      bx += bw + unit * 1.4;
    }
    ctx.fillStyle = cardMuted;
    ctx.font = `500 ${Math.round(cardW * 0.034)}px monospace`;
    ctx.fillText("UI-77-9X04-DEV", cardX + padX, stubY + barH + Math.round(cardH * 0.036));

    ctx.textAlign = "right";
    ctx.fillStyle = cardMuted;
    ctx.font = `600 ${Math.round(cardW * 0.034)}px ${fontStack}`;
    ctx.fillText("SEAT", cardX + cardW - padX, stubY + Math.round(barH * 0.2));
    ctx.fillStyle = accentHex;
    ctx.font = `700 ${Math.round(cardW * 0.12)}px ${fontStack}`;
    ctx.fillText("42", cardX + cardW - padX, stubY + Math.round(barH * 0.85));
  } else if (scene === "app") {
    // Realistic phone mockup: outer stage dim + live gradient screen + scrim + Dynamic Island + Lock Screen UI
    const phoneH = Math.round(height * 0.8);
    const phoneW = Math.round(Math.min(width * 0.44, phoneH * (180 / 350)));
    const phoneX = Math.round((width - phoneW) / 2);
    const phoneY = Math.round((height - phoneH) / 2);
    const outerRadius = Math.round(phoneW * 0.175);
    const bezelW = Math.max(4, Math.round(phoneW * 0.022));
    const innerX = phoneX + bezelW;
    const innerY = phoneY + bezelW;
    const innerW = phoneW - bezelW * 2;
    const innerH = phoneH - bezelW * 2;
    const innerRadius = Math.max(4, outerRadius - bezelW);

    // 1. Softly dim the outer stage outside the phone bezel (leaving screen crisp)
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    drawRoundedRectPath(ctx, innerX, innerY, innerW, innerH, innerRadius);
    ctx.fillStyle = isLightText
      ? "rgba(8, 10, 18, 0.34)"
      : "rgba(15, 23, 42, 0.22)";
    ctx.fill("evenodd");
    ctx.restore();

    // 2. Side physical buttons
    const btnW = Math.max(3, Math.round(phoneW * 0.018));
    ctx.fillStyle = "#374151";
    // Right power button
    ctx.fillRect(phoneX + phoneW + 1, Math.round(phoneY + phoneH * 0.185), btnW, Math.round(phoneH * 0.115));
    // Left mute + vol up + vol down
    ctx.fillRect(phoneX - btnW - 1, Math.round(phoneY + phoneH * 0.135), btnW, Math.round(phoneH * 0.068));
    ctx.fillRect(phoneX - btnW - 1, Math.round(phoneY + phoneH * 0.23), btnW, Math.round(phoneH * 0.115));
    ctx.fillRect(phoneX - btnW - 1, Math.round(phoneY + phoneH * 0.365), btnW, Math.round(phoneH * 0.115));

    // 3. Apply overlayOpacity scrim inside the phone screen viewport
    ctx.save();
    drawRoundedRectPath(ctx, innerX, innerY, innerW, innerH, innerRadius);
    ctx.clip();
    if (scrimAlpha > 0.001) {
      ctx.fillStyle = isLightText
        ? `rgba(0, 0, 0, ${scrimAlpha.toFixed(3)})`
        : `rgba(255, 255, 255, ${scrimAlpha.toFixed(3)})`;
      ctx.fillRect(innerX, innerY, innerW, innerH);
    }

    const phoneInk = isLightText ? "rgba(255, 255, 255, 0.94)" : "rgba(15, 23, 42, 0.92)";
    const phoneMuted = isLightText ? "rgba(255, 255, 255, 0.78)" : "rgba(15, 23, 42, 0.76)";
    const glassFill = isLightText ? "rgba(255, 255, 255, 0.16)" : "rgba(255, 255, 255, 0.58)";
    const glassStroke = isLightText ? "rgba(255, 255, 255, 0.22)" : "rgba(15, 23, 42, 0.16)";

    // Status bar
    const statusY = Math.round(innerY + innerH * 0.042);
    ctx.fillStyle = phoneInk;
    ctx.font = `600 ${Math.max(10, Math.round(innerW * 0.048))}px ${fontStack}`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("9:41", Math.round(innerX + innerW * 0.09), statusY);

    // Battery & signal indicator on top-right
    const batW = Math.round(innerW * 0.095);
    const batH = Math.round(batW * 0.52);
    const batX = Math.round(innerX + innerW * 0.91 - batW);
    const batY = Math.round(statusY - batH / 2);
    drawRoundedRectPath(ctx, batX, batY, batW, batH, Math.max(2, Math.round(batH * 0.25)));
    ctx.fillStyle = phoneInk;
    ctx.fill();
    ctx.fillRect(batX + batW + 2, Math.round(batY + batH * 0.25), Math.max(2, Math.round(batW * 0.12)), Math.round(batH * 0.5));

    // Top Dynamic Island black pill
    const islandW = Math.round(innerW * 0.36);
    const islandH = Math.round(innerH * 0.056);
    const islandX = Math.round(innerX + (innerW - islandW) / 2);
    const islandY = Math.round(innerY + innerH * 0.028);
    drawRoundedRectPath(ctx, islandX, islandY, islandW, islandH, Math.round(islandH / 2));
    ctx.fillStyle = "#09090B";
    ctx.fill();

    // Lock Screen Date & Large Clock
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = phoneMuted;
    ctx.font = `600 ${Math.max(10, Math.round(innerW * 0.048))}px ${fontStack}`;
    ctx.fillText("TUESDAY, 10 DEC", width / 2, Math.round(innerY + innerH * 0.165));

    ctx.fillStyle = phoneInk;
    ctx.font = `200 ${Math.round(innerW * 0.32)}px ${fontStack}`;
    ctx.fillText("09:41", width / 2, Math.round(innerY + innerH * 0.27));

    // Bottom frosted circular buttons (Flashlight & Camera)
    const btnR = Math.round(innerW * 0.092);
    const btnY = Math.round(innerY + innerH * 0.875);
    const leftBtnX = Math.round(innerX + innerW * 0.21);
    const rightBtnX = Math.round(innerX + innerW * 0.79);
    for (const cx of [leftBtnX, rightBtnX]) {
      ctx.beginPath();
      ctx.arc(cx, btnY, btnR, 0, Math.PI * 2);
      ctx.fillStyle = glassFill;
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, Math.round(innerW * 0.006));
      ctx.strokeStyle = glassStroke;
      ctx.stroke();
    }

    // Minimal glyphs inside circular lock buttons
    ctx.strokeStyle = phoneInk;
    ctx.lineWidth = Math.max(1.5, Math.round(innerW * 0.01));
    // Flashlight glyph
    ctx.strokeRect(
      Math.round(leftBtnX - btnR * 0.22),
      Math.round(btnY - btnR * 0.32),
      Math.round(btnR * 0.44),
      Math.round(btnR * 0.64),
    );
    // Camera glyph
    ctx.strokeRect(
      Math.round(rightBtnX - btnR * 0.36),
      Math.round(btnY - btnR * 0.24),
      Math.round(btnR * 0.72),
      Math.round(btnR * 0.48),
    );
    ctx.beginPath();
    ctx.arc(rightBtnX, btnY, Math.round(btnR * 0.14), 0, Math.PI * 2);
    ctx.stroke();

    // Home indicator pill
    const homeW = Math.round(innerW * 0.4);
    const homeH = Math.max(3, Math.round(innerH * 0.009));
    drawRoundedRectPath(
      ctx,
      Math.round(innerX + (innerW - homeW) / 2),
      Math.round(innerY + innerH - homeH * 3.2),
      homeW,
      homeH,
      Math.round(homeH / 2),
    );
    ctx.fillStyle = isLightText ? "rgba(255, 255, 255, 0.55)" : "rgba(15, 23, 42, 0.45)";
    ctx.fill();
    ctx.restore();

    // 4. Outer metallic phone bezel stroke + inner subtle ring
    drawRoundedRectPath(ctx, phoneX, phoneY, phoneW, phoneH, outerRadius);
    ctx.lineWidth = bezelW * 2;
    ctx.strokeStyle = "#262934";
    ctx.stroke();
    ctx.lineWidth = Math.max(1.5, Math.round(minSide * 0.002));
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.stroke();
  } else if (scene === "poster") {
    const padX = Math.round(width * 0.09);
    const padY = Math.round(height * 0.11);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    ctx.fillStyle = subInk;
    ctx.font = `600 ${Math.round(minSide * 0.022)}px ${fontStack}`;
    ctx.fillText("GRADIENT STUDIO · EDITION", padX, padY);

    ctx.fillStyle = ink;
    ctx.font = `600 ${Math.round(minSide * 0.075)}px ${fontStack}`;
    ctx.fillText(title, padX, Math.round(height * 0.42), width - padX * 2);
    if (subtitle) {
      ctx.fillStyle = subInk;
      ctx.font = `400 ${Math.round(minSide * 0.03)}px ${fontStack}`;
      ctx.fillText(subtitle, padX, Math.round(height * 0.56), width - padX * 2);
    }

    ctx.textBaseline = "bottom";
    ctx.font = `500 ${Math.round(minSide * 0.02)}px ${fontStack}`;
    ctx.fillText("WEB BOX / DESIGN", padX, height - padY);
  } else {
    // Hero layout
    const padX = Math.round(width * 0.09);
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = ink;
    ctx.font = `600 ${Math.round(minSide * 0.064)}px ${fontStack}`;
    ctx.fillText(title, padX, Math.round(height * 0.44), width * 0.78);
    if (subtitle) {
      ctx.fillStyle = subInk;
      ctx.font = `400 ${Math.round(minSide * 0.028)}px ${fontStack}`;
      ctx.fillText(subtitle, padX, Math.round(height * 0.56), width * 0.74);
    }
  }
  ctx.restore();
}

async function encodeGradientStateToBlob(
  state: GradientStudioState,
  aspect: WallpaperAspect,
  timeSeconds: number = 0,
  sceneExport?: SceneExportOptions,
): Promise<Blob> {
  const shouldCompositeScene =
    Boolean(sceneExport) &&
    sceneExport!.scene !== "clean" &&
    sceneExport!.scene !== "wallpaper" &&
    state.mode !== "text";

  const effectiveStops = getEffectiveStops(state);
  const accentHex =
    effectiveStops[Math.min(1, effectiveStops.length - 1)]?.color ??
    effectiveStops[0]?.color ??
    "#7C3AED";

  if (isShaderMode(state.mode)) {
    const { width, height } = getWallpaperResolution(aspect);
    const offscreen = renderShaderToOffscreenCanvas(
      state,
      state.mode,
      width,
      height,
      timeSeconds,
    );
    if (offscreen) {
      try {
        if (!shouldCompositeScene) {
          return await exportPaletteCanvasToBlob(offscreen.canvas);
        }
        const composite = document.createElement("canvas");
        composite.width = width;
        composite.height = height;
        try {
          const cCtx = composite.getContext("2d");
          if (cCtx) {
            cCtx.drawImage(offscreen.canvas, 0, 0, width, height);
            drawSceneOverlayOnCanvas(
              cCtx,
              width,
              height,
              sceneExport!.scene,
              sceneExport!.overlay,
              accentHex,
            );
            return await exportPaletteCanvasToBlob(composite);
          }
          return await exportPaletteCanvasToBlob(offscreen.canvas);
        } finally {
          releaseCanvas(composite);
        }
      } finally {
        offscreen.release();
      }
    }
  }

  const canvas = renderGradientToCanvas(state, aspect);
  try {
    if (shouldCompositeScene) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        drawSceneOverlayOnCanvas(
          ctx,
          canvas.width,
          canvas.height,
          sceneExport!.scene,
          sceneExport!.overlay,
          accentHex,
        );
      }
    }
    return await exportPaletteCanvasToBlob(canvas);
  } finally {
    releaseCanvas(canvas);
  }
}

export async function downloadGradientWallpaper(
  state: GradientStudioState,
  aspect: WallpaperAspect = "16:9",
  timeSeconds: number = 0,
  sceneExport?: SceneExportOptions,
): Promise<string> {
  const blob = await encodeGradientStateToBlob(
    state,
    aspect,
    timeSeconds,
    sceneExport,
  );
  const fileName = getWallpaperFileName(state.mode, aspect);
  downloadBlob(blob, fileName);
  return fileName;
}

export async function copyGradientWallpaperToClipboard(
  state: GradientStudioState,
  aspect: WallpaperAspect = "16:9",
  timeSeconds: number = 0,
  sceneExport?: SceneExportOptions,
): Promise<CopyImageResult> {
  if (!isClipboardImageSupported()) {
    return "unsupported";
  }
  try {
    const blob = await encodeGradientStateToBlob(
      state,
      aspect,
      timeSeconds,
      sceneExport,
    );
    const copied = await copyBlobImageToClipboard(blob);
    return copied ? "copied" : "failed";
  } catch {
    return "failed";
  }
}
