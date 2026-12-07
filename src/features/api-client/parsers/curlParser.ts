/**
 * @file Multi-dialect cURL command parser (Bash / POSIX, Windows CMD including
 * Chrome DevTools ^-escaped output, and PowerShell curl.exe) using a three-stage
 * architecture: Preprocess & Dialect Detection -> Dialect-Aware Tokenizer -> Semantic Mapping.
 *
 * 多方言 cURL 解析引擎（Bash / Windows CMD / PowerShell curl.exe）：
 * 采用「预处理与方言识别 → 词法分词 → 参数语义映射」三段式架构。
 */
import type { ApiRequest, FormDataRow, KeyValueRow } from "../types.ts";
import {
  createDefaultAuth,
  createDefaultBody,
  createEmptyFormDataRow,
  createEmptyKeyValueRow,
  createEmptyRequest,
  normalizeHttpMethod,
} from "../utils/id.ts";
import {
  generateCurlCommand,
  type CurlGenerateOptions,
  type CurlTarget,
} from "../exporters/curlGenerator.ts";
import { findForbiddenHeaders, syncParamsFromUrl } from "../utils/urlParams.ts";
import type { VariableScope } from "../utils/variables.ts";

export type CurlDialect = CurlTarget;

export interface ParsedRequestWarnings {
  filePlaceholders: string[];
  forbiddenHeaders: string[];
}

export interface CurlParseResult {
  request: ApiRequest;
  dialect: CurlDialect;
  warnings: ParsedRequestWarnings;
}

/**
 * Strip leading comment lines (# ..., REM ..., :: ...) and blank lines to isolate
 * the first command statement.
 */
export function stripLeadingShellComments(rawText: string): string {
  const lines = rawText.replace(/\r\n/g, "\n").split("\n");
  let start = 0;
  while (start < lines.length) {
    const trimmed = lines[start].trim();
    if (
      !trimmed ||
      trimmed.startsWith("#") ||
      trimmed.startsWith("::") ||
      /^rem(?:\s+|$)/i.test(trimmed)
    ) {
      start += 1;
      continue;
    }
    break;
  }
  return lines.slice(start).join("\n").trim();
}

/**
 * Check if a command starting with `curl` is actually a PowerShell Invoke-WebRequest alias
 * (e.g. `curl -Uri https://... -Headers @{...}`) rather than native cURL.
 */
function isPowerShellCurlAlias(text: string): boolean {
  if (/^\s*curl\.exe\b/i.test(text)) return false;
  return (
    /^\s*curl\s+/i.test(text) &&
    /(?:^|\s)-(?:Uri|Headers|Body|ContentType|WebSession|UseBasicParsing|Method)\b/i.test(
      text,
    )
  );
}

/**
 * Determine whether raw text contains a native cURL command (Bash, CMD, or PowerShell curl.exe).
 */
export function isCurlCommand(rawText: string): boolean {
  const cleaned = stripLeadingShellComments(rawText);
  if (!cleaned) return false;
  if (isPowerShellCurlAlias(cleaned)) return false;
  return /^curl(?:\.exe)?(?:\s+|$)/i.test(cleaned);
}

/**
 * Detect which shell dialect a cURL command was formatted for.
 */
