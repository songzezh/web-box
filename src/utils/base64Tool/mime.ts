/**
 * @file Data URI parsing and MIME-to-extension inference helpers for T-03 Base64 Tool.
 * Zero external dependencies, purely deterministic.
 */
import type { DataUriMetadata } from "./types.ts";

const MIME_EXTENSION_MAP: Record<string, string> = {
  "text/plain": ".txt",
  "text/html": ".html",
  "text/css": ".css",
  "text/javascript": ".js",
  "application/javascript": ".js",
  "text/csv": ".csv",
  "text/markdown": ".md",
  "text/xml": ".xml",
  "application/xml": ".xml",
  "application/json": ".json",
  "application/pdf": ".pdf",
  "application/zip": ".zip",
  "application/gzip": ".gz",
  "application/x-tar": ".tar",
  "application/octet-stream": ".bin",
  "application/wasm": ".wasm",
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/gif": ".gif",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
  "image/x-icon": ".ico",
  "image/vnd.microsoft.icon": ".ico",
  "image/avif": ".avif",
  "image/bmp": ".bmp",
  "audio/mpeg": ".mp3",
  "audio/wav": ".wav",
  "audio/ogg": ".ogg",
  "audio/webm": ".weba",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "font/woff": ".woff",
  "font/woff2": ".woff2",
  "font/ttf": ".ttf",
  "font/otf": ".otf",
};

const DATA_URI_BASE64_REGEX =
  /^\s*(data:([^;,]*)(?:;[^;,]*)*;base64,)([\s\S]*)$/i;

/**
 * Infer a safe file extension from a MIME type; falls back to `.bin` for unknown types.
 */
export function inferExtensionFromMime(mimeType?: string): string {
  if (!mimeType) return ".bin";
  const normalized = mimeType.trim().toLowerCase().split(";")[0].trim();
  if (!normalized) return ".bin";
  return MIME_EXTENSION_MAP[normalized] ?? ".bin";
}

/**
 * Normalize a MIME type for Data URI generation; defaults to `application/octet-stream`.
 */
export function normalizeMimeType(mimeType?: string): string {
  if (!mimeType) return "application/octet-stream";
  const trimmed = mimeType.trim().toLowerCase().split(";")[0].trim();
  if (!trimmed || !/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/.test(trimmed)) {
    return "application/octet-stream";
  }
  return trimmed;
}

/**
 * Extract Data URI metadata and Base64 payload if the input starts with `data:...;base64,`.
 */
export function extractDataUri(source: string): {
  payload: string;
  dataUri?: DataUriMetadata;
} {
  const match = DATA_URI_BASE64_REGEX.exec(source);
  if (!match) {
    return { payload: source };
  }
  const rawHeader = match[1];
  const rawMime = (match[2] ?? "").trim();
  const mimeType = rawMime
    ? normalizeMimeType(rawMime)
    : "application/octet-stream";
  const payload = match[3] ?? "";
  const leadingWsLength = source.length - source.trimStart().length;
  return {
    payload,
    dataUri: {
      rawHeader,
      mimeType,
      extension: inferExtensionFromMime(mimeType),
      payloadOffset: leadingWsLength + rawHeader.length,
    },
  };
}
