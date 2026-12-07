/**
 * @file PowerShell HTTP script parser supporting Chrome DevTools "Copy as PowerShell",
 * Postman PowerShell exports, and handwritten scripts using Invoke-WebRequest / iwr /
 * Invoke-RestMethod / irm (as well as PowerShell `curl` alias with named parameters).
 *
 * PowerShell HTTP 请求脚本解析引擎：支持 Chrome DevTools、Postman 导出及常见手写脚本。
 */
import type { ApiRequest, KeyValueRow } from "../types.ts";
import {
  createDefaultAuth,
  createDefaultBody,
  createEmptyKeyValueRow,
  createEmptyRequest,
  normalizeHttpMethod,
} from "../utils/id.ts";
import { findForbiddenHeaders, syncParamsFromUrl } from "../utils/urlParams.ts";
import type { ParsedRequestWarnings } from "./curlParser.ts";

export type PowerShellCmdletName =
  | "Invoke-WebRequest"
  | "Invoke-RestMethod"
  | "iwr"
  | "irm"
  | "curl";

export interface PowerShellDetection {
  matched: boolean;
  cmdlet?: PowerShellCmdletName;
}

export interface PowerShellParseResult {
  request: ApiRequest;
  cmdlet: PowerShellCmdletName;
  warnings: ParsedRequestWarnings;
}

interface ParsedEntry {
  key: string;
  value: string;
}

type PsValue =
  | { kind: "string"; value: string }
  | { kind: "hashtable"; entries: ParsedEntry[] };

/**
 * Strip PowerShell block comments (<# ... #>) and line comments (# ...) outside
 * string literals and Here-Strings.
 */
function stripPowerShellComments(raw: string): string {
  const input = raw.replace(/\r\n/g, "\n");
  let out = "";
  let i = 0;

  while (i < input.length) {
    // Here-String @" ... "@ or @' ... '@
    if (
      input[i] === "@" &&
      (input[i + 1] === '"' || input[i + 1] === "'") &&
      (input[i + 2] === "\n" ||
        (input[i + 2] === " " && input.slice(i + 2).match(/^[ \t]*\n/)))
    ) {
      const quote = input[i + 1];
      const nlIdx = input.indexOf("\n", i + 2);
      if (nlIdx !== -1) {
        const endMarker = `\n${quote}@`;
        const endIdx = input.indexOf(endMarker, nlIdx);
        if (endIdx !== -1) {
          out += input.slice(i, endIdx + endMarker.length);
          i = endIdx + endMarker.length;
          continue;
        }
      }
    }

    // Block comment <# ... #>
    if (input[i] === "<" && input[i + 1] === "#") {
      const closeIdx = input.indexOf("#>", i + 2);
      if (closeIdx === -1) break;
      i = closeIdx + 2;
      continue;
    }

    // Single-quoted string
    if (input[i] === "'") {
      out += "'";
      i += 1;
      while (i < input.length) {
        if (input[i] === "'") {
          out += "'";
          if (input[i + 1] === "'") {
            out += "'";
            i += 2;
            continue;
          }
          i += 1;
          break;
        }
        out += input[i];
        i += 1;
      }
      continue;
    }

    // Double-quoted string
    if (input[i] === '"') {
      out += '"';
      i += 1;
      while (i < input.length) {
        if (input[i] === "`" && i + 1 < input.length) {
          out += input[i] + input[i + 1];
          i += 2;
          continue;
        }
        out += input[i];
        if (input[i] === '"') {
          i += 1;
          break;
        }
        i += 1;
      }
      continue;
    }

    // Line comment #
    if (input[i] === "#") {
      while (i < input.length && input[i] !== "\n") i += 1;
      continue;
    }

    out += input[i];
    i += 1;
  }

  return out;
}

/**
 * Detect whether raw text is a PowerShell HTTP request script.
 */
