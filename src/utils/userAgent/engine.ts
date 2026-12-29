/**
 * @file Pure deterministic User-Agent parser engine for T-54 (FEAT-T-54).
 *
 * Implements SDD-T54 contracts:
 * - `validate54Input` (alias `validateUaInput`)
 * - `execute54` (alias `parseUserAgentAsync`)
 * - `parseUserAgent` (synchronous core)
 * - `parseUserAgentBatch` (multi-line log analysis)
 *
 * Security & privacy guarantees:
 * - 100% local in-memory execution, zero external network calls, zero storage writes,
 *   zero console logging, zero eval/DOM injection.
 * - Error objects never echo raw input snippets.
 * - Unknown dimensions explicitly report `"unknown"` and include `"INFERRED_NOT_FACT"`.
 */

import {
  BOT_RULES,
  BROWSER_RULES,
  CPU_RULES,
  DEVICE_RULES,
  ENGINE_RULES,
  OS_RULES,
} from "./rules.ts";
import {
  UA_LIMITS,
  UA_RULES_VERSION,
  type BrowserCategory,
  type ConfidenceLevel,
  type DeviceType,
  type UaBatchItem,
  type UaBatchResult,
  type UaBatchSummary,
  type UaBotInfo,
  type UaBrowserInfo,
  type UaClientHintsInfo,
  type UaConfidence,
  type UaCpuInfo,
  type UaDeviceInfo,
  type UaEngineInfo,
  type UaExecutionContext,
  type UaExportMeta,
  type UaLimitPolicy,
  type UaOsInfo,
  type UaParseInput,
  type UaParseResult,
  type UaResult,
  type UaToken,
  type UaWarningCode,
} from "./types.ts";

const ALLOWED_INPUT_KEYS = new Set<string>(["source"]);
const utf8Encoder = new TextEncoder();

export function getUtf8ByteLength(value: string): number {
  return utf8Encoder.encode(value).byteLength;
}

/**
 * Detect lone/unpaired UTF-16 surrogates (U+D800..U+DFFF without valid pair).
 */