export function detectCurlDialect(rawText: string): CurlDialect {
  const cleaned = stripLeadingShellComments(rawText);
  if (
    /^curl\.exe\b/i.test(cleaned) ||
    /`[ \t]*\r?\n/.test(cleaned) ||
    /(?:^|\s)--%(?:\s|$)/.test(cleaned) ||
    /`["$`]/.test(cleaned)
  ) {
    return "powershell";
  }

  if (
    /\^[ \t]*\r?\n/.test(cleaned) ||
    /\^["&|<>^{}]/.test(cleaned) ||
    /%%/.test(cleaned)
  ) {
    return "cmd";
  }

  return "bash";
}

/* ==================== Stage 2: Dialect-Aware Tokenizers ==================== */

function tokenizeBash(input: string): string[] {
  const tokens: string[] = [];
  let current = "";
  let inSingle = false;
  let inDouble = false;
  let inAnsiC = false;
  let hasToken = false;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];

    if (inSingle) {
      if (ch === "'") {
        inSingle = false;
      } else {
        current += ch;
      }
      continue;
    }

    if (inAnsiC) {
      if (ch === "'") {
        inAnsiC = false;
      } else if (ch === "\\" && i + 1 < input.length) {
        const next = input[i + 1];
        i += 1;
        if (next === "n") current += "\n";
        else if (next === "r") current += "\r";
        else if (next === "t") current += "\t";
        else if (next === "b") current += "\b";
        else if (next === "f") current += "\f";
        else if (next === "'" || next === '"' || next === "\\") {
          current += next;
        } else if (
          next === "x" &&
          /^[0-9a-fA-F]{2}/.test(input.slice(i + 1, i + 3))
        ) {
          current += String.fromCharCode(
            parseInt(input.slice(i + 1, i + 3), 16),
          );
          i += 2;
        } else if (
          next === "u" &&
          /^[0-9a-fA-F]{4}/.test(input.slice(i + 1, i + 5))
        ) {
          current += String.fromCharCode(
            parseInt(input.slice(i + 1, i + 5), 16),
          );
          i += 4;
        } else {
          current += next;
        }
      } else {
        current += ch;
      }
      continue;
    }

    if (inDouble) {
      if (ch === '"') {
        inDouble = false;
      } else if (ch === "\\" && i + 1 < input.length) {
        const next = input[i + 1];
        if (next === "\n") {
          i += 1; // Line continuation inside double quotes
        } else if (next === "\r" && input[i + 2] === "\n") {
          i += 2;
        } else if (
          next === '"' ||
          next === "\\" ||
          next === "$" ||
          next === "`"
        ) {
          current += next;
          i += 1;
        } else {
          current += ch;
        }
      } else {
        current += ch;
      }
      continue;
    }

    // Outside quotes: backslash-newline line continuation
    if (ch === "\\") {
      if (input[i + 1] === "\n") {
        i += 1;
        continue;
      }
      if (input[i + 1] === "\r" && input[i + 2] === "\n") {
        i += 2;
        continue;
      }
      if (i + 1 < input.length) {
        current += input[i + 1];
        hasToken = true;
        i += 1;
        continue;
      }
    }

    // Stop at unquoted inline comment after whitespace
    if (ch === "#" && !hasToken) {
      while (i < input.length && input[i] !== "\n") i += 1;
      continue;
    }

    if (/\s/.test(ch)) {
      if (hasToken) {
        tokens.push(current);
        current = "";
        hasToken = false;
      }
      continue;
    }

    if (ch === "$" && input[i + 1] === "'") {
      inAnsiC = true;
      hasToken = true;
      i += 1;
      continue;
    }

    if (ch === "'") {
      inSingle = true;
      hasToken = true;
      continue;
    }

    if (ch === '"') {
      inDouble = true;
      hasToken = true;
      continue;
    }

    current += ch;
    hasToken = true;
  }

  if (hasToken) {
    tokens.push(current);
  }
  return tokens;
}

/**
 * Windows CMD tokenizer supporting both:
 * 1) Chrome DevTools "Copy as cURL (cmd)" caret-quoted tokens (`^"..."^"` with `^\^"`, `^&`, `^{`, `^}`, `^\n\n`)
 * 2) Standard CMD double-quoted tokens (`"..."` with `\"`, `%%`, `^&`, `^|`, `^<`, `^>`, `^^`, and `^` line continuations)
 */
