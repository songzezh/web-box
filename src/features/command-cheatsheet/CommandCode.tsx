/**
 * @file Reusable command display with lazy highlighting and exact Clipboard API copying.
 *
 * 支持按需高亮和 Clipboard API 原文复制的共享命令展示。
 */
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Check, Copy } from "lucide-react";
import { copyCommand } from "./filter";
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

/**
 * Terminal-display props; command is copied verbatim and actions provides optional controls.
 *
 * 终端代码展示 Props；command 是复制原文，actions 为可选附加操作。
 */
interface CommandCodeProps {
  /**
   * Raw command text to display/copy unchanged.
   *
   * 需要展示并原样复制的命令文本。
   */
  command: string;
  /**
   * Optional action area; omission leaves just the copy button.
   *
   * 可选附加操作区域；省略时只显示复制按钮。
   */
  actions?: ReactNode;
  /**
   * Defaults to false; enable a language-specific prompt, except for JSON.
   *
   * 默认 false；开启后显示语言对应提示符，JSON 始终不显示。
   */
  prompt?: boolean;
  /**
   * Defaults to false; asynchronously highlight when enabled, retaining raw text on failure.
   *
   * 默认 false；开启后异步加载高亮，失败保留原文。
   */
  highlight?: boolean;
  /**
   * Defaults to bash; also accepts shell, powershell and json.
   *
   * 默认 bash；也支持 shell、powershell 和 json。
   */
  language?: CommandLanguage;
  /**
   * Defaults to default; compact serves lists and expanded serves details.
   *
   * 默认 default；compact 用于列表，expanded 用于详情。
   */
  variant?: "compact" | "default" | "expanded";
}

/**
 * Terminal UI design reference:
 * From Uiverse.io by Yaya12085
 * https://uiverse.io/Yaya12085
 */
/**
 * Shared display/copy feedback. prompt/highlight default to false, language to bash,
 * variant to default. Copy only command; clear success after two seconds, retain failure
 * until the next attempt, and never execute commands.
 *
 * 共享命令展示与复制反馈组件；prompt 与 highlight 默认 false，language 默认 bash，variant 默认 default。
 * 复制只写 command，成功提示两秒后清除，失败提示保留到再次复制；不执行任何命令。
 */
export default function CommandCode({
  command,
  actions,
  prompt = false,
  highlight = false,
  language = "bash",
  variant = "default",
}: CommandCodeProps) {
  const { t } = useTranslation("tools");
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
    try {
      await copyCommand(command, navigator.clipboard);
      if (!mounted.current) return;
      setFeedback("copied");
      timer.current = setTimeout(() => setFeedback(null), 2000);
    } catch {
      if (mounted.current) setFeedback("failed");
    } finally {
      copying.current = false;
    }
  };
  const label = t(
    feedback === "copied" ? "cheatsheet.copied" : "cheatsheet.copyCommand",
  );
  return (
    <>
      <div className={`command-code command-code--${variant}`}>
        <div className="command-terminal-header">
          <div className="terminal-dots" aria-hidden="true">
            <span className="terminal-dot terminal-dot-red" />
            <span className="terminal-dot terminal-dot-yellow" />
            <span className="terminal-dot terminal-dot-green" />
          </div>
          <span className="terminal-shell">{language}</span>
          <div className="command-actions">
            <button
              className="command-copy"
              data-copied={feedback === "copied" || undefined}
              type="button"
              onClick={copy}
              aria-label={`${label}: ${command}`}
              title={label}
            >
              {feedback === "copied" ? (
                <Check size={16} aria-hidden="true" />
              ) : (
                <Copy size={16} aria-hidden="true" />
              )}
            </button>
            {actions}
          </div>
        </div>
        <pre tabIndex={0} aria-label={t("cheatsheet.command")}>
          {prompt && language !== "json" && (
            <span className="terminal-prompt" aria-hidden="true">
              {language === "powershell" ? "PS> " : "$ "}
            </span>
          )}
          <code>
            {highlight ? (
              <Suspense fallback={command}>
                <HighlightedCommand code={command} language={language} />
              </Suspense>
            ) : (
              command
            )}
          </code>
        </pre>
      </div>
      <span className="sr-only" role="status">
        {feedback === "copied" ? t("cheatsheet.copied") : ""}
      </span>
      {feedback === "failed" && (
        <p className="command-warning" role="alert">
          {t("cheatsheet.failed")}
        </p>
      )}
    </>
  );
}
