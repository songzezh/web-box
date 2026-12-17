/**
 * @file Left-sidebar "Code & Export" tab content for Gradient Studio.
 * Contains Image/Video delivery (HD/4K toggle, Include scene in PNG, PNG download/copy,
 * native WebM recording), prominent Copy for AI CTA, and fixed-height zero-shift code
 * preview (CSS / Tailwind / React / GLSL / HTML) with scroll reset on format switch.
 *
 * 渐变实验室左边栏「代码与下载」面板：包含高清 PNG/图片复制/WebM 视频交付、Copy for AI 按钮与固定高度零抖动多格式代码预览区。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  Download,
  FileCode,
  Image as ImageIcon,
  Square,
  Video,
  WandSparkles,
} from "lucide-react";
import type {
  GradientExportFormat,
  GradientStudioState,
  PreviewScene,
  VideoDurationSeconds,
  WallpaperAspect,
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
  format: GradientExportFormat;
  wallpaperAspect: WallpaperAspect;
  includeSceneInPng: boolean;
  videoDuration: VideoDurationSeconds;
  recordingProgress: { elapsed: number; total: number } | null;
  getCurrentTime: () => number;
  onChangeFormat: (format: GradientExportFormat) => void;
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
}

export default function GradientQuickExport({
  state,
  scene,
  format,
  wallpaperAspect,
  includeSceneInPng,
  videoDuration,
  recordingProgress,
  getCurrentTime,
  onChangeFormat,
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
}: GradientQuickExportProps) {
  const { label } = useGradientStudioTranslation();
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
  const is4k = wallpaperAspect === "4k";

  return (
    <div
      className="gs-export-pane"
      aria-label={label("exportSectionLabel")}
    >
      {/* 1. Image & Video Delivery */}
      <section className="gs-section">
        <div className="gs-section-head">
          <h3 className="gs-section-title">{label("exportMediaHeading")}</h3>
          <div className="gs-quality-toggle" role="group" aria-label={label("exportResolutionLabel")}>
            <button
              type="button"
              className={`gs-quality-btn${!is4k ? " is-active" : ""}`}
              aria-pressed={!is4k}
              onClick={() => {
                if (is4k) onChangeWallpaperAspect("16:9");
              }}
            >
              HD
            </button>
            <button
              type="button"
              className={`gs-quality-btn${is4k ? " is-active" : ""}`}
              aria-pressed={is4k}
              onClick={() => onChangeWallpaperAspect("4k")}
            >
              4K
            </button>
          </div>
        </div>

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

        <div className="gs-export-btn-grid">
          <button
            type="button"
            className="gs-qe-btn gs-qe-btn-primary"
            onClick={onDownloadWallpaper}
          >
            <Download size={13} aria-hidden="true" />
            <span>{label("downloadPng")}</span>
          </button>
          <button
            type="button"
            className="gs-qe-btn"
            onClick={onCopyWallpaper}
          >
            <ImageIcon size={13} aria-hidden="true" />
            <span>{label("copyImage")}</span>
          </button>
        </div>

        {isShader &&
          (recordingProgress ? (
            <button
              type="button"
              className="gs-qe-btn gs-qe-btn-danger gs-full-width"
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
            <div className="gs-video-row">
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
                className="gs-qe-btn gs-flex-1"
                disabled={!webmSupported}
                title={
                  webmSupported
                    ? label("exportVideo")
                    : label("videoUnsupported")
                }
                onClick={onStartVideoRecording}
              >
                <Video size={13} aria-hidden="true" />
                <span>{label("exportVideo")}</span>
              </button>
            </div>
          ))}
      </section>

      {/* 2. Prominent Copy for AI CTA */}
      <section className="gs-section">
        <button
          type="button"
          className="gs-ai-cta-btn"
          onClick={onCopyForAi}
        >
          <WandSparkles size={14} aria-hidden="true" />
          <span>{label("copyForAi")}</span>
        </button>
      </section>

      {/* 3. Multi-Format Fixed-Height Code Preview */}
      <section className="gs-section gs-code-section">
        <div className="gs-section-head">
          <h3 className="gs-section-title">{label("exportCodeHeading")}</h3>
          <div className="gs-head-actions">
            {format === "html" && (
              <button
                type="button"
                className="gs-mini-btn"
                onClick={() =>
                  onDownloadHtml(
                    generateGradientCode(state, "html", {
                      time: getCurrentTime(),
                    }),
                  )
                }
                title={label("downloadHtml")}
              >
                <FileCode size={12} aria-hidden="true" />
                <span>.html</span>
              </button>
            )}
            <button
              type="button"
              className="gs-mini-btn"
              onClick={handleCopy}
            >
              {copied ? (
                <Check size={12} aria-hidden="true" />
              ) : (
                <Copy size={12} aria-hidden="true" />
              )}
              <span>{label("copyCode")}</span>
            </button>
          </div>
        </div>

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
              onClick={() => onChangeFormat(fmt.id)}
            >
              {fmt.label}
            </button>
          ))}
        </div>

        <pre ref={preRef} className="gs-qe-code gs-mono">
          <code>{code}</code>
        </pre>
      </section>
    </div>
  );
}