function tokenizeCmd(rawInput: string): string[] {
  const input = rawInput.replace(/\r\n/g, "\n");
  const tokens: string[] = [];
  let current = "";
  let hasToken = false;
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    // Skip whitespace
    if (/\s/.test(ch)) {
      if (hasToken) {
        tokens.push(current);
        current = "";
        hasToken = false;
      }
      i += 1;
      continue;
    }

    // Line continuation outside quotes: ^ followed by optional spaces + \n
    if (ch === "^") {
      let j = i + 1;
      while (j < input.length && (input[j] === " " || input[j] === "\t")) {
        j += 1;
      }
      if (input[j] === "\n") {
        if (hasToken) {
          tokens.push(current);
          current = "";
          hasToken = false;
        }
        i = j + 1;
        continue;
      }
    }

    // Case A: Chrome DevTools caret-quoted string starting with ^"
    if (ch === "^" && input[i + 1] === '"') {
      hasToken = true;
      i += 2;
      while (i < input.length) {
        // Chrome DevTools escaped quote inside JSON: ^\^"
        if (
          input[i] === "^" &&
          input[i + 1] === "\\" &&
          input[i + 2] === "^" &&
          input[i + 3] === '"'
        ) {
          current += '"';
          i += 4;
          continue;
        }
        // Chrome DevTools escaped backslash + quote: ^\^\\^" or ^\\
        if (
          input[i] === "^" &&
          input[i + 1] === "\\" &&
          input[i + 2] === "^" &&
          input[i + 3] === "\\"
        ) {
          current += "\\";
          i += 4;
          continue;
        }
        // Chrome DevTools newline encoding inside ^"..."^": ^\n\n
        if (
          input[i] === "^" &&
          input[i + 1] === "\n" &&
          input[i + 2] === "\n"
        ) {
          current += "\n";
          i += 3;
          continue;
        }
        // Line continuation inside ^"..."^": ^\n
        if (input[i] === "^" && input[i + 1] === "\n") {
          i += 2;
          continue;
        }
        // Closing ^" (when followed by whitespace, EOF, or end-of-line continuation)
        if (input[i] === "^" && input[i + 1] === '"') {
          const after = input[i + 2];
          if (after === undefined || /\s/.test(after) || after === "^") {
            i += 2;
            break;
          }
          current += '"';
          i += 2;
          continue;
        }
        // Caret escape ^<char> (e.g. ^&, ^{, ^}, ^|, ^<, ^>, ^^, ^%)
        if (input[i] === "^" && i + 1 < input.length) {
          current += input[i + 1];
          i += 2;
          continue;
        }
        // Doubled percent %%
        if (input[i] === "%" && input[i + 1] === "%") {
          current += "%";
          i += 2;
          continue;
        }
        // Standard C-runtime backslash before quote inside ^" string
        if (input[i] === "\\" && input[i + 1] === '"') {
          current += '"';
          i += 2;
          continue;
        }
        current += input[i];
        i += 1;
      }
      continue;
    }

    // Case B: Standard CMD double-quoted string "..."
    if (ch === '"') {
      hasToken = true;
      i += 1;
      let inCmdQuoteParity = true;
      while (i < input.length) {
        // Count consecutive backslashes before a quote
        if (input[i] === "\\") {
          let bsCount = 0;
          while (input[i + bsCount] === "\\") bsCount += 1;
          if (input[i + bsCount] === '"') {
            if (bsCount % 2 === 1) {
              // Escaped quote inside string: emit (k-1)/2 backslashes + "
              current += "\\".repeat((bsCount - 1) / 2) + '"';
              inCmdQuoteParity = !inCmdQuoteParity;
              i += bsCount + 1;
              continue;
            }
            // Even backslashes before closing quote: emit k/2 backslashes and close
            current += "\\".repeat(bsCount / 2);
            i += bsCount + 1;
            break;
          }
          // Backslashes not preceding a quote are literal
          current += "\\".repeat(bsCount);
          i += bsCount;
          continue;
        }

        if (input[i] === '"') {
          // Doubled "" inside CMD string or closing quote
          i += 1;
          break;
        }

        if (input[i] === "%" && input[i + 1] === "%") {
          current += "%";
          i += 2;
          continue;
        }

        if (input[i] === "^") {
          // Handle ^\n line continuation inside double quotes
          if (input[i + 1] === "\n") {
            i += 2;
            continue;
          }
          const next = input[i + 1];
          if (
            next &&
            (!inCmdQuoteParity ||
              next === "&" ||
              next === "|" ||
              next === "<" ||
              next === ">" ||
              next === "^" ||
              next === "{" ||
              next === "}" ||
              next === '"')
          ) {
            current += next;
            i += 2;
            continue;
          }
        }

        current += input[i];
        i += 1;
      }
      continue;
    }

    // Unquoted CMD characters
    if (ch === "%" && input[i + 1] === "%") {
      current += "%";
      hasToken = true;
      i += 2;
      continue;
    }
    if (ch === "^" && i + 1 < input.length) {
      current += input[i + 1];
      hasToken = true;
      i += 2;
      continue;
    }

    current += ch;
    hasToken = true;
    i += 1;
  }

  if (hasToken) {
    tokens.push(current);
  }
  return tokens;
}