export function hasUnpairedSurrogate(value: string): boolean {
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      if (i + 1 >= value.length) return true;
      const next = value.charCodeAt(i + 1);
      if (next < 0xdc00 || next > 0xdfff) return true;
      i += 1;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

function extractMajorVersion(version: string): string {
  if (!version || version === "unknown") return "unknown";
  const match = version.match(/^(\d+)/);
  return match ? match[1] : "unknown";
}

function normalizeVersion(
  raw: string | undefined,
  normalizeUnderscore = false,
): string {
  if (!raw) return "unknown";
  const cleaned = (normalizeUnderscore ? raw.replace(/_/g, ".") : raw).trim();
  return cleaned || "unknown";
}

/**
 * Parse RFC 9110 User-Agent product tokens: `Product/Version (comment)`.
 * Linear-time single-pass scanner; never throws.
 */
export function tokenizeUserAgent(ua: string): {
  tokens: UaToken[];
  truncated: boolean;
} {
  const tokens: UaToken[] = [];
  let truncated = false;
  const len = ua.length;
  let i = 0;

  while (i < len) {
    while (i < len && /\s/.test(ua[i])) i += 1;
    if (i >= len) break;

    if (tokens.length >= UA_LIMITS.MAX_TOKENS) {
      truncated = true;
      break;
    }

    // Standalone comment block without leading product token
    if (ua[i] === "(") {
      let depth = 0;
      const start = i + 1;
      while (i < len) {
        if (ua[i] === "(") depth += 1;
        else if (ua[i] === ")") {
          depth -= 1;
          if (depth === 0) {
            i += 1;
            break;
          }
        }
        i += 1;
      }
      const end = depth === 0 ? i - 1 : i;
      const comment = ua.slice(start, end).trim();
      if (comment) {
        if (tokens.length > 0 && !tokens[tokens.length - 1].comment) {
          tokens[tokens.length - 1].comment = comment;
        } else {
          tokens.push({ product: "(comment)", version: "", comment });
        }
      }
      continue;
    }

    // Read product[/version]
    const prodStart = i;
    while (i < len && !/\s/.test(ua[i]) && ua[i] !== "(") {
      i += 1;
    }
    const rawToken = ua.slice(prodStart, i);
    const slashIdx = rawToken.indexOf("/");
    const product = slashIdx >= 0 ? rawToken.slice(0, slashIdx) : rawToken;
    const version = slashIdx >= 0 ? rawToken.slice(slashIdx + 1) : "";

    // Skip spaces to check for immediate trailing (comment)
    while (i < len && /\s/.test(ua[i])) i += 1;
    let comment = "";
    if (i < len && ua[i] === "(") {
      let depth = 0;
      const cStart = i + 1;
      while (i < len) {
        if (ua[i] === "(") depth += 1;
        else if (ua[i] === ")") {
          depth -= 1;
          if (depth === 0) {
            i += 1;
            break;
          }
        }
        i += 1;
      }
      const cEnd = depth === 0 ? i - 1 : i;
      comment = ua.slice(cStart, cEnd).trim();
    }

    if (product || comment) {
      tokens.push({ product, version, comment });
    }
  }

  return { tokens, truncated };
}

/**
 * SDD-T54 `validate54Input`: strict DTO-T-54-IN schema, Unicode, and LimitPolicy validator.
 */
export function validate54Input(
  rawInput: unknown,
  limitPolicy?: UaLimitPolicy,
): UaResult<UaParseInput> {
  if (
    rawInput === null ||
    typeof rawInput !== "object" ||
    Array.isArray(rawInput)
  ) {
    return {
      ok: false,
      error: {
        code: "INVALID_REQUEST",
        contractCode: "ERR-002",
      },
    };
  }

  const record = rawInput as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (!ALLOWED_INPUT_KEYS.has(key)) {
      return {
        ok: false,
        error: {
          code: "UNKNOWN_OPTION",
          contractCode: "ERR-002",
          field: key,
        },
      };
    }
  }

  if (typeof record.source !== "string") {
    return {
      ok: false,
      error: {
        code: "INVALID_TYPE",
        contractCode: "ERR-001",
        field: "source",
      },
    };
  }

  const source = record.source;
  if (hasUnpairedSurrogate(source)) {
    return {
      ok: false,
      error: {
        code: "INVALID_UNICODE",
        contractCode: "ERR-002",
        field: "source",
      },
    };
  }

  const maxBytes =
    limitPolicy?.maxSingleInputBytes ?? UA_LIMITS.MAX_SINGLE_INPUT_BYTES;
  const byteLength = getUtf8ByteLength(source);
  if (byteLength > maxBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        contractCode: "ERR-007",
        field: "source",
        limit: maxBytes,
        actual: byteLength,
      },
    };
  }

  if (source.trim().length === 0) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        contractCode: "ERR-001",
        field: "source",
      },
    };
  }

  return {
    ok: true,
    result: { source },
  };
}

export const validateUaInput = validate54Input;

function detectBot(ua: string): { bot: UaBotInfo; version: string } {
  for (const rule of BOT_RULES) {
    const match = ua.match(rule.pattern);
    if (match) {
      const resolvedName =
        rule.name === "Generic Bot" && match[1] ? match[1] : rule.name;
      const version =
        rule.versionGroup && match[rule.versionGroup]
          ? match[rule.versionGroup]
          : "unknown";
      return {
        bot: {
          isBot: true,
          name: resolvedName,
          category: rule.category,
        },
        version,
      };
    }
  }
  return {
    bot: { isBot: false, name: "none", category: "none" },
    version: "unknown",
  };
}

function detectBrowser(
  ua: string,
  botInfo: UaBotInfo,
  botVersion: string,
): UaBrowserInfo {
  // CLI / HTTP libraries / pure crawlers without real browser identity
  const isCliOrLib =
    botInfo.isBot &&
    (botInfo.category === "cli" ||
      botInfo.category === "api-client" ||
      botInfo.category === "http-library");

  if (isCliOrLib) {
    return {
      name: botInfo.name,
      version: botVersion,
      major: extractMajorVersion(botVersion),
      category: "cli",
    };
  }

  for (const rule of BROWSER_RULES) {
    const match = ua.match(rule.pattern);
    if (match) {
      const version =
        rule.versionGroup && match[rule.versionGroup]
          ? normalizeVersion(match[rule.versionGroup])
          : "unknown";
      return {
        name: rule.name,
        version,
        major: extractMajorVersion(version),
        category: rule.category,
      };
    }
  }

  if (botInfo.isBot) {
    const category: BrowserCategory =
      botInfo.category === "automation" ? "headless" : "bot";
    return {
      name: botInfo.name,
      version: botVersion,
      major: extractMajorVersion(botVersion),
      category,
    };
  }

  return {
    name: "unknown",
    version: "unknown",
    major: "unknown",
    category: "unknown",
  };
}

