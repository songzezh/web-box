/**
 * @file ECMAScript RegExp flag whitelist, runtime capability detection,
 * u/v mutual exclusion, and literal/constructor serialization helpers.
 */
import {
  DEFAULT_REGEX_FLAGS,
  REGEX_FLAGS_WHITELIST,
  type RegexCapabilities,
  type RegexFlag,
  type RegexFlagsState,
} from "./types.ts";

const VALID_FLAG_SET = new Set<string>(REGEX_FLAGS_WHITELIST);

function supportsRegExpFlag(flag: string): boolean {
  try {
    void new RegExp("", flag);
    return true;
  } catch {
    return false;
  }
}

export function detectRegexCapabilities(): RegexCapabilities {
  return {
    supportsD: supportsRegExpFlag("d"),
    supportsV: supportsRegExpFlag("v"),
    hasWorker: typeof Worker === "function",
  };
}

export function createDefaultFlagsState(): RegexFlagsState {
  return { ...DEFAULT_REGEX_FLAGS };
}

export function flagsStateFromString(raw: string): RegexFlagsState {
  const next: RegexFlagsState = {
    g: false,
    i: false,
    m: false,
    s: false,
    u: false,
    y: false,
    d: false,
    v: false,
  };
  for (const ch of raw) {
    if (VALID_FLAG_SET.has(ch)) {
      next[ch as RegexFlag] = true;
    }
  }
  // Enforce ECMAScript u/v mutual exclusion (prefer v if both appear).
  if (next.u && next.v) {
    next.u = false;
  }
  return next;
}

export function serializeFlags(flags: RegexFlagsState): string {
  let out = "";
  for (const flag of REGEX_FLAGS_WHITELIST) {
    if (flags[flag]) {
      out += flag;
    }
  }
  return out;
}

export function toggleFlagWithMutualExclusion(
  current: RegexFlagsState,
  flag: RegexFlag,
): { flags: RegexFlagsState; autoDisabledFlag?: "u" | "v" } {
  const nextValue = !current[flag];
  const next: RegexFlagsState = { ...current, [flag]: nextValue };
  let autoDisabledFlag: "u" | "v" | undefined;

  if (nextValue && flag === "u" && next.v) {
    next.v = false;
    autoDisabledFlag = "v";
  } else if (nextValue && flag === "v" && next.u) {
    next.u = false;
    autoDisabledFlag = "u";
  }

  return { flags: next, autoDisabledFlag };
}

export function areFlagsDefault(flags: RegexFlagsState): boolean {
  for (const flag of REGEX_FLAGS_WHITELIST) {
    if (flags[flag] !== DEFAULT_REGEX_FLAGS[flag]) {
      return false;
    }
  }
  return true;
}

export interface ValidateFlagsOutcome {
  ok: true;
  normalizedFlags: string;
  flagsState: RegexFlagsState;
}

export interface ValidateFlagsFailure {
  ok: false;
  code: "INVALID_FLAGS" | "UNSUPPORTED_FLAG";
  flag?: string;
  detail?: string;
}

export function validateAndNormalizeFlags(
  raw: string | RegexFlagsState,
  capabilities: Pick<RegexCapabilities, "supportsD" | "supportsV"> = detectRegexCapabilities(),
): ValidateFlagsOutcome | ValidateFlagsFailure {
  const state: RegexFlagsState = {
    g: false,
    i: false,
    m: false,
    s: false,
    u: false,
    y: false,
    d: false,
    v: false,
  };

  if (typeof raw === "string") {
    const seen = new Set<string>();
    for (const ch of raw) {
      if (!VALID_FLAG_SET.has(ch)) {
        return {
          ok: false,
          code: "INVALID_FLAGS",
          flag: ch,
          detail: `Unsupported flag "${ch}"`,
        };
      }
      if (seen.has(ch)) {
        return {
          ok: false,
          code: "INVALID_FLAGS",
          flag: ch,
          detail: `Duplicate flag "${ch}"`,
        };
      }
      seen.add(ch);
      state[ch as RegexFlag] = true;
    }
  } else {
    for (const flag of REGEX_FLAGS_WHITELIST) {
      state[flag] = Boolean(raw[flag]);
    }
  }

  if (state.u && state.v) {
    return {
      ok: false,
      code: "INVALID_FLAGS",
      detail: "Flags u and v are mutually exclusive",
    };
  }

  if (state.d && !capabilities.supportsD) {
    return {
      ok: false,
      code: "UNSUPPORTED_FLAG",
      flag: "d",
    };
  }

  if (state.v && !capabilities.supportsV) {
    return {
      ok: false,
      code: "UNSUPPORTED_FLAG",
      flag: "v",
    };
  }

  return {
    ok: true,
    normalizedFlags: serializeFlags(state),
    flagsState: state,
  };
}

/**
 * Format as JavaScript regex literal `/pattern/flags`, escaping unescaped `/`
 * and line breaks safely.
 */
export function buildRegexLiteral(
  pattern: string,
  flags: string | RegexFlagsState,
): string {
  const flagStr = typeof flags === "string" ? flags : serializeFlags(flags);
  if (pattern.length === 0) {
    return `/(?:)/${flagStr}`;
  }
  let escaped = "";
  let inCharClass = false;
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === "\\" && i + 1 < pattern.length) {
      escaped += ch + pattern[i + 1];
      i++;
      continue;
    }
    if (ch === "[" && !inCharClass) {
      inCharClass = true;
      escaped += ch;
      continue;
    }
    if (ch === "]" && inCharClass) {
      inCharClass = false;
      escaped += ch;
      continue;
    }
    if (ch === "/" && !inCharClass) {
      escaped += "\\/";
      continue;
    }
    if (ch === "\n") {
      escaped += "\\n";
      continue;
    }
    if (ch === "\r") {
      escaped += "\\r";
      continue;
    }
    escaped += ch;
  }
  return `/${escaped}/${flagStr}`;
}

/**
 * Format as `new RegExp("...", "flags")` using JSON string escaping.
 */
export function buildRegExpConstructor(
  pattern: string,
  flags: string | RegexFlagsState,
): string {
  const flagStr = typeof flags === "string" ? flags : serializeFlags(flags);
  return `new RegExp(${JSON.stringify(pattern)}, ${JSON.stringify(flagStr)})`;
}