/**
 * Unescape Windows C-runtime backslash-quoted JSON inside a PowerShell 5.1 single-quoted argument
 * (e.g. `'{\"key\":\"val\"}'` -> `'{"key":"val"}'`), while leaving already-unescaped JSON untouched.
 */
function unescapePsNativeArgvIfNeeded(value: string): string {
  const trimmed = value.trim();
  const looksLikeEscapedJson =
    trimmed.startsWith('{\\"') ||
    trimmed.startsWith('[\\"') ||
    trimmed.startsWith('{\n  \\"') ||
    /^\{\s*\\"/.test(trimmed);
  if (!looksLikeEscapedJson) return value;

  let out = "";
  let i = 0;
  while (i < value.length) {
    if (value[i] === "\\") {
      let bsCount = 0;
      while (value[i + bsCount] === "\\") bsCount += 1;
      if (value[i + bsCount] === '"') {
        if (bsCount % 2 === 1) {
          out += "\\".repeat((bsCount - 1) / 2) + '"';
          i += bsCount + 1;
          continue;
        }
        out += "\\".repeat(bsCount / 2) + '"';
        i += bsCount + 1;
        continue;
      }
      out += "\\".repeat(bsCount);
      i += bsCount;
      continue;
    }
    out += value[i];
    i += 1;
  }
  return out;
}

/**
 * PowerShell `curl.exe` tokenizer supporting:
 * - Backtick `` ` `` line continuations
 * - Single-quoted strings `'...'` with `''` escaping (and PS 5.1 native argv `\"` JSON restoration)
 * - Double-quoted strings `"..."` with `` `" ``, `` `$ ``, `` `n ``, `` `r ``, `` `t ``, `` `` ``, and `\"`
 * - Stop-parsing symbol `--%`
 */
function tokenizePowerShellCurl(rawInput: string): string[] {
  const input = rawInput.replace(/\r\n/g, "\n");
  const tokens: string[] = [];
  let current = "";
  let hasToken = false;
  let stopParsing = false;
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      if (hasToken) {
        if (current === "--%") {
          stopParsing = true;
        } else {
          tokens.push(current);
        }
        current = "";
        hasToken = false;
      }
      i += 1;
      continue;
    }

    // Backtick line continuation outside quotes (unless --% active)
    if (!stopParsing && ch === "`") {
      let j = i + 1;
      while (j < input.length && (input[j] === " " || input[j] === "\t")) {
        j += 1;
      }
      if (input[j] === "\n") {
        if (hasToken) {
          tokens.push(current);
          current = "";
          hasToken = false;
        }
        i = j + 1;
        continue;
      }
      if (i + 1 < input.length) {
        current += input[i + 1];
        hasToken = true;
        i += 2;
        continue;
      }
    }

    // Single-quoted PowerShell literal string
    if (!stopParsing && ch === "'") {
      hasToken = true;
      let literal = "";
      i += 1;
      while (i < input.length) {
        if (input[i] === "'") {
          if (input[i + 1] === "'") {
            literal += "'";
            i += 2;
            continue;
          }
          i += 1;
          break;
        }
        literal += input[i];
        i += 1;
      }
      current += unescapePsNativeArgvIfNeeded(literal);
      continue;
    }

    // Double-quoted PowerShell string (or Windows argv string under --%)
    if (ch === '"') {
      hasToken = true;
      i += 1;
      while (i < input.length) {
        if (!stopParsing && input[i] === "`" && i + 1 < input.length) {
          const next = input[i + 1];
          if (next === "n") current += "\n";
          else if (next === "r") current += "\r";
          else if (next === "t") current += "\t";
          else current += next;
          i += 2;
          continue;
        }
        if (input[i] === "\\") {
          let bsCount = 0;
          while (input[i + bsCount] === "\\") bsCount += 1;
          if (input[i + bsCount] === '"') {
            if (bsCount % 2 === 1) {
              current += "\\".repeat((bsCount - 1) / 2) + '"';
              i += bsCount + 1;
              continue;
            }
            current += "\\".repeat(bsCount / 2);
            i += bsCount + 1;
            break;
          }
          current += "\\".repeat(bsCount);
          i += bsCount;
          continue;
        }
        if (input[i] === '"') {
          i += 1;
          break;
        }
        current += input[i];
        i += 1;
      }
      continue;
    }

    current += ch;
    hasToken = true;
    i += 1;
  }

  if (hasToken && current !== "--%") {
    tokens.push(current);
  }
  return tokens;
}

