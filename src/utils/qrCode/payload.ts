/**
 * @file UTF-8 byte measurement, unpaired surrogate checks, and structured Wi-Fi payload builder
 * for T-15 Local QR Code Generator.
 *
 * Pure in-memory functions — never logs inputs or passwords.
 */

import type { WifiPayloadInput } from "./types.ts";

const utf8Encoder = new TextEncoder();

/**
 * Detect lone UTF-16 high/low surrogates.
 * SRS-08 requires rejecting unpaired surrogates without silent U+FFFD replacement.
 */
export function hasUnpairedSurrogate(text: string): boolean {
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (next >= 0xdc00 && next <= 0xdfff) {
        i++; // Valid surrogate pair
      } else {
        return true;
      }
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      return true;
    }
  }
  return false;
}

/**
 * Encode a string into UTF-8 bytes without BOM and without Unicode normalization.
 */
export function encodeUtf8NoBom(text: string): Uint8Array {
  return utf8Encoder.encode(text);
}

/**
 * Measure exact UTF-8 byte length of a string (no BOM, no normalization).
 */
export function measureUtf8Bytes(text: string): number {
  if (text.length === 0) return 0;
  return utf8Encoder.encode(text).byteLength;
}

/**
 * Escape special Wi-Fi QR syntax characters (`\`, `;`, `,`, `:`, `"`) with a backslash.
 */
export function escapeWifiField(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export type WifiBuildResult =
  | { ok: true; payload: string }
  | { ok: false; code: "WIFI_SSID_REQUIRED" | "INVALID_UNICODE" };

/**
 * Build a standard Wi-Fi QR code payload:
 * `WIFI:T:<WPA|WEP|nopass>;S:<SSID>;P:<PASSWORD>;H:<true|false>;;`
 *
 * When encryption is `nopass`, the password field is omitted regardless of any password value.
 */
export function buildWifiPayload(input: WifiPayloadInput): WifiBuildResult {
  if (!input.ssid || input.ssid.length === 0) {
    return { ok: false, code: "WIFI_SSID_REQUIRED" };
  }
  if (
    hasUnpairedSurrogate(input.ssid) ||
    (input.encryption !== "nopass" && hasUnpairedSurrogate(input.password))
  ) {
    return { ok: false, code: "INVALID_UNICODE" };
  }

  const escapedSsid = escapeWifiField(input.ssid);
  const hiddenFlag = input.hidden ? "true" : "false";

  if (input.encryption === "nopass") {
    return {
      ok: true,
      payload: `WIFI:T:nopass;S:${escapedSsid};H:${hiddenFlag};;`,
    };
  }

  const escapedPassword = escapeWifiField(input.password);
  return {
    ok: true,
    payload: `WIFI:T:${input.encryption};S:${escapedSsid};P:${escapedPassword};H:${hiddenFlag};;`,
  };
}
