/**
 * @file User-triggered example presets for T-39 HMAC Calculator.
 * Examples are NEVER auto-loaded on initial page mount — only when explicitly chosen.
 */

import type {
  HmacAlgorithmSelection,
  HmacInputEncoding,
  HmacLineEnding,
  HmacOutputEncoding,
} from "../../utils/hmacTool/index.ts";

export interface HmacSamplePreset {
  readonly id: "rfc4231" | "webhook" | "jwt-hs256";
  readonly titleKey: "sampleRfcTitle" | "sampleWebhookTitle" | "sampleJwtTitle";
  readonly descKey: "sampleRfcDesc" | "sampleWebhookDesc" | "sampleJwtDesc";
  readonly algorithm: HmacAlgorithmSelection;
  readonly keyEncoding: HmacInputEncoding;
  readonly messageEncoding: HmacInputEncoding;
  readonly lineEnding: HmacLineEnding;
  readonly outputEncoding: HmacOutputEncoding;
  readonly key: string;
  readonly message: string;
  readonly expectedSignature: string;
}

export const HMAC_SAMPLE_PRESETS: readonly HmacSamplePreset[] = [
  {
    id: "rfc4231",
    titleKey: "sampleRfcTitle",
    descKey: "sampleRfcDesc",
    algorithm: "HMAC-SHA256",
    keyEncoding: "utf-8",
    messageEncoding: "utf-8",
    lineEnding: "lf",
    outputEncoding: "hex-lower",
    key: "Jefe",
    message: "what do ya want for nothing?",
    expectedSignature:
      "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843",
  },
  {
    id: "webhook",
    titleKey: "sampleWebhookTitle",
    descKey: "sampleWebhookDesc",
    algorithm: "HMAC-SHA256",
    keyEncoding: "utf-8",
    messageEncoding: "utf-8",
    lineEnding: "lf",
    outputEncoding: "hex-lower",
    key: "whsec_demo_local_test_only_9f8e7d6c5b4a",
    message:
      '{"event":"invoice.paid","id":"evt_01J9X8Z2","amount":4200,"currency":"USD"}',
    expectedSignature: "",
  },
  {
    id: "jwt-hs256",
    titleKey: "sampleJwtTitle",
    descKey: "sampleJwtDesc",
    algorithm: "HMAC-SHA256",
    keyEncoding: "utf-8",
    messageEncoding: "utf-8",
    lineEnding: "lf",
    outputEncoding: "base64url",
    key: "your-256-bit-secret",
    message:
      "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ",
    expectedSignature: "SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c",
  },
] as const;
