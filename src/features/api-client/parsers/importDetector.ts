/**
 * @file Automatic content type detector and dispatcher for Import flows
 * (Postman Collection v2.1, Postman Environment, and cURL commands).
 *
 * 导入内容自动识别器：自动判别 Postman Collection v2.1、Postman Environment 与 cURL 命令。
 */
import type { ApiCollection, ApiEnvironment, ApiRequest } from "../types";
import { isCurlCommand, parseCurlCommand } from "./curlParser";
import {
  isPostmanCollectionJson,
  parsePostmanCollection,
} from "./postmanCollection";
import {
  isPostmanEnvironmentJson,
  parsePostmanEnvironment,
} from "./postmanEnvironment";

export type DetectedImportKind =
  | "postman-collection"
  | "postman-environment"
  | "curl"
  | "unknown";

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
      kind: "curl";
      request: ApiRequest;
    };

/**
 * Lightweight pre-classification for live UI badge preview in the Import modal.
 */
export function detectImportKind(rawText: string): DetectedImportKind {
  const trimmed = rawText.trim();
  if (!trimmed) return "unknown";
  if (isCurlCommand(trimmed)) return "curl";
  if (trimmed.startsWith("{")) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (isPostmanCollectionJson(parsed)) return "postman-collection";
      if (isPostmanEnvironmentJson(parsed)) return "postman-environment";
    } catch {
      return "unknown";
    }
  }
  return "unknown";
}

/**
 * Parse raw text (pasted or read from file) into a typed import outcome.
 */
export function parseImportedText(rawText: string): ImportParseOutcome {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("Import content is empty.");
  }

  if (isCurlCommand(trimmed)) {
    const request = parseCurlCommand(trimmed);
    return { kind: "curl", request };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    throw new Error(
      "Unrecognized format. Provide a Postman Collection v2.1 JSON, Postman Environment JSON, or cURL command.",
    );
  }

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
}