export function detectPowerShellScript(rawText: string): PowerShellDetection {
  const cleaned = stripPowerShellComments(rawText).trim();
  if (!cleaned) return { matched: false };

  const invokeWebMatch = /(?:^|[\n;|=]\s*)(Invoke-WebRequest)\b/i.exec(cleaned);
  if (invokeWebMatch) {
    return { matched: true, cmdlet: "Invoke-WebRequest" };
  }
  const invokeRestMatch = /(?:^|[\n;|=]\s*)(Invoke-RestMethod)\b/i.exec(
    cleaned,
  );
  if (invokeRestMatch) {
    return { matched: true, cmdlet: "Invoke-RestMethod" };
  }
  const iwrMatch = /(?:^|[\n;|=]\s*)(iwr)\s+/i.exec(cleaned);
  if (iwrMatch) {
    return { matched: true, cmdlet: "iwr" };
  }
  const irmMatch = /(?:^|[\n;|=]\s*)(irm)\s+/i.exec(cleaned);
  if (irmMatch) {
    return { matched: true, cmdlet: "irm" };
  }

  // PowerShell `curl` alias used with PowerShell named parameters (-Uri / -Headers / -WebSession)
  if (
    /(?:^|[\n;|=]\s*)curl\s+/i.test(cleaned) &&
    !/^\s*curl\.exe\b/i.test(cleaned) &&
    /(?:^|\s)-(?:Uri|Headers|Body|ContentType|WebSession|UseBasicParsing|Method)\b/i.test(
      cleaned,
    )
  ) {
    return { matched: true, cmdlet: "curl" };
  }

  return { matched: false };
}

export function isPowerShellScript(rawText: string): boolean {
  return detectPowerShellScript(rawText).matched;
}

/* ==================== String, Here-String & Hashtable Readers ==================== */

function decodeDoubleQuotedPs(inner: string): string {
  let out = "";
  for (let i = 0; i < inner.length; i += 1) {
    if (inner[i] === "`" && i + 1 < inner.length) {
      const next = inner[i + 1];
      i += 1;
      if (next === "n") out += "\n";
      else if (next === "r") out += "\r";
      else if (next === "t") out += "\t";
      else if (next === "0") out += "\0";
      else out += next;
    } else {
      out += inner[i];
    }
  }
  return out;
}

function decodeSingleQuotedPs(inner: string): string {
  return inner.replace(/''/g, "'");
}

function readSingleQuoted(
  src: string,
  start: number,
): { value: string; end: number } | null {
  if (src[start] !== "'") return null;
  let i = start + 1;
  let raw = "";
  while (i < src.length) {
    if (src[i] === "'") {
      if (src[i + 1] === "'") {
        raw += "''";
        i += 2;
        continue;
      }
      return { value: decodeSingleQuotedPs(raw), end: i + 1 };
    }
    raw += src[i];
    i += 1;
  }
  return { value: decodeSingleQuotedPs(raw), end: src.length };
}

function readDoubleQuoted(
  src: string,
  start: number,
): { value: string; end: number } | null {
  if (src[start] !== '"') return null;
  let i = start + 1;
  let raw = "";
  while (i < src.length) {
    if (src[i] === "`" && i + 1 < src.length) {
      raw += src[i] + src[i + 1];
      i += 2;
      continue;
    }
    if (src[i] === '"') {
      return { value: decodeDoubleQuotedPs(raw), end: i + 1 };
    }
    raw += src[i];
    i += 1;
  }
  return { value: decodeDoubleQuotedPs(raw), end: src.length };
}

function readHereString(
  src: string,
  start: number,
): { value: string; end: number } | null {
  if (src[start] !== "@") return null;
  const quote = src[start + 1];
  if (quote !== '"' && quote !== "'") return null;
  const afterQuote = src.indexOf("\n", start + 2);
  if (afterQuote === -1) return null;
  if (src.slice(start + 2, afterQuote).trim().length > 0) return null;

  const closing = `\n${quote}@`;
  const closeIdx = src.indexOf(closing, afterQuote);
  if (closeIdx === -1) return null;

  const content = src.slice(afterQuote + 1, closeIdx);
  const value = quote === '"' ? decodeDoubleQuotedPs(content) : content;
  return { value, end: closeIdx + closing.length };
}

