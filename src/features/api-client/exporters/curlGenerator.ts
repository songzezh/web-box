/**
 * @file Multi-dialect cURL command generator supporting Bash/POSIX, Windows CMD,
 * and PowerShell (curl.exe) with configurable multiline layout, short/long flags,
 * variable substitution, sensitive masking, and redirect options.
 *
 * 多终端 cURL 生成引擎：支持 Bash/POSIX、Windows CMD 与 PowerShell（curl.exe），
 * 提供多行/单行排版、短/长参数、变量替换与敏感信息脱敏控制。
 */
import type { ApiRequest } from "../types.ts";
import { materializeRequest } from "../utils/requestExecutor.ts";
import type { VariableScope } from "../utils/variables.ts";

export type CurlTarget = "bash" | "cmd" | "powershell";

export interface CurlGenerateOptions {
  target: CurlTarget;
  /** Default true: multiline formatted command; false: single-line compact command. */
  multiline?: boolean;
  /** Default false: short flags (-X/-H/-d/-F/-L); true: long flags (--request/--header/--data-raw/--form/--location). */
  useLongFlags?: boolean;
  /** Default true: replace {{var}} with active values; false: preserve raw {{var}} placeholders. */
  resolveVariables?: boolean;
  /** Default true: replace sensitive headers and secret variable values with ***. */
  maskSecrets?: boolean;
  /** Default false: attach -L / --location to follow redirects. */
  followRedirects?: boolean;
}

export const DEFAULT_CURL_OPTIONS: Required<CurlGenerateOptions> = {
  target: "bash",
  multiline: true,
  useLongFlags: false,
  resolveVariables: true,
  maskSecrets: true,
  followRedirects: false,
};

export function getCurlTargetFileMeta(target: CurlTarget): {
  ext: string;
  mime: string;
} {
  switch (target) {
    case "cmd":
      return { ext: "bat", mime: "text/plain;charset=utf-8" };
    case "powershell":
      return { ext: "ps1", mime: "text/plain;charset=utf-8" };
    case "bash":
    default:
      return { ext: "sh", mime: "text/x-shellscript;charset=utf-8" };
  }
}

/**
 * Bash / POSIX single-quote escaping:
 * Wraps in '...' and turns internal ' into '\'' so $, `, \, %, &, |, <, >, ^,
 * Chinese characters, and newlines are never interpreted by the shell.
 */
