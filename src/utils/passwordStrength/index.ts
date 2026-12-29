/**
 * @file Barrel export for T-42 Password Strength Evaluator engine (FEAT-T-42).
 */

export {
  PASSWORD_STRENGTH_LIMITS,
  PASSWORD_STRENGTH_RULES_VERSION,
  POLICY_MODES,
  type CrackScenarioId,
  type CrackTimeEstimate,
  type CrackTimeUnit,
  type DictionarySource,
  type EvaluatePasswordInput,
  type LoadedWeakDictionary,
  type PasswordComposition,
  type PasswordStrengthEmpty,
  type PasswordStrengthError,
  type PasswordStrengthErrorCode,
  type PasswordStrengthErrorOutcome,
  type PasswordStrengthEvaluation,
  type PasswordStrengthOutcome,
  type PasswordWarningCode,
  type PatternKind,
  type PatternRisk,
  type PatternToken,
  type PolicyCheckId,
  type PolicyCheckItem,
  type PolicyMode,
  type SequenceType,
  type StrengthLevel,
  type StrengthScore,
  type SuggestionCode,
  type WeakDictionaryEntry,
} from "./types.ts";

export {
  getCachedWeakDictionary,
  isWeakDictionaryLoaded,
  loadWeakDictionary,
} from "./dictionaryLoader.ts";

export {
  CRACK_SCENARIOS,
  classifyEffectiveEntropy,
  estimateCrackTimeForScenario,
  evaluatePasswordStrength,
  evaluatePasswordStrengthSync,
  hasUnpairedSurrogate,
  measureUtf8Bytes,
  parseContextWords,
} from "./engine.ts";