function readBalanced(
  src: string,
  start: number,
  openCh: string,
  closeCh: string,
): { inner: string; end: number } | null {
  if (src[start] !== openCh) return null;
  let depth = 1;
  let i = start + 1;
  while (i < src.length && depth > 0) {
    if (src[i] === "'") {
      const s = readSingleQuoted(src, i);
      if (s) {
        i = s.end;
        continue;
      }
    }
    if (src[i] === '"') {
      const d = readDoubleQuoted(src, i);
      if (d) {
        i = d.end;
        continue;
      }
    }
    if (src[i] === openCh) depth += 1;
    else if (src[i] === closeCh) depth -= 1;
    i += 1;
  }
  return { inner: src.slice(start + 1, i - 1), end: i };
}

function skipWsAndContinuation(src: string, idx: number): number {
  let i = idx;
  while (i < src.length) {
    if (/\s/.test(src[i])) {
      i += 1;
      continue;
    }
    if (src[i] === "`") {
      let j = i + 1;
      while (j < src.length && (src[j] === " " || src[j] === "\t")) j += 1;
      if (src[j] === "\n") {
        i = j + 1;
        continue;
      }
    }
    break;
  }
  return i;
}

/**
 * Parse a PowerShell hashtable body (`"Key" = "Value"; ...` or multiline).
 */
function parseHashtableBody(body: string): ParsedEntry[] {
  const entries: ParsedEntry[] = [];
  let i = 0;

  while (i < body.length) {
    i = skipWsAndContinuation(body, i);
    while (i < body.length && (body[i] === ";" || body[i] === ",")) {
      i = skipWsAndContinuation(body, i + 1);
    }
    if (i >= body.length) break;

    // Read key (quoted or bare identifier)
    let key: string;
    if (body[i] === '"') {
      const res = readDoubleQuoted(body, i);
      if (!res) break;
      key = res.value;
      i = res.end;
    } else if (body[i] === "'") {
      const res = readSingleQuoted(body, i);
      if (!res) break;
      key = res.value;
      i = res.end;
    } else {
      const start = i;
      while (i < body.length && !/[\s=;\n}]/.test(body[i])) i += 1;
      key = body.slice(start, i).trim();
    }

    i = skipWsAndContinuation(body, i);
    if (body[i] !== "=") {
      // Skip malformed segment until separator
      while (i < body.length && body[i] !== "\n" && body[i] !== ";") i += 1;
      continue;
    }
    i = skipWsAndContinuation(body, i + 1);

    // Read value (Here-String, quoted string, nested expression, or bare scalar)
    let value = "";
    if (body[i] === "@" && (body[i + 1] === '"' || body[i + 1] === "'")) {
      const res = readHereString(body, i);
      if (res) {
        value = res.value;
        i = res.end;
      }
    } else if (body[i] === '"') {
      const res = readDoubleQuoted(body, i);
      if (res) {
        value = res.value;
        i = res.end;
      }
    } else if (body[i] === "'") {
      const res = readSingleQuoted(body, i);
      if (res) {
        value = res.value;
        i = res.end;
      }
    } else {
      const start = i;
      while (i < body.length && body[i] !== "\n" && body[i] !== ";") i += 1;
      value = body.slice(start, i).trim();
    }

    if (key) {
      entries.push({ key, value });
    }
  }

  return entries;
}

/**
 * Unwrap `[System.Text.Encoding]::UTF8.GetBytes(...)` and optional outer parentheses.
 */
