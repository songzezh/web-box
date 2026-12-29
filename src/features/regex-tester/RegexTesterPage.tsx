/**
 * @file T-06 Regular Expression Tester tool page (FEAT-T-06).
 *
 * Architecture & compliance:
 * - Pure local browser execution via Web Worker isolation (`RegexWorkerClient`)
 *   with hard timeout termination (`worker.terminate()`) to prevent ReDoS freezes.
 * - Zero external requests, zero console logging of user inputs/outputs,
 *   zero browser storage persistence (strictly in-memory).
 * - Zero dynamic code evaluation and zero raw HTML injection (pure React
 *   highlight slice rendering).
 * - Content-First layout: no large visible hero heading, single-row compact toolbar
 *   (<= 44px), dual-pane workspace with `scrollbar-gutter: stable` and `tabular-nums`,
 *   light/dark theme tokens, and Sticky Footer safety.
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
  type ReactNode,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeftToLine,
  BookOpen,
  ChevronDown,
  Copy,
  Download,
  Eraser,
  RotateCcw,
  Square,
  Upload,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { utf16OffsetToPosition } from "../../utils/jsonTool/position.ts";
import {
  MAX_MATCH_COUNT,
  MAX_SPLIT_PARTS,
  MAX_TEST_INPUT_BYTES,
  REGEX_CHEATSHEET,
  REGEX_FLAGS_WHITELIST,
  REGEX_PRESETS,
  RegexWorkerClient,
  areFlagsDefault,
  buildRegExpConstructor,
  buildRegexLiteral,
  createDefaultFlagsState,
  detectRedosRisk,
  detectRegexCapabilities,
  explainRegexPattern,
  extractMatchesText,
  getUtf8ByteLength,
  serializeFlags,
  toggleFlagWithMutualExclusion,
  type CheatsheetCategoryId,
  type HighlightSlice,
  type RegexFlag,
  type RegexFlagsState,
  type RegexMatchItem,
  type RegexPreset,
  type RegexTestError,
  type RegexTestMode,
  type RegexTestSuccessOutput,
} from "../../utils/regexTester/index.ts";
import {
  errorCodeToI18nKey,
  flagToTooltipKey,
  useRegexTesterTranslation,
} from "./i18n";
import "./regex-tester.css";

type RightTabId = "matches" | "output" | "explain" | "cheatsheet";
type LeftViewMode = "split" | "edit";

const MODES: readonly RegexTestMode[] = ["match", "replace", "split"];
const CHEAT_CATEGORIES: readonly CheatsheetCategoryId[] = [
  "char-classes",
  "quantifiers",
  "anchors",
  "groups",
  "flags",
];

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function countLines(text: string): number {
  if (!text) return 0;
  let lines = 1;
  for (let i = 0; i < text.length; i++) {
    const cu = text.charCodeAt(i);
    if (cu === 0x0d) {
      if (i + 1 < text.length && text.charCodeAt(i + 1) === 0x0a) i++;
      lines++;
    } else if (cu === 0x0a) {
      lines++;
    }
  }
  return lines;
}

export default function RegexTesterPage() {
  const { tr, locale } = useRegexTesterTranslation();
  const copy = useCatalogTranslation();
  const { resolvedTheme } = useTheme();

  const capabilities = useMemo(() => detectRegexCapabilities(), []);

  // Core in-memory state (strictly empty on initial mount — no auto-filled sample)
  const [mode, setMode] = useState<RegexTestMode>("match");
  const [pattern, setPattern] = useState("");
  const [flags, setFlags] = useState<RegexFlagsState>(() =>
    createDefaultFlagsState(),
  );
  const [testText, setTestText] = useState("");
  const [replacement, setReplacement] = useState("");
  const [interpretEscapes, setInterpretEscapes] = useState(false);

  // UI view state
  const [leftView, setLeftView] = useState<LeftViewMode>("split");
  const [wordWrap, setWordWrap] = useState(true);
  const [rightTab, setRightTab] = useState<RightTabId>("matches");
  const [extractTarget, setExtractTarget] = useState("full");
  const [selectedMatchIdx, setSelectedMatchIdx] = useState<number | null>(null);
  const [cursorOffset, setCursorOffset] = useState(0);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [uvNoticeFlag, setUvNoticeFlag] = useState<"u" | "v" | null>(null);

  // Dropdown state (fixed positioning so toolbar horizontal scroll never clips menus)
  const [openMenu, setOpenMenu] = useState<"presets" | "copy" | null>(null);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });

  // Execution state
  const [isRunning, setIsRunning] = useState(false);
  const [output, setOutput] = useState<RegexTestSuccessOutput | null>(null);
  const [error, setError] = useState<RegexTestError | null>(null);
  const [runNonce, setRunNonce] = useState(0);

  // Refs
  const workerClientRef = useRef<RegexWorkerClient | null>(null);
  const runSeqRef = useRef(0);
  const patternInputRef = useRef<HTMLInputElement | null>(null);
  const testTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const presetsBtnRef = useRef<HTMLButtonElement | null>(null);
  const copyBtnRef = useRef<HTMLButtonElement | null>(null);
  const rightScrollRef = useRef<HTMLDivElement | null>(null);

  const normalizedFlags = useMemo(() => serializeFlags(flags), [flags]);

  // Deferred metrics to keep typing silky smooth on large texts
  const deferredTestText = useDeferredValue(testText);
  const textMetrics = useMemo(() => {
    const bytes = getUtf8ByteLength(deferredTestText);
    const lines = countLines(deferredTestText);
    const chars = deferredTestText.length;
    return { bytes, lines, chars };
  }, [deferredTestText]);

  const cursorPosition = useMemo(
    () => utf16OffsetToPosition(testText, cursorOffset),
    [testText, cursorOffset],
  );

  // Static ReDoS risk check (pure O(n), synchronous)
  const redosWarnings = useMemo(() => detectRedosRisk(pattern), [pattern]);

  // Pure local syntax explanation (only computed when pattern changes)
  const explainTokens = useMemo(() => explainRegexPattern(pattern), [pattern]);

  // Initialize & dispose Web Worker client
  useEffect(() => {
    const client = new RegexWorkerClient();
    workerClientRef.current = client;
    return () => {
      client.dispose();
      workerClientRef.current = null;
    };
  }, []);

  // Close dropdown menus on outside click or Escape
  useEffect(() => {
    if (!openMenu) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node | null;
      if (
        presetsBtnRef.current?.contains(target) ||
        copyBtnRef.current?.contains(target)
      ) {
        return;
      }
      const menuEl = document.querySelector(".rt-dropdown-menu");
      if (menuEl?.contains(target)) return;
      setOpenMenu(null);
    };
    const onKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setOpenMenu(null);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  const isAllInputEmpty =
    pattern.length === 0 && testText.length === 0 && replacement.length === 0;

  // Debounced Worker execution (120ms) with strict taskId anti-race & stale-result invalidation
  useEffect(() => {
    const client = workerClientRef.current;
    if (!client) return;

    // Empty pattern & empty test text: cancel any running Worker without spawning a new one
    if (isAllInputEmpty) {
      runSeqRef.current++;
      client.cancel();
      return;
    }

    const seq = ++runSeqRef.current;
    const timer = setTimeout(() => {
      setIsRunning(true);
      void client
        .run({
          pattern,
          flags: normalizedFlags,
          testText,
          mode,
          replacement,
          interpretEscapes,
        })
        .then((res) => {
          if (seq !== runSeqRef.current) return;
          setIsRunning(false);
          if (res.ok) {
            setOutput(res.output);
            setError(null);
          } else {
            // Clear stale results immediately on error/timeout so no pseudo-success lingers
            setOutput(null);
            if (res.error.code !== "EXECUTION_ABORTED") {
              setError(res.error);
            }
          }
        });
    }, 120);

    return () => {
      clearTimeout(timer);
    };
  }, [
    isAllInputEmpty,
    pattern,
    normalizedFlags,
    testText,
    mode,
    replacement,
    interpretEscapes,
    runNonce,
  ]);

  const effectiveIsRunning = isAllInputEmpty ? false : isRunning;
  const effectiveOutput = isAllInputEmpty ? null : output;
  const effectiveError = isAllInputEmpty ? null : error;

  // Derive valid extractTarget without cascading effect setState
  const effectiveExtractTarget = useMemo(() => {
    if (extractTarget === "full") return "full";
    if (!effectiveOutput) return "full";
    if (extractTarget.startsWith("name:")) {
      const name = extractTarget.slice(5);
      return effectiveOutput.groupNames.includes(name) ? extractTarget : "full";
    }
    const idx = Number(extractTarget);
    if (Number.isInteger(idx) && idx >= 1 && idx <= effectiveOutput.maxGroupIndex) {
      return extractTarget;
    }
    return "full";
  }, [effectiveOutput, extractTarget]);

  const handleModeChange = useCallback((nextMode: RegexTestMode) => {
    setMode(nextMode);
    if (nextMode === "replace" || nextMode === "split") {
      setRightTab("output");
    } else if (nextMode === "match") {
      setRightTab((prev) => (prev === "output" ? "matches" : prev));
    }
  }, []);

  const handleModeKeyDown = useCallback(
    (e: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      let nextIdx: number | null = null;
      if (e.key === "ArrowRight") nextIdx = (currentIndex + 1) % MODES.length;
      else if (e.key === "ArrowLeft")
        nextIdx = (currentIndex - 1 + MODES.length) % MODES.length;
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = MODES.length - 1;
      if (nextIdx !== null) {
        e.preventDefault();
        handleModeChange(MODES[nextIdx]);
        const nextBtn = e.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>(
          'button[role="radio"]',
        )[nextIdx];
        nextBtn?.focus();
      }
    },
    [handleModeChange],
  );

  const handleToggleFlag = useCallback((flag: RegexFlag) => {
    setFlags((prev) => {
      const { flags: next, autoDisabledFlag } = toggleFlagWithMutualExclusion(
        prev,
        flag,
      );
      setUvNoticeFlag(autoDisabledFlag ?? null);
      return next;
    });
  }, []);

  const handleTriggerRun = useCallback(() => {
    setError(null);
    setRunNonce((n) => n + 1);
  }, []);

  const handleCancelExecution = useCallback(() => {
    runSeqRef.current++;
    workerClientRef.current?.cancel();
    setIsRunning(false);
  }, []);

  const isCleanInitialState =
    pattern.length === 0 &&
    testText.length === 0 &&
    replacement.length === 0 &&
    !interpretEscapes &&
    mode === "match" &&
    areFlagsDefault(flags) &&
    !effectiveIsRunning &&
    !effectiveError &&
    !uvNoticeFlag;

  const handleClearAll = useCallback(() => {
    runSeqRef.current++;
    workerClientRef.current?.cancel();
    setIsRunning(false);
    setPattern("");
    setTestText("");
    setReplacement("");
    setInterpretEscapes(false);
    setMode("match");
    setFlags(createDefaultFlagsState());
    setOutput(null);
    setError(null);
    setUvNoticeFlag(null);
    setSelectedMatchIdx(null);
    setExtractTarget("full");
    setCursorOffset(0);
    setRightTab("matches");
    setOpenMenu(null);
    toast.success(tr("toast.cleared"));
  }, [tr]);

  const openAnchoredMenu = useCallback(
    (which: "presets" | "copy", anchor: HTMLButtonElement | null) => {
      if (openMenu === which) {
        setOpenMenu(null);
        return;
      }
      if (anchor) {
        const rect = anchor.getBoundingClientRect();
        const maxLeft = Math.max(8, window.innerWidth - 280);
        setMenuPos({
          top: rect.bottom + 6,
          left: Math.min(rect.left, maxLeft),
        });
      }
      setOpenMenu(which);
    },
    [openMenu],
  );

  const handleLoadPreset = useCallback(
    (preset: RegexPreset) => {
      setPattern(preset.pattern);
      setFlags({
        g: preset.flags.g ?? true,
        i: preset.flags.i ?? false,
        m: preset.flags.m ?? true,
        s: preset.flags.s ?? false,
        u: preset.flags.u ?? false,
        y: preset.flags.y ?? false,
        d: preset.flags.d ?? false,
        v: preset.flags.v ?? false,
      });
      setTestText(preset.sampleText);
      if (preset.replacement !== undefined) {
        setReplacement(preset.replacement);
      }
      setUvNoticeFlag(null);
      setSelectedMatchIdx(null);
      setOpenMenu(null);
      toast.success(tr("toast.presetLoaded", { name: preset.name[locale] }));
    },
    [locale, tr],
  );

  const copyTextToClipboard = useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        toast.success(tr("toast.copied"));
      } catch {
        toast.error(tr("toast.copyFailed"));
      }
    },
    [tr],
  );

  const downloadTextFile = useCallback(
    (content: string, filename: string, mime: string) => {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success(tr("toast.downloaded", { name: filename }));
    },
    [tr],
  );

  const handleInsertSnippet = useCallback(
    (snippet: string) => {
      const input = patternInputRef.current;
      if (!input) {
        setPattern((prev) => prev + snippet);
        return;
      }
      const start = input.selectionStart ?? pattern.length;
      const end = input.selectionEnd ?? pattern.length;
      const next = pattern.slice(0, start) + snippet + pattern.slice(end);
      setPattern(next);
      // Place cursor inside empty parens/brackets when applicable
      const cursorDelta =
        snippet.endsWith(")") && snippet.length >= 2
          ? snippet.length - 1
          : snippet.length;
      requestAnimationFrame(() => {
        input.focus();
        input.setSelectionRange(start + cursorDelta, start + cursorDelta);
      });
    },
    [pattern],
  );

  const handleJumpToMatch = useCallback((match: RegexMatchItem) => {
    setSelectedMatchIdx(match.index);
    setCursorOffset(match.start);
    const textarea = testTextareaRef.current;
    if (textarea) {
      textarea.focus();
      textarea.setSelectionRange(match.start, match.end);
    }
  }, []);

  const readLocalTextFile = useCallback(
    (file: File) => {
      if (file.size > MAX_TEST_INPUT_BYTES) {
        toast.error(tr("toast.importTooLarge"));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          setTestText(reader.result);
          setSelectedMatchIdx(null);
          toast.success(tr("toast.imported", { name: file.name }));
        }
      };
      reader.onerror = () => {
        toast.error(tr("toast.importFailed"));
      };
      reader.readAsText(file);
    },
    [tr],
  );

  const handleFileChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) readLocalTextFile(file);
      e.target.value = "";
    },
    [readLocalTextFile],
  );

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDraggingFile(false);
      const file = e.dataTransfer.files?.[0];
      if (file) readLocalTextFile(file);
    },
    [readLocalTextFile],
  );

  const handlePatternKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.nativeEvent.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        handleTriggerRun();
      }
    },
    [handleTriggerRun],
  );

  // Format sanitized error banner message
  const errorMessage = useMemo(() => {
    if (!effectiveError) return null;
    const key = errorCodeToI18nKey(effectiveError.code);
    return tr(key, {
      limit: effectiveError.limit ?? "",
      flag: effectiveError.flag ?? "",
      detail: effectiveError.detail ?? "",
    });
  }, [effectiveError, tr]);

  // Status badge computation
  const statusBadge = useMemo(() => {
    if (effectiveIsRunning) {
      return { text: tr("status.running"), tone: "warn" as const };
    }
    if (effectiveError) {
      return {
        text:
          effectiveError.code === "EXECUTION_TIMEOUT"
            ? tr("status.timeout")
            : tr("status.error"),
        tone: "error" as const,
      };
    }
    if (!effectiveOutput || effectiveOutput.isEmptyPattern) {
      return { text: tr("status.idle"), tone: "neutral" as const };
    }
    const count = effectiveOutput.matches.length;
    if (count === 0) {
      return {
        text: tr("status.noMatch", { ms: effectiveOutput.elapsedMs }),
        tone: "neutral" as const,
      };
    }
    if (count === 1) {
      return {
        text: tr("status.matchesSingle", { ms: effectiveOutput.elapsedMs }),
        tone: "ok" as const,
      };
    }
    return {
      text: tr("status.matches", { count, ms: effectiveOutput.elapsedMs }),
      tone: "ok" as const,
    };
  }, [effectiveIsRunning, effectiveError, effectiveOutput, tr]);

  // Right-pane tabs list (dynamically shows Replace Result or Split Result when in those modes)
  const rightTabs = useMemo<Array<{ id: RightTabId; label: string }>>(() => {
    const tabs: Array<{ id: RightTabId; label: string }> = [
      { id: "matches", label: tr("tab.matches") },
    ];
    if (mode === "replace") {
      tabs.push({ id: "output", label: tr("tab.replace") });
    } else if (mode === "split") {
      tabs.push({ id: "output", label: tr("tab.split") });
    }
    tabs.push({ id: "explain", label: tr("tab.explain") });
    tabs.push({ id: "cheatsheet", label: tr("tab.cheatsheet") });
    return tabs;
  }, [mode, tr]);

  const handleRightTabChange = useCallback((tab: RightTabId) => {
    setRightTab(tab);
    if (rightScrollRef.current) {
      rightScrollRef.current.scrollTop = 0;
    }
  }, []);

  // Pure React zero-XSS highlight nodes
  const highlightNodes = useMemo<ReactNode[]>(() => {
    if (!effectiveOutput || effectiveOutput.isEmptyPattern || effectiveError) {
      return [];
    }
    return effectiveOutput.slices.map((slice: HighlightSlice, idx: number) => {
      if (slice.kind === "plain") {
        return <span key={`p-${idx}`}>{slice.text}</span>;
      }
      if (slice.kind === "zero-width-caret") {
        const m =
          slice.matchIndex !== undefined
            ? effectiveOutput.matches[slice.matchIndex]
            : undefined;
        return (
          <span
            key={`zw-${idx}`}
            className="rt-hl-caret"
            title={tr("matches.zeroWidth")}
            aria-label={tr("matches.zeroWidth")}
            onClick={() => m && handleJumpToMatch(m)}
          />
        );
      }
      const isSelected =
        slice.matchIndex !== undefined && slice.matchIndex === selectedMatchIdx;
      const m =
        slice.matchIndex !== undefined
          ? effectiveOutput.matches[slice.matchIndex]
          : undefined;
      return (
        <mark
          key={`m-${idx}`}
          className={`${slice.kind === "match-even" ? "rt-hl-even" : "rt-hl-odd"}${
            isSelected ? " rt-hl-active" : ""
          }`}
          onClick={() => m && handleJumpToMatch(m)}
        >
          {slice.text}
        </mark>
      );
    });
  }, [effectiveOutput, effectiveError, selectedMatchIdx, tr, handleJumpToMatch]);

  const hasValidReplaceOutput =
    mode === "replace" &&
    !effectiveError &&
    effectiveOutput !== null &&
    !effectiveOutput.isEmptyPattern &&
    typeof effectiveOutput.replacedText === "string";

  const hasValidSplitOutput =
    mode === "split" &&
    !effectiveError &&
    effectiveOutput !== null &&
    !effectiveOutput.isEmptyPattern &&
    Array.isArray(effectiveOutput.splitParts);

  return (
    <ToolPageLayout
      title={copy.tool("regex-tester", "name")}
      description={copy.tool("regex-tester", "description")}
      className="rt-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme === "dark" ? "dark" : "light"}
      />

      <div className="rt-shell">
        {/* 1. Single-row compact top toolbar (<= 44px) */}
        <div className="rt-toolbar">
          <div className="rt-toolbar-group">
            <div
              className="rt-segmented"
              role="radiogroup"
              aria-label={tr("mode.groupLabel")}
            >
              {MODES.map((m, idx) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className="rt-seg-btn"
                    onClick={() => handleModeChange(m)}
                    onKeyDown={(e) => handleModeKeyDown(e, idx)}
                  >
                    {tr(`mode.${m}`)}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="rt-flags"
            role="group"
            aria-label={tr("flags.groupLabel")}
          >
            {REGEX_FLAGS_WHITELIST.map((flag) => {
              const unsupported =
                (flag === "d" && !capabilities.supportsD) ||
                (flag === "v" && !capabilities.supportsV);
              return (
                <button
                  key={flag}
                  type="button"
                  className="rt-flag-btn"
                  aria-pressed={flags[flag]}
                  disabled={unsupported}
                  title={
                    unsupported
                      ? tr("flag.unsupported", { flag })
                      : tr(flagToTooltipKey(flag))
                  }
                  onClick={() => handleToggleFlag(flag)}
                >
                  {flag}
                </button>
              );
            })}
          </div>

          <div className="rt-toolbar-group">
            <div className="rt-dropdown-wrap">
              <button
                ref={presetsBtnRef}
                type="button"
                className="rt-btn rt-btn--subtle"
                aria-expanded={openMenu === "presets"}
                aria-haspopup="menu"
                onClick={() =>
                  openAnchoredMenu("presets", presetsBtnRef.current)
                }
              >
                <BookOpen size={14} aria-hidden="true" />
                <span>{tr("action.presets")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
            </div>

            <div className="rt-dropdown-wrap">
              <button
                ref={copyBtnRef}
                type="button"
                className="rt-btn"
                disabled={pattern.length === 0}
                aria-expanded={openMenu === "copy"}
                aria-haspopup="menu"
                onClick={() => openAnchoredMenu("copy", copyBtnRef.current)}
              >
                <Copy size={14} aria-hidden="true" />
                <span>{tr("action.copyPattern")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
            </div>

            {effectiveIsRunning && (
              <button
                type="button"
                className="rt-btn rt-btn--danger"
                onClick={handleCancelExecution}
              >
                <Square size={13} aria-hidden="true" />
                <span>{tr("action.cancel")}</span>
              </button>
            )}

            <button
              type="button"
              className="rt-btn"
              disabled={isCleanInitialState}
              onClick={handleClearAll}
            >
              <Eraser size={14} aria-hidden="true" />
              <span>{tr("action.clear")}</span>
            </button>

            <ToolHelpButton toolId="regex-tester" />
          </div>
        </div>

        {/* Fixed-position dropdown menus */}
        {openMenu === "presets" && (
          <div
            className="rt-dropdown-menu"
            role="menu"
            style={{ top: menuPos.top, left: menuPos.left }}
          >
            {REGEX_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                role="menuitem"
                className="rt-dropdown-item"
                onClick={() => handleLoadPreset(preset)}
              >
                <span className="rt-dropdown-item-title">
                  {preset.name[locale]}
                </span>
                <span className="rt-dropdown-item-desc">
                  {preset.description[locale]}
                </span>
              </button>
            ))}
          </div>
        )}

        {openMenu === "copy" && (
          <div
            className="rt-dropdown-menu"
            role="menu"
            style={{ top: menuPos.top, left: menuPos.left }}
          >
            <button
              type="button"
              role="menuitem"
              className="rt-dropdown-item"
              onClick={() => {
                setOpenMenu(null);
                void copyTextToClipboard(
                  buildRegexLiteral(pattern, normalizedFlags),
                );
              }}
            >
              <span className="rt-dropdown-item-title">
                {tr("action.copyLiteral")}
              </span>
              <span className="rt-dropdown-item-desc">
                {buildRegexLiteral(pattern, normalizedFlags).slice(0, 48)}
              </span>
            </button>
            <button
              type="button"
              role="menuitem"
              className="rt-dropdown-item"
              onClick={() => {
                setOpenMenu(null);
                void copyTextToClipboard(
                  buildRegExpConstructor(pattern, normalizedFlags),
                );
              }}
            >
              <span className="rt-dropdown-item-title">
                {tr("action.copyConstructor")}
              </span>
              <span className="rt-dropdown-item-desc">
                {buildRegExpConstructor(pattern, normalizedFlags).slice(0, 48)}
              </span>
            </button>
          </div>
        )}

        {/* 2. Regex pattern input bar */}
        <div
          className={`rt-pattern-bar${effectiveError ? " rt-pattern-bar--error" : ""}`}
        >
          <span className="rt-slash" aria-hidden="true">
            /
          </span>
          <input
            ref={patternInputRef}
            type="text"
            className="rt-pattern-input"
            value={pattern}
            onChange={(e) => setPattern(e.target.value)}
            onKeyDown={handlePatternKeyDown}
            placeholder={tr("input.patternPlaceholder")}
            aria-label={tr("input.patternLabel")}
            autoComplete="off"
            spellCheck={false}
          />
          <span className="rt-slash" aria-hidden="true">
            /
          </span>
          <span className="rt-flags-echo" aria-hidden="true">
            {normalizedFlags}
          </span>
          <span
            className={`rt-status-pill${
              statusBadge.tone === "ok"
                ? " rt-status-pill--ok"
                : statusBadge.tone === "warn"
                  ? " rt-status-pill--warn"
                  : statusBadge.tone === "error"
                    ? " rt-status-pill--error"
                    : ""
            }`}
            aria-live="polite"
          >
            {statusBadge.text}
          </span>
        </div>

        {/* Optional Replace bar */}
        {mode === "replace" && (
          <div className="rt-replace-bar">
            <span className="rt-replace-tag">{tr("input.replaceTag")}</span>
            <input
              type="text"
              className="rt-pattern-input"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              placeholder={tr("input.replacePlaceholder")}
              aria-label={tr("input.replaceLabel")}
              autoComplete="off"
              spellCheck={false}
            />
            <button
              type="button"
              className={`rt-btn${interpretEscapes ? " rt-btn--active" : ""}`}
              aria-pressed={interpretEscapes}
              title={tr("input.escapesTitle")}
              onClick={() => setInterpretEscapes((v) => !v)}
            >
              {tr("input.escapesLabel")}
            </button>
          </div>
        )}

        {/* Warnings (ReDoS risk / Truncation / u-v mutual exclusion) */}
        {(redosWarnings.length > 0 ||
          effectiveOutput?.truncated ||
          effectiveOutput?.splitTruncated ||
          uvNoticeFlag) && (
          <div className="rt-banner rt-banner--warning" role="status">
            <div className="rt-banner-main">
              <AlertTriangle size={15} aria-hidden="true" />
              <span>
                {redosWarnings.length > 0
                  ? tr("warn.redosRisk")
                  : effectiveOutput?.truncated
                    ? tr("warn.truncated", { limit: MAX_MATCH_COUNT })
                    : effectiveOutput?.splitTruncated
                      ? tr("warn.splitTruncated", { limit: MAX_SPLIT_PARTS })
                      : tr("warn.uvAutoSwitch", { disabled: uvNoticeFlag ?? "" })}
              </span>
            </div>
          </div>
        )}

        {/* Error banner (zero sensitive input echo; Retry button on timeout) */}
        {errorMessage && (
          <div className="rt-banner rt-banner--error" role="alert">
            <div className="rt-banner-main">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
            {effectiveError?.code === "EXECUTION_TIMEOUT" && (
              <button
                type="button"
                className="rt-btn rt-btn--subtle"
                onClick={handleTriggerRun}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>{tr("action.retry")}</span>
              </button>
            )}
          </div>
        )}

        {/* 3. Main dual-pane workspace */}
        <div className="rt-workspace">
          {/* Left Pane: Test text input + Zero-XSS live highlight preview */}
          <section
            className={`rt-pane${isDraggingFile ? " rt-pane--drop" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={handleDrop}
          >
            <div className="rt-pane-header">
              <div className="rt-segmented" role="group">
                <button
                  type="button"
                  className="rt-seg-btn"
                  aria-pressed={leftView === "split"}
                  aria-selected={leftView === "split"}
                  onClick={() => setLeftView("split")}
                >
                  {tr("action.viewSplit")}
                </button>
                <button
                  type="button"
                  className="rt-seg-btn"
                  aria-pressed={leftView === "edit"}
                  aria-selected={leftView === "edit"}
                  onClick={() => setLeftView("edit")}
                >
                  {tr("action.viewEdit")}
                </button>
              </div>

              <div className="rt-toolbar-group">
                <button
                  type="button"
                  className={`rt-btn${wordWrap ? " rt-btn--active" : ""}`}
                  aria-pressed={wordWrap}
                  onClick={() => setWordWrap((w) => !w)}
                >
                  <WrapText size={14} aria-hidden="true" />
                  <span>{tr("action.wrap")}</span>
                </button>

                <button
                  type="button"
                  className="rt-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} aria-hidden="true" />
                  <span>{tr("action.importTxt")}</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.log,.csv,.json,.md,text/plain"
                  hidden
                  onChange={handleFileChange}
                />
              </div>
            </div>

            <div className="rt-pane-body">
              <div
                className={`rt-editor-wrap${
                  leftView === "edit" ? " rt-editor-wrap--full" : ""
                }`}
              >
                <textarea
                  ref={testTextareaRef}
                  className={`rt-textarea ${
                    wordWrap ? "rt-textarea--wrap" : "rt-textarea--nowrap"
                  }`}
                  value={testText}
                  onChange={(e) => {
                    setTestText(e.target.value);
                    setCursorOffset(e.target.selectionStart ?? 0);
                  }}
                  onClick={(e) =>
                    setCursorOffset(e.currentTarget.selectionStart ?? 0)
                  }
                  onKeyUp={(e) =>
                    setCursorOffset(e.currentTarget.selectionStart ?? 0)
                  }
                  placeholder={tr("input.testPlaceholder")}
                  aria-label={tr("input.testLabel")}
                  spellCheck={false}
                />
              </div>

              {leftView === "split" && (
                <div className="rt-highlight-panel">
                  <div className="rt-highlight-label">
                    <span>{tr("input.highlightTitle")}</span>
                    {effectiveOutput &&
                      !effectiveOutput.isEmptyPattern &&
                      effectiveOutput.zeroWidthCount > 0 && (
                      <span>
                        {effectiveOutput.zeroWidthCount} {tr("matches.zeroWidth")}
                      </span>
                    )}
                  </div>
                  <pre
                    className={`rt-highlight-pre ${
                      wordWrap
                        ? "rt-highlight-pre--wrap"
                        : "rt-highlight-pre--nowrap"
                    }`}
                  >
                    {highlightNodes.length > 0 ? (
                      highlightNodes
                    ) : (
                      <span style={{ color: "var(--color-text-muted)" }}>
                        {testText || tr("input.highlightEmpty")}
                      </span>
                    )}
                  </pre>
                </div>
              )}
            </div>

            <div className="rt-pane-footer">
              <div className="rt-pane-footer-group">
                <span>
                  {tr("metrics.cursor", {
                    line: cursorPosition.line,
                    col: cursorPosition.column,
                  })}
                </span>
              </div>
              <div className="rt-pane-footer-group">
                <span>{tr("metrics.lines", { count: textMetrics.lines })}</span>
                <span>{tr("metrics.chars", { count: textMetrics.chars })}</span>
                <span>{formatByteSize(textMetrics.bytes)}</span>
              </div>
            </div>
          </section>

          {/* Right Pane: Diagnostics, Capture Groups, Replace/Split, Explain, Cheatsheet */}
          <section className="rt-pane">
            <div className="rt-pane-header">
              <div
                className="rt-segmented"
                role="tablist"
                aria-label={tr("tab.groupLabel")}
              >
                {rightTabs.map((t) => {
                  const active = rightTab === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      tabIndex={active ? 0 : -1}
                      className="rt-seg-btn"
                      onClick={() => handleRightTabChange(t.id)}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Subbar for Match Details extraction */}
            {rightTab === "matches" &&
              effectiveOutput &&
              !effectiveOutput.isEmptyPattern &&
              effectiveOutput.matches.length > 0 && (
                <div className="rt-right-subbar">
                  <select
                    className="rt-select"
                    value={effectiveExtractTarget}
                    aria-label={tr("matches.extractLabel")}
                    onChange={(e) => setExtractTarget(e.target.value)}
                  >
                    <option value="full">{tr("matches.extractFull")}</option>
                    {Array.from(
                      { length: effectiveOutput.maxGroupIndex },
                      (_, i) => i + 1,
                    ).map((gIdx) => (
                      <option key={`g-${gIdx}`} value={String(gIdx)}>
                        ${gIdx}
                      </option>
                    ))}
                    {effectiveOutput.groupNames.map((name) => (
                      <option key={`n-${name}`} value={`name:${name}`}>
                        ${`<${name}>`}
                      </option>
                    ))}
                  </select>
                  <div className="rt-toolbar-group">
                    <button
                      type="button"
                      className="rt-btn rt-btn--subtle"
                      onClick={() =>
                        void copyTextToClipboard(
                          extractMatchesText(
                            effectiveOutput.matches,
                            effectiveExtractTarget,
                            "lines",
                          ),
                        )
                      }
                    >
                      <Copy size={13} aria-hidden="true" />
                      <span>{tr("action.copyLines")}</span>
                    </button>
                    <button
                      type="button"
                      className="rt-btn rt-btn--subtle"
                      onClick={() =>
                        void copyTextToClipboard(
                          extractMatchesText(
                            effectiveOutput.matches,
                            effectiveExtractTarget,
                            "json",
                          ),
                        )
                      }
                    >
                      <span>{tr("action.copyJson")}</span>
                    </button>
                  </div>
                </div>
              )}

            {/* Subbar for Replace / Split output */}
            {rightTab === "output" && mode === "replace" && (
              <div className="rt-right-subbar">
                <span className="rt-badge">
                  {tr("replace.summary", {
                    count: effectiveOutput?.replacementCount ?? 0,
                  })}
                </span>
                <div className="rt-toolbar-group">
                  <button
                    type="button"
                    className="rt-btn rt-btn--subtle"
                    disabled={!hasValidReplaceOutput}
                    onClick={() =>
                      hasValidReplaceOutput &&
                      void copyTextToClipboard(effectiveOutput.replacedText!)
                    }
                  >
                    <Copy size={13} aria-hidden="true" />
                    <span>{tr("action.copyResult")}</span>
                  </button>
                  <button
                    type="button"
                    className="rt-btn"
                    disabled={!hasValidReplaceOutput}
                    onClick={() =>
                      hasValidReplaceOutput &&
                      downloadTextFile(
                        effectiveOutput.replacedText!,
                        "regex-replaced.txt",
                        "text/plain;charset=utf-8",
                      )
                    }
                  >
                    <Download size={13} aria-hidden="true" />
                    <span>{tr("action.downloadTxt")}</span>
                  </button>
                  <button
                    type="button"
                    className="rt-btn"
                    disabled={!hasValidReplaceOutput}
                    onClick={() => {
                      if (!hasValidReplaceOutput) return;
                      setTestText(effectiveOutput.replacedText!);
                      toast.success(tr("toast.backfilled"));
                    }}
                  >
                    <ArrowLeftToLine size={13} aria-hidden="true" />
                    <span>{tr("action.useAsInput")}</span>
                  </button>
                </div>
              </div>
            )}

            {rightTab === "output" && mode === "split" && (
              <div className="rt-right-subbar">
                <span className="rt-badge">
                  {tr("split.summary", {
                    count: effectiveOutput?.splitParts?.length ?? 0,
                  })}
                </span>
                <div className="rt-toolbar-group">
                  <button
                    type="button"
                    className="rt-btn rt-btn--subtle"
                    disabled={!hasValidSplitOutput}
                    onClick={() =>
                      hasValidSplitOutput &&
                      void copyTextToClipboard(
                        effectiveOutput.splitParts!.map((p) => p.text).join("\n"),
                      )
                    }
                  >
                    <Copy size={13} aria-hidden="true" />
                    <span>{tr("action.copyLines")}</span>
                  </button>
                  <button
                    type="button"
                    className="rt-btn"
                    disabled={!hasValidSplitOutput}
                    onClick={() =>
                      hasValidSplitOutput &&
                      void copyTextToClipboard(
                        JSON.stringify(
                          effectiveOutput.splitParts!.map((p) => p.text),
                          null,
                          2,
                        ),
                      )
                    }
                  >
                    <span>{tr("action.copyJson")}</span>
                  </button>
                  <button
                    type="button"
                    className="rt-btn"
                    disabled={!hasValidSplitOutput}
                    onClick={() =>
                      hasValidSplitOutput &&
                      downloadTextFile(
                        JSON.stringify(
                          effectiveOutput.splitParts!.map((p) => p.text),
                          null,
                          2,
                        ),
                        "regex-split.json",
                        "application/json;charset=utf-8",
                      )
                    }
                  >
                    <Download size={13} aria-hidden="true" />
                    <span>{tr("action.downloadJson")}</span>
                  </button>
                </div>
              </div>
            )}

            <div ref={rightScrollRef} className="rt-scroll-area">
              {/* TAB: Match Details */}
              {rightTab === "matches" && (
                <>
                  {!effectiveOutput || effectiveOutput.isEmptyPattern ? (
                    <div className="rt-empty-box">{tr("matches.idle")}</div>
                  ) : effectiveOutput.matches.length === 0 ? (
                    <div className="rt-empty-box">{tr("matches.empty")}</div>
                  ) : (
                    <div className="rt-match-list">
                      {effectiveOutput.matches.map((m) => (
                        <div
                          key={m.index}
                          className={`rt-match-card${
                            selectedMatchIdx === m.index
                              ? " rt-match-card--active"
                              : ""
                          }`}
                          title={tr("matches.jumpHint")}
                          onClick={() => handleJumpToMatch(m)}
                        >
                          <div className="rt-match-head">
                            <span className="rt-match-idx">
                              #{m.index + 1}
                            </span>
                            <span>
                              Ln {m.line}, Col {m.column} · [{m.start}..{m.end}]
                            </span>
                            {m.isZeroWidth && (
                              <span className="rt-badge rt-badge--accent">
                                {tr("matches.zeroWidth")}
                              </span>
                            )}
                          </div>
                          <pre className="rt-match-value">
                            {m.isZeroWidth ? tr("matches.emptyString") : m.text}
                          </pre>
                          {m.groups.length > 0 && (
                            <div className="rt-groups-list">
                              {m.groups.map((g) => (
                                <div key={g.groupIndex} className="rt-group-row">
                                  <span className="rt-group-label">
                                    ${g.groupIndex}
                                    {g.name ? ` (${g.name})` : ""}
                                    {g.start !== undefined &&
                                    g.end !== undefined
                                      ? ` [${g.start}..${g.end}]`
                                      : ""}
                                    :
                                  </span>
                                  {!g.participated ? (
                                    <span className="rt-group-undef">
                                      {tr("matches.notParticipated")}
                                    </span>
                                  ) : g.value === "" ? (
                                    <span className="rt-badge">
                                      {tr("matches.emptyString")}
                                    </span>
                                  ) : (
                                    <span className="rt-group-val">
                                      {g.value}
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* TAB: Replace Result */}
              {rightTab === "output" && mode === "replace" && (
                <>
                  {hasValidReplaceOutput ? (
                    <pre className="rt-output-pre">
                      {effectiveOutput.replacedText}
                    </pre>
                  ) : (
                    <div className="rt-empty-box">{tr("replace.empty")}</div>
                  )}
                </>
              )}

              {/* TAB: Split Result */}
              {rightTab === "output" && mode === "split" && (
                <>
                  {hasValidSplitOutput && effectiveOutput.splitParts!.length > 0 ? (
                    <div className="rt-split-list">
                      {effectiveOutput.splitParts!.map((part) => (
                        <div key={part.index} className="rt-split-row">
                          <span className="rt-split-idx">#{part.index}</span>
                          <span className="rt-split-text">
                            {part.isEmpty ? (
                              <span className="rt-group-undef">
                                {tr("split.emptyPart")}
                              </span>
                            ) : (
                              part.text
                            )}
                          </span>
                          {part.isCapturedSeparator && (
                            <span className="rt-badge rt-badge--accent">
                              {tr("split.capturedSep")}
                            </span>
                          )}
                          <span className="rt-badge">{part.length}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rt-empty-box">{tr("split.empty")}</div>
                  )}
                </>
              )}

              {/* TAB: Syntax Explanation */}
              {rightTab === "explain" && (
                <>
                  <div className="rt-explain-flags">
                    <span className="rt-group-label">
                      {tr("explain.activeFlags")}:
                    </span>
                    {normalizedFlags ? (
                      normalizedFlags.split("").map((f) => (
                        <span
                          key={f}
                          className="rt-badge"
                          title={tr(flagToTooltipKey(f as RegexFlag))}
                        >
                          {f}
                        </span>
                      ))
                    ) : (
                      <span className="rt-group-undef">
                        {tr("explain.noFlags")}
                      </span>
                    )}
                  </div>
                  {explainTokens.length === 0 ? (
                    <div className="rt-empty-box">{tr("explain.empty")}</div>
                  ) : (
                    <div className="rt-explain-list">
                      {explainTokens.map((tok) => (
                        <div
                          key={tok.id}
                          className="rt-explain-item"
                          style={{
                            marginLeft: `${Math.min(tok.depth, 5) * 14}px`,
                          }}
                        >
                          <code className="rt-explain-token">{tok.raw}</code>
                          <div className="rt-explain-body">
                            <span className="rt-explain-title">
                              {tok.title[locale]}
                            </span>
                            <span className="rt-explain-desc">
                              {tok.description[locale]}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* TAB: Interactive Cheatsheet */}
              {rightTab === "cheatsheet" && (
                <div>
                  <p className="rt-cheat-hint">{tr("cheat.hint")}</p>
                  {CHEAT_CATEGORIES.map((cat) => {
                    const items = REGEX_CHEATSHEET.filter(
                      (item) => item.category === cat,
                    );
                    return (
                      <div key={cat} className="rt-cheat-section">
                        <h3 className="rt-cheat-heading">
                          {tr(`cheat.cat.${cat}`)}
                        </h3>
                        <div className="rt-cheat-grid">
                          {items.map((item) => {
                            const isFlag = item.category === "flags";
                            return (
                              <button
                                key={item.id}
                                type="button"
                                className="rt-cheat-card"
                                onClick={() => {
                                  if (isFlag) {
                                    handleToggleFlag(item.token as RegexFlag);
                                  } else {
                                    handleInsertSnippet(item.insertSnippet);
                                  }
                                }}
                              >
                                <div className="rt-cheat-top">
                                  <code className="rt-cheat-token">
                                    {item.token}
                                  </code>
                                  <span className="rt-cheat-label">
                                    {item.label[locale]}
                                  </span>
                                </div>
                                <span className="rt-cheat-desc">
                                  {item.description[locale]}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
