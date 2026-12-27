/**
 * @file T-12 Markdown Preview workbench page (FEAT-T-12).
 *
 * Architecture & compliance:
 * - Pure local browser memory execution via `src/utils/markdownPreview/`.
 * - Zero persistence (no localStorage / sessionStorage / IndexedDB writes),
 *   zero external network requests, zero `dangerouslySetInnerHTML`, zero raw input logging.
 * - Strict DESIGN.md adherence: Content-First (no large visual page title), single-row
 *   compact toolbar, fixed font-weight segmented controls, desktop split-pane independent
 *   scrolling with `scrollbar-gutter: stable`, bidirectional proportional sync scroll with
 *   anti-loop lock, and Sticky Footer preservation.
 */
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  Bold,
  ChevronDown,
  Code,
  Columns2,
  Copy,
  Download,
  Eraser,
  Eye,
  FileCode2,
  FileText,
  Heading2,
  Italic,
  Link2,
  Link2Off,
  ListChecks,
  ListTree,
  Pencil,
  Quote,
  ShieldCheck,
  Sparkles,
  Strikethrough,
  Table2,
  Upload,
  X,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  MARKDOWN_PREVIEW_LIMITS,
  buildStandaloneHtml,
  previewMarkdown,
  type MarkdownErrorCode,
  type MarkdownPreviewOutcome,
} from "../../utils/markdownPreview/index.ts";
import {
  useMarkdownPreviewTranslation,
  warningCodeToKey,
} from "./i18n";
import { MARKDOWN_PREVIEW_SAMPLE } from "./sample";
import { MarkdownAstRenderer } from "./MarkdownAstRenderer";
import "./markdown-preview.css";

type ViewMode = "split" | "edit" | "preview";

type SyntaxAction =
  | "heading"
  | "bold"
  | "italic"
  | "strike"
  | "quote"
  | "inlineCode"
  | "codeBlock"
  | "link"
  | "table"
  | "taskList";

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function applySyntaxInsert(
  text: string,
  start: number,
  end: number,
  action: SyntaxAction,
): { nextText: string; nextStart: number; nextEnd: number } {
  const selected = text.slice(start, end);
  const before = text.slice(0, start);
  const after = text.slice(end);

  const wrap = (prefix: string, suffix: string, placeholder: string) => {
    const inner = selected || placeholder;
    const inserted = `${prefix}${inner}${suffix}`;
    const nextStart = start + prefix.length;
    return {
      nextText: before + inserted + after,
      nextStart,
      nextEnd: nextStart + inner.length,
    };
  };

  const prefixLine = (prefix: string, placeholder: string) => {
    const needsLeadingNewline = before.length > 0 && !before.endsWith("\n");
    const lead = needsLeadingNewline ? "\n" : "";
    const inner = selected || placeholder;
    const inserted = `${lead}${prefix}${inner}`;
    const nextStart = start + lead.length + prefix.length;
    return {
      nextText: before + inserted + after,
      nextStart,
      nextEnd: nextStart + inner.length,
    };
  };

  switch (action) {
    case "heading":
      return prefixLine("## ", "Heading");
    case "bold":
      return wrap("**", "**", "bold text");
    case "italic":
      return wrap("*", "*", "italic text");
    case "strike":
      return wrap("~~", "~~", "strikethrough");
    case "quote":
      return prefixLine("> ", "Blockquote");
    case "inlineCode":
      return wrap("`", "`", "code");
    case "codeBlock": {
      const lead = before.length > 0 && !before.endsWith("\n") ? "\n" : "";
      const inner = selected || "// code";
      const prefix = `${lead}\`\`\`ts\n`;
      const suffix = "\n```";
      const nextStart = start + prefix.length;
      return {
        nextText: before + prefix + inner + suffix + after,
        nextStart,
        nextEnd: nextStart + inner.length,
      };
    }
    case "link": {
      const label = selected || "link text";
      const inserted = `[${label}](https://example.com)`;
      const urlStart = start + label.length + 3;
      return {
        nextText: before + inserted + after,
        nextStart: urlStart,
        nextEnd: urlStart + "https://example.com".length,
      };
    }
    case "table": {
      const lead = before.length > 0 && !before.endsWith("\n") ? "\n\n" : "";
      const snippet = `${lead}| Column 1 | Column 2 | Column 3 |\n| :--- | :---: | ---: |\n| Value A | Value B | Value C |\n`;
      const cursor = start + snippet.length;
      return {
        nextText: before + snippet + after,
        nextStart: cursor,
        nextEnd: cursor,
      };
    }
    case "taskList":
      return prefixLine("- [ ] ", "Task item");
  }
}

