/**
 * @file ReDoS-safe validators for the explicitly whitelisted JSON Schema `format` keywords
 * (A-016): email, uri, date, time, date-time, uuid, ipv4, ipv6, hostname, json-pointer.
 *
 * 显式白名单内的 JSON Schema `format` 格式校验器（防 ReDoS 回溯）。
 */
import type { SupportedFormat } from "./types.ts";

const SUPPORTED_FORMAT_SET = new Set<string>([
  "email",
  "uri",
  "date",
  "time",
  "date-time",
  "uuid",
  "ipv4",
  "ipv6",
  "hostname",
  "json-pointer",
]);

export function isSupportedFormat(format: string): format is SupportedFormat {
  return SUPPORTED_FORMAT_SET.has(format);
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function daysInMonth(year: number, month: number): number {
  switch (month) {
    case 2:
      return isLeapYear(year) ? 29 : 28;
    case 4:
    case 6:
    case 9:
    case 11:
      return 30;
    default:
      return 31;
  }
}

/** RFC 3339 full-date: YYYY-MM-DD with valid calendar date. */
export function isValidDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12) return false;
  return day >= 1 && day <= daysInMonth(year, month);
}

/** RFC 3339 full-time: HH:MM:SS(.frac)?(Z|z|[+-]HH:MM). */
export function isValidTime(value: string): boolean {
  const match =
    /^(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:[Zz]|([+-])(\d{2}):(\d{2}))$/.exec(
      value,
    );
  if (!match) return false;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  const second = Number(match[3]);
  if (hour > 23 || minute > 59 || second > 60) return false;
  if (match[4]) {
    const tzHour = Number(match[5]);
    const tzMinute = Number(match[6]);
    if (tzHour > 23 || tzMinute > 59) return false;
  }
  return true;
}

/** RFC 3339 date-time: full-date + ('T'|'t') + full-time. */
export function isValidDateTime(value: string): boolean {
  const sepIndex = value.search(/[Tt]/);
  if (sepIndex !== 10) return false;
  return isValidDate(value.slice(0, 10)) && isValidTime(value.slice(11));
}

/** RFC 4122 UUID: 8-4-4-4-12 hexadecimal digits. */
export function isValidUuid(value: string): boolean {
  return /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(
    value,
  );
}

/** Strict dotted-quad IPv4 without leading zeros. */
export function isValidIpv4(value: string): boolean {
  const parts = value.split(".");
  if (parts.length !== 4) return false;
  for (const part of parts) {
    if (!/^(?:0|[1-9]\d{0,2})$/.test(part)) return false;
    const num = Number(part);
    if (num < 0 || num > 255) return false;
  }
  return true;
}

/** RFC 4291 / 5952 IPv6 address (supports `::` compression and IPv4-mapped suffix). */
export function isValidIpv6(value: string): boolean {
  if (value.length === 0 || value.length > 45) return false;
  if (value.includes(":::")) return false;
  const doubleColonParts = value.split("::");
  if (doubleColonParts.length > 2) return false;

  const parseGroups = (segment: string, allowIpv4Tail: boolean): number => {
    if (segment === "") return 0;
    const parts = segment.split(":");
    let count = 0;
    for (let i = 0; i < parts.length; i += 1) {
      const part = parts[i];
      if (allowIpv4Tail && i === parts.length - 1 && part.includes(".")) {
        if (!isValidIpv4(part)) return -1;
        count += 2;
      } else {
        if (!/^[0-9a-fA-F]{1,4}$/.test(part)) return -1;
        count += 1;
      }
    }
    return count;
  };

  if (doubleColonParts.length === 2) {
    const leftCount = parseGroups(doubleColonParts[0], false);
    if (leftCount < 0) return false;
    const rightCount = parseGroups(doubleColonParts[1], true);
    if (rightCount < 0) return false;
    return leftCount + rightCount <= 7;
  }

  const totalCount = parseGroups(value, true);
  return totalCount === 8;
}

/** RFC 1123 hostname (labels 1..63 chars, total <= 253 chars). */
export function isValidHostname(value: string): boolean {
  if (value.length === 0 || value.length > 253) return false;
  const normalized = value.endsWith(".") ? value.slice(0, -1) : value;
  if (normalized.length === 0) return false;
  const labels = normalized.split(".");
  for (const label of labels) {
    if (label.length < 1 || label.length > 63) return false;
    if (!/^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(label)) {
      return false;
    }
  }
  return true;
}

/** Practical RFC 5322 email check (bounded lengths, linear scan, ReDoS-safe). */
export function isValidEmail(value: string): boolean {
  if (value.length === 0 || value.length > 254) return false;
  const atIndex = value.indexOf("@");
  if (atIndex <= 0 || atIndex !== value.lastIndexOf("@")) return false;
  const local = value.slice(0, atIndex);
  const domain = value.slice(atIndex + 1);
  if (local.length > 64 || domain.length === 0 || domain.length > 253) {
    return false;
  }
  if (local.startsWith(".") || local.endsWith(".") || local.includes("..")) {
    return false;
  }
  if (!/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/.test(local)) return false;
  if (!domain.includes(".")) return false;
  return isValidHostname(domain);
}

/** RFC 3986 URI check: scheme ":" hier-part without whitespace or control chars. */
export function isValidUri(value: string): boolean {
  if (value.length === 0 || value.length > 2048) return false;
  for (let i = 0; i < value.length; i += 1) {
    const cu = value.charCodeAt(i);
    if (cu <= 0x20 || cu === 0x7f) return false;
  }
  const schemeMatch = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(value);
  if (!schemeMatch) return false;
  try {
    // Use native URL parser for structural verification without making any request.
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

/** RFC 6901 JSON Pointer: empty string or slash-prefixed with valid ~0/~1 escapes. */
export function isValidJsonPointer(value: string): boolean {
  if (value === "") return true;
  if (!value.startsWith("/")) return false;
  for (let i = 1; i < value.length; i += 1) {
    if (value.charCodeAt(i) === 0x7e /* '~' */) {
      if (i + 1 >= value.length) return false;
      const next = value.charCodeAt(i + 1);
      if (next !== 0x30 /* '0' */ && next !== 0x31 /* '1' */) return false;
      i += 1;
    }
  }
  return true;
}

/**
 * Validate a string against one of the explicitly supported formats.
 * Unknown formats return `true` (treated as annotations per JSON Schema spec).
 */
export function validateFormatValue(format: string, value: string): boolean {
  switch (format) {
    case "email":
      return isValidEmail(value);
    case "uri":
      return isValidUri(value);
    case "date":
      return isValidDate(value);
    case "time":
      return isValidTime(value);
    case "date-time":
      return isValidDateTime(value);
    case "uuid":
      return isValidUuid(value);
    case "ipv4":
      return isValidIpv4(value);
    case "ipv6":
      return isValidIpv6(value);
    case "hostname":
      return isValidHostname(value);
    case "json-pointer":
      return isValidJsonPointer(value);
    default:
      return true;
  }
}
