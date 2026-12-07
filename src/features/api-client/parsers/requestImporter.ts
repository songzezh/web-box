/**
 * @file Unified format sniffer and import dispatcher for API Client.
 * Detection priority:
 * 1) Postman Collection v2.1 JSON
 * 2) Postman Environment JSON
 * 3) PowerShell HTTP scripts (Invoke-WebRequest / Invoke-RestMethod / iwr / irm / $session)
 * 4) Multi-dialect cURL commands (Bash / Windows CMD / PowerShell curl.exe)
 *
 * 统一格式自动识别与导入分发器：按优先级识别 Postman 集合/环境、PowerShell 脚本与多方言 cURL。
 */
import type { ApiCollection, ApiEnvironment, ApiRequest } from "../types.ts";
import {
  detectCurlDialect,
  isCurlCommand,
  parseCurlCommandDetailed,
  type CurlDialect,
  type ParsedRequestWarnings,
} from "./curlParser.ts";
import {
  detectPowerShellScript,
  parsePowerShellScriptDetailed,
  type PowerShellCmdletName,
} from "./powershellParser.ts";
import {
  isPostmanCollectionJson,
  parsePostmanCollection,
} from "./postmanCollection.ts";
import {
  isPostmanEnvironmentJson,
  parsePostmanEnvironment,
} from "./postmanEnvironment.ts";

export type DetectedImportKind =
  | "postman-collection"
  | "postman-environment"
  | "powershell"
  | "curl-bash"
  | "curl-cmd"
  | "curl-powershell"
  | "unknown";

export interface DetectedImportInfo {
  kind: DetectedImportKind;
  detail?: string;
}

export type ImportParseOutcome =
  | {
      kind: "postman-collection";
      collection: ApiCollection;
      requestCount: number;
      ignoredScriptCount: number;
    }
  | {
      kind: "postman-environment";
      environment: ApiEnvironment;
      variableCount: number;
    }
  | {
      kind: "powershell";
      request: ApiRequest;
      cmdlet: PowerShellCmdletName;
      warnings: ParsedRequestWarnings;
    }
  | {
      kind: "curl";
      dialect: CurlDialect;
      request: ApiRequest;
      warnings: ParsedRequestWarnings;
    };

/**
 * Lightweight pre-classification for live UI badge preview in the Import modal.
 */
export function detectImportFormat(rawText: string): DetectedImportInfo {
  const trimmed = rawText.trim();
  if (!trimmed) return { kind: "unknown" };

  // 1 & 2. Postman Collection v2.1 / Environment JSON
  if (trimmed.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (isPostmanCollectionJson(parsed)) {
        return { kind: "postman-collection" };
      }
      if (isPostmanEnvironmentJson(parsed)) {
        return { kind: "postman-environment" };
      }
    } catch {
      // Not valid JSON; continue checking script/command formats
    }
  }

  // 3. PowerShell HTTP scripts (Invoke-WebRequest / Invoke-RestMethod / iwr / irm / $session / curl -Uri)
  const ps = detectPowerShellScript(trimmed);
  if (ps.matched) {
    return { kind: "powershell", detail: ps.cmdlet };
  }

  // 4. Multi-dialect cURL (Bash / CMD / PowerShell curl.exe)
  if (isCurlCommand(trimmed)) {
    const dialect = detectCurlDialect(trimmed);
    if (dialect === "cmd") return { kind: "curl-cmd" };
    if (dialect === "powershell") return { kind: "curl-powershell" };
    return { kind: "curl-bash" };
  }

  return { kind: "unknown" };
}

export function detectImportKind(rawText: string): DetectedImportKind {
  return detectImportFormat(rawText).kind;
}

/**
 * Parse raw text (pasted or read from .json / .ps1 / .sh / .cmd / .txt file)
 * into a typed import outcome.
 */
export function parseImportedText(rawText: string): ImportParseOutcome {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("Import content is empty.");
  }

  // 1 & 2. JSON formats first
  if (trimmed.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (isPostmanCollectionJson(parsed)) {
        const result = parsePostmanCollection(parsed);
        return {
          kind: "postman-collection",
          collection: result.collection,
          requestCount: result.requestCount,
          ignoredScriptCount: result.ignoredScriptCount,
        };
      }
      if (isPostmanEnvironmentJson(parsed)) {
        const environment = parsePostmanEnvironment(parsed);
        return {
          kind: "postman-environment",
          environment,
          variableCount: environment.values.length,
        };
      }
      throw new Error(
        "JSON was parsed, but it is neither a Postman Collection v2.1 nor a Postman Environment file.",
      );
    } catch (err) {
      if (
        err instanceof Error &&
        err.message.includes("neither a Postman Collection")
      ) {
        throw err;
      }
      // Fall through to script/command parsers if JSON.parse failed
    }
  }

  // 3. PowerShell script
  if (detectPowerShellScript(trimmed).matched) {
    const result = parsePowerShellScriptDetailed(trimmed);
    return {
      kind: "powershell",
      request: result.request,
      cmdlet: result.cmdlet,
      warnings: result.warnings,
    };
  }

  // 4. Multi-dialect cURL
  if (isCurlCommand(trimmed)) {
    const result = parseCurlCommandDetailed(trimmed);
    return {
      kind: "curl",
      dialect: result.dialect,
      request: result.request,
      warnings: result.warnings,
    };
  }

  throw new Error(
    "Unrecognized format. Provide a Postman Collection v2.1 JSON, Postman Environment JSON, PowerShell script (Invoke-WebRequest / Invoke-RestMethod), or cURL command (Bash / CMD / PowerShell).",
  );
}
