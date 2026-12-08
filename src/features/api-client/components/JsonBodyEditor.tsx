/**
 * @file Zero-dependency lightweight JSON Body Editor with synchronized line numbers,
 * JSON + {{var}} syntax highlighting, IDE-like Tab/Shift+Tab/auto-close/smart-Enter,
 * native Undo/Redo preservation, {{var}}-aware line/column diagnostics, smart paste
 * auto-beautify, and escaped-JSON one-click restoration.
 *
 * 零重型依赖轻量 JSON 编辑器：同步行号、JSON + {{var}} 语法高亮、智能缩进与括号补全、
 * 原生撤销重做栈保留、行列级校验、粘贴自动美化及转义 JSON 一键还原。
 */
import {
  forwardRef,
  useImperativeHandle,
  useMemo,
  useRef,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import { AlertTriangle, CheckCircle2, Wand2 } from "lucide-react";
import { useApiClientTranslation } from "../i18n";
import { formatBytes } from "../utils/formatters";
import {
  applyAutoPairKey,
  applySmartEnter,
  applyTabIndent,
  detectEscapedJson,
  getAutoBeautifiedPaste,
  getUtf8ByteLength,
  tokenizeJsonForHighlight,
  validateJsonWithVariables,
  type EditorTextEdit,
} from "../utils/jsonEditorUtils";
import type { VariableScope } from "../utils/variables";

export interface JsonBodyEditorHandle {
  /** Replace the full document value while preserving browser Undo/Redo stack when supported. */
  replaceAllUndoable: (nextValue: string) => void;
  focus: () => void;
}

export interface JsonBodyEditorProps {
  value: string;
  scope: VariableScope;
  placeholder?: string;
  onChange: (nextValue: string) => void;
  onBeautifyShortcut: () => void;
  onAutoBeautifiedPaste?: () => void;
  onUnescapedJson?: () => void;
}

/**
 * Mutate a textarea range using `document.execCommand("insertText")` so edits enter the
 * browser's native Undo/Redo stack (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y).
 * Falls back cleanly to controlled state update when execCommand is unavailable.
 */
function applyUndoableRangeEdit(
  textarea: HTMLTextAreaElement,
  rangeStart: number,
  rangeEnd: number,
  replacement: string,
  nextSelStart: number,
  nextSelEnd: number,
  fallbackFullText: string,
  onChange: (nextValue: string) => void,
): void {
  textarea.focus();
  textarea.setSelectionRange(rangeStart, rangeEnd);

  let usedExecCommand = false;
  if (
    typeof document !== "undefined" &&
    typeof document.execCommand === "function"
  ) {
    try {
      usedExecCommand = document.execCommand("insertText", false, replacement);
    } catch {
      usedExecCommand = false;
    }
  }

  if (!usedExecCommand) {
    onChange(fallbackFullText);
  }

  window.requestAnimationFrame(() => {
    if (textarea.isConnected) {
      textarea.setSelectionRange(nextSelStart, nextSelEnd);
    }
  });
}

function lineColumnToOffset(
  text: string,
  line: number,
  column: number,
): number {
  const lines = text.split("\n");
  const targetLine = Math.max(1, Math.min(line, lines.length));
  let offset = 0;
  for (let i = 0; i < targetLine - 1; i += 1) {
    offset += (lines[i]?.length ?? 0) + 1;
  }
  const colOffset = Math.max(
    0,
    Math.min(column - 1, lines[targetLine - 1]?.length ?? 0),
  );
  return offset + colOffset;
}

const JsonBodyEditor = forwardRef<JsonBodyEditorHandle, JsonBodyEditorProps>(
  function JsonBodyEditor(
    {
      value,
      scope,
      placeholder,
      onChange,
      onBeautifyShortcut,
      onAutoBeautifiedPaste,
      onUnescapedJson,
    },
    ref,
  ) {
    const { t } = useApiClientTranslation();
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const highlightRef = useRef<HTMLPreElement>(null);
    const gutterRef = useRef<HTMLDivElement>(null);

    const diagnostic = useMemo(() => validateJsonWithVariables(value), [value]);
    const escapedJson = useMemo(() => detectEscapedJson(value), [value]);
    const tokens = useMemo(
      () => tokenizeJsonForHighlight(value, scope),
      [value, scope],
    );
    const lineCount = useMemo(
      () => (value ? value.split("\n").length : 1),
      [value],
    );
    const byteSize = useMemo(() => getUtf8ByteLength(value), [value]);

    const replaceAllUndoable = (nextValue: string) => {
      const ta = textareaRef.current;
      if (!ta) {
        onChange(nextValue);
        return;
      }
      applyUndoableRangeEdit(
        ta,
        0,
        ta.value.length,
        nextValue,
        nextValue.length,
        nextValue.length,
        nextValue,
        onChange,
      );
    };

    useImperativeHandle(ref, () => ({
      replaceAllUndoable,
      focus: () => textareaRef.current?.focus(),
    }));

    const syncScroll = () => {
      const ta = textareaRef.current;
      if (!ta) return;
      if (highlightRef.current) {
        highlightRef.current.scrollTop = ta.scrollTop;
        highlightRef.current.scrollLeft = ta.scrollLeft;
      }
      if (gutterRef.current) {
        gutterRef.current.scrollTop = ta.scrollTop;
      }
    };

    const commitEdit = (
      ta: HTMLTextAreaElement,
      edit: EditorTextEdit,
      rangeStart?: number,
      rangeEnd?: number,
      replacement?: string,
    ) => {
      if (
        rangeStart !== undefined &&
        rangeEnd !== undefined &&
        replacement !== undefined
      ) {
        applyUndoableRangeEdit(
          ta,
          rangeStart,
          rangeEnd,
          replacement,
          edit.selectionStart,
          edit.selectionEnd,
          edit.text,
          onChange,
        );
      } else {
        applyUndoableRangeEdit(
          ta,
          0,
          ta.value.length,
          edit.text,
          edit.selectionStart,
          edit.selectionEnd,
          edit.text,
          onChange,
        );
      }
    };

    const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
      const ta = e.currentTarget;

      // Shift + Alt + F -> Format / Beautify JSON
      if (e.shiftKey && e.altKey && (e.key === "F" || e.key === "f")) {
        e.preventDefault();
        onBeautifyShortcut();
        return;
      }

      // Let browser native shortcuts (Ctrl/Cmd + Z/Y/C/V/X/A/Enter) run unimpeded
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      const selStart = ta.selectionStart;
      const selEnd = ta.selectionEnd;

      // Tab / Shift+Tab indentation without losing focus
      if (e.key === "Tab") {
        e.preventDefault();
        if (!e.shiftKey && selStart === selEnd) {
          const edit = applyTabIndent(ta.value, selStart, selEnd, false);
          commitEdit(ta, edit, selStart, selEnd, "  ");
        } else {
          const edit = applyTabIndent(ta.value, selStart, selEnd, e.shiftKey);
          commitEdit(ta, edit);
        }
        return;
      }

      // Smart Enter (expand {|} / [|] or inherit previous indentation)
      if (e.key === "Enter") {
        e.preventDefault();
        const edit = applySmartEnter(ta.value, selStart, selEnd);
        const inserted = edit.text.slice(
          selStart,
          edit.text.length - (ta.value.length - selEnd),
        );
        commitEdit(ta, edit, selStart, selEnd, inserted);
        return;
      }

      // Auto-close {, [, ", skip over closing delimiter, or delete empty pair on Backspace
      if (
        e.key === "{" ||
        e.key === "[" ||
        e.key === '"' ||
        e.key === "}" ||
        e.key === "]" ||
        e.key === "Backspace"
      ) {
        const edit = applyAutoPairKey(ta.value, selStart, selEnd, e.key);
        if (edit) {
          e.preventDefault();
          if (edit.text === ta.value) {
            // Skip-over only moves caret
            ta.setSelectionRange(edit.selectionStart, edit.selectionEnd);
          } else if (e.key === "Backspace") {
            commitEdit(ta, edit, selStart - 1, selStart + 1, "");
          } else {
            const inserted = edit.text.slice(
              selStart,
              edit.text.length - (ta.value.length - selEnd),
            );
            commitEdit(ta, edit, selStart, selEnd, inserted);
          }
        }
      }
    };

    const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
      const ta = e.currentTarget;
      const pasted = e.clipboardData.getData("text");
      if (!pasted) return;

      // Auto-beautify when pasting compact single-line JSON into an empty editor
      // (or replacing the entire document when fully selected).
      const replacesAll =
        ta.selectionStart === 0 && ta.selectionEnd === ta.value.length;
      const effectiveCurrent = replacesAll ? "" : ta.value;
      const autoFormatted = getAutoBeautifiedPaste(effectiveCurrent, pasted);

      if (autoFormatted) {
        e.preventDefault();
        applyUndoableRangeEdit(
          ta,
          ta.selectionStart,
          ta.selectionEnd,
          autoFormatted,
          autoFormatted.length,
          autoFormatted.length,
          autoFormatted,
          onChange,
        );
        onAutoBeautifiedPaste?.();
      }
      // Otherwise let native partial/normal paste preserve selection, caret & undo stack
    };

    const handleJumpToError = () => {
      const ta = textareaRef.current;
      if (!ta || !diagnostic.line) return;
      const offset = lineColumnToOffset(
        value,
        diagnostic.line,
        diagnostic.column ?? 1,
      );
      ta.focus();
      ta.setSelectionRange(offset, offset);
      // Scroll error line into view smoothly
      const targetTop = Math.max(0, (diagnostic.line - 3) * 20);
      ta.scrollTop = targetTop;
      syncScroll();
    };

    const handleUnescapeJson = () => {
      if (!escapedJson.isEscapedJson || !escapedJson.unescapedFormatted) return;
      replaceAllUndoable(escapedJson.unescapedFormatted);
      onUnescapedJson?.();
    };

    const errorDetailText = !diagnostic.valid
      ? diagnostic.line
        ? t("jsonEditorErrorAt", {
            line: diagnostic.line,
            col: diagnostic.column ?? 1,
            error: diagnostic.error ?? t("bodyJsonInvalid"),
          })
        : `${t("bodyJsonInvalid")}: ${diagnostic.error ?? ""}`
      : "";

    return (
      <div
        className={`ac-json-editor${!diagnostic.valid ? " is-invalid" : ""}`}
      >
        <div className="ac-json-editor-main">
          {/* Synchronized Line Number Gutter */}
          <div ref={gutterRef} className="ac-json-gutter" aria-hidden="true">
            {Array.from({ length: lineCount }, (_, index) => {
              const lineNum = index + 1;
              const isErrLine =
                !diagnostic.valid && diagnostic.line === lineNum;
              return (
                <div
                  key={lineNum}
                  className={`ac-json-gutter-line${isErrLine ? " is-error" : ""}`}
                >
                  {lineNum}
                </div>
              );
            })}
          </div>

          {/* Synchronized Highlight Backdrop + Transparent Input Layer */}
          <div className="ac-json-stage">
            <pre
              ref={highlightRef}
              className="ac-json-highlight"
              aria-hidden="true"
            >
              {value ? (
                <>
                  {tokens.map((tok, idx) =>
                    tok.kind === "plain" ? (
                      <span key={idx}>{tok.text}</span>
                    ) : (
                      <span key={idx} className={`ac-jh-${tok.kind}`}>
                        {tok.text}
                      </span>
                    ),
                  )}
                  {value.endsWith("\n") ? " " : ""}
                </>
              ) : (
                <span className="ac-json-placeholder">{placeholder}</span>
              )}
            </pre>

            <textarea
              ref={textareaRef}
              className="ac-json-textarea"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onScroll={syncScroll}
              onKeyDown={handleKeyDown}
              onPaste={handlePaste}
              spellCheck={false}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              aria-label="JSON Body Editor"
            />
          </div>
        </div>

        {/* Compact Status Footer (<= 28px) */}
        <div className="ac-json-statusbar">
          <div className="ac-json-status-left">
            {diagnostic.valid ? (
              <span className="ac-json-status is-valid">
                <CheckCircle2 size={12} aria-hidden="true" />
                <span>
                  {value.trim() ? t("bodyJsonValid") : t("jsonEditorReady")}
                </span>
              </span>
            ) : (
              <button
                type="button"
                className="ac-json-error-btn"
                onClick={handleJumpToError}
                title={errorDetailText}
              >
                <AlertTriangle size={12} aria-hidden="true" />
                <span>{errorDetailText}</span>
              </button>
            )}

            {escapedJson.isEscapedJson && (
              <button
                type="button"
                className="ac-json-unescape-btn"
                onClick={handleUnescapeJson}
                title={t("jsonEditorUnescapeHint")}
              >
                <Wand2 size={11} aria-hidden="true" />
                <span>{t("jsonEditorUnescapeBtn")}</span>
              </button>
            )}
          </div>

          <div className="ac-json-status-right">
            {diagnostic.variableCount > 0 && (
              <span
                className="ac-json-var-badge"
                title={t("jsonEditorVarCount", {
                  count: diagnostic.variableCount,
                })}
              >
                {`{{var}} ×${diagnostic.variableCount}`}
              </span>
            )}
            <span className="ac-json-metrics">
              {t("jsonEditorMetrics", {
                lines: lineCount,
                size: formatBytes(byteSize),
              })}
            </span>
          </div>
        </div>
      </div>
    );
  },
);

export default JsonBodyEditor;