function unwrapGetBytesExpression(
  expr: string,
  variables: Map<string, PsValue>,
): string | null {
  let trimmed = expr.trim();
  while (trimmed.startsWith("(") && trimmed.endsWith(")")) {
    const bal = readBalanced(trimmed, 0, "(", ")");
    if (bal && bal.end === trimmed.length) {
      trimmed = bal.inner.trim();
    } else {
      break;
    }
  }

  const getBytesMatch =
    /^\[(?:System\.Text\.)?Encoding\]::[A-Za-z0-9]+\.GetBytes\s*\(/i.exec(
      trimmed,
    );
  if (!getBytesMatch) return null;

  const parenStart = trimmed.indexOf("(", getBytesMatch.index);
  const bal = readBalanced(trimmed, parenStart, "(", ")");
  if (!bal) return null;

  const arg = bal.inner.trim();
  if (arg.startsWith('"')) {
    return readDoubleQuoted(arg, 0)?.value ?? arg;
  }
  if (arg.startsWith("'")) {
    return readSingleQuoted(arg, 0)?.value ?? arg;
  }
  if (arg.startsWith('@"') || arg.startsWith("@'")) {
    return readHereString(arg, 0)?.value ?? arg;
  }
  if (arg.startsWith("$")) {
    const looked = variables.get(arg.slice(1).toLowerCase());
    if (looked?.kind === "string") return looked.value;
  }
  return arg;
}

/**
 * Parse a PowerShell RHS value expression (Here-String, string, GetBytes, hashtable, variable, or bare literal).
 */
function parsePsExpression(
  src: string,
  start: number,
  variables: Map<string, PsValue>,
): { value: PsValue; end: number } | null {
  const i = skipWsAndContinuation(src, start);
  if (i >= src.length) return null;

  // Here-String
  if (src[i] === "@" && (src[i + 1] === '"' || src[i + 1] === "'")) {
    const res = readHereString(src, i);
    if (res) {
      return { value: { kind: "string", value: res.value }, end: res.end };
    }
  }

  // Hashtable @{ ... }
  if (src[i] === "@" && src[i + 1] === "{") {
    const bal = readBalanced(src, i + 1, "{", "}");
    if (bal) {
      let end = bal.end;
      const entries = parseHashtableBody(bal.inner);
      // Handle `@{ ... } | ConvertTo-Json`
      const afterPipe = src
        .slice(end)
        .match(/^[ \t]*\|[ \t]*ConvertTo-Json\b[^\n;]*/i);
      if (afterPipe) {
        end += afterPipe[0].length;
        const obj: Record<string, string> = {};
        for (const entry of entries) obj[entry.key] = entry.value;
        return {
          value: { kind: "string", value: JSON.stringify(obj, null, 2) },
          end,
        };
      }
      return { value: { kind: "hashtable", entries }, end };
    }
  }

  // Parenthesized expression (e.g. ([System.Text.Encoding]::UTF8.GetBytes("...")))
  if (src[i] === "(") {
    const bal = readBalanced(src, i, "(", ")");
    if (bal) {
      const unwrapped = unwrapGetBytesExpression(bal.inner, variables);
      if (unwrapped !== null) {
        return { value: { kind: "string", value: unwrapped }, end: bal.end };
      }
      // Try parsing inner value directly (e.g. ("https://..."))
      const innerVal = parsePsExpression(bal.inner, 0, variables);
      if (innerVal) {
        return { value: innerVal.value, end: bal.end };
      }
      return {
        value: { kind: "string", value: bal.inner.trim() },
        end: bal.end,
      };
    }
  }

  // Unparenthesized [System.Text.Encoding]::UTF8.GetBytes(...)
  if (src[i] === "[") {
    const rest = src.slice(i);
    const m =
      /^\[(?:System\.Text\.)?Encoding\]::[A-Za-z0-9]+\.GetBytes\s*\(/i.exec(
        rest,
      );
    if (m) {
      const parenOffset = rest.indexOf("(", m.index);
      const bal = readBalanced(src, i + parenOffset, "(", ")");
      if (bal) {
        const fullExpr = src.slice(i, bal.end);
        const unwrapped = unwrapGetBytesExpression(fullExpr, variables);
        return {
          value: { kind: "string", value: unwrapped ?? bal.inner.trim() },
          end: bal.end,
        };
      }
    }
  }

  // Quoted string
  if (src[i] === '"') {
    const res = readDoubleQuoted(src, i);
    if (res) {
      return { value: { kind: "string", value: res.value }, end: res.end };
    }
  }
  if (src[i] === "'") {
    const res = readSingleQuoted(src, i);
    if (res) {
      return { value: { kind: "string", value: res.value }, end: res.end };
    }
  }

  // Variable reference $foo
  if (src[i] === "$") {
    let j = i + 1;
    while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j += 1;
    const varName = src.slice(i + 1, j).toLowerCase();
    const stored = variables.get(varName);
    if (stored) {
      return { value: stored, end: j };
    }
    return { value: { kind: "string", value: src.slice(i, j) }, end: j };
  }

  // Bare token (stops at whitespace, semicolon, or pipe)
  let j = i;
  while (j < src.length && !/[\s;|]/.test(src[j])) j += 1;
  if (j > i) {
    return { value: { kind: "string", value: src.slice(i, j) }, end: j };
  }
  return null;
}

/**
 * Parse a PowerShell HTTP script into a detailed ApiRequest result.
 */
export function parsePowerShellScriptDetailed(
  rawText: string,
): PowerShellParseResult {
  const cleaned = stripPowerShellComments(rawText);
  const detection = detectPowerShellScript(cleaned);
  if (!detection.matched || !detection.cmdlet) {
    throw new Error(
      "Input does not contain a recognized PowerShell HTTP cmdlet (Invoke-WebRequest / Invoke-RestMethod / iwr / irm).",
    );
  }

  const variables = new Map<string, PsValue>();
  const dictHeaders = new Map<string, ParsedEntry[]>();
  let sessionUserAgent = "";
  const sessionCookies: ParsedEntry[] = [];

  // 1. Parse `$session.UserAgent = "..."`
  const uaRegex = /\$([A-Za-z_][A-Za-z0-9_]*)\.UserAgent\s*=\s*/gi;
  let uaMatch: RegExpExecArray | null = uaRegex.exec(cleaned);
  while (uaMatch !== null) {
    const expr = parsePsExpression(
      cleaned,
      uaMatch.index + uaMatch[0].length,
      variables,
    );
    if (expr?.value.kind === "string") {
      sessionUserAgent = expr.value.value;
    }
    uaMatch = uaRegex.exec(cleaned);
  }

  // 2. Parse `$session.Cookies.Add((New-Object System.Net.Cookie("name", "value", ...)))`
  const cookieCallRegex = /New-Object\s+(?:System\.Net\.)?Cookie\s*\(/gi;
  let cookieMatch: RegExpExecArray | null = cookieCallRegex.exec(cleaned);
  while (cookieMatch !== null) {
    const parenPos = cleaned.indexOf("(", cookieMatch.index);
    const bal = readBalanced(cleaned, parenPos, "(", ")");
    if (bal) {
      const first = parsePsExpression(bal.inner, 0, variables);
      if (first?.value.kind === "string") {
        let nextPos = skipWsAndContinuation(bal.inner, first.end);
        if (bal.inner[nextPos] === ",") {
          nextPos += 1;
          const second = parsePsExpression(bal.inner, nextPos, variables);
          if (second?.value.kind === "string") {
            sessionCookies.push({
              key: first.value.value,
              value: second.value.value,
            });
          }
        }
      }
    }
    cookieMatch = cookieCallRegex.exec(cleaned);
  }

  // 3. Parse `$headers.Add("Key", "Value")` (Postman PowerShell Dictionary pattern)
  const dictAddRegex = /\$([A-Za-z_][A-Za-z0-9_]*)\.Add\s*\(/gi;
  let addMatch: RegExpExecArray | null = dictAddRegex.exec(cleaned);
  while (addMatch !== null) {
    const varName = addMatch[1].toLowerCase();
    const parenPos = cleaned.indexOf("(", addMatch.index);
    const bal = readBalanced(cleaned, parenPos, "(", ")");
    if (bal) {
      const k = parsePsExpression(bal.inner, 0, variables);
      if (k?.value.kind === "string") {
        let nextPos = skipWsAndContinuation(bal.inner, k.end);
        if (bal.inner[nextPos] === ",") {
          nextPos += 1;
          const v = parsePsExpression(bal.inner, nextPos, variables);
          if (v?.value.kind === "string") {
            const list = dictHeaders.get(varName) ?? [];
            list.push({ key: k.value.value, value: v.value.value });
            dictHeaders.set(varName, list);
          }
        }
      }
    }
    addMatch = dictAddRegex.exec(cleaned);
  }

  // 4. Parse variable assignments (`$headers = @{...}`, `$body = @"..."@`, `$uri = "..."`)
  const assignRegex =
    /(?:^|[\n;])[ \t]*\$([A-Za-z_][A-Za-z0-9_]*)[ \t]*=[ \t]*/g;
  let lastParsedEnd = 0;
  let assignMatch: RegExpExecArray | null = assignRegex.exec(cleaned);
  while (assignMatch !== null) {
    if (assignMatch.index >= lastParsedEnd) {
      const varName = assignMatch[1].toLowerCase();
      const rhsStart = assignMatch.index + assignMatch[0].length;
      const rhsRest = cleaned.slice(rhsStart);
      // Skip `New-Object ...` and cmdlet response assignments (`$response = Invoke-RestMethod ...`)
      if (
        !/^(?:New-Object|Invoke-WebRequest|Invoke-RestMethod|iwr\b|irm\b)/i.test(
          rhsRest,
        )
      ) {
        const parsed = parsePsExpression(cleaned, rhsStart, variables);
        if (parsed) {
          variables.set(varName, parsed.value);
          lastParsedEnd = parsed.end;
        }
      }
    }
    assignMatch = assignRegex.exec(cleaned);
  }

  // Merge Dictionary `.Add(...)` collections into variables so `-Headers $headers` resolves seamlessly
  for (const [varName, entries] of dictHeaders.entries()) {
    const existing = variables.get(varName);
    if (existing?.kind === "hashtable") {
      variables.set(varName, {
        kind: "hashtable",
        entries: [...existing.entries, ...entries],
      });
    } else {
      variables.set(varName, { kind: "hashtable", entries });
    }
  }

  // 5. Locate the cmdlet invocation
  const cmdletRegex =
    /(?:^|[\n;|=][ \t]*)(Invoke-WebRequest|Invoke-RestMethod|iwr|irm|curl)(?=[ \t]+|`[ \t]*\n)/gi;
  const cmdletMatch = cmdletRegex.exec(cleaned);
  if (!cmdletMatch) {
    throw new Error("Could not locate PowerShell HTTP cmdlet invocation.");
  }

  let cursor = cmdletMatch.index + cmdletMatch[0].length;

  let uri = "";
  let explicitMethod: string | null = null;
  let contentTypeParam = "";
  let userAgentParam = "";
  const headerEntries: ParsedEntry[] = [];
  let bodyValue: PsValue | null = null;

  const SWITCH_FLAGS = new Set([
    "usebasicparsing",
    "skipcertificatecheck",
    "disablekeepalive",
    "preserveauthorizationonredirect",
    "allowunencryptedauthentication",
    "verbose",
    "debug",
  ]);

  const IGNORED_VALUE_FLAGS = new Set([
    "websession",
    "sessionvariable",
    "timeoutsec",
    "maximumredirection",
    "outfile",
    "infile",
    "proxy",
    "proxycredential",
    "credential",
    "certificate",
    "certificatethumbprint",
    "transferencoding",
    "authentication",
    "token",
    "erroraction",
  ]);

  // Parse cmdlet parameters until statement boundary (unescaped newline or `;` or `|`)
  while (cursor < cleaned.length) {
    // Advance horizontal whitespace & backtick continuations
    while (cursor < cleaned.length) {
      if (cleaned[cursor] === " " || cleaned[cursor] === "\t") {
        cursor += 1;
        continue;
      }
      if (cleaned[cursor] === "`") {
        let j = cursor + 1;
        while (
          j < cleaned.length &&
          (cleaned[j] === " " || cleaned[j] === "\t")
        ) {
          j += 1;
        }
        if (cleaned[j] === "\n") {
          cursor = j + 1;
          continue;
        }
      }
      break;
    }

    if (
      cursor >= cleaned.length ||
      cleaned[cursor] === "\n" ||
      cleaned[cursor] === ";" ||
      cleaned[cursor] === "|"
    ) {
      break;
    }

    // Named parameter `-Name`
    if (cleaned[cursor] === "-") {
      let j = cursor + 1;
      while (j < cleaned.length && /[A-Za-z0-9_]/.test(cleaned[j])) j += 1;
      const paramName = cleaned.slice(cursor + 1, j).toLowerCase();
      cursor = j;

      // Support `-Param:Value` syntax
      if (cleaned[cursor] === ":") {
        cursor += 1;
      }

      if (SWITCH_FLAGS.has(paramName)) {
        continue;
      }

      const val = parsePsExpression(cleaned, cursor, variables);
      if (!val) continue;
      cursor = val.end;

      if (paramName === "uri" || paramName === "url") {
        if (val.value.kind === "string") uri = val.value.value;
      } else if (paramName === "method") {
        if (val.value.kind === "string") explicitMethod = val.value.value;
      } else if (paramName === "contenttype") {
        if (val.value.kind === "string") contentTypeParam = val.value.value;
      } else if (paramName === "useragent") {
        if (val.value.kind === "string") userAgentParam = val.value.value;
      } else if (paramName === "headers") {
        if (val.value.kind === "hashtable") {
          headerEntries.push(...val.value.entries);
        }
      } else if (paramName === "body") {
        bodyValue = val.value;
      } else if (IGNORED_VALUE_FLAGS.has(paramName)) {
        // Safely ignored
      }
      continue;
    }

    // Positional argument: first positional string is URI (Postman/handwritten `Invoke-RestMethod 'https://...' -Method 'POST'`)
    const positional = parsePsExpression(cleaned, cursor, variables);
    if (!positional) break;
    cursor = positional.end;
    if (!uri && positional.value.kind === "string") {
      uri = positional.value.value;
    }
  }

  if (!uri) {
    throw new Error(
      "Could not find a target URL (-Uri) in the PowerShell script.",
    );
  }

  // Assemble headers
  const headers: KeyValueRow[] = [];
  const hasHeader = (name: string) =>
    headers.some((h) => h.key.toLowerCase() === name.toLowerCase());

  for (const entry of headerEntries) {
    if (!entry.key.trim()) continue;
    headers.push(
      createEmptyKeyValueRow({
        key: entry.key.trim(),
        value: entry.value,
        enabled: true,
      }),
    );
  }

  if (contentTypeParam && !hasHeader("Content-Type")) {
    headers.push(
      createEmptyKeyValueRow({
        key: "Content-Type",
        value: contentTypeParam,
        enabled: true,
      }),
    );
  }

  const effectiveUa = userAgentParam || sessionUserAgent;
  if (effectiveUa && !hasHeader("User-Agent")) {
    headers.push(
      createEmptyKeyValueRow({
        key: "User-Agent",
        value: effectiveUa,
        enabled: true,
      }),
    );
  }

  if (sessionCookies.length > 0 && !hasHeader("Cookie")) {
    headers.push(
      createEmptyKeyValueRow({
        key: "Cookie",
        value: sessionCookies.map((c) => `${c.key}=${c.value}`).join("; "),
        enabled: true,
      }),
    );
  }

  // Extract Bearer / Basic auth to Auth tab cleanly
  let auth = createDefaultAuth();
  const filteredHeaders: KeyValueRow[] = [];
  for (const h of headers) {
    if (auth.type === "none" && h.key.toLowerCase() === "authorization") {
      if (/^bearer\s+/i.test(h.value)) {
        auth = createDefaultAuth({
          type: "bearer",
          bearerToken: h.value.replace(/^bearer\s+/i, "").trim(),
        });
        continue;
      }
      if (/^basic\s+/i.test(h.value)) {
        try {
          const decoded = atob(h.value.replace(/^basic\s+/i, "").trim());
          const idx = decoded.indexOf(":");
          auth = createDefaultAuth({
            type: "basic",
            basicUsername: idx >= 0 ? decoded.slice(0, idx) : decoded,
            basicPassword: idx >= 0 ? decoded.slice(idx + 1) : "",
          });
          continue;
        } catch {
          // Keep raw Authorization header
        }
      }
    }
    filteredHeaders.push(h);
  }

  const contentTypeLower = (
    contentTypeParam ||
    filteredHeaders.find((h) => h.key.toLowerCase() === "content-type")
      ?.value ||
    ""
  ).toLowerCase();

  const method = explicitMethod
    ? normalizeHttpMethod(explicitMethod)
    : bodyValue
      ? "POST"
      : "GET";

  const params = syncParamsFromUrl(uri, []);
  let body = createDefaultBody({ mode: "none" });

  if (bodyValue) {
    if (bodyValue.kind === "hashtable") {
      if (contentTypeLower.includes("json")) {
        const obj: Record<string, string> = {};
        for (const e of bodyValue.entries) obj[e.key] = e.value;
        body = createDefaultBody({
          mode: "json",
          json: JSON.stringify(obj, null, 2),
        });
      } else {
        body = createDefaultBody({
          mode: "urlencoded",
          urlencoded: bodyValue.entries.map((e) =>
            createEmptyKeyValueRow({
              key: e.key,
              value: e.value,
              enabled: true,
            }),
          ),
        });
      }
    } else {
      const text = bodyValue.value;
      const trimmed = text.trim();
      const looksJson =
        contentTypeLower.includes("json") ||
        (trimmed.startsWith("{") && trimmed.endsWith("}")) ||
        (trimmed.startsWith("[") && trimmed.endsWith("]"));

      if (looksJson) {
        body = createDefaultBody({ mode: "json", json: text });
      } else if (
        contentTypeLower.includes("application/x-www-form-urlencoded")
      ) {
        const rows = text
          .split("&")
          .filter((seg) => seg.length > 0)
          .map((seg) => {
            const eqIdx = seg.indexOf("=");
            const rk = eqIdx >= 0 ? seg.slice(0, eqIdx) : seg;
            const rv = eqIdx >= 0 ? seg.slice(eqIdx + 1) : "";
            let key = rk;
            let value = rv;
            try {
              key = decodeURIComponent(rk.replace(/\+/g, " "));
              value = decodeURIComponent(rv.replace(/\+/g, " "));
            } catch {
              // Keep raw
            }
            return createEmptyKeyValueRow({ key, value, enabled: true });
          });
        body = createDefaultBody({ mode: "urlencoded", urlencoded: rows });
      } else if (contentTypeLower.includes("xml")) {
        body = createDefaultBody({
          mode: "raw",
          raw: text,
          rawLanguage: "xml",
        });
      } else if (contentTypeLower.includes("html")) {
        body = createDefaultBody({
          mode: "raw",
          raw: text,
          rawLanguage: "html",
        });
      } else {
        body = createDefaultBody({
          mode: "raw",
          raw: text,
          rawLanguage: "text",
        });
      }
    }
  }

  let requestName: string;
  try {
    const parsedUrl = new URL(uri);
    requestName = `${method} ${parsedUrl.pathname === "/" ? parsedUrl.hostname : parsedUrl.pathname}`;
  } catch {
    requestName = `${method} ${uri.slice(0, 42)}`;
  }

  const request = createEmptyRequest({
    name: requestName,
    method,
    url: uri,
    params,
    headers: filteredHeaders,
    auth,
    body,
  });

  return {
    request,
    cmdlet: detection.cmdlet,
    warnings: {
      filePlaceholders: [],
      forbiddenHeaders: findForbiddenHeaders(filteredHeaders),
    },
  };
}

export function parsePowerShellScript(rawText: string): ApiRequest {
  return parsePowerShellScriptDetailed(rawText).request;
}