export default function MarkdownPreviewPage() {
  const copy = useCatalogTranslation();
  const { t } = useMarkdownPreviewTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory state; starts clean empty (sample is user-triggered only).
  const [source, setSource] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [syncScroll, setSyncScroll] = useState(true);
  const [tocOpen, setTocOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [fileError, setFileError] = useState<{
    code: MarkdownErrorCode | "FILE_READ_FAILED";
    maxBytes?: number;
  } | null>(null);

  const editorRef = useRef<HTMLTextAreaElement | null>(null);
  const previewRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const exportMenuRef = useRef<HTMLDivElement | null>(null);

  // Bidirectional sync-scroll anti-loop lock
  const scrollLockRef = useRef<"editor" | "preview" | null>(null);
  const scrollRafRef = useRef<number | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );

  useEffect(() => {
    const revokes = pendingRevokesRef.current;
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
      }
      for (const [timerId, url] of revokes.entries()) {
        clearTimeout(timerId);
        URL.revokeObjectURL(url);
      }
      revokes.clear();
    };
  }, []);

  // Close export dropdown on outside click or Escape
  useEffect(() => {
    if (!exportMenuOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };
    const handleKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setExportMenuOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKey);
    };
  }, [exportMenuOpen]);

  const deferredSource = useDeferredValue(source);

  const outcome = useMemo<MarkdownPreviewOutcome>(
    () => previewMarkdown(deferredSource),
    [deferredSource],
  );

  const validResult = !fileError && outcome.ok ? outcome : null;
  const activeError = fileError ?? (!outcome.ok ? outcome.error : null);
  const toc = useMemo(() => validResult?.toc ?? [], [validResult]);
  const stats = validResult?.stats ?? {
    words: 0,
    characters: 0,
    lines: 0,
    bytes: 0,
    readingTimeMinutes: 0,
  };

  // --- Syntax shortcut insertion ---
  const handleSyntaxInsert = useCallback((action: SyntaxAction) => {
    const el = editorRef.current;
    if (!el) return;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? el.value.length;
    const { nextText, nextStart, nextEnd } = applySyntaxInsert(
      el.value,
      start,
      end,
      action,
    );
    setSource(nextText);
    setFileError(null);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(nextStart, nextEnd);
    });
  }, []);

  // --- Tab key inserts 2 spaces without losing focus ---
  const handleEditorKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key !== "Tab") return;
      e.preventDefault();
      const el = e.currentTarget;
      const start = el.selectionStart;
      const end = el.selectionEnd;
      const nextText = `${el.value.slice(0, start)}  ${el.value.slice(end)}`;
      setSource(nextText);
      setFileError(null);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + 2, start + 2);
      });
    },
    [],
  );

  // --- Bidirectional proportional sync scroll with anti-loop lock ---
  const syncScrollToTarget = useCallback(
    (origin: "editor" | "preview") => {
      if (!syncScroll || viewMode !== "split") return;
      if (scrollLockRef.current && scrollLockRef.current !== origin) return;

      const sourceEl =
        origin === "editor" ? editorRef.current : previewRef.current;
      const targetEl =
        origin === "editor" ? previewRef.current : editorRef.current;
      if (!sourceEl || !targetEl) return;

      const maxSourceScroll = sourceEl.scrollHeight - sourceEl.clientHeight;
      const maxTargetScroll = targetEl.scrollHeight - targetEl.clientHeight;
      if (maxSourceScroll <= 0 || maxTargetScroll <= 0) return;

      scrollLockRef.current = origin;
      const ratio = sourceEl.scrollTop / maxSourceScroll;
      targetEl.scrollTop = Math.round(ratio * maxTargetScroll);

      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
      }
      scrollRafRef.current = requestAnimationFrame(() => {
        scrollLockRef.current = null;
        scrollRafRef.current = null;
      });
    },
    [syncScroll, viewMode],
  );

  // --- TOC smooth scroll inside preview pane only ---
  const handleTocJump = useCallback((id: string) => {
    const container = previewRef.current;
    if (!container) return;
    const headings = container.querySelectorAll<HTMLElement>(
      "h1[id], h2[id], h3[id], h4[id]",
    );
    const target = Array.from(headings).find((el) => el.id === id);
    if (!target) return;

    const containerRect = container.getBoundingClientRect();
    const targetRect = target.getBoundingClientRect();
    const nextTop = container.scrollTop + (targetRect.top - containerRect.top) - 12;
    container.scrollTo({ top: Math.max(0, nextTop), behavior: "smooth" });
  }, []);

  // --- Local file import via FileReader (pure memory) ---
  const importLocalFile = useCallback(
    (file: File) => {
      setFileError(null);
      if (file.size > MARKDOWN_PREVIEW_LIMITS.maxInputBytes) {
        setFileError({
          code: "INPUT_TOO_LARGE",
          maxBytes: MARKDOWN_PREVIEW_LIMITS.maxInputBytes,
        });
        return;
      }
      if (typeof FileReader !== "function") {
        setFileError({ code: "FILE_READ_FAILED" });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") {
          setFileError({ code: "FILE_READ_FAILED" });
          return;
        }
        setSource(reader.result);
        setFileError(null);
        toast.info(
          t("toastFileImported", {
            filename: file.name,
            size: formatByteSize(file.size),
          }),
        );
      };
      reader.onerror = () => {
        setFileError({ code: "FILE_READ_FAILED" });
      };
      reader.readAsText(file, "utf-8");
    },
    [t],
  );

  const handleFileInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (file) importLocalFile(file);
    },
    [importLocalFile],
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) importLocalFile(file);
    },
    [importLocalFile],
  );

  // --- Clipboard & Download helpers ---
  const copyText = useCallback(
    async (text: string, successKey: "toastCopiedMd" | "toastCopiedHtml" | "toastCopiedCode") => {
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("Clipboard unavailable");
        }
        await navigator.clipboard.writeText(text);
        toast.success(t(successKey));
        return true;
      } catch {
        toast.error(t("toastCopyFailed"));
        return false;
      }
    },
    [t],
  );

  const downloadFile = useCallback(
    (content: string, filename: string, mimeType: string) => {
      try {
        if (
          typeof URL === "undefined" ||
          typeof URL.createObjectURL !== "function"
        ) {
          throw new Error("Blob URL unavailable");
        }
        const blob = new Blob([content], { type: mimeType });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        anchor.href = url;
        anchor.download = filename;
        anchor.style.display = "none";
        try {
          document.body.appendChild(anchor);
          anchor.click();
        } finally {
          anchor.remove();
          const timerId = setTimeout(() => {
            URL.revokeObjectURL(url);
            pendingRevokesRef.current.delete(timerId);
          }, 0);
          pendingRevokesRef.current.set(timerId, url);
        }
        toast.success(t("toastDownloaded", { filename }));
      } catch {
        toast.error(t("toastDownloadFailed"));
      }
    },
    [t],
  );

  const handleCopyCodeBlock = useCallback(
    (code: string) => copyText(code, "toastCopiedCode"),
    [copyText],
  );

  const handleLoadSample = useCallback(() => {
    setSource(MARKDOWN_PREVIEW_SAMPLE);
    setFileError(null);
    toast.info(t("toastSampleLoaded"));
  }, [t]);

  const handleClear = useCallback(() => {
    if (!source && !fileError) return;
    setSource("");
    setFileError(null);
    setTocOpen(false);
    toast.info(t("toastCleared"));
  }, [fileError, source, t]);

  const rendererLabels = useMemo(
    () => ({
      copyCode: t("copyCode"),
      copiedCode: t("copiedCode"),
      codeLangFallback: t("codeLangFallback"),
      blockedLinkLabel: t("blockedLinkLabel"),
      blockedExternalImageTitle: t("blockedExternalImageTitle"),
      blockedUnsafeImageTitle: t("blockedUnsafeImageTitle"),
    }),
    [t],
  );

  const viewModeLabel =
    viewMode === "split"
      ? t("viewSplit")
      : viewMode === "edit"
        ? t("viewEdit")
        : t("viewPreview");

  const hasContent = source.length > 0 && validResult !== null;

  return (
    <ToolPageLayout
      title={copy.tool("markdown-preview", "name")}
      description={copy.tool("markdown-preview", "description")}
      className="mdp-page"
    >
      <Toaster position="bottom-right" theme={resolvedTheme} richColors />

      <div className="mdp-shell">
        {/* Single-row compact toolbar */}
        <div className="mdp-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          {/* Left: View switcher + syntax shortcuts + sync scroll */}
          <div className="mdp-toolbar-group">
            <div className="mdp-segmented" role="group" aria-label="View mode">
              <button
                type="button"
                className={`mdp-seg-btn${viewMode === "split" ? " is-active" : ""}`}
                onClick={() => setViewMode("split")}
                aria-pressed={viewMode === "split"}
              >
                <Columns2 size={14} aria-hidden="true" />
                <span>{t("viewSplit")}</span>
              </button>
              <button
                type="button"
                className={`mdp-seg-btn${viewMode === "edit" ? " is-active" : ""}`}
                onClick={() => setViewMode("edit")}
                aria-pressed={viewMode === "edit"}
              >
                <Pencil size={14} aria-hidden="true" />
                <span>{t("viewEdit")}</span>
              </button>
              <button
                type="button"
                className={`mdp-seg-btn${viewMode === "preview" ? " is-active" : ""}`}
                onClick={() => setViewMode("preview")}
                aria-pressed={viewMode === "preview"}
              >
                <Eye size={14} aria-hidden="true" />
                <span>{t("viewPreview")}</span>
              </button>
            </div>

            {viewMode !== "preview" && (
              <>
                <span className="mdp-divider" aria-hidden="true" />
                <div className="mdp-syntax-group" role="group" aria-label="Markdown syntax">
                  <button
                    type="button"
                    className="mdp-icon-btn"
                    title={t("syntaxHeading")}
                    aria-label={t("syntaxHeading")}
                    onClick={() => handleSyntaxInsert("heading")}
                  >
                    <Heading2 size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="mdp-icon-btn"
                    title={t("syntaxBold")}
                    aria-label={t("syntaxBold")}
                    onClick={() => handleSyntaxInsert("bold")}
                  >
                    <Bold size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="mdp-icon-btn"
                    title={t("syntaxItalic")}
                    aria-label={t("syntaxItalic")}
                    onClick={() => handleSyntaxInsert("italic")}
                  >
                    <Italic size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="mdp-icon-btn"
                    title={t("syntaxStrike")}
                    aria-label={t("syntaxStrike")}
                    onClick={() => handleSyntaxInsert("strike")}
                  >
                    <Strikethrough size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="mdp-icon-btn"
                    title={t("syntaxQuote")}
                    aria-label={t("syntaxQuote")}
                    onClick={() => handleSyntaxInsert("quote")}
                  >
                    <Quote size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="mdp-icon-btn"
                    title={t("syntaxInlineCode")}
                    aria-label={t("syntaxInlineCode")}
                    onClick={() => handleSyntaxInsert("inlineCode")}
                  >
                    <Code size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="mdp-icon-btn"
                    title={t("syntaxCodeBlock")}
                    aria-label={t("syntaxCodeBlock")}
                    onClick={() => handleSyntaxInsert("codeBlock")}
                  >
                    <FileCode2 size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="mdp-icon-btn"
                    title={t("syntaxLink")}
                    aria-label={t("syntaxLink")}
                    onClick={() => handleSyntaxInsert("link")}
                  >
                    <Link2 size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="mdp-icon-btn"
                    title={t("syntaxTable")}
                    aria-label={t("syntaxTable")}
                    onClick={() => handleSyntaxInsert("table")}
                  >
                    <Table2 size={14} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="mdp-icon-btn"
                    title={t("syntaxTaskList")}
                    aria-label={t("syntaxTaskList")}
                    onClick={() => handleSyntaxInsert("taskList")}
                  >
                    <ListChecks size={14} aria-hidden="true" />
                  </button>
                </div>
              </>
            )}

            {viewMode === "split" && (
              <>
                <span className="mdp-divider" aria-hidden="true" />
                <button
                  type="button"
                  className={`mdp-btn${syncScroll ? " is-active" : ""}`}
                  onClick={() => setSyncScroll((v) => !v)}
                  aria-pressed={syncScroll}
                  title={t("syncScrollTitle")}
                >
                  {syncScroll ? (
                    <Link2 size={14} aria-hidden="true" />
                  ) : (
                    <Link2Off size={14} aria-hidden="true" />
                  )}
                  <span>{t("syncScroll")}</span>
                </button>
              </>
            )}
          </div>

          {/* Right: Example, Import, Export/Copy dropdown, TOC, Clear, Help */}
          <div className="mdp-toolbar-group">
            <button
              type="button"
              className="mdp-btn"
              onClick={handleLoadSample}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>{t("actionSample")}</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".md,.markdown,.txt,text/markdown,text/plain"
              className="sr-only"
              onChange={handleFileInputChange}
            />
            <button
              type="button"
              className="mdp-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={14} aria-hidden="true" />
              <span>{t("actionImportMd")}</span>
            </button>

            {/* Export / Copy dropdown */}
            <div className="mdp-dropdown" ref={exportMenuRef}>
              <button
                type="button"
                className="mdp-btn"
                disabled={!hasContent}
                aria-expanded={exportMenuOpen}
                aria-haspopup="menu"
                onClick={() => setExportMenuOpen((v) => !v)}
              >
                <Download size={14} aria-hidden="true" />
                <span>{t("actionExportCopy")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {exportMenuOpen && hasContent && validResult && (
                <div className="mdp-dropdown-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    className="mdp-dropdown-item"
                    onClick={() => {
                      setExportMenuOpen(false);
                      void copyText(source, "toastCopiedMd");
                    }}
                  >
                    <Copy size={14} aria-hidden="true" />
                    <span>{t("actionCopyMd")}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="mdp-dropdown-item"
                    onClick={() => {
                      setExportMenuOpen(false);
                      void copyText(validResult.sanitizedHtml, "toastCopiedHtml");
                    }}
                  >
                    <FileCode2 size={14} aria-hidden="true" />
                    <span>{t("actionCopyHtml")}</span>
                  </button>
                  <div className="mdp-dropdown-sep" role="separator" />
                  <button
                    type="button"
                    role="menuitem"
                    className="mdp-dropdown-item"
                    onClick={() => {
                      setExportMenuOpen(false);
                      downloadFile(
                        source,
                        "document.md",
                        "text/markdown;charset=utf-8",
                      );
                    }}
                  >
                    <FileText size={14} aria-hidden="true" />
                    <span>{t("actionDownloadMd")}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="mdp-dropdown-item"
                    onClick={() => {
                      setExportMenuOpen(false);
                      const docTitle = toc[0]?.text || "Markdown Preview";
                      const htmlDoc = buildStandaloneHtml(
                        validResult.sanitizedHtml,
                        docTitle,
                      );
                      downloadFile(
                        htmlDoc,
                        "document.html",
                        "text/html;charset=utf-8",
                      );
                    }}
                  >
                    <Download size={14} aria-hidden="true" />
                    <span>{t("actionDownloadHtml")}</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              className={`mdp-btn${tocOpen ? " is-active" : ""}`}
              onClick={() => setTocOpen((v) => !v)}
              aria-pressed={tocOpen}
              title={t("actionTocTitle")}
              disabled={viewMode === "edit"}
            >
              <ListTree size={14} aria-hidden="true" />
              <span>{t("actionToc")}</span>
              {toc.length > 0 && (
                <span className="mdp-count-pill">{toc.length}</span>
              )}
            </button>

            <button
              type="button"
              className="mdp-btn"
              onClick={handleClear}
              disabled={!source && !fileError}
            >
              <Eraser size={14} aria-hidden="true" />
              <span>{t("actionClear")}</span>
            </button>

            <ToolHelpButton toolId="markdown-preview" />
          </div>
        </div>

        {/* Recoverable error banner */}
        {activeError && (
          <div className="mdp-error-banner" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <strong>{t("errorTitle")}:</strong>
            <span>
              {activeError.code === "INPUT_TOO_LARGE"
                ? t("errorInputTooLarge", {
                    max: formatByteSize(
                      activeError.maxBytes ??
                        MARKDOWN_PREVIEW_LIMITS.maxInputBytes,
                    ),
                  })
                : activeError.code === "UNPAIRED_SURROGATE"
                  ? t("errorUnpairedSurrogate", {
                      position:
                        "position" in activeError &&
                        typeof activeError.position === "number"
                          ? activeError.position
                          : 1,
                    })
                  : activeError.code === "INVALID_INPUT"
                    ? t("errorInvalidInput")
                    : t("errorFileReadFailed")}
            </span>
          </div>
        )}

        {/* Main dual-pane workspace (flex: 1; min-height: 0) */}
        <div
          className={`mdp-workspace mdp-workspace--${viewMode}`}
          data-view-mode={viewMode}
        >
          {/* Left Pane: Monospace Markdown Editor */}
          {viewMode !== "preview" && (
            <section
              className={`mdp-pane mdp-pane--editor${isDragging ? " is-dragging" : ""}`}
              aria-label={t("editorTitle")}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <div className="mdp-pane-header">
                <span className="mdp-pane-title">{t("editorTitle")}</span>
                <span className="mdp-pane-meta">
                  {formatByteSize(stats.bytes)}
                </span>
              </div>
              <div className="mdp-editor-wrap">
                <textarea
                  ref={editorRef}
                  className="mdp-editor"
                  value={source}
                  onChange={(e) => {
                    setSource(e.target.value);
                    setFileError(null);
                  }}
                  onKeyDown={handleEditorKeyDown}
                  onScroll={() => syncScrollToTarget("editor")}
                  placeholder={t("editorPlaceholder")}
                  spellCheck={false}
                  aria-label={t("editorTitle")}
                />
                {isDragging && (
                  <div className="mdp-drop-overlay" aria-hidden="true">
                    <Upload size={20} />
                    <span>{t("dropHint")}</span>
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Right Pane: Isolated Safe Markdown Preview + Optional TOC overlay */}
          {viewMode !== "edit" && (
            <section
              className="mdp-pane mdp-pane--preview"
              aria-label={t("previewTitle")}
            >
              <div className="mdp-pane-header">
                <span className="mdp-pane-title">{t("previewTitle")}</span>
                {validResult && validResult.warnings.length > 0 && (
                  <div className="mdp-security-notice" role="status">
                    <ShieldCheck size={13} aria-hidden="true" />
                    <span>
                      {t("warningPrefix")}{" "}
                      {validResult.warnings
                        .map((w) => t(warningCodeToKey(w)))
                        .join(" · ")}
                    </span>
                  </div>
                )}
              </div>

              <div className="mdp-preview-body">
                <div
                  ref={previewRef}
                  className="mdp-preview-scroll"
                  onScroll={() => syncScrollToTarget("preview")}
                >
                  {validResult && validResult.ast.length > 0 ? (
                    <MarkdownAstRenderer
                      blocks={validResult.ast}
                      onCopyCode={handleCopyCodeBlock}
                      labels={rendererLabels}
                    />
                  ) : (
                    <div className="mdp-preview-empty">
                      <FileText size={24} aria-hidden="true" />
                      <p>{t("previewPlaceholder")}</p>
                    </div>
                  )}
                </div>

                {/* Floating/docked TOC drawer inside preview pane (0px outer layout shift) */}
                {tocOpen && (
                  <aside className="mdp-toc-panel" aria-label={t("tocTitle")}>
                    <div className="mdp-toc-header">
                      <span>{t("tocTitle")}</span>
                      <button
                        type="button"
                        className="mdp-toc-close"
                        onClick={() => setTocOpen(false)}
                        aria-label={t("tocClose")}
                      >
                        <X size={14} aria-hidden="true" />
                      </button>
                    </div>
                    <div className="mdp-toc-list">
                      {toc.length === 0 ? (
                        <p className="mdp-toc-empty">{t("tocEmpty")}</p>
                      ) : (
                        <ul>
                          {toc.map((item) => (
                            <li
                              key={item.id}
                              className={`mdp-toc-item mdp-toc-level-${item.level}`}
                            >
                              <button
                                type="button"
                                className="mdp-toc-link"
                                onClick={() => handleTocJump(item.id)}
                                title={item.text}
                              >
                                {item.text}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </aside>
                )}
              </div>
            </section>
          )}
        </div>

        {/* Compact single-row bottom status bar */}
        <div className="mdp-statusbar" role="status" aria-live="polite">
          <div className="mdp-statusbar-stats">
            <span>{t("statWords", { count: stats.words })}</span>
            <span className="mdp-stat-sep" aria-hidden="true">·</span>
            <span>{t("statChars", { count: stats.characters })}</span>
            <span className="mdp-stat-sep" aria-hidden="true">·</span>
            <span>{t("statLines", { count: stats.lines })}</span>
            <span className="mdp-stat-sep" aria-hidden="true">·</span>
            <span>
              {stats.readingTimeMinutes > 0
                ? t("statReadTime", { minutes: stats.readingTimeMinutes })
                : t("statReadTimeZero")}
            </span>
          </div>
          <div className="mdp-statusbar-mode">
            {t("statModeLabel", { mode: viewModeLabel })}
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
}