function detectEngine(ua: string, browser: UaBrowserInfo): UaEngineInfo {
  // Modern Chromium-based browsers report AppleWebKit/537.36 + Chrome/X -> Blink
  const isBlinkBrowser =
    /\bChrome\/([\d.]+)/i.test(ua) ||
    /\bChromium\/([\d.]+)/i.test(ua) ||
    /\bHeadlessChrome\/([\d.]+)/i.test(ua) ||
    /\bEdgA?\/([\d.]+)/i.test(ua) ||
    /\bOPR\/([\d.]+)/i.test(ua);

  // iOS Chrome/Edge/Firefox use WebKit under App Store policy
  const isIosWebKitWrapper = /\b(?:CriOS|FxiOS|EdgiOS|OPiOS)\//i.test(ua);

  if (
    isBlinkBrowser &&
    !isIosWebKitWrapper &&
    /\bAppleWebKit\/537\.36/i.test(ua)
  ) {
    const chromeMatch = ua.match(
      /\b(?:Chrome|Chromium|HeadlessChrome)\/([\d.]+)/i,
    );
    return {
      name: "Blink",
      version: chromeMatch?.[1] ?? browser.version,
    };
  }

  for (const rule of ENGINE_RULES) {
    const match = ua.match(rule.pattern);
    if (match) {
      const version =
        rule.versionGroup && match[rule.versionGroup]
          ? normalizeVersion(match[rule.versionGroup])
          : "unknown";
      return {
        name: rule.name,
        version,
      };
    }
  }

  return {
    name: "unknown",
    version: "unknown",
  };
}

function detectOs(ua: string): UaOsInfo {
  for (const rule of OS_RULES) {
    const match = ua.match(rule.pattern);
    if (match) {
      let version =
        rule.versionGroup && match[rule.versionGroup]
          ? normalizeVersion(match[rule.versionGroup], rule.normalizeUnderscore)
          : "unknown";
      if (rule.versionMap && version in rule.versionMap) {
        version = rule.versionMap[version];
      }
      return {
        name: rule.name,
        version,
        platform: rule.platform,
      };
    }
  }
  return {
    name: "unknown",
    version: "unknown",
    platform: "unknown",
  };
}

function detectDevice(
  ua: string,
  botInfo: UaBotInfo,
  os: UaOsInfo,
): UaDeviceInfo {
  if (botInfo.isBot) {
    const isCli =
      botInfo.category === "cli" ||
      botInfo.category === "api-client" ||
      botInfo.category === "http-library";
    const type: DeviceType = isCli ? "cli" : "bot";
    return {
      type,
      vendor: "unknown",
      model: botInfo.name,
    };
  }

  for (const rule of DEVICE_RULES) {
    const match = ua.match(rule.pattern);
    if (match) {
      const model =
        rule.modelGroup && match[rule.modelGroup]
          ? match[rule.modelGroup].trim()
          : (rule.model ?? "unknown");
      return {
        type: rule.type,
        vendor: rule.vendor,
        model: model || "unknown",
      };
    }
  }

  if (os.platform === "desktop") {
    return { type: "desktop", vendor: "unknown", model: "unknown" };
  }
  if (os.platform === "mobile") {
    return { type: "mobile", vendor: "unknown", model: "unknown" };
  }
  if (os.platform === "tablet") {
    return { type: "tablet", vendor: "unknown", model: "unknown" };
  }

  return {
    type: "unknown",
    vendor: "unknown",
    model: "unknown",
  };
}

function detectCpu(ua: string, device: UaDeviceInfo): UaCpuInfo {
  for (const rule of CPU_RULES) {
    if (rule.pattern.test(ua)) {
      return { architecture: rule.architecture };
    }
  }
  if (
    device.vendor === "Apple" &&
    (device.model === "iPhone" || device.model === "iPad")
  ) {
    return { architecture: "arm64" };
  }
  return { architecture: "unknown" };
}

