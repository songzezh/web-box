/**
 * @file Fixed-height Zero Layout Shift Quick Export panel sitting directly beneath
 * the preview canvas in Gradient Studio:
 * - Fixed 36px header with CSS / Tailwind / React / GLSL / HTML tabs, Copy Code,
 *   Download HTML (when HTML tab active), Include Scene in PNG checkbox (in real-world
 *   scenes), Download PNG, and native WebM Video recording (in Aurora/Liquid modes).
 * - Fixed-height code box (162px desktop, 130px mobile) with overflow: auto and
 *   scrollbar-gutter: stable, resetting scrollTop/scrollLeft on format switch.
 *
 * 渐变实验室定高零抖动快捷导出区：支持 CSS / Tailwind / React / GLSL / HTML 五格式切换与复制、单文件 HTML 下载、含实景 PNG 导出与原生 WebM 动态视频录制。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, FileCode, Square, Video } from "lucide-react";
import type {
  GradientExportFormat,
  GradientStudioState,
  PreviewScene,
  VideoDurationSeconds,
} from "../../../types/gradientStudio.ts";
import {
  GRADIENT_EXPORT_FORMATS,
  generateGradientCode,
} from "../../../utils/gradientStudio/codeGenerator.ts";
import { isShaderMode } from "../../../utils/gradientStudio/engine.ts";
import { isWebMRecordingSupported } from "../../../utils/gradientStudio/videoRecorder.ts";
import { useGradientStudioTranslation } from "../i18n.ts";

export interface GradientQuickExportProps {
  state: GradientStudioState;
  scene: PreviewScene;
  includeSceneInPng: boolean;
  videoDuration: VideoDurationSeconds;
  recordingProgress: { elapsed: number; total: number } | null;
  getCurrentTime: () => number;
  onToggleIncludeSceneInPng: (checked: boolean) => void;
  onChangeVideoDuration: (duration: VideoDurationSeconds) => void;
  onCopyCode: (code: string, formatLabel: string) => void;
  onDownloadHtml: (html: string) => void;
  onDownloadWallpaper: () => void;
  onStartVideoRecording: () => void;
  onCancelVideoRecording: () => void;
}

export default function GradientQuickExport({
  state,
  scene,
  includeSceneInPng,
  videoDuration,
  recordingProgress,
  getCurrentTime,
  onToggleIncludeSceneInPng,
  onChangeVideoDuration,
  onCopyCode,
  onDownloadHtml,
  onDownloadWallpaper,
  onStartVideoRecording,
  onCancelVideoRecording,
}: GradientQuickExportProps) {
  const { label } = useGradientStudioTranslation();
  const [format, setFormat] = useState<GradientExportFormat>("css");
  const [copied, setCopied] = useState(false);
  const preRef = useRef<HTMLPreElement>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  // Reset scroll offsets whenever format switches to guarantee 0px shift
  useEffect(() => {
    if (preRef.current) {
      preRef.current.scrollTop = 0;
      preRef.current.scrollLeft = 0;
    }
  }, [format]);

  const code = useMemo(
    () => generateGradientCode(state, format),
    [state, format],
  );

  const handleCopy = () => {
    const liveCode =
      format === "react" || format === "html"
        ? generateGradientCode(state, format, { time: getCurrentTime() })
        : code;
    const fmtLabel =
      GRADIENT_EXPORT_FORMATS.find((f) => f.id === format)?.label ??
      format.toUpperCase();
    onCopyCode(liveCode, fmtLabel);
    setCopied(true);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setCopied(false);
      timerRef.current = null;
    }, 1500);
  };

  const isShader = isShaderMode(state.mode);
  const isRealWorldScene =
    state.mode !== "text" &&
    (scene === "hero" ||
      scene === "glass" ||
      scene === "droplet" ||
      scene === "pass" ||
      scene === "app" ||
      scene === "poster");
  const webmSupported = isWebMRecordingSupported();

  return (
    <section
      className="gs-quick-export"
      aria-label={label("exportSectionLabel")}
    >
      <div className="gs-qe-header">
        <div
          className="gs-qe-tabs"
          role="tablist"
          aria-label={label("exportSectionLabel")}
        >
          {GRADIENT_EXPORT_FORMATS.map((fmt) => (
            <button
              key={fmt.id}
              type="button"
              role="tab"
              aria-selected={format === fmt.id}
              data-gs-export-format={fmt.id}
              className={`gs-qe-tab${format === fmt.id ? " is-active" : ""}`}
              onClick={() => setFormat(fmt.id)}
            >
              {fmt.label}
            </button>
          ))}
        </div>

        <div className="gs-qe-actions">
          {isRealWorldScene && (
            <label className="gs-include-scene-label">
              <input
                type="checkbox"
                checked={includeSceneInPng}
                onChange={(e) => onToggleIncludeSceneInPng(e.target.checked)}
              />
              <span>{label("includeSceneInPng")}</span>
            </label>
          )}

          {isShader &&
            (recordingProgress ? (
              <button
                type="button"
                className="gs-qe-btn gs-qe-btn-danger"
                onClick={onCancelVideoRecording}
              >
                <Square size={12} aria-hidden="true" />
                <span>
                  {label("recordingProgress", {
                    elapsed: recordingProgress.elapsed,
                    total: recordingProgress.total,
                  })}{" "}
                  · {label("cancelRecording")}
                </span>
              </button>
            ) : (
              <div className="gs-video-group">
                <select
                  className="gs-video-dur-select gs-mono"
                  value={videoDuration}
                  onChange={(e) =>
                    onChangeVideoDuration(
                      Number(e.target.value) as VideoDurationSeconds,
                    )
                  }
                  disabled={!webmSupported}
                  aria-label="Video duration"
                >
                  <option value={5}>5s</option>
                  <option value={10}>10s</option>
                </select>
                <button
                  type="button"
                  className="gs-qe-btn"
                  disabled={!webmSupported}
                  title={
                    webmSupported
                      ? label("exportVideo")
                      : label("videoUnsupported")
                  }
                  onClick={onStartVideoRecording}
                >
                  <Video size={13} aria-hidden="true" />
                  <span className="gs-hide-sm">{label("exportVideo")}</span>
                </button>
              </div>
            ))}

          {format === "html" && (
            <button
              type="button"
              className="gs-qe-btn"
              onClick={() =>
                onDownloadHtml(
                  generateGradientCode(state, "html", {
                    time: getCurrentTime(),
                  }),
                )
              }
            >
              <FileCode size={13} aria-hidden="true" />
              <span className="gs-hide-sm">{label("downloadHtml")}</span>
            </button>
          )}

          <button type="button" className="gs-qe-btn" onClick={handleCopy}>
            {copied ? (
              <Check size={13} aria-hidden="true" />
            ) : (
              <Copy size={13} aria-hidden="true" />
            )}
            <span>{label("copyCode")}</span>
          </button>

          <button
            type="button"
            className="gs-qe-btn gs-qe-btn-primary"
            onClick={onDownloadWallpaper}
          >
            <Download size={13} aria-hidden="true" />
            <span>{label("downloadPng")}</span>
          </button>
        </div>
      </div>

      <pre ref={preRef} className="gs-qe-code gs-mono">
        <code>{code}</code>
      </pre>
    </section>
  );
}
