/**
 * @file cURL command parser (supports Chrome DevTools bash/cmd/PowerShell copy formats)
 * and cURL command exporter (with variable substitution and optional sensitive data masking).
 *
 * cURL 命令解析与导出模块：支持 Chrome DevTools 复制的 cURL 命令回填请求区，
 * 并可将当前请求导出为已替换变量的 cURL 命令（受控于脱敏开关）。
 */
import type { ApiRequest, FormDataRow, KeyValueRow } from "../types";
import {
  createDefaultAuth,
  createDefaultBody,
  createEmptyFormDataRow,
  createEmptyKeyValueRow,
  createEmptyRequest,
  normalizeHttpMethod,
} from "../utils/id";
import { materializeRequest } from "../utils/requestExecutor";
import { syncParamsFromUrl } from "../utils/urlParams";
import type { VariableScope } from "../utils/variables";

/**
 * Tokenize a shell command string handling single quotes, double quotes,
 * ANSI-C $'...' strings, and line continuations (\, ^, `).
 */
function tokenizeShellCommand(input: string): string[] {
  // Normalize Windows cmd (^), PowerShell (`), and POSIX (\) line continuations
  const normalized = input
    .replace(/\\\r?\n/g, " ")
    .replace(/\^\r?\n/g, " ")
    .replace(/`\r?\n/g, " ")
    .trim();

  const tokens: string[] = [];
  let current = "";
  let inSingle = false;
  let inDouble = false;
  let inAnsiC = false;
  let hasToken = false;

  for (let i = 0; i < normalized.length; i += 1) {
    const ch = normalized[i];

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
      } else if (ch === "\\" && i + 1 < normalized.length) {
        const next = normalized[i + 1];
        i += 1;
        if (next === "n") current += "\n";
        else if (next === "r") current += "\r";
        else if (next === "t") current += "\t";
        else current += next;
      } else {
        current += ch;
      }
      continue;
    }

    if (inDouble) {
      if (ch === '"') {
        inDouble = false;
      } else if (ch === "\\" && i + 1 < normalized.length) {
        const next = normalized[i + 1];
        if (next === '"' || next === "\\" || next === "$" || next === "`") {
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

    if (/\s/.test(ch)) {
      if (hasToken) {
        tokens.push(current);
        current = "";
        hasToken = false;
      }
      continue;
    }

    if (ch === "$" && normalized[i + 1] === "'") {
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

    if (ch === "\\" && i + 1 < normalized.length) {
      current += normalized[i + 1];
      hasToken = true;
      i += 1;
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

export function isCurlCommand(text: string): boolean {
  return /^\s*curl(?:\.exe)?\s+/i.test(text);
}

/**
 * Parse a cURL command string into an ApiRequest object.
 */
export function parseCurlCommand(input: string): ApiRequest {
  const tokens = tokenizeShellCommand(input);
  if (tokens.length === 0 || !/^curl(?:\.exe)?$/i.test(tokens[0])) {
    throw new Error("Input does not start with a valid curl command.");
  }

  let explicitMethod: string | null = null;
  let forceGet = false;
  let url = "";
  const headers: KeyValueRow[] = [];
  const dataParts: string[] = [];
  const formParts: string[] = [];
  let isJsonFlag = false;
  let isUrlEncodedData = false;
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
        headers.push(createEmptyKeyValueRow({ key, value, enabled: true }));
      }
      continue;
    }
    if (token === "-b" || token === "--cookie") {
      const cookieVal = next();
      if (cookieVal) {
        headers.push(
          createEmptyKeyValueRow({
            key: "Cookie",
            value: cookieVal,
            enabled: true,
          }),
        );
      }
      continue;
    }
    if (token === "-A" || token === "--user-agent") {
      const ua = next();
      if (ua) {
        headers.push(
          createEmptyKeyValueRow({
            key: "User-Agent",
            value: ua,
            enabled: true,
          }),
        );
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
      isUrlEncodedData = true;
      dataParts.push(next());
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

    // Flags with an argument we safely skip
    if (
      token === "-o" ||
      token === "--output" ||
      token === "-m" ||
      token === "--max-time" ||
      token === "--connect-timeout" ||
      token === "-e" ||
      token === "--referer" ||
      token === "-x" ||
      token === "--proxy"
    ) {
      const skipped = next();
      if (token === "-e" || token === "--referer") {
        headers.push(
          createEmptyKeyValueRow({
            key: "Referer",
            value: skipped,
            enabled: true,
          }),
        );
      }
      continue;
    }

    // Standalone flags without arguments
    if (token.startsWith("-")) {
      continue;
    }

    // First positional non-flag argument is the URL
    if (!url) {
      url = token;
    }
  }

  if (!url) {
    throw new Error("Could not find a URL in the cURL command.");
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

  let method = normalizeHttpMethod(explicitMethod ?? undefined);
  if (!explicitMethod) {
    if (forceGet) {
      method = "GET";
    } else if (dataParts.length > 0 || formParts.length > 0) {
      method = "POST";
    } else {
      method = "GET";
    }
  }

  // Handle -G with -d data appended to URL query
  let finalUrl = url;
  if (forceGet && dataParts.length > 0) {
    const joined = dataParts.join("&");
    finalUrl = finalUrl.includes("?")
      ? `${finalUrl}&${joined}`
      : `${finalUrl}?${joined}`;
  }

  const params = syncParamsFromUrl(finalUrl, []);
  let body = createDefaultBody({ mode: "none" });

  if (!forceGet && formParts.length > 0) {
    const rows: FormDataRow[] = formParts.map((part) => {
      const eqIdx = part.indexOf("=");
      const key = eqIdx >= 0 ? part.slice(0, eqIdx) : part;
      const val = eqIdx >= 0 ? part.slice(eqIdx + 1) : "";
      const isFile = val.startsWith("@");
      return createEmptyFormDataRow({
        key,
        type: isFile ? "file" : "text",
        value: isFile ? "" : val,
        fileName: isFile ? (val.slice(1).split(/[\\/]/).pop() ?? "") : "",
        file: null,
        enabled: true,
      });
    });
    body = createDefaultBody({ mode: "form-data", formData: rows });
  } else if (!forceGet && dataParts.length > 0) {
    const joined = dataParts.join("&");
    const looksLikeJson =
      isJsonFlag ||
      contentType.includes("json") ||
      (joined.trim().startsWith("{") && joined.trim().endsWith("}")) ||
      (joined.trim().startsWith("[") && joined.trim().endsWith("]"));

    if (looksLikeJson) {
      body = createDefaultBody({ mode: "json", json: dataParts.join("\n") });
    } else if (
      isUrlEncodedData ||
      contentType.includes("application/x-www-form-urlencoded")
    ) {
      const rows = joined.split("&").map((pair) => {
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

  let requestName = "Imported cURL";
  try {
    const parsedUrl = new URL(finalUrl);
    requestName = `${method} ${parsedUrl.pathname === "/" ? parsedUrl.hostname : parsedUrl.pathname}`;
  } catch {
    requestName = `${method} ${finalUrl.slice(0, 42)}`;
  }

  return createEmptyRequest({
    name: requestName,
    method,
    url: finalUrl,
    params,
    headers: filteredHeaders,
    auth,
    body,
  });
}

function shellEscapeSingle(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

/**
 * Convert an ApiRequest into a formatted cURL command with resolved variables
 * and optional sensitive header / secret variable masking.
 */
export function serializeRequestToCurl(
  request: ApiRequest,
  scope: VariableScope,
  options?: { maskSecrets?: boolean },
): string {
  const maskSecrets = options?.maskSecrets ?? true;
  const materialized = materializeRequest(request, scope, { maskSecrets });
  const lines: string[] = [
    `curl --location --request ${materialized.method} ${shellEscapeSingle(materialized.url || "https://example.com")}`,
  ];

  for (const h of materialized.headers) {
    if (
      materialized.bodyMode === "form-data" &&
      h.key.toLowerCase() === "content-type"
    ) {
      continue;
    }
    lines.push(`  --header ${shellEscapeSingle(`${h.key}: ${h.value}`)}`);
  }

  if (materialized.bodyMode === "json" || materialized.bodyMode === "raw") {
    if (materialized.bodyPreview.length > 0) {
      lines.push(`  --data-raw ${shellEscapeSingle(materialized.bodyPreview)}`);
    }
  } else if (materialized.bodyMode === "urlencoded") {
    if (materialized.bodyPreview.length > 0) {
      lines.push(`  --data ${shellEscapeSingle(materialized.bodyPreview)}`);
    }
  } else if (materialized.bodyMode === "form-data") {
    for (const row of request.body.formData) {
      if (!row.enabled || !row.key.trim()) continue;
      if (row.type === "file") {
        const name = row.file?.name || row.fileName || "file";
        lines.push(
          `  --form ${shellEscapeSingle(`${row.key.trim()}=@${name}`)}`,
        );
      } else {
        const lineMatch = materialized.bodyPreview
          .split("\n")
          .find((l) => l.startsWith(`${row.key.trim()}: `));
        const val = lineMatch
          ? lineMatch.slice(row.key.trim().length + 2)
          : row.value;
        lines.push(`  --form ${shellEscapeSingle(`${row.key.trim()}=${val}`)}`);
      }
    }
  }

  return lines.join(" \\\n");
}
