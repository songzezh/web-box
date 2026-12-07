/**
 * @file Single-request debug report exporter (Markdown & JSON) with default-ON
 * sensitive header & secret variable masking, plus raw response file extension mapping.
 *
 * 单次调试报告（Markdown / JSON）与原始响应体导出模块：默认开启敏感头与 secret 变量脱敏。
 */
import type { ApiRequest, ApiResponseData, ResponseHeader } from "../types";
import {
  formatBytes,
  formatDuration,
  formatTimestampForFile,
  formatXmlOrHtml,
  sanitizeFilename,
} from "../utils/formatters";
import { materializeRequest } from "../utils/requestExecutor";
import {
  isSensitiveHeaderKey,
  maskSecretValuesInText,
  type VariableScope,
} from "../utils/variables";

export interface DebugReportOptions {
  request: ApiRequest;
  response: ApiResponseData | null;
  scope: VariableScope;
  environmentName: string | null;
  maskSecrets: boolean;
}

function maskHeaders(
  headers: ResponseHeader[],
  secretValues: string[],
  maskSecrets: boolean,
): ResponseHeader[] {
  if (!maskSecrets) return headers;
  return headers.map((h) => ({
    key: h.key,
    value: isSensitiveHeaderKey(h.key)
      ? "***"
      : maskSecretValuesInText(h.value, secretValues),
  }));
}

function formatResponseBodyForReport(
  response: ApiResponseData,
  secretValues: string[],
  maskSecrets: boolean,
): string {
  if (response.bodyKind === "image") {
    return `[Image binary response: ${response.contentType || "image/*"}, ${formatBytes(response.sizeBytes)}]`;
  }
  if (response.bodyKind === "binary") {
    return `[Binary response: ${response.contentType || "application/octet-stream"}, ${formatBytes(response.sizeBytes)}]`;
  }

  let formatted = response.bodyText;
  if (response.bodyKind === "json" && formatted.trim()) {
    try {
      formatted = JSON.stringify(JSON.parse(formatted), null, 2);
    } catch {
      // Keep original text
    }
  } else if (
    (response.bodyKind === "xml" || response.bodyKind === "html") &&
    formatted.trim()
  ) {
    formatted = formatXmlOrHtml(formatted);
  }

  if (maskSecrets) {
    formatted = maskSecretValuesInText(formatted, secretValues);
  }
  return formatted;
}

/**
 * Generate a Markdown debug report containing request context and response snapshot.
 */
export function buildMarkdownReport(options: DebugReportOptions): string {
  const { request, response, scope, environmentName, maskSecrets } = options;
  const materialized = materializeRequest(request, scope, { maskSecrets });
  const lines: string[] = [];

  lines.push(`# API Debug Report: ${request.name || "Untitled Request"}`);
  lines.push("");
  lines.push(`- **Generated At**: ${new Date().toISOString()}`);
  lines.push(`- **Environment**: ${environmentName ?? "None"}`);
  lines.push(
    `- **Sensitive Masking**: ${maskSecrets ? "Enabled (***)" : "Disabled"}`,
  );
  lines.push("");

  lines.push("## Request");
  lines.push("");
  lines.push(`- **Method**: \`${materialized.method}\``);
  lines.push(`- **URL**: \`${materialized.url || "(empty)"}\``);
  lines.push("");

  lines.push("### Request Headers");
  lines.push("");
  if (materialized.headers.length === 0) {
    lines.push("_None_");
  } else {
    lines.push("| Header | Value |");
    lines.push("| --- | --- |");
    for (const h of materialized.headers) {
      const safeVal = h.value.replace(/\|/g, "\\|");
      lines.push(`| ${h.key} | ${safeVal} |`);
    }
  }
  lines.push("");

  if (materialized.bodyMode !== "none" && materialized.bodyPreview) {
    const lang =
      materialized.bodyMode === "json"
        ? "json"
        : request.body.rawLanguage === "xml"
          ? "xml"
          : request.body.rawLanguage === "html"
            ? "html"
            : "text";
    lines.push(`### Request Body (${materialized.bodyMode})`);
    lines.push("");
    lines.push(`\`\`\`${lang}`);
    lines.push(materialized.bodyPreview);
    lines.push("```");
    lines.push("");
  }

  lines.push("## Response");
  lines.push("");
  if (!response) {
    lines.push("_No response recorded yet._");
  } else if (response.error) {
    lines.push(`- **Error Kind**: \`${response.error.kind}\``);
    lines.push(`- **Message**: ${response.error.message}`);
    lines.push(`- **Duration**: ${formatDuration(response.durationMs)}`);
  } else {
    lines.push(`- **Status**: \`${response.status} ${response.statusText}\``);
    lines.push(`- **Duration**: ${formatDuration(response.durationMs)}`);
    lines.push(`- **Size**: ${formatBytes(response.sizeBytes)}`);
    lines.push(`- **Content-Type**: ${response.contentType || "unknown"}`);
    lines.push("");

    const respHeaders = maskHeaders(
      response.headers,
      scope.secretValues,
      maskSecrets,
    );
    lines.push("### Response Headers");
    lines.push("");
    if (respHeaders.length === 0) {
      lines.push("_None exposed by browser CORS policy_");
    } else {
      lines.push("| Header | Value |");
      lines.push("| --- | --- |");
      for (const h of respHeaders) {
        const safeVal = h.value.replace(/\|/g, "\\|");
        lines.push(`| ${h.key} | ${safeVal} |`);
      }
    }
    lines.push("");

    const bodyCodeLang =
      response.bodyKind === "json"
        ? "json"
        : response.bodyKind === "xml"
          ? "xml"
          : response.bodyKind === "html"
            ? "html"
            : "text";
    lines.push("### Response Body");
    lines.push("");
    lines.push(`\`\`\`${bodyCodeLang}`);
    lines.push(
      formatResponseBodyForReport(response, scope.secretValues, maskSecrets) ||
        "(empty)",
    );
    lines.push("```");
  }

  return lines.join("\n");
}

