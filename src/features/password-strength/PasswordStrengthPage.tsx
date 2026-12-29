/**
 * @file T-42 Password Strength Evaluator page component (FEAT-T-42).
 *
 * Security & privacy invariants:
 * - 100% pure browser-local, pure in-memory execution via `src/utils/passwordStrength/`.
 * - Self-hosted weak dictionary is lazy-loaded via local dynamic import() chunk.
 * - Zero external network requests (never queries HIBP or any breach API).
 * - Zero browser persistence (never writes to web storage or databases).
 * - Zero console logging; zero plaintext in error messages, warnings, or suggestions.
 * - Privacy Mask defaults ON: hides input plaintext AND hides all pattern fragments
 *   from DOM text, title, and aria-label attributes.
 * - Clears all password and diagnosis state from memory on Clear or unmount.
 */

import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ChevronDown,
  Eraser,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  PASSWORD_STRENGTH_LIMITS,
  POLICY_MODES,
  evaluatePasswordStrengthSync,
  getCachedWeakDictionary,
  loadWeakDictionary,
  type LoadedWeakDictionary,
  type PasswordStrengthOutcome,
  type PatternToken,
  type PolicyMode,
  type StrengthLevel,
} from "../../utils/passwordStrength/index.ts";
import {
  crackUnitKey,
  errorCodeKey,
  patternKindKey,
  patternRiskKey,
  policyCheckKey,
  scenarioLabelKey,
  scenarioRateKey,
  strengthLevelKey,
  suggestionCodeKey,
  usePasswordStrengthTranslation,
  warningCodeKey,
  type PasswordStrengthKey,
} from "./i18n";
import "./password-strength.css";

interface SamplePreset {
  id: string;
  labelKey: PasswordStrengthKey;
  descKey: PasswordStrengthKey;
  password: string;
  contextWords: string;
}

const SAMPLE_PRESETS: readonly SamplePreset[] = [
  {
    id: "fake-complex",
    labelKey: "sampleFakeComplexLabel",
    descKey: "sampleFakeComplexDesc",
    password: "P@ssw0rd2026!",
    contextWords: "",
  },
  {
    id: "keyboard-walk",
    labelKey: "sampleKeyboardLabel",
    descKey: "sampleKeyboardDesc",
    password: "Qwerty123456",
    contextWords: "",
  },
  {
    id: "strong-passphrase",
    labelKey: "samplePassphraseLabel",
    descKey: "samplePassphraseDesc",
    password: "copper-velvet-lantern-quartz-orbit-maple",
    contextWords: "",
  },
  {
    id: "high-entropy",
    labelKey: "sampleHighEntropyLabel",
    descKey: "sampleHighEntropyDesc",
    password: "k9$mX2#vQ8&nP4@wL7!z",
    contextWords: "",
  },
] as const;

function strengthSegmentCount(level: StrengthLevel): number {
  switch (level) {
    case "very-weak":
      return 1;
    case "weak":
      return 2;
    case "fair":
      return 3;
    case "strong":
      return 4;
    case "very-strong":
      return 5;
  }
}

function strengthSegmentClass(level: StrengthLevel): string {
  switch (level) {
    case "very-weak":
      return "is-error";
    case "weak":
      return "is-warning";
    case "fair":
      return "is-info";
    case "strong":
    case "very-strong":
      return "is-success";
  }
}

function strengthBadgeClass(level: StrengthLevel): string {
  switch (level) {
    case "very-weak":
      return "ps-badge--error";
    case "weak":
      return "ps-badge--warning";
    case "fair":
      return "ps-badge--info";
    case "strong":
    case "very-strong":
      return "ps-badge--success";
  }
}

function riskBadgeClass(risk: PatternToken["risk"]): string {
  if (risk === "high") return "ps-badge--error";
  if (risk === "medium") return "ps-badge--warning";
  return "ps-badge--success";
}

function countContextTokens(raw: string): number {
  if (!raw.trim()) return 0;
  return raw
    .split(/[\s,，;；\r\n]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0).length;
}

