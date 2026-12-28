/**
 * @file User-triggered example payloads for T-38 Base32 / Base58 Encode & Decode.
 * Never auto-loaded on initial mount.
 */
import type {
  Base32Base58Algorithm,
  Base32Variant,
  Base58Variant,
  DataFormat,
} from "../../utils/base32Base58/index.ts";

export interface Base32Base58SampleItem {
  id: string;
  algorithm: Base32Base58Algorithm;
  variant: Base32Variant | Base58Variant;
  dataFormat: DataFormat;
  padding?: boolean;
  labelEn: string;
  labelZh: string;
  descEn: string;
  descZh: string;
  content: string;
}

export const BASE32_BASE58_SAMPLES: readonly Base32Base58SampleItem[] = [
  {
    id: "base32-utf8",
    algorithm: "base32",
    variant: "rfc4648",
    dataFormat: "utf8",
    padding: true,
    labelEn: "Base32 UTF-8 Text (CJK + Emoji)",
    labelZh: "Base32 UTF-8 文本（中文 + Emoji）",
    descEn: "Hello 世界 🚀 (RFC 4648 Standard)",
    descZh: "Hello 世界 🚀（RFC 4648 标准）",
    content: "Hello 世界 🚀",
  },
  {
    id: "base32-totp-hex",
    algorithm: "base32",
    variant: "rfc4648",
    dataFormat: "hex",
    padding: false,
    labelEn: "Base32 TOTP Hex Secret (Unpadded)",
    labelZh: "Base32 TOTP 原始 Hex 字节（无填充）",
    descEn: "48656c6c6f21deadbeef (10 bytes, unpadded)",
    descZh: "48656c6c6f21deadbeef（10 字节无填充演示）",
    content: "48656c6c6f21deadbeef",
  },
  {
    id: "base32-crockford",
    algorithm: "base32",
    variant: "crockford",
    dataFormat: "utf8",
    padding: false,
    labelEn: "Crockford Base32 (Human-readable)",
    labelZh: "Crockford Base32（人类可读去歧义）",
    descEn: "foobar (excludes I/L/O/U)",
    descZh: "foobar（剔除易混淆字符 I/L/O/U）",
    content: "foobar",
  },
  {
    id: "base58-utf8",
    algorithm: "base58",
    variant: "bitcoin",
    dataFormat: "utf8",
    labelEn: "Base58 Bitcoin UTF-8 Text",
    labelZh: "Base58 Bitcoin UTF-8 文本",
    descEn: "Hello World! → 2NEpo7TZRRrLZSi2U",
    descZh: "Hello World! → 2NEpo7TZRRrLZSi2U",
    content: "Hello World!",
  },
  {
    id: "base58-leading-zero-hex",
    algorithm: "base58",
    variant: "bitcoin",
    dataFormat: "hex",
    labelEn: "Base58 Leading 0x00 Bytes (Hex)",
    labelZh: "Base58 含前导零字节（Hex）",
    descEn: "0000287fb4cd → 11233QC4",
    descZh: "0000287fb4cd → 11233QC4（前导零 100% 保真）",
    content: "0000287fb4cd",
  },
  {
    id: "base58check-hex",
    algorithm: "base58",
    variant: "base58check",
    dataFormat: "hex",
    labelEn: "Base58Check Payload (Double SHA-256)",
    labelZh: "Base58Check 载荷（双 SHA-256 校验和）",
    descEn: "Version 0x00 + 20-byte hash → P2PKH address format",
    descZh: "0x00 版本字节 + 20 字节哈希（经典地址格式演示）",
    content: "00010966776006953d5567439e5e39f86a0d273bee",
  },
];