export function escapeBashArg(value: string): string {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

/**
 * Windows CMD double-quote escaping:
 * - Wraps in "..."
 * - Escapes % as %% (CMD expands %VAR% even inside double quotes)
 * - Escapes internal " as \" (doubling preceding backslashes for C runtime argv)
 * - Collapses raw newlines to spaces (raw CR/LF terminates CMD statements)
 * - Tracks CMD quote-toggle parity caused by internal \" so &, |, <, >, ^ are
 *   caret-escaped only when CMD considers itself outside quotes (keeping URL
 *   query strings like "https://a?x=1&y=2" completely clean without stray ^).
 */
export function escapeCmdArg(value: string): string {
  const singleLine = value.replace(/\r\n/g, " ").replace(/[\r\n]/g, " ");
  let out = '"';
  let inCmdQuote = true;
  let pendingBackslashes = 0;

  for (let i = 0; i < singleLine.length; i += 1) {
    const ch = singleLine[i];

    if (ch === "\\") {
      pendingBackslashes += 1;
      continue;
    }

    if (ch === '"') {
      // Double preceding backslashes so curl.exe receives literal backslashes + escaped quote
      out += "\\".repeat(pendingBackslashes * 2 + 1) + '"';
      pendingBackslashes = 0;
      inCmdQuote = !inCmdQuote;
      continue;
    }

    if (pendingBackslashes > 0) {
      out += "\\".repeat(pendingBackslashes);
      pendingBackslashes = 0;
    }

    if (ch === "%") {
      out += "%%";
    } else if (
      !inCmdQuote &&
      (ch === "&" || ch === "|" || ch === "<" || ch === ">" || ch === "^")
    ) {
      out += `^${ch}`;
    } else {
      out += ch;
    }
  }

  // Double trailing backslashes so they don't escape the closing quote
  if (pendingBackslashes > 0) {
    out += "\\".repeat(pendingBackslashes * 2);
  }

  out += '"';
  return out;
}

/**
 * PowerShell (5.1 & 7+) quoting for native `curl.exe`:
 * - Wraps in single quotes '...' so $, `, and subexpressions are never expanded.
 * - Escapes internal ' as '' (PowerShell single-quote rule).
 * - Escapes internal " as \" (doubling preceding backslashes) so Windows PowerShell 5.1
 *   native argv passing preserves JSON double quotes when invoking curl.exe.
 */
export function escapePowerShellArg(value: string): string {
  const escapedQuotes = value.replace(/(\\*)"/g, '$1$1\\"').replace(/'/g, "''");
  return `'${escapedQuotes}'`;
}

function quoteForTarget(value: string, target: CurlTarget): string {
  switch (target) {
    case "cmd":
      return escapeCmdArg(value);
    case "powershell":
      return escapePowerShellArg(value);
    case "bash":
    default:
      return escapeBashArg(value);
  }
}

function normalizeBodyForLineMode(
  body: string,
  isJson: boolean,
  multiline: boolean,
  target: CurlTarget,
): string {
  // Windows CMD cannot carry raw newlines inside a double-quoted argument;
  // single-line mode also compacts multi-line JSON cleanly when valid.
  const mustFlatten = target === "cmd" || !multiline;
  if (!mustFlatten) return body;

  if (isJson && body.trim()) {
    try {
      return JSON.stringify(JSON.parse(body));
    } catch {
      // Preserve {{var}} or partial JSON while removing raw line breaks
      return body.replace(/\r?\n\s*/g, " ").trim();
    }
  }

  return body.replace(/\r\n/g, "\\n").replace(/[\r\n]/g, "\\n");
}

function formatUploadPath(fileName: string): string {
  const trimmed = fileName.trim();
  if (!trimmed) return "/path/to/file";
  if (trimmed.includes("/") || trimmed.includes("\\")) return trimmed;
  return `/path/to/${trimmed}`;
}

/**
 * Generate a ready-to-run cURL command for Bash/POSIX, Windows CMD, or PowerShell.
 */
export function generateCurlCommand(
  request: ApiRequest,
  scope: VariableScope,
  options: CurlGenerateOptions,
): string {
  const target = options.target;
  const multiline = options.multiline ?? DEFAULT_CURL_OPTIONS.multiline;
  const useLongFlags =
    options.useLongFlags ?? DEFAULT_CURL_OPTIONS.useLongFlags;
  const resolveVariables =
    options.resolveVariables ?? DEFAULT_CURL_OPTIONS.resolveVariables;
  const maskSecrets = options.maskSecrets ?? DEFAULT_CURL_OPTIONS.maskSecrets;
  const followRedirects =
    options.followRedirects ?? DEFAULT_CURL_OPTIONS.followRedirects;

  const materialized = materializeRequest(request, scope, {
    maskSecrets,
    resolveVariables,
  });

  const binary = target === "powershell" ? "curl.exe" : "curl";
  const quote = (v: string) => quoteForTarget(v, target);

  const methodFlag = useLongFlags ? "--request" : "-X";
  const headerFlag = useLongFlags ? "--header" : "-H";
  const locationFlag = useLongFlags ? "--location" : "-L";
  const formFlag = useLongFlags ? "--form" : "-F";

  const segments: string[] = [];

  // Command head: binary [+ -L/--location] [+ -X/--request METHOD] + URL
  const headParts: string[] = [binary];
  if (followRedirects) {
    headParts.push(locationFlag);
  }
  // Idiomatically omit -X GET when there is no request body (consistent across all targets)
  const shouldIncludeMethod = !(
    materialized.method === "GET" && materialized.bodyMode === "none"
  );
  if (shouldIncludeMethod) {
    headParts.push(methodFlag, materialized.method);
  }
  headParts.push(quote(materialized.url || "https://example.com"));
  segments.push(headParts.join(" "));

  // Headers (skip Content-Type for multipart form-data so curl sets boundary)
  for (const h of materialized.headers) {
    if (
      materialized.bodyMode === "form-data" &&
      h.key.toLowerCase() === "content-type"
    ) {
      continue;
    }
    segments.push(`${headerFlag} ${quote(`${h.key}: ${h.value}`)}`);
  }

  // Body
  if (materialized.bodyMode === "json" || materialized.bodyMode === "raw") {
    if (materialized.bodyPreview.length > 0) {
      const normalizedBody = normalizeBodyForLineMode(
        materialized.bodyPreview,
        materialized.bodyMode === "json",
        multiline,
        target,
      );
      // Use --data-raw when long flags enabled or body starts with '@' (prevents file-read ambiguity with -d)
      const dataFlag =
        useLongFlags || normalizedBody.startsWith("@") ? "--data-raw" : "-d";
      segments.push(`${dataFlag} ${quote(normalizedBody)}`);
    }
  } else if (materialized.bodyMode === "urlencoded") {
    for (const row of materialized.urlencodedRows) {
      segments.push(`--data-urlencode ${quote(`${row.key}=${row.value}`)}`);
    }
  } else if (materialized.bodyMode === "form-data") {
    for (const row of materialized.formDataRows) {
      if (row.type === "file") {
        segments.push(
          `${formFlag} ${quote(`${row.key}=@${formatUploadPath(row.fileName)}`)}`,
        );
      } else {
        segments.push(`${formFlag} ${quote(`${row.key}=${row.value}`)}`);
      }
    }
  }

  if (!multiline || segments.length <= 1) {
    return segments.join(" ");
  }

  const continuation =
    target === "cmd"
      ? " ^\n  "
      : target === "powershell"
        ? " `\n  "
        : " \\\n  ";
  return segments.join(continuation);
}