function detectClientHintsAndWarnings(
  ua: string,
  browser: UaBrowserInfo,
  os: UaOsInfo,
  bot: UaBotInfo,
  hasControlChars: boolean,
  tokensTruncated: boolean,
): { clientHints: UaClientHintsInfo; warnings: UaWarningCode[] } {
  const warnings = new Set<UaWarningCode>(["INFERRED_NOT_FACT"]);
  const frozenNotes: UaWarningCode[] = [];

  if (hasControlChars) {
    warnings.add("CONTROL_CHARS_NORMALIZED");
  }
  if (tokensTruncated) {
    warnings.add("TOKENS_TRUNCATED");
  }

  // Chromium UA-Reduction detection: Chrome/Major.0.0.0 or Android 10; K
  const hasReducedChromeVersion =
    /\b(?:Chrome|Edg|EdgA|OPR)\/\d+\.0\.0\.0\b/i.test(ua);
  const hasReducedAndroidModel = /\bAndroid\s+10;\s*K\b/i.test(ua);

  if (hasReducedChromeVersion || hasReducedAndroidModel) {
    warnings.add("UA_REDUCTION_FROZEN");
    frozenNotes.push("UA_REDUCTION_FROZEN");
  }

  if (/\bWindows\s+NT\s+10\.0\b/i.test(ua)) {
    warnings.add("WINDOWS_10_11_AMBIGUOUS");
    frozenNotes.push("WINDOWS_10_11_AMBIGUOUS");
  }

  if (/\bMac\s+OS\s+X\s+10_15_7\b/i.test(ua)) {
    warnings.add("MACOS_VERSION_FROZEN");
    frozenNotes.push("MACOS_VERSION_FROZEN");
  }

  if (
    os.name === "macOS" &&
    browser.name === "Safari" &&
    /\bMacintosh\b/i.test(ua)
  ) {
    warnings.add("IPADOS_DESKTOP_MASK");
  }

  if (bot.isBot) {
    if (
      bot.category === "cli" ||
      bot.category === "api-client" ||
      bot.category === "http-library"
    ) {
      warnings.add("CLI_OR_LIBRARY_CLIENT");
    } else {
      warnings.add("BOT_OR_AUTOMATION_DETECTED");
    }
  }

  if (browser.name === "unknown" && os.name === "unknown" && !bot.isBot) {
    warnings.add("UNRECOGNIZED_UA_FORMAT");
  }

  return {
    clientHints: {
      isFrozenUa: hasReducedChromeVersion || hasReducedAndroidModel,
      notes: frozenNotes,
    },
    warnings: Array.from(warnings),
  };
}

function evaluateConfidence(
  browser: UaBrowserInfo,
  engine: UaEngineInfo,
  os: UaOsInfo,
  device: UaDeviceInfo,
  cpu: UaCpuInfo,
  bot: UaBotInfo,
): UaConfidence {
  const matched: string[] = [];
  const unknown: string[] = [];

  if (browser.name !== "unknown") matched.push("browser");
  else unknown.push("browser");

  if (engine.name !== "unknown") matched.push("engine");
  else unknown.push("engine");

  if (os.name !== "unknown") matched.push("os");
  else unknown.push("os");

  if (device.type !== "unknown") matched.push("device");
  else unknown.push("device");

  if (cpu.architecture !== "unknown") matched.push("cpu");
  else unknown.push("cpu");

  // Compute heuristic confidence score (0-100)
  let score = 0;
  if (bot.isBot) {
    score = browser.version !== "unknown" ? 85 : 75;
  } else {
    if (browser.name !== "unknown")
      score += browser.version !== "unknown" ? 35 : 22;
    if (os.name !== "unknown") score += os.version !== "unknown" ? 30 : 20;
    if (device.type !== "unknown")
      score += device.vendor !== "unknown" ? 20 : 12;
    if (engine.name !== "unknown") score += 10;
    if (cpu.architecture !== "unknown") score += 5;
  }

  score = Math.min(100, Math.max(0, score));

  let level: ConfidenceLevel;
  if (score >= 70) level = "high";
  else if (score >= 40) level = "medium";
  else if (score > 0) level = "low";
  else level = "none";

  return {
    level,
    score,
    matchedDimensions: matched,
    unknownDimensions: unknown,
    disclaimerCode: "INFERRED_NOT_FACT",
  };
}

/**
 * Pure synchronous User-Agent parser (ALG-T-54).
 */