export default function PasswordStrengthPage() {
  const { resolvedTheme } = useTheme();
  const copy = useCatalogTranslation();
  const { t } = usePasswordStrengthTranslation();

  // Pure in-memory state (never persisted to browser storage or URL)
  const [password, setPassword] = useState("");
  const [contextInput, setContextInput] = useState("");
  const [policyMode, setPolicyMode] = useState<PolicyMode>("nist");
  const [masked, setMasked] = useState(true);
  const [sampleOpen, setSampleOpen] = useState(false);
  const [loadedDict, setLoadedDict] = useState<LoadedWeakDictionary | null>(
    () => getCachedWeakDictionary(),
  );
  const [dictLoadError, setDictLoadError] = useState(false);

  const deferredPassword = useDeferredValue(password);
  const deferredContext = useDeferredValue(contextInput);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const policyRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Close sample menu on outside click or Escape
  useEffect(() => {
    if (!sampleOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setSampleOpen(false);
      }
    };
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setSampleOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [sampleOpen]);

  // Lazy-load self-hosted weak dictionary chunk on first non-empty input
  useEffect(() => {
    if (deferredPassword.length === 0 || loadedDict) {
      return;
    }
    let cancelled = false;
    void loadWeakDictionary()
      .then((dict) => {
        if (!cancelled) {
          setDictLoadError(false);
          setLoadedDict(dict);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDictLoadError(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [deferredPassword.length, loadedDict]);

  const isLoadingDict =
    deferredPassword.length > 0 && !loadedDict && !dictLoadError;

  const outcome = useMemo<PasswordStrengthOutcome>(() => {
    if (deferredPassword.length === 0) {
      return {
        status: "empty",
        rulesVersion: "ps-rules-2026-candidate-v1",
      };
    }
    if (dictLoadError) {
      return {
        status: "error",
        rulesVersion: "ps-rules-2026-candidate-v1",
        error: { code: "DICTIONARY_LOAD_FAILED" },
      };
    }
    if (!loadedDict) {
      return {
        status: "empty",
        rulesVersion: "ps-rules-2026-candidate-v1",
      };
    }
    return evaluatePasswordStrengthSync(
      {
        password: deferredPassword,
        contextWords: deferredContext,
        policyMode,
      },
      loadedDict,
    );
  }, [deferredPassword, deferredContext, policyMode, loadedDict, dictLoadError]);

  const codePoints = useMemo(
    () => (outcome.status === "ok" && !masked ? Array.from(password) : []),
    [outcome.status, masked, password],
  );

  const contextCount = useMemo(
    () => countContextTokens(contextInput),
    [contextInput],
  );

  const isCleanInitialState =
    password.length === 0 &&
    contextInput.length === 0 &&
    outcome.status === "empty" &&
    !isLoadingDict &&
    policyMode === "nist";

  const handleClear = useCallback(() => {
    setPassword("");
    setContextInput("");
    setPolicyMode("nist");
    setDictLoadError(false);
    setSampleOpen(false);
    toast.success(t("toastCleared"));
  }, [t]);

  const handleLoadSample = useCallback(
    (sample: SamplePreset) => {
      setPassword(sample.password);
      setContextInput(sample.contextWords);
      setSampleOpen(false);
      toast.success(t("toastSampleLoaded"));
    },
    [t],
  );

  const handlePolicyKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, idx: number) => {
      let nextIdx: number;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        nextIdx = (idx + 1) % POLICY_MODES.length;
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        nextIdx = (idx - 1 + POLICY_MODES.length) % POLICY_MODES.length;
      } else if (event.key === "Home") {
        nextIdx = 0;
      } else if (event.key === "End") {
        nextIdx = POLICY_MODES.length - 1;
      } else {
        return;
      }
      event.preventDefault();
      setPolicyMode(POLICY_MODES[nextIdx]);
      policyRefs.current[nextIdx]?.focus();
    },
    [],
  );

  const evaluation = outcome.status === "ok" ? outcome : null;
  const nonGapWarnings = useMemo(
    () =>
      evaluation
        ? evaluation.warnings.filter((w) => w !== "PATTERN_ENTROPY_GAP")
        : [],
    [evaluation],
  );

  return (
    <ToolPageLayout
      title={copy.tool("password-strength", "name")}
      description={copy.tool("password-strength", "description")}
      className="ps-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        toastOptions={{ duration: 2200 }}
      />

      <div className="ps-shell">
        {/* Top single-row compact toolbar (<= 44px) */}
        <div className="ps-toolbar">
          <div className="ps-toolbar-group">
            <div
              className="ps-segmented"
              role="radiogroup"
              aria-label={t("policyGroupAria")}
            >
              {POLICY_MODES.map((mode, idx) => {
                const active = policyMode === mode;
                return (
                  <button
                    key={mode}
                    ref={(el) => {
                      policyRefs.current[idx] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`ps-segmented-btn${active ? " is-active" : ""}`}
                    onClick={() => setPolicyMode(mode)}
                    onKeyDown={(e) => handlePolicyKeyDown(e, idx)}
                  >
                    {mode === "nist" ? t("policyNist") : t("policyEnterprise")}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="ps-toolbar-group">
            <button
              type="button"
              className={`ps-btn${masked ? " ps-btn--active" : ""}`}
              aria-pressed={masked}
              aria-label={t("actionMaskAria")}
              onClick={() => setMasked((prev) => !prev)}
            >
              {masked ? (
                <EyeOff size={14} aria-hidden="true" />
              ) : (
                <Eye size={14} aria-hidden="true" />
              )}
              <span>{masked ? t("actionMaskOn") : t("actionMaskOff")}</span>
            </button>

            <div className="ps-dropdown" ref={dropdownRef}>
              <button
                type="button"
                className="ps-btn"
                aria-haspopup="menu"
                aria-expanded={sampleOpen}
                aria-label={t("actionSamplesAria")}
                onClick={() => setSampleOpen((prev) => !prev)}
              >
                <Sparkles size={14} aria-hidden="true" />
                <span>{t("actionSamples")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {sampleOpen && (
                <div className="ps-dropdown-menu" role="menu">
                  {SAMPLE_PRESETS.map((sample) => (
                    <button
                      key={sample.id}
                      type="button"
                      role="menuitem"
                      className="ps-dropdown-item"
                      onClick={() => handleLoadSample(sample)}
                    >
                      <span className="ps-dropdown-title">
                        {t(sample.labelKey)}
                      </span>
                      <span className="ps-dropdown-desc">
                        {t(sample.descKey)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="ps-btn"
              disabled={isCleanInitialState}
              onClick={handleClear}
            >
              <Eraser size={14} aria-hidden="true" />
              <span>{t("actionClear")}</span>
            </button>

            <span className="ps-toolbar-divider" aria-hidden="true" />
            <ToolHelpButton toolId="password-strength" />
          </div>
        </div>

        {/* Status / Error / Warning banners (zero height when idle) */}
        {isLoadingDict && (
          <div className="ps-banner ps-banner--status" role="status">
            <Loader2 size={15} className="animate-spin" aria-hidden="true" />
            <span>{t("loadingDictionaryStatus")}</span>
          </div>
        )}

        {outcome.status === "error" && (
          <div className="ps-banner ps-banner--error" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span className="ps-banner-title">{t("statusErrorTitle")}:</span>
            <span>
              {t(errorCodeKey(outcome.error.code), {
                max: outcome.error.max,
                actual: outcome.error.actual,
              })}
            </span>
          </div>
        )}

        {nonGapWarnings.length > 0 && (
          <div className="ps-banner ps-banner--warning" role="status">
            <AlertTriangle size={15} aria-hidden="true" />
            <span>
              {nonGapWarnings.map((code) => t(warningCodeKey(code))).join(" ")}
            </span>
          </div>
        )}

        {/* Dual-pane workspace */}
        <div className="ps-workspace">
          {/* Left Pane: Input, Context Words, Composition & Policy */}
          <section className="ps-pane" aria-label={t("inputPaneTitle")}>
            <div className="ps-pane-header">
              <div className="ps-pane-title-group">
                <h2 className="ps-pane-title">{t("inputPaneTitle")}</h2>
              </div>
              <span className="ps-badge ps-badge--info">
                <ShieldCheck size={12} aria-hidden="true" />
                <span>{t("privacyBadge")}</span>
              </span>
            </div>

            <div className="ps-pane-body">
              {/* Password input */}
              <div className="ps-section">
                <div className="ps-label-row">
                  <label className="ps-field-label" htmlFor="t42-password-input">
                    {t("passwordLabel")}
                  </label>
                </div>

                <div className="ps-password-wrap">
                  <input
                    id="t42-password-input"
                    name="t42-local-password-eval"
                    type={masked ? "password" : "text"}
                    className="ps-password-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t("passwordPlaceholder")}
                    autoComplete="new-password"
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="off"
                    data-1p-ignore="true"
                    data-lpignore="true"
                  />
                  <button
                    type="button"
                    className="ps-eye-btn"
                    aria-label={
                      masked ? t("toggleRevealAria") : t("toggleHideAria")
                    }
                    onClick={() => setMasked((prev) => !prev)}
                  >
                    {masked ? (
                      <Eye size={15} aria-hidden="true" />
                    ) : (
                      <EyeOff size={15} aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Compact Unicode & pool stats */}
                <div className="ps-stats-strip">
                  <span className="ps-stat-chip">
                    {t("statCodePoints", {
                      count: evaluation?.composition.codePointLength ?? 0,
                    })}
                  </span>
                  <span
                    className={`ps-stat-chip${
                      (evaluation?.composition.utf8ByteLength ?? 0) >
                      PASSWORD_STRENGTH_LIMITS.BCRYPT_BYTE_LIMIT
                        ? " is-warn"
                        : ""
                    }`}
                  >
                    {t("statUtf8Bytes", {
                      bytes: evaluation?.composition.utf8ByteLength ?? 0,
                    })}
                  </span>
                  <span className="ps-stat-chip">
                    {t("statUnique", {
                      count: evaluation?.composition.uniqueCharCount ?? 0,
                    })}
                  </span>
                  <span className="ps-stat-chip">
                    {t("statPool", {
                      pool: evaluation?.composition.poolSize ?? 0,
                    })}
                  </span>
                </div>
              </div>

              {/* Optional context exclusion words */}
              <div className="ps-section">
                <div className="ps-label-row">
                  <label className="ps-field-label" htmlFor="t42-context-input">
                    {t("contextLabel")}
                  </label>
                  <span className="ps-badge ps-tabular">
                    {t("contextBadge", {
                      count: contextCount,
                      max: PASSWORD_STRENGTH_LIMITS.MAX_CONTEXT_WORDS,
                    })}
                  </span>
                </div>
                <input
                  id="t42-context-input"
                  name="t42-local-context-words"
                  type="text"
                  className="ps-input"
                  value={contextInput}
                  onChange={(e) => setContextInput(e.target.value)}
                  placeholder={t("contextPlaceholder")}
                  autoComplete="off"
                  spellCheck={false}
                  autoCorrect="off"
                  autoCapitalize="off"
                />
                <p className="ps-helper-text">{t("contextHelper")}</p>
              </div>

              {/* Character composition 6-cell grid */}
              <div className="ps-section">
                <span className="ps-field-label">{t("compositionTitle")}</span>
                <div className="ps-comp-grid">
                  {(
                    [
                      ["compUpper", evaluation?.composition.uppercaseCount ?? 0],
                      ["compLower", evaluation?.composition.lowercaseCount ?? 0],
                      ["compDigit", evaluation?.composition.digitCount ?? 0],
                      ["compSymbol", evaluation?.composition.symbolCount ?? 0],
                      [
                        "compNonAscii",
                        evaluation?.composition.nonAsciiCount ?? 0,
                      ],
                      [
                        "compSpace",
                        evaluation?.composition.whitespaceCount ?? 0,
                      ],
                    ] as const
                  ).map(([labelKey, count]) => (
                    <div
                      key={labelKey}
                      className={`ps-comp-cell${count > 0 ? " is-present" : ""}`}
                    >
                      <span className="ps-comp-label">{t(labelKey)}</span>
                      <span className="ps-comp-val">{count}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Policy compliance checklist */}
              <div className="ps-policy-card">
                <div className="ps-card-header">
                  <h3 className="ps-card-title">
                    {policyMode === "nist"
                      ? t("policyChecklistTitleNist")
                      : t("policyChecklistTitleEnterprise")}
                  </h3>
                  {evaluation && (
                    <span
                      className={`ps-badge ${
                        evaluation.policyPassed
                          ? "ps-badge--success"
                          : "ps-badge--warning"
                      }`}
                    >
                      {evaluation.policyPassed
                        ? t("policyBadgePass")
                        : t("policyBadgeFail")}
                    </span>
                  )}
                </div>

                <ul className="ps-policy-list">
                  {evaluation ? (
                    evaluation.policyChecks.map((item) => (
                      <li
                        key={item.id}
                        className={`ps-policy-item${
                          item.passed ? " is-pass" : ""
                        }`}
                      >
                        {item.passed ? (
                          <CheckCircle2
                            size={14}
                            className="ps-policy-icon--pass"
                            aria-hidden="true"
                          />
                        ) : item.requirement === "required" ? (
                          <XCircle
                            size={14}
                            className="ps-policy-icon--fail"
                            aria-hidden="true"
                          />
                        ) : (
                          <AlertTriangle
                            size={14}
                            className="ps-policy-icon--warn"
                            aria-hidden="true"
                          />
                        )}
                        <span>{t(policyCheckKey(item.id))}</span>
                      </li>
                    ))
                  ) : (
                    (policyMode === "nist"
                      ? ([
                          "nist-min-length",
                          "nist-recommended-length",
                          "nist-no-weak-patterns",
                          "nist-no-context-words",
                          "nist-unicode-clean",
                        ] as const)
                      : ([
                          "enterprise-min-length",
                          "enterprise-uppercase",
                          "enterprise-lowercase",
                          "enterprise-digit",
                          "enterprise-symbol",
                          "enterprise-no-weak-patterns",
                        ] as const)
                    ).map((id) => (
                      <li key={id} className="ps-policy-item">
                        <span
                          aria-hidden="true"
                          style={{
                            width: 14,
                            textAlign: "center",
                            flexShrink: 0,
                          }}
                        >
                          ·
                        </span>
                        <span>{t(policyCheckKey(id))}</span>
                      </li>
                    ))
                  )}
                </ul>
              </div>
            </div>

            <div className="ps-pane-footer">{t("leftPrivacyFooter")}</div>
          </section>

          {/* Right Pane: Deep Strength Diagnostics & Pattern Breakdown */}
          <section className="ps-pane" aria-label={t("reportPaneTitle")}>
            <div className="ps-pane-header">
              <div className="ps-pane-title-group">
                <h2 className="ps-pane-title">{t("reportPaneTitle")}</h2>
              </div>
              <span className="ps-badge">{t("rulesVersionTag")}</span>
            </div>

            <div className="ps-pane-body">
              {!evaluation ? (
                <div className="ps-empty-state">
                  <ShieldCheck size={28} strokeWidth={1.5} aria-hidden="true" />
                  <p className="ps-empty-title">{t("emptyTitle")}</p>
                  <p className="ps-empty-hint">{t("emptyHint")}</p>
                  <div className="ps-cross-links">
                    <span>{t("emptyCrossToolPrefix")}</span>
                    <Link
                      className="ps-cross-link"
                      to="/tools/password-generator"
                    >
                      <span>{t("linkT09")}</span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </Link>
                    <Link
                      className="ps-cross-link"
                      to="/tools/passphrase-generator"
                    >
                      <span>{t("linkT41")}</span>
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              ) : (
                <>
                  {/* 1. Overall Strength & Dual Entropy Card */}
                  <div className="ps-card">
                    <div className="ps-card-header">
                      <span
                        className={`ps-badge ${strengthBadgeClass(
                          evaluation.level,
                        )}`}
                      >
                        {t(strengthLevelKey(evaluation.level))}
                      </span>
                      <span className="ps-entropy-sub">
                        {t("guessesLabel", {
                          log10: evaluation.guessesLog10.toFixed(1),
                        })}
                      </span>
                    </div>

                    <div
                      className="ps-meter-bars"
                      role="meter"
                      aria-valuemin={0}
                      aria-valuemax={4}
                      aria-valuenow={evaluation.score}
                      aria-valuetext={t(strengthLevelKey(evaluation.level))}
                    >
                      {[0, 1, 2, 3, 4].map((idx) => {
                        const filled =
                          idx < strengthSegmentCount(evaluation.level);
                        return (
                          <span
                            key={idx}
                            className={`ps-meter-seg${
                              filled
                                ? ` ${strengthSegmentClass(evaluation.level)}`
                                : ""
                            }`}
                          />
                        );
                      })}
                    </div>

                    <div className="ps-entropy-grid">
                      <div className="ps-entropy-box">
                        <span className="ps-entropy-label">
                          {t("effectiveEntropyLabel")}
                        </span>
                        <span className="ps-entropy-val">
                          {t("bitsUnit", {
                            bits: evaluation.effectiveEntropyBits.toFixed(1),
                          })}
                        </span>
                      </div>
                      <div className="ps-entropy-box">
                        <span className="ps-entropy-label">
                          {t("naiveEntropyLabel")}
                        </span>
                        <span className="ps-entropy-val ps-entropy-val--secondary">
                          {t("bitsUnit", {
                            bits: evaluation.naiveEntropyBits.toFixed(1),
                          })}
                        </span>
                      </div>
                    </div>

                    {evaluation.hasSignificantEntropyGap && (
                      <div className="ps-inline-alert" role="status">
                        <AlertTriangle
                          size={14}
                          style={{ flexShrink: 0, marginTop: 2 }}
                          aria-hidden="true"
                        />
                        <span>
                          {t("entropyGapWarning", {
                            gap: evaluation.entropyGapBits.toFixed(1),
                          })}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* 2. Multi-Scenario Crack-Time Table */}
                  <div className="ps-card">
                    <div className="ps-card-header">
                      <h3 className="ps-card-title">{t("crackTableTitle")}</h3>
                    </div>

                    <table className="ps-crack-table">
                      <thead>
                        <tr>
                          <th>{t("crackColScenario")}</th>
                          <th>{t("crackColRate")}</th>
                          <th>{t("crackColTime")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {evaluation.crackTimes.map((ct) => (
                          <tr key={ct.scenarioId}>
                            <td>{t(scenarioLabelKey(ct.scenarioId))}</td>
                            <td className="ps-crack-rate">
                              {t(scenarioRateKey(ct.scenarioId))}
                            </td>
                            <td>
                              {t(crackUnitKey(ct), { value: ct.value })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <p className="ps-helper-text">{t("crackDisclaimer")}</p>
                  </div>

                  {/* 3. Pattern Breakdown Visualizer (Strictly masked when masked=true) */}
                  <div className="ps-card">
                    <div className="ps-card-header">
                      <h3 className="ps-card-title">
                        {t("patternSectionTitle")}
                      </h3>
                      <span className="ps-badge ps-tabular">
                        {t("patternSegmentCount", {
                          count: evaluation.patterns.length,
                        })}
                      </span>
                    </div>

                    {masked && (
                      <p className="ps-helper-text">{t("patternMaskedNote")}</p>
                    )}

                    <div className="ps-pattern-bar" aria-hidden="true">
                      {evaluation.patterns.map((tok, idx) => (
                        <span
                          key={`${tok.start}-${tok.end}-${idx}`}
                          className={`ps-pattern-bar-seg ps-pattern-bar-seg--${tok.risk}`}
                          style={{ flexGrow: tok.length }}
                        />
                      ))}
                    </div>

                    <ul className="ps-pattern-list">
                      {evaluation.patterns.map((tok, idx) => {
                        const maskedPlaceholder = "•".repeat(
                          Math.min(tok.length, 12),
                        );
                        const fragmentText = masked
                          ? maskedPlaceholder
                          : codePoints.slice(tok.start, tok.end).join("");

                        return (
                          <li
                            key={`${tok.start}-${tok.end}-${idx}`}
                            className="ps-pattern-row"
                          >
                            <div className="ps-pattern-left">
                              <span className="ps-pattern-pos">
                                {t("patternPosRange", {
                                  start: tok.start + 1,
                                  end: tok.end,
                                })}
                              </span>
                              <span
                                className={`ps-pattern-fragment${
                                  masked ? " ps-pattern-fragment--masked" : ""
                                }`}
                              >
                                {fragmentText}
                              </span>
                              <span
                                className={`ps-badge ${riskBadgeClass(tok.risk)}`}
                              >
                                {t(patternKindKey(tok.kind))}
                              </span>
                              {tok.l33t && (
                                <span className="ps-badge ps-badge--warning">
                                  {t("patternTagL33t")}
                                </span>
                              )}
                              {tok.reversed && (
                                <span className="ps-badge ps-badge--warning">
                                  {t("patternTagReversed")}
                                </span>
                              )}
                              {tok.keyboardName === "qwerty" && (
                                <span className="ps-badge">
                                  {t("patternTagQwerty")}
                                </span>
                              )}
                              {tok.keyboardName === "numpad" && (
                                <span className="ps-badge">
                                  {t("patternTagNumpad")}
                                </span>
                              )}
                              {tok.turns !== undefined && (
                                <span className="ps-badge ps-tabular">
                                  {t("patternTagTurns", { turns: tok.turns })}
                                </span>
                              )}
                              {tok.repeatCount !== undefined && (
                                <span className="ps-badge ps-tabular">
                                  {t("patternTagRepeat", {
                                    count: tok.repeatCount,
                                  })}
                                </span>
                              )}
                              {tok.ascending !== undefined && (
                                <span className="ps-badge">
                                  {tok.ascending
                                    ? t("patternTagAsc")
                                    : t("patternTagDesc")}
                                </span>
                              )}
                            </div>

                            <div className="ps-pattern-meta">
                              <span>
                                {t("patternGuessesShort", {
                                  log10: tok.guessesLog10.toFixed(1),
                                })}
                              </span>
                              <span>·</span>
                              <span>{t(patternRiskKey(tok.risk))}</span>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  {/* 4. Actionable Recommendations */}
                  <div className="ps-card">
                    <div className="ps-card-header">
                      <h3 className="ps-card-title">{t("suggestionsTitle")}</h3>
                    </div>

                    <ul className="ps-suggestion-list">
                      {evaluation.suggestions.map((code) => {
                        const isStrong = code === "STRONG_KEEP_UNIQUE_2FA";
                        return (
                          <li
                            key={code}
                            className={`ps-suggestion-item${
                              isStrong ? " is-strong" : ""
                            }`}
                          >
                            {isStrong ? (
                              <CheckCircle2
                                size={15}
                                style={{ flexShrink: 0, marginTop: 2 }}
                                aria-hidden="true"
                              />
                            ) : (
                              <AlertTriangle
                                size={15}
                                style={{
                                  flexShrink: 0,
                                  marginTop: 2,
                                  color: "var(--color-warning)",
                                }}
                                aria-hidden="true"
                              />
                            )}
                            <span>{t(suggestionCodeKey(code))}</span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </>
              )}
            </div>
          </section>
        </div>
      </div>
    </ToolPageLayout>
  );
}
