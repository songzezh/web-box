/**
 * @file Zero-dependency native WebGL (WebGL2 / WebGL1) fullscreen fragment shader renderer
 * for Gradient Studio Aurora & Liquid modes.
 * Features:
 * - Fullscreen 2-triangle quad vertex shader
 * - Uniform management (u_time, u_resolution, u_colors[6], u_colorCount, speed/complexity/scale/seed/grain)
 * - DPR clamping (max 2.0) to protect GPU performance
 * - Strict resource cleanup (cancelAnimationFrame, deleteProgram/Shader/Buffer)
 * - webglcontextlost / webglcontextrestored resilience
 * - document.visibilityState auto-pause when tab is hidden
 * - Offscreen high-resolution single-frame renderer for 16:9 / 4K / 9:16 PNG wallpaper export
 *
 * 零依赖原生 WebGL 渲染引擎：负责极光与流体着色器编译、Uniform 同步、高分屏 DPR 钳制、上下文丢失恢复、后台自动休眠、卸载回收及离屏高清静态帧渲染。
 */
import { hexToRgb } from "../../../features/color-palette/colorMath.ts";
import type { GradientStudioState } from "../../../types/gradientStudio.ts";
import { getShaderColors } from "../engine.ts";
import { AURORA_FRAGMENT_SHADER } from "./auroraShader.ts";
import { LIQUID_FRAGMENT_SHADER } from "./liquidShader.ts";

export type ShaderMode = "aurora" | "liquid";

