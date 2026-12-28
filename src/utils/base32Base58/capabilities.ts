/**
 * @file Runtime capability checks for T-38 Base32 / Base58 Encode & Decode.
 * Fails closed when required local primitives are unavailable; never falls back
 * to online services or produces pseudo-success output.
 */
import { Sha256Hasher } from "../hashTool/pureCrypto.ts";
import type {
  Base32Base58Capabilities,
  Base32Base58CapabilityEnv,
} from "./types.ts";

export function checkBase32Base58Capabilities(
  env?: Base32Base58CapabilityEnv,
): Base32Base58Capabilities {
  const te =
    env && "TextEncoder" in env
      ? env.TextEncoder
      : typeof TextEncoder !== "undefined"
        ? TextEncoder
        : undefined;
  const td =
    env && "TextDecoder" in env
      ? env.TextDecoder
      : typeof TextDecoder !== "undefined"
        ? TextDecoder
        : undefined;
  const u8 =
    env && "Uint8Array" in env
      ? env.Uint8Array
      : typeof Uint8Array !== "undefined"
        ? Uint8Array
        : undefined;
  const sha256 =
    env && "sha256Available" in env
      ? Boolean(env.sha256Available)
      : typeof Sha256Hasher === "function";

  return {
    textEncoder: typeof te === "function",
    textDecoder: typeof td === "function",
    uint8Array: typeof u8 === "function",
    sha256,
  };
}

export function getMissingBase32Base58Capabilities(
  requireSha256: boolean,
  env?: Base32Base58CapabilityEnv,
): string[] {
  const caps = checkBase32Base58Capabilities(env);
  const missing: string[] = [];
  if (!caps.textEncoder) missing.push("TextEncoder");
  if (!caps.textDecoder) missing.push("TextDecoder");
  if (!caps.uint8Array) missing.push("Uint8Array");
  if (requireSha256 && !caps.sha256) missing.push("SHA-256");
  return missing;
}

export function areBase32Base58CapabilitiesAvailable(
  requireSha256 = false,
  env?: Base32Base58CapabilityEnv,
): boolean {
  return getMissingBase32Base58Capabilities(requireSha256, env).length === 0;
}