export function parseUserAgent(
  rawInput: UaParseInput | string,
  limitPolicy?: UaLimitPolicy,
): UaResult<UaParseResult> {
  const normalizedInput =
    typeof rawInput === "string" ? { source: rawInput } : rawInput;
  const validated = validate54Input(normalizedInput, limitPolicy);
  if (!validated.ok) return validated;

  const trimmed = validated.result.source.trim();
  // Normalize embedded CR/LF/tabs into single spaces (HTTP header folding safety)
  const hasControlChars = /[\r\n\t]/.test(trimmed);
  const cleanedUa = hasControlChars
    ? trimmed.replace(/[\r\n\t]+/g, " ").replace(/\s{2,}/g, " ")
    : trimmed;

  const { tokens, truncated } = tokenizeUserAgent(cleanedUa);
  const { bot, version: botVersion } = detectBot(cleanedUa);
  const browser = detectBrowser(cleanedUa, bot, botVersion);
  const engine = detectEngine(cleanedUa, browser);
  const os = detectOs(cleanedUa);
  const device = detectDevice(cleanedUa, bot, os);
  const cpu = detectCpu(cleanedUa, device);

  const { clientHints, warnings } = detectClientHintsAndWarnings(
    cleanedUa,
    browser,
    os,
    bot,
    hasControlChars,
    truncated,
  );
  const confidence = evaluateConfidence(browser, engine, os, device, cpu, bot);

  return {
    ok: true,
    result: {
      raw: cleanedUa,
      byteLength: getUtf8ByteLength(cleanedUa),
      browser,
      engine,
      os,
      device,
      cpu,
      bot,
      clientHints,
      tokens,
      confidence,
      rulesVersion: UA_RULES_VERSION,
      warnings,
    },
  };
}

/**
 * SDD-T54 `execute54`: async execution contract with AbortSignal cancellation check (ERR-010).
 */
export async function execute54(
  rawInput: unknown,
  context?: UaExecutionContext,
): Promise<UaResult<UaParseResult>> {
  if (context?.signal?.aborted) {
    return {
      ok: false,
      error: {
        code: "CANCELLED",
        contractCode: "ERR-010",
      },
    };
  }

  const validated = validate54Input(rawInput, context?.limitPolicy);
  if (!validated.ok) return validated;

  const parsed = parseUserAgent(validated.result, context?.limitPolicy);

  if (context?.signal?.aborted) {
    return {
      ok: false,
      error: {
        code: "CANCELLED",
        contractCode: "ERR-010",
      },
    };
  }

  return parsed;
}

export const parseUserAgentAsync = execute54;

/**
 * Batch parse multiple User-Agent lines (one UA per non-empty line).
 */
export function parseUserAgentBatch(
  rawText: string,
  limitPolicy?: UaLimitPolicy,
): UaResult<UaBatchResult> {
  if (typeof rawText !== "string") {
    return {
      ok: false,
      error: {
        code: "INVALID_TYPE",
        contractCode: "ERR-001",
        field: "source",
      },
    };
  }

  if (hasUnpairedSurrogate(rawText)) {
    return {
      ok: false,
      error: {
        code: "INVALID_UNICODE",
        contractCode: "ERR-002",
        field: "source",
      },
    };
  }

  const maxBytes =
    limitPolicy?.maxBatchInputBytes ?? UA_LIMITS.MAX_BATCH_INPUT_BYTES;
  const byteLength = getUtf8ByteLength(rawText);
  if (byteLength > maxBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        contractCode: "ERR-007",
        field: "source",
        limit: maxBytes,
        actual: byteLength,
      },
    };
  }

  const rawLines = rawText.split(/\r\n|\n|\r/);
  const nonEmptyLines: { lineNumber: number; text: string }[] = [];
  for (let i = 0; i < rawLines.length; i += 1) {
    const trimmed = rawLines[i].trim();
    if (trimmed.length > 0) {
      nonEmptyLines.push({ lineNumber: i + 1, text: trimmed });
    }
  }

  if (nonEmptyLines.length === 0) {
    return {
      ok: false,
      error: {
        code: "EMPTY_INPUT",
        contractCode: "ERR-001",
        field: "source",
      },
    };
  }

  const maxLines = limitPolicy?.maxBatchLines ?? UA_LIMITS.MAX_BATCH_LINES;
  if (nonEmptyLines.length > maxLines) {
    return {
      ok: false,
      error: {
        code: "BATCH_LINE_LIMIT",
        contractCode: "ERR-007",
        field: "source",
        limit: maxLines,
        actual: nonEmptyLines.length,
      },
    };
  }

  const items: UaBatchItem[] = [];
  const byDeviceType: Record<string, number> = {};
  const byBrowser: Record<string, number> = {};
  const byOs: Record<string, number> = {};
  let parsedCount = 0;
  let errorCount = 0;
  let botCount = 0;
  let frozenCount = 0;

  for (const entry of nonEmptyLines) {
    const res = parseUserAgent({ source: entry.text }, limitPolicy);
    if (res.ok) {
      parsedCount += 1;
      const r = res.result;
      if (r.bot.isBot) botCount += 1;
      if (r.clientHints.isFrozenUa) frozenCount += 1;
      byDeviceType[r.device.type] = (byDeviceType[r.device.type] ?? 0) + 1;
      byBrowser[r.browser.name] = (byBrowser[r.browser.name] ?? 0) + 1;
      byOs[r.os.name] = (byOs[r.os.name] ?? 0) + 1;
      items.push({
        lineNumber: entry.lineNumber,
        raw: entry.text,
        ok: true,
        result: r,
      });
    } else {
      errorCount += 1;
      items.push({
        lineNumber: entry.lineNumber,
        raw: entry.text,
        ok: false,
        error: res.error,
      });
    }
  }

  const summary: UaBatchSummary = {
    totalLines: nonEmptyLines.length,
    parsedCount,
    errorCount,
    botCount,
    frozenCount,
    byDeviceType,
    byBrowser,
    byOs,
  };

  return {
    ok: true,
    result: {
      items,
      summary,
      rulesVersion: UA_RULES_VERSION,
      warnings: ["INFERRED_NOT_FACT"],
    },
  };
}

