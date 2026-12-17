/**
 * @file Native WebGL canvas wrapper for Gradient Studio Aurora & Liquid modes.
 * Manages WebGLGradientRenderer lifecycle, ResizeObserver, in-place uniform updates
 * without recreating the context, strict cleanup on unmount, and graceful CSS fallback
 * when WebGL is unavailable.
 *
 * 原生 WebGL 画布组件：封装着色器渲染器生命周期、自适应缩放、Uniform 无重建更新、卸载回收与无 WebGL 优雅降级。
 */
import { useEffect, useRef, useState } from "react";
import type { GradientStudioState } from "../../../types/gradientStudio.ts";
import { getActiveGradientBackground } from "../../../utils/gradientStudio/engine.ts";
import {
  WebGLGradientRenderer,
  type ShaderMode,
} from "../../../utils/gradientStudio/webgl/shaderRenderer.ts";
import { useGradientStudioTranslation } from "../i18n.ts";

export interface WebGLShaderCanvasProps {
  mode: ShaderMode;
  state: GradientStudioState;
  initialTime?: number;
  onTimeUpdate?: (timeSeconds: number) => void;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

export default function WebGLShaderCanvas({
  mode,
  state,
  initialTime = 0,
  onTimeUpdate,
  onCanvasReady,
}: WebGLShaderCanvasProps) {
  const { label } = useGradientStudioTranslation();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<WebGLGradientRenderer | null>(null);
  const initialStateRef = useRef(state);
  const initialModeRef = useRef(mode);
  const initialTimeRef = useRef(initialTime);
  const onTimeUpdateRef = useRef(onTimeUpdate);
  const onCanvasReadyRef = useRef(onCanvasReady);
  const [fallbackActive, setFallbackActive] = useState(false);

  useEffect(() => {
    onTimeUpdateRef.current = onTimeUpdate;
  }, [onTimeUpdate]);

  useEffect(() => {
    onCanvasReadyRef.current = onCanvasReady;
  }, [onCanvasReady]);

  // Mount / unmount WebGL context once per canvas instance
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onCanvasReadyRef.current?.(canvas);

    const renderer = new WebGLGradientRenderer(
      canvas,
      initialModeRef.current,
      initialStateRef.current,
      {
        initialTime: initialTimeRef.current,
        onTimeUpdate: (t) => onTimeUpdateRef.current?.(t),
      },
    );
    rendererRef.current = renderer;

    if (!renderer.supported) {
      queueMicrotask(() => setFallbackActive(true));
      return () => {
        renderer.destroy();
        rendererRef.current = null;
        onCanvasReadyRef.current?.(null);
      };
    }

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        renderer.resize();
      });
      ro.observe(canvas);
    }

    return () => {
      ro?.disconnect();
      renderer.destroy();
      rendererRef.current = null;
      onCanvasReadyRef.current?.(null);
    };
  }, []);

  // Switch between Aurora and Liquid shaders without recreating WebGL context
  useEffect(() => {
    rendererRef.current?.setMode(mode);
  }, [mode]);

  // Push live state / uniform updates at 60fps
  useEffect(() => {
    rendererRef.current?.updateState(state);
  }, [state]);

  const fallbackBg = getActiveGradientBackground(state);

  return (
    <div
      className="gs-webgl-wrap"
      style={{
        backgroundColor: fallbackBg.backgroundColor,
        backgroundImage: fallbackBg.backgroundImage,
      }}
    >
      <canvas ref={canvasRef} className="gs-webgl-canvas" />
      {fallbackActive && (
        <span className="gs-webgl-fallback-badge">
          {label("webglFallbackBadge")}
        </span>
      )}
    </div>
  );
}