export const FULLSCREEN_VERTEX_SHADER = `attribute vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FULLSCREEN_QUAD_VERTS = new Float32Array([
  -1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1,
]);

/**
 * Convert 2..6 canonical HEX colors into a flat Float32Array(18) of normalized RGB [0..1]
 * suitable for `gl.uniform3fv(loc, array)`.
 */
export function hexColorsToFloatArray(colors: readonly string[]): {
  data: Float32Array;
  count: number;
} {
  const safe = colors.slice(0, 6);
  const count = Math.max(1, safe.length);
  const data = new Float32Array(18);
  for (let i = 0; i < 6; i += 1) {
    const hex = safe[Math.min(i, count - 1)] ?? "#0F62FE";
    const { r, g, b } = hexToRgb(hex);
    data[i * 3] = r / 255;
    data[i * 3 + 1] = g / 255;
    data[i * 3 + 2] = b / 255;
  }
  return { data, count };
}

function getFragmentSource(mode: ShaderMode): string {
  return mode === "liquid" ? LIQUID_FRAGMENT_SHADER : AURORA_FRAGMENT_SHADER;
}

function compileShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

interface CompiledProgram {
  program: WebGLProgram;
  vertShader: WebGLShader;
  fragShader: WebGLShader;
  uTime: WebGLUniformLocation | null;
  uResolution: WebGLUniformLocation | null;
  uColors: WebGLUniformLocation | null;
  uColorCount: WebGLUniformLocation | null;
  uSpeed: WebGLUniformLocation | null;
  uComplexity: WebGLUniformLocation | null;
  uScale: WebGLUniformLocation | null;
  uSeed: WebGLUniformLocation | null;
  uZoom: WebGLUniformLocation | null;
  uGrainAmount: WebGLUniformLocation | null;
  uGrainScale: WebGLUniformLocation | null;
  aPosition: number;
}

function createShaderProgram(
  gl: WebGLRenderingContext,
  mode: ShaderMode,
): CompiledProgram | null {
  const vertShader = compileShader(
    gl,
    gl.VERTEX_SHADER,
    FULLSCREEN_VERTEX_SHADER,
  );
  const fragShader = compileShader(
    gl,
    gl.FRAGMENT_SHADER,
    getFragmentSource(mode),
  );
  if (!vertShader || !fragShader) {
    if (vertShader) gl.deleteShader(vertShader);
    if (fragShader) gl.deleteShader(fragShader);
    return null;
  }

  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vertShader);
    gl.deleteShader(fragShader);
    return null;
  }

  gl.attachShader(program, vertShader);
  gl.attachShader(program, fragShader);
  gl.linkProgram(program);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    gl.deleteShader(vertShader);
    gl.deleteShader(fragShader);
    return null;
  }

  return {
    program,
    vertShader,
    fragShader,
    uTime: gl.getUniformLocation(program, "u_time"),
    uResolution: gl.getUniformLocation(program, "u_resolution"),
    uColors: gl.getUniformLocation(program, "u_colors[0]"),
    uColorCount: gl.getUniformLocation(program, "u_colorCount"),
    uSpeed: gl.getUniformLocation(program, "u_speed"),
    uComplexity: gl.getUniformLocation(program, "u_complexity"),
    uScale: gl.getUniformLocation(program, "u_scale"),
    uSeed: gl.getUniformLocation(program, "u_seed"),
    uZoom: gl.getUniformLocation(program, "u_zoom"),
    uGrainAmount: gl.getUniformLocation(program, "u_grainAmount"),
    uGrainScale: gl.getUniformLocation(program, "u_grainScale"),
    aPosition: gl.getAttribLocation(program, "a_position"),
  };
}

function acquireWebGLContext(
  canvas: HTMLCanvasElement,
  preserveDrawingBuffer: boolean,
): WebGLRenderingContext | null {
  const attrs: WebGLContextAttributes = {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    preserveDrawingBuffer,
    powerPreference: "default",
  };
  try {
    return (
      (canvas.getContext("webgl2", attrs) as WebGLRenderingContext | null) ??
      (canvas.getContext("webgl", attrs) as WebGLRenderingContext | null)
    );
  } catch {
    return null;
  }
}

export class WebGLGradientRenderer {
  private canvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null;
  private mode: ShaderMode;
  private state: GradientStudioState;
  private compiled: CompiledProgram | null = null;
  private buffer: WebGLBuffer | null = null;
  private rafId: number | null = null;
  private elapsedSeconds: number = 0;
  private lastTickMs: number | null = null;
  private isContextLost: boolean = false;
  private isDestroyed: boolean = false;
  private onTimeUpdate?: (timeSeconds: number) => void;

  public readonly supported: boolean;

  constructor(
    canvas: HTMLCanvasElement,
    mode: ShaderMode,
    initialState: GradientStudioState,
    options?: { initialTime?: number; onTimeUpdate?: (t: number) => void },
  ) {
    this.canvas = canvas;
    this.mode = mode;
    this.state = initialState;
    this.elapsedSeconds = options?.initialTime ?? 0;
    this.onTimeUpdate = options?.onTimeUpdate;

    this.gl = acquireWebGLContext(canvas, false);
    this.supported = Boolean(this.gl);

    if (!this.gl) return;

    this.initPipeline();
    this.bindEvents();
    this.resize();
    this.drawFrame();
    this.syncLoop();
  }

  private initPipeline(): void {
    const gl = this.gl;
    if (!gl) return;
    this.disposePipeline();

    const buffer = gl.createBuffer();
    if (!buffer) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, FULLSCREEN_QUAD_VERTS, gl.STATIC_DRAW);
    this.buffer = buffer;

    this.compiled = createShaderProgram(gl, this.mode);
  }

  private disposePipeline(): void {
    const gl = this.gl;
    if (!gl) return;
    if (this.compiled) {
      gl.deleteProgram(this.compiled.program);
      gl.deleteShader(this.compiled.vertShader);
      gl.deleteShader(this.compiled.fragShader);
      this.compiled = null;
    }
    if (this.buffer) {
      gl.deleteBuffer(this.buffer);
      this.buffer = null;
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.isContextLost = true;
    this.stopLoop();
  };

  private handleContextRestored = (): void => {
    this.isContextLost = false;
    this.initPipeline();
    this.resize();
    this.drawFrame();
    this.syncLoop();
  };

  private handleVisibilityChange = (): void => {
    if (typeof document === "undefined") return;
    if (document.visibilityState === "hidden") {
      this.stopLoop();
    } else {
      this.lastTickMs = null;
      this.syncLoop();
    }
  };

  private bindEvents(): void {
    this.canvas.addEventListener("webglcontextlost", this.handleContextLost);
    this.canvas.addEventListener(
      "webglcontextrestored",
      this.handleContextRestored,
    );
    if (typeof document !== "undefined") {
      document.addEventListener(
        "visibilitychange",
        this.handleVisibilityChange,
      );
    }
  }

  public setMode(nextMode: ShaderMode): void {
    if (this.mode === nextMode || this.isDestroyed) return;
    this.mode = nextMode;
    if (!this.gl || this.isContextLost) return;
    this.initPipeline();
    this.drawFrame();
  }

  public updateState(nextState: GradientStudioState): void {
    if (this.isDestroyed) return;
    this.state = nextState;
    if (!this.gl || this.isContextLost) return;
    this.drawFrame();
    this.syncLoop();
  }

  public resize(): void {
    if (!this.gl || this.isDestroyed || this.isContextLost) return;
    const dpr = Math.min(
      typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
      2,
    );
    const rect = this.canvas.getBoundingClientRect();
    const nextW = Math.max(1, Math.round(rect.width * dpr));
    const nextH = Math.max(1, Math.round(rect.height * dpr));
    if (this.canvas.width !== nextW || this.canvas.height !== nextH) {
      this.canvas.width = nextW;
      this.canvas.height = nextH;
    }
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.drawFrame();
  }

  public getCurrentTime(): number {
    return Math.round(this.elapsedSeconds * 10000) / 10000;
  }

  private shouldAnimate(): boolean {
    if (this.isDestroyed || this.isContextLost || !this.gl) return false;
    if (
      typeof document !== "undefined" &&
      document.visibilityState === "hidden"
    ) {
      return false;
    }
    return this.state.animation.enabled;
  }

  private syncLoop(): void {
    if (this.shouldAnimate()) {
      if (this.rafId === null) {
        this.lastTickMs = null;
        this.rafId = requestAnimationFrame(this.tick);
      }
    } else {
      this.stopLoop();
    }
  }

  private stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.lastTickMs = null;
  }

  private tick = (nowMs: number): void => {
    if (!this.shouldAnimate()) {
      this.rafId = null;
      return;
    }
    if (this.lastTickMs !== null) {
      const dt = Math.min(0.1, Math.max(0, (nowMs - this.lastTickMs) / 1000));
      this.elapsedSeconds += dt;
      this.onTimeUpdate?.(this.elapsedSeconds);
    }
    this.lastTickMs = nowMs;
    this.drawFrame();
    this.rafId = requestAnimationFrame(this.tick);
  };

  private drawFrame(): void {
    const gl = this.gl;
    const c = this.compiled;
    if (!gl || !c || !this.buffer || this.isContextLost) return;

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(c.program);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    if (c.aPosition >= 0) {
      gl.enableVertexAttribArray(c.aPosition);
      gl.vertexAttribPointer(c.aPosition, 2, gl.FLOAT, false, 0, 0);
    }

    const { data, count } = hexColorsToFloatArray(getShaderColors(this.state));
    gl.uniform1f(c.uTime, this.elapsedSeconds);
    gl.uniform2f(c.uResolution, this.canvas.width, this.canvas.height);
    gl.uniform3fv(c.uColors, data);
    gl.uniform1i(c.uColorCount, count);
    gl.uniform1f(c.uSpeed, this.state.animation.speed);
    gl.uniform1f(c.uComplexity, this.state.animation.complexity);
    gl.uniform1f(c.uScale, this.state.animation.scale);
    gl.uniform1f(c.uSeed, this.state.animation.seed);
    gl.uniform1f(c.uZoom, Math.max(1, this.state.animation.zoom / 100));
    gl.uniform1f(
      c.uGrainAmount,
      this.state.grain.enabled ? this.state.grain.opacity : 0,
    );
    gl.uniform1f(c.uGrainScale, this.state.grain.scale);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  public destroy(): void {
    if (this.isDestroyed) return;
    this.isDestroyed = true;
    this.stopLoop();
    this.canvas.removeEventListener("webglcontextlost", this.handleContextLost);
    this.canvas.removeEventListener(
      "webglcontextrestored",
      this.handleContextRestored,
    );
    if (typeof document !== "undefined") {
      document.removeEventListener(
        "visibilitychange",
        this.handleVisibilityChange,
      );
    }
    this.disposePipeline();
    if (this.gl) {
      const loseExt = this.gl.getExtension("WEBGL_lose_context");
      loseExt?.loseContext();
    }
    this.gl = null;
  }
}

/**
 * Render a single high-resolution Aurora or Liquid frame onto an offscreen WebGL canvas
 * (with `preserveDrawingBuffer: true`) for crisp PNG wallpaper export, returning a cleanup
 * callback that immediately releases the offscreen WebGL context after `toBlob`.
 */
export function renderShaderToOffscreenCanvas(
  state: GradientStudioState,
  mode: ShaderMode,
  width: number,
  height: number,
  timeSeconds: number = 0,
): { canvas: HTMLCanvasElement; release: () => void } | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const gl = acquireWebGLContext(canvas, true);
  if (!gl) return null;

  const buffer = gl.createBuffer();
  const compiled = createShaderProgram(gl, mode);
  if (!buffer || !compiled) {
    if (buffer) gl.deleteBuffer(buffer);
    if (compiled) {
      gl.deleteProgram(compiled.program);
      gl.deleteShader(compiled.vertShader);
      gl.deleteShader(compiled.fragShader);
    }
    return null;
  }

  gl.viewport(0, 0, width, height);
  gl.useProgram(compiled.program);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, FULLSCREEN_QUAD_VERTS, gl.STATIC_DRAW);
  if (compiled.aPosition >= 0) {
    gl.enableVertexAttribArray(compiled.aPosition);
    gl.vertexAttribPointer(compiled.aPosition, 2, gl.FLOAT, false, 0, 0);
  }

  const { data, count } = hexColorsToFloatArray(getShaderColors(state));
  gl.uniform1f(compiled.uTime, timeSeconds);
  gl.uniform2f(compiled.uResolution, width, height);
  gl.uniform3fv(compiled.uColors, data);
  gl.uniform1i(compiled.uColorCount, count);
  gl.uniform1f(compiled.uSpeed, state.animation.speed);
  gl.uniform1f(compiled.uComplexity, state.animation.complexity);
  gl.uniform1f(compiled.uScale, state.animation.scale);
  gl.uniform1f(compiled.uSeed, state.animation.seed);
  gl.uniform1f(compiled.uZoom, Math.max(1, state.animation.zoom / 100));
  gl.uniform1f(
    compiled.uGrainAmount,
    state.grain.enabled ? state.grain.opacity : 0,
  );
  gl.uniform1f(compiled.uGrainScale, state.grain.scale);

  gl.drawArrays(gl.TRIANGLES, 0, 6);
  gl.finish();

  const release = () => {
    gl.deleteProgram(compiled.program);
    gl.deleteShader(compiled.vertShader);
    gl.deleteShader(compiled.fragShader);
    gl.deleteBuffer(buffer);
    const loseExt = gl.getExtension("WEBGL_lose_context");
    loseExt?.loseContext();
  };

  return { canvas, release };
}
