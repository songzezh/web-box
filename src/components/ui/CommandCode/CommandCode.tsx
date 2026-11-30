/**
 * @file Reusable command display with lazy highlighting and exact Clipboard API copying.
 *
 * 支持按需高亮和 Clipboard API 原文复制的共享命令展示。
 */
import { useEffect, useId, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy } from "lucide-react";
import "./CommandCode.css";
import { copyCommand } from "./clipboard";
import { lazy, Suspense } from "react";
import type { CommandLanguage } from "./command-highlight";

/*
 * Load highlighting on demand; preserve raw command text during Suspense or module-load
 * failure.
 *
 * 按需加载高亮组件；模块加载失败或 Suspense 等待时均保留原始命令文本。
 */
/*
 * A failed lazy import resolves to a plain-text renderer so copy/display remain usable.
 * 延迟导入失败时解析为纯文本渲染器，使复制与展示仍可使用。
 */
const HighlightedCommand = lazy(() =>
  import("./HighlightedCommand").catch(() => ({
    default: ({ code }: { code: string; language: CommandLanguage }) => code,
  })),
);

/** Shared command display options / 通用命令展示配置。 */
export interface CommandCodeProps {
  /** Exact source for display and copy / 展示和复制的原文。 */
  code: string;
  /** Grammar; unknown languages render plain text / 语法，未知语言回退纯文本。 */
  language?: string;
  /** Show the copy action / 显示复制操作。 */
  copyable?: boolean;
  /** Lazy syntax highlighting / 按需语法高亮。 */
  highlight?: boolean;
  /** Wrap long lines / 自动换行。 */
  wrap?: boolean;
  /** Content density / 内容密度。 */
  size?: "sm" | "md" | "lg";
  /** Additional container class / 容器附加样式类。 */
  className?: string;
  /** Called after a successful write / 写入成功后调用。 */
  onCopy?: (code: string) => void;
}

/**
 * Terminal UI design reference:
 * From Uiverse.io by Yaya12085
 * https://uiverse.io/Yaya12085
 */
/** Display only; never execute commands / 仅展示，绝不执行命令。 */
export default function CommandCode({
  code,
  language = "bash",
  copyable = true,
  highlight = true,
  wrap = false,
  size = "md",
  className = "",
  onCopy,
}: CommandCodeProps) {
  const { t } = useTranslation("common");
  const errorId = useId();
  const grammar: CommandLanguage | null = [
    "bash",
    "shell",
    "powershell",
    "json",
  ].includes(language)
    ? (language as CommandLanguage)
    : null;
  const [feedback, setFeedback] = useState<"copied" | "failed" | null>(null);
  /*
   * Refs hold timer/mount/copy-lock state without rendering; do not write feedback after
   * unmount.
   *
   * Ref 保存计时器、挂载状态和复制互斥标记，不参与渲染；卸载后不再写入反馈 State。
   */
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const mounted = useRef(false);
  const copying = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimeout(timer.current);
    };
  }, []);
  /*
   * Ignore overlapping copy attempts; finally releases the lock and unmount cleanup clears
   * timers.
   *
   * 忽略尚未完成时的重复复制；finally 始终释放标记，卸载时清除待执行计时器。
   */
  const copy = async () => {
    if (copying.current) return;
    copying.current = true;
    clearTimeout(timer.current);
    setFeedback(null);
    let succeeded = false;
    try {
      await copyCommand(code, navigator.clipboard);
      if (!mounted.current) return;
      succeeded = true;
      setFeedback("copied");
      timer.current = setTimeout(() => setFeedback(null), 2000);
    } catch {
      if (mounted.current) setFeedback("failed");
    } finally {
      copying.current = false;
    }
    if (succeeded) onCopy?.(code);
  };
  const label = t(
    feedback === "copied"
      ? "commandCode.copied"
      : feedback === "failed"
        ? "commandCode.failed"
        : "commandCode.copy",
  );
  return (
    <div
      className={`command-code command-code--${size}${wrap ? " command-code--wrap" : ""}${copyable ? " command-code--copyable" : ""} ${className}`}
    >
      <div className="command-code__content">
        <pre tabIndex={0} aria-label={t("commandCode.command")}>
          <code>
            {highlight && grammar ? (
              <Suspense fallback={code}>
                <HighlightedCommand code={code} language={grammar} />
              </Suspense>
            ) : (
              code
            )}
          </code>
        </pre>
      </div>
      {copyable && (
        <button
          className="command-copy"
          data-copied={feedback === "copied" || undefined}
          type="button"
          onClick={copy}
          aria-label={label}
          title={label}
          aria-describedby={feedback === "failed" ? errorId : undefined}
        >
          {feedback === "copied" ? (
            <Check size={16} aria-hidden="true" />
          ) : (
            <Copy size={16} aria-hidden="true" />
          )}
        </button>
      )}
      <span className="sr-only" role="status">
        {feedback === "copied" ? t("commandCode.copied") : ""}
      </span>
      {feedback === "failed" && (
        <p id={errorId} className="command-code__error" role="alert">
          {t("commandCode.failed")}
        </p>
      )}
    </div>
  );
}