/**
 * Generate a structured JSON debug report.
 */
export function buildJsonReport(options: DebugReportOptions): string {
  const { request, response, scope, environmentName, maskSecrets } = options;
  const materialized = materializeRequest(request, scope, { maskSecrets });

  let parsedResponseBody: unknown = null;
  if (response && !response.error) {
    const formattedText = formatResponseBodyForReport(
      response,
      scope.secretValues,
      maskSecrets,
    );
    if (response.bodyKind === "json") {
      try {
        parsedResponseBody = JSON.parse(formattedText);
      } catch {
        parsedResponseBody = formattedText;
      }
    } else {
      parsedResponseBody = formattedText;
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    environment: environmentName,
    sensitiveMasking: maskSecrets,
    request: {
      name: request.name,
      method: materialized.method,
      url: materialized.url,
      headers: materialized.headers,
      bodyMode: materialized.bodyMode,
      body: materialized.bodyPreview,
    },
    response: response
      ? response.error
        ? {
            error: response.error,
            durationMs: Math.round(response.durationMs),
            timestamp: response.timestamp,
          }
        : {
            status: response.status,
            statusText: response.statusText,
            durationMs: Math.round(response.durationMs),
            sizeBytes: response.sizeBytes,
            contentType: response.contentType,
            timestamp: response.timestamp,
            headers: maskHeaders(
              response.headers,
              scope.secretValues,
              maskSecrets,
            ),
            body: parsedResponseBody,
          }
      : null,
  };

  return JSON.stringify(report, null, 2);
}

/**
 * Map a response Content-Type header to an appropriate file extension.
 */
export function getExtensionFromContentType(contentType: string): string {
  const ct = contentType.split(";")[0].trim().toLowerCase();
  if (ct.includes("json")) return "json";
  if (ct === "text/html" || ct === "application/xhtml+xml") return "html";
  if (ct.includes("xml")) return "xml";
  if (ct === "text/csv") return "csv";
  if (ct === "text/css") return "css";
  if (ct.includes("javascript")) return "js";
  if (ct === "image/png") return "png";
  if (ct === "image/jpeg" || ct === "image/jpg") return "jpg";
  if (ct === "image/gif") return "gif";
  if (ct === "image/webp") return "webp";
  if (ct === "image/svg+xml") return "svg";
  if (ct === "application/pdf") return "pdf";
  if (ct.startsWith("text/")) return "txt";
  return "txt";
}

export function buildRawResponseFilename(
  requestName: string,
  contentType: string,
): string {
  const base = sanitizeFilename(requestName, "response");
  const ext = getExtensionFromContentType(contentType);
  return `${base}_${formatTimestampForFile()}.${ext}`;
}
