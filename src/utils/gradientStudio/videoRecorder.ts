/**
 * @file Zero-dependency native WebM video recorder for WebGL Aurora & Liquid modes
 * using browser-native `canvas.captureStream(30)` + `MediaRecorder`.
 * Never imports FFmpeg.wasm or third-party encoding libraries.
 *
 * 零依赖原生 WebM 视频录制引擎：基于浏览器原生 `canvas.captureStream(30)` 与 `MediaRecorder` 录制 5s / 10s 动态视频并自动触发下载。
 */
import type {
  GradientMode,
  VideoDurationSeconds,
} from "../../types/gradientStudio.ts";

export function getPreferredWebMMimeType(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  const candidates = [
    "video/webm;codecs=vp9",
    "video/webm;codecs=vp8",
    "video/webm",
  ];
  for (const mime of candidates) {
    if (
      typeof MediaRecorder.isTypeSupported === "function" &&
      MediaRecorder.isTypeSupported(mime)
    ) {
      return mime;
    }
  }
  return null;
}

export function isWebMRecordingSupported(): boolean {
  if (
    typeof window === "undefined" ||
    typeof MediaRecorder === "undefined" ||
    typeof HTMLCanvasElement === "undefined"
  ) {
    return false;
  }
  const hasCapture =
    typeof HTMLCanvasElement.prototype.captureStream === "function";
  return hasCapture && getPreferredWebMMimeType() !== null;
}

export interface VideoRecordingHandle {
  promise: Promise<Blob>;
  cancel: () => void;
}

/**
 * Record an active WebGL <canvas> into a WebM video Blob for `durationSeconds` (5s or 10s) at 30fps.
 */
export function recordCanvasToWebM(
  canvas: HTMLCanvasElement,
  durationSeconds: VideoDurationSeconds = 5,
  onProgress?: (elapsedSeconds: number, totalSeconds: number) => void,
): VideoRecordingHandle {
  const mimeType = getPreferredWebMMimeType();
  if (!mimeType || typeof canvas.captureStream !== "function") {
    return {
      promise: Promise.reject(
        new Error("MediaRecorder or canvas.captureStream is not supported."),
      ),
      cancel: () => {},
    };
  }

  let cancelled = false;
  let recorder: MediaRecorder | null = null;
  let stream: MediaStream | null = null;
  let progressTimer: number | null = null;
  let stopTimer: number | null = null;

  const cleanup = () => {
    if (progressTimer !== null) {
      window.clearInterval(progressTimer);
      progressTimer = null;
    }
    if (stopTimer !== null) {
      window.clearTimeout(stopTimer);
      stopTimer = null;
    }
    if (stream) {
      for (const track of stream.getTracks()) {
        track.stop();
      }
      stream = null;
    }
  };

  const promise = new Promise<Blob>((resolve, reject) => {
    try {
      stream = canvas.captureStream(30);
      recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 6_000_000,
      });

      const chunks: BlobPart[] = [];
      const startedAt = Date.now();

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };

      recorder.onerror = () => {
        cleanup();
        reject(new Error("WebM recording failed."));
      };

      recorder.onstop = () => {
        cleanup();
        if (cancelled) {
          reject(new Error("RECORDING_CANCELLED"));
          return;
        }
        const blob = new Blob(chunks, { type: mimeType });
        resolve(blob);
      };

      onProgress?.(0, durationSeconds);
      recorder.start(250);

      progressTimer = window.setInterval(() => {
        const elapsed = Math.min(
          durationSeconds,
          Math.floor((Date.now() - startedAt) / 1000),
        );
        onProgress?.(elapsed, durationSeconds);
      }, 250);

      stopTimer = window.setTimeout(() => {
        onProgress?.(durationSeconds, durationSeconds);
        if (recorder && recorder.state !== "inactive") {
          recorder.stop();
        }
      }, durationSeconds * 1000);
    } catch (err) {
      cleanup();
      reject(
        err instanceof Error ? err : new Error("Failed to start recording."),
      );
    }
  });

  const cancel = () => {
    cancelled = true;
    if (recorder && recorder.state !== "inactive") {
      recorder.stop();
    } else {
      cleanup();
    }
  };

  return { promise, cancel };
}

export function getVideoFileName(
  mode: GradientMode,
  durationSeconds: VideoDurationSeconds,
): string {
  return `gradient-${mode}-${durationSeconds}s.webm`;
}

export function downloadVideoBlob(
  blob: Blob,
  mode: GradientMode,
  durationSeconds: VideoDurationSeconds,
): string {
  const fileName = getVideoFileName(mode, durationSeconds);
  const url = URL.createObjectURL(blob);
  try {
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = fileName;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  } finally {
    URL.revokeObjectURL(url);
  }
  return fileName;
}