export function tokenizeCurlCommand(
  rawInput: string,
  dialect?: CurlDialect,
): { tokens: string[]; dialect: CurlDialect } {
  const cleaned = stripLeadingShellComments(rawInput);
  const resolvedDialect = dialect ?? detectCurlDialect(cleaned);
  if (resolvedDialect === "cmd") {
    return { tokens: tokenizeCmd(cleaned), dialect: resolvedDialect };
  }
  if (resolvedDialect === "powershell") {
    return {
      tokens: tokenizePowerShellCurl(cleaned),
      dialect: resolvedDialect,
    };
  }
  return { tokens: tokenizeBash(cleaned), dialect: resolvedDialect };
}

/* ==================== Stage 3: Semantic Parameter Mapping ==================== */

const VALUE_FLAGS_TO_SKIP = new Set([
  "-o",
  "--output",
  "-m",
  "--max-time",
  "--connect-timeout",
  "-x",
  "--proxy",
  "-U",
  "--proxy-user",
  "-w",
  "--write-out",
  "-c",
  "--cookie-jar",
  "-D",
  "--dump-header",
  "--resolve",
  "--cacert",
  "--cert",
  "--key",
  "--retry",
  "--retry-delay",
  "--interface",
  "--max-redirs",
]);

function addHeaderUnique(
  headers: KeyValueRow[],
  key: string,
  value: string,
  opts?: { appendWith?: string },
): void {
  const lower = key.toLowerCase();
  if (opts?.appendWith) {
    const existing = headers.find((h) => h.key.toLowerCase() === lower);
    if (existing) {
      existing.value = existing.value
        ? `${existing.value}${opts.appendWith}${value}`
        : value;
      return;
    }
  }
  headers.push(createEmptyKeyValueRow({ key, value, enabled: true }));
}

/**
 * Parse a multi-dialect cURL command into a detailed result containing the
 * ApiRequest, detected shell dialect, and non-blocking compatibility warnings.
 */