/**
 * Format a single parse result into a clean multi-line text summary.
 */
export function formatUaSummary(result: UaParseResult): string {
  const lines = [
    `Browser: ${result.browser.name}${result.browser.version !== "unknown" ? ` ${result.browser.version}` : ""} (${result.browser.category})`,
    `Engine: ${result.engine.name}${result.engine.version !== "unknown" ? ` ${result.engine.version}` : ""}`,
    `OS: ${result.os.name}${result.os.version !== "unknown" ? ` ${result.os.version}` : ""}`,
    `Device: ${result.device.type} | Vendor: ${result.device.vendor} | Model: ${result.device.model}`,
    `CPU: ${result.cpu.architecture}`,
    `Bot / Client: ${result.bot.isBot ? `${result.bot.name} (${result.bot.category})` : "No"}`,
    `Confidence: ${result.confidence.level} (${result.confidence.score}/100) — Inferred heuristic, not verified device truth`,
    `Rules Version: ${result.rulesVersion}`,
  ];
  return lines.join("\n");
}

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Serialize batch parse results into RFC 4180 CSV (LF line endings, no BOM).
 */
export function serializeUaBatchCsv(batch: UaBatchResult): string {
  const headers = [
    "Line",
    "Browser",
    "BrowserVersion",
    "Engine",
    "OS",
    "OSVersion",
    "DeviceType",
    "DeviceVendor",
    "DeviceModel",
    "CPU",
    "IsBot",
    "BotName",
    "Confidence",
    "FrozenUA",
    "RulesVersion",
    "RawUA",
  ];
  const rows = [headers.join(",")];

  for (const item of batch.items) {
    if (item.ok && item.result) {
      const r = item.result;
      rows.push(
        [
          String(item.lineNumber),
          r.browser.name,
          r.browser.version,
          r.engine.name,
          r.os.name,
          r.os.version,
          r.device.type,
          r.device.vendor,
          r.device.model,
          r.cpu.architecture,
          r.bot.isBot ? "true" : "false",
          r.bot.isBot ? r.bot.name : "",
          `${r.confidence.level} (${r.confidence.score})`,
          r.clientHints.isFrozenUa ? "true" : "false",
          r.rulesVersion,
          r.raw,
        ]
          .map(escapeCsvCell)
          .join(","),
      );
    } else {
      rows.push(
        [
          String(item.lineNumber),
          "ERROR",
          item.error?.code ?? "ERROR",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          "",
          batch.rulesVersion,
          item.raw,
        ]
          .map(escapeCsvCell)
          .join(","),
      );
    }
  }

  return rows.join("\n");
}

export function buildUaExportMeta(format: "json" | "csv"): UaExportMeta {
  if (format === "csv") {
    return {
      filename: "user-agent-report.csv",
      mimeType: "text/csv;charset=utf-8",
    };
  }
  return {
    filename: "user-agent-report.json",
    mimeType: "application/json;charset=utf-8",
  };
}
