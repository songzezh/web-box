/**
 * @file Formatting, JSON/XML/HTML pretty-printing, byte size display,
 * clipboard copy, and Blob download helpers.
 *
 * 格式化工具：JSON 校验与美化、XML/HTML 缩进排版、体积格式化、剪贴板复制与文件下载。
 */

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(kb >= 100 ? 0 : 1)} KB`;
  const mb = kb / 1024;
  return `${mb.toFixed(mb >= 100 ? 0 : 2)} MB`;
}

export function formatDuration(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "0 ms";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export interface JsonValidationResult {
  valid: boolean;
  error?: string;
  formatted?: string;
}

/**
 * Validate and format JSON text.
 * Supports unquoted {{var}} tokens in JSON values during syntax validation
 * by substituting them with a temporary placeholder string before JSON.parse.
 */
export function validateJsonText(text: string): JsonValidationResult {
  const trimmed = text.trim();
  if (!trimmed) {
    return { valid: true, formatted: "" };
  }
  try {
    const parsed: unknown = JSON.parse(trimmed);
    return { valid: true, formatted: JSON.stringify(parsed, null, 2) };
  } catch (directErr) {
    // Retry replacing unquoted {{var}} placeholders (e.g. "id": {{userId}})
    if (trimmed.includes("{{")) {
      const sanitized = trimmed.replace(
        /(:\s*|[[,]\s*)\{\{\s*[^{}]+\s*\}\}/g,
        '$1"__VAR_PLACEHOLDER__"',
      );
      try {
        JSON.parse(sanitized);
        return { valid: true };
      } catch {
        // Fall through to original error
      }
    }
    return {
      valid: false,
      error: directErr instanceof Error ? directErr.message : "Invalid JSON",
    };
  }
}

/**
 * Pretty-print XML or HTML markup with consistent 2-space indentation.
 */
export function formatXmlOrHtml(source: string): string {
  const trimmed = source.trim();
  if (!trimmed) return "";
  try {
    const normalized = trimmed.replace(/>\s+</g, "><");
    const tokens = normalized.split(/(<[^>]+>)/g).filter((t) => t.length > 0);
    let indent = 0;
    const lines: string[] = [];

    for (const token of tokens) {
      if (token.startsWith("</")) {
        indent = Math.max(0, indent - 1);
        lines.push(`${"  ".repeat(indent)}${token}`);
      } else if (
        token.startsWith("<?") ||
        token.startsWith("<!") ||
        token.endsWith("/>") ||
        /^<(?:area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)\b[^>]*>$/i.test(
          token,
        )
      ) {
        lines.push(`${"  ".repeat(indent)}${token}`);
      } else if (token.startsWith("<")) {
        lines.push(`${"  ".repeat(indent)}${token}`);
        indent += 1;
      } else {
        const cleaned = token.trim();
        if (cleaned) {
          lines.push(`${"  ".repeat(indent)}${cleaned}`);
        }
      }
    }
    return lines.join("\n");
  } catch {
    return source;
  }
}

export function sanitizeFilename(name: string, fallback = "export"): string {
  const withoutControl = Array.from(name.trim())
    .map((ch) => (ch.charCodeAt(0) < 0x20 ? "-" : ch))
    .join("");
  const cleaned = withoutControl
    .replace(/[<>:"/\\|?*]+/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 64);
  return cleaned || fallback;
}

export function formatTimestampForFile(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}-${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall back to execCommand below
    }
  }
  if (typeof document === "undefined") return false;
  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadTextFile(
  content: string,
  filename: string,
  mimeType = "text/plain;charset=utf-8",
): void {
  downloadBlob(new Blob([content], { type: mimeType }), filename);
}