export function parseCurlCommandDetailed(input: string): CurlParseResult {
  const { tokens, dialect } = tokenizeCurlCommand(input);
  if (tokens.length === 0 || !/^curl(?:\.exe)?$/i.test(tokens[0])) {
    throw new Error("Input does not start with a valid curl command.");
  }

  let explicitMethod: string | null = null;
  let forceGet = false;
  let forceHead = false;
  let url = "";
  const headers: KeyValueRow[] = [];
  const dataParts: string[] = [];
  const urlencodedParts: string[] = [];
  const formParts: string[] = [];
  let isJsonFlag = false;
  let auth = createDefaultAuth();

  for (let i = 1; i < tokens.length; i += 1) {
    const token = tokens[i];
    const next = () => (i + 1 < tokens.length ? tokens[++i] : "");

    if (token === "-X" || token === "--request") {
      explicitMethod = next();
      continue;
    }
    if (token.startsWith("-X") && token.length > 2) {
      explicitMethod = token.slice(2);
      continue;
    }
    if (token === "-I" || token === "--head") {
      forceHead = true;
      continue;
    }
    if (token === "-G" || token === "--get") {
      forceGet = true;
      continue;
    }
    if (token === "--url") {
      url = next();
      continue;
    }
    if (token === "-H" || token === "--header") {
      const rawHeader = next();
      const colonIdx = rawHeader.indexOf(":");
      if (colonIdx > 0) {
        const key = rawHeader.slice(0, colonIdx).trim();
        const value = rawHeader.slice(colonIdx + 1).trim();
        addHeaderUnique(headers, key, value);
      }
      continue;
    }
    if (token === "-b" || token === "--cookie") {
      const cookieVal = next();
      if (cookieVal) {
        addHeaderUnique(headers, "Cookie", cookieVal, { appendWith: "; " });
      }
      continue;
    }
    if (token === "-A" || token === "--user-agent") {
      const ua = next();
      if (ua) {
        addHeaderUnique(headers, "User-Agent", ua);
      }
      continue;
    }
    if (token === "-e" || token === "--referer") {
      const ref = next();
      if (ref) {
        addHeaderUnique(headers, "Referer", ref);
      }
      continue;
    }
    if (token === "-u" || token === "--user") {
      const creds = next();
      const colonIdx = creds.indexOf(":");
      const basicUsername = colonIdx >= 0 ? creds.slice(0, colonIdx) : creds;
      const basicPassword = colonIdx >= 0 ? creds.slice(colonIdx + 1) : "";
      auth = createDefaultAuth({
        type: "basic",
        basicUsername,
        basicPassword,
      });
      continue;
    }
    if (
      token === "-d" ||
      token === "--data" ||
      token === "--data-raw" ||
      token === "--data-binary" ||
      token === "--data-ascii"
    ) {
      dataParts.push(next());
      continue;
    }
    if (token === "--data-urlencode") {
      urlencodedParts.push(next());
      continue;
    }
    if (token === "--json") {
      isJsonFlag = true;
      dataParts.push(next());
      continue;
    }
    if (token === "-F" || token === "--form" || token === "--form-string") {
      formParts.push(next());
      continue;
    }
    if (VALUE_FLAGS_TO_SKIP.has(token)) {
      next();
      continue;
    }
    if (token.startsWith("-")) {
      // Standalone runtime flags (-L, -k, -s, -i, -v, --compressed, etc.)
      continue;
    }
    if (!url) {
      url = token;
    }
  }

  if (!url) {
    throw new Error("Could not find a URL in the cURL command.");
  }

  // --json implicitly sets Content-Type and Accept to application/json if not explicitly provided
  if (isJsonFlag) {
    if (!headers.some((h) => h.key.toLowerCase() === "content-type")) {
      headers.push(
        createEmptyKeyValueRow({
          key: "Content-Type",
          value: "application/json",
          enabled: true,
        }),
      );
    }
    if (!headers.some((h) => h.key.toLowerCase() === "accept")) {
      headers.push(
        createEmptyKeyValueRow({
          key: "Accept",
          value: "application/json",
          enabled: true,
        }),
      );
    }
  }

  // Extract Bearer/Basic Authorization header into Auth tab cleanly when auth isn't already set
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
          // Keep raw Authorization header if base64 decode fails
        }
      }
    }
    filteredHeaders.push(h);
  }

  const contentType =
    filteredHeaders
      .find((h) => h.key.toLowerCase() === "content-type")
      ?.value.toLowerCase() ?? "";

  const allDataCount = dataParts.length + urlencodedParts.length;
  let method = normalizeHttpMethod(explicitMethod ?? undefined);
  if (!explicitMethod) {
    if (forceHead) {
      method = "HEAD";
    } else if (forceGet) {
      method = "GET";
    } else if (allDataCount > 0 || formParts.length > 0) {
      method = "POST";
    } else {
      method = "GET";
    }
  }

  // Handle -G / --get with -d / --data-urlencode data appended to URL query
  let finalUrl = url;
  if (forceGet && allDataCount > 0) {
    const mergedQuery = [...dataParts, ...urlencodedParts].join("&");
    finalUrl = finalUrl.includes("?")
      ? `${finalUrl}&${mergedQuery}`
      : `${finalUrl}?${mergedQuery}`;
  }

  const params = syncParamsFromUrl(finalUrl, []);
  let body = createDefaultBody({ mode: "none" });
  const filePlaceholders: string[] = [];

  if (!forceGet && formParts.length > 0) {
    const rows: FormDataRow[] = formParts.map((part) => {
      const eqIdx = part.indexOf("=");
      const key = eqIdx >= 0 ? part.slice(0, eqIdx) : part;
      const rawVal = eqIdx >= 0 ? part.slice(eqIdx + 1) : "";
      const isFile = rawVal.startsWith("@");
      const rawPath = isFile ? rawVal.slice(1).split(";")[0] : "";
      const fileName = isFile ? (rawPath.split(/[\\/]/).pop() ?? rawPath) : "";
      if (isFile) {
        filePlaceholders.push(fileName || key);
      }
      return createEmptyFormDataRow({
        key,
        type: isFile ? "file" : "text",
        value: isFile ? "" : rawVal,
        fileName,
        file: null,
        enabled: true,
      });
    });
    body = createDefaultBody({ mode: "form-data", formData: rows });
  } else if (!forceGet && allDataCount > 0) {
    const combinedData = [...dataParts, ...urlencodedParts];
    const joined = combinedData.join("&");
    const looksLikeJson =
      isJsonFlag ||
      contentType.includes("json") ||
      (dataParts.length > 0 &&
        urlencodedParts.length === 0 &&
        ((joined.trim().startsWith("{") && joined.trim().endsWith("}")) ||
          (joined.trim().startsWith("[") && joined.trim().endsWith("]"))));

    if (looksLikeJson) {
      body = createDefaultBody({ mode: "json", json: dataParts.join("\n") });
    } else if (
      urlencodedParts.length > 0 ||
      contentType.includes("application/x-www-form-urlencoded") ||
      (dataParts.length > 1 && dataParts.every((p) => p.includes("=")))
    ) {
      const pairs =
        urlencodedParts.length > 0
          ? [...dataParts.flatMap((d) => d.split("&")), ...urlencodedParts]
          : joined.split("&");
      const rows = pairs
        .filter((p) => p.length > 0)
        .map((pair) => {
          const eqIdx = pair.indexOf("=");
          const rawKey = eqIdx >= 0 ? pair.slice(0, eqIdx) : pair;
          const rawVal = eqIdx >= 0 ? pair.slice(eqIdx + 1) : "";
          let key = rawKey;
          let value = rawVal;
          try {
            key = decodeURIComponent(rawKey.replace(/\+/g, " "));
            value = decodeURIComponent(rawVal.replace(/\+/g, " "));
          } catch {
            // Keep raw if malformed
          }
          return createEmptyKeyValueRow({ key, value, enabled: true });
        });
      body = createDefaultBody({ mode: "urlencoded", urlencoded: rows });
    } else if (contentType.includes("xml")) {
      body = createDefaultBody({
        mode: "raw",
        raw: joined,
        rawLanguage: "xml",
      });
    } else if (contentType.includes("html")) {
      body = createDefaultBody({
        mode: "raw",
        raw: joined,
        rawLanguage: "html",
      });
    } else {
      body = createDefaultBody({
        mode: "raw",
        raw: joined,
        rawLanguage: "text",
      });
    }
  }

  let requestName: string;
  try {
    const parsedUrl = new URL(finalUrl);
    requestName = `${method} ${parsedUrl.pathname === "/" ? parsedUrl.hostname : parsedUrl.pathname}`;
  } catch {
    requestName = `${method} ${finalUrl.slice(0, 42)}`;
  }

  const request = createEmptyRequest({
    name: requestName,
    method,
    url: finalUrl,
    params,
    headers: filteredHeaders,
    auth,
    body,
  });

  return {
    request,
    dialect,
    warnings: {
      filePlaceholders,
      forbiddenHeaders: findForbiddenHeaders(filteredHeaders),
    },
  };
}

/**
 * Backward-compatible helper returning only the parsed ApiRequest.
 */
export function parseCurlCommand(input: string): ApiRequest {
  return parseCurlCommandDetailed(input).request;
}

/**
 * Convert an ApiRequest into a formatted cURL command.
 * Delegates to the multi-dialect curlGenerator engine (defaults to Bash/POSIX).
 */
export function serializeRequestToCurl(
  request: ApiRequest,
  scope: VariableScope,
  options?: Partial<CurlGenerateOptions>,
): string {
  return generateCurlCommand(request, scope, {
    target: options?.target ?? "bash",
    multiline: options?.multiline,
    useLongFlags: options?.useLongFlags,
    resolveVariables: options?.resolveVariables,
    maskSecrets: options?.maskSecrets ?? true,
    followRedirects: options?.followRedirects,
  });
}
