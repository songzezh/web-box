/**
 * @file Pure local URL structure & query parameter parser (FEAT-T-04).
 *
 * Parses full URLs (with explicit scheme such as http:// or https://) into standard
 * components and ordered Query parameter rows (preserving duplicate keys and raw values),
 * decoding keys/values strictly without producing U+FFFD garbled output.
 */
import {
  areUrlToolCapabilitiesAvailable,
  checkUrlToolCapabilities,
  decodeUrlText,
  findUnpairedSurrogateIndex,
  measureUtf8Bytes,
} from "./engine.ts";
import {
  URL_TOOL_LIMITS,
  type UrlParseOptions,
  type UrlParseOutcome,
  type UrlQueryParamEntry,
  type UrlToolCapabilities,
  type UrlToolErrorCode,
} from "./types.ts";

function decodeSegmentSafely(
  raw: string,
  mode: "form" | "component",
  capabilities: UrlToolCapabilities,
): { value: string; errorCode?: UrlToolErrorCode } {
  if (raw.length === 0) {
    return { value: "" };
  }
  const decoded = decodeUrlText(raw, { mode }, capabilities);
  if (decoded.ok) {
    return { value: decoded.output };
  }
  return { value: raw, errorCode: decoded.error.code };
}

/**
 * Parse raw query string (with or without leading `?`) into ordered parameter entries,
 * preserving duplicate keys and exact raw encoded values.
 */
export function parseRawQueryParams(
  rawSearch: string,
  capabilities: UrlToolCapabilities = checkUrlToolCapabilities(),
): UrlQueryParamEntry[] {
  const query = rawSearch.startsWith("?") ? rawSearch.slice(1) : rawSearch;
  if (query.length === 0) {
    return [];
  }

  const segments = query.split("&");
  const entries: UrlQueryParamEntry[] = [];

  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (seg.length === 0) {
      continue;
    }
    const eqIdx = seg.indexOf("=");
    const hasEquals = eqIdx !== -1;
    const rawKey = hasEquals ? seg.slice(0, eqIdx) : seg;
    const rawValue = hasEquals ? seg.slice(eqIdx + 1) : "";

    const keyDecoded = decodeSegmentSafely(rawKey, "form", capabilities);
    const valDecoded = decodeSegmentSafely(rawValue, "form", capabilities);

    entries.push({
      index: entries.length + 1,
      rawKey,
      decodedKey: keyDecoded.value,
      rawValue,
      decodedValue: valDecoded.value,
      hasEquals,
      keyDecodeError: keyDecoded.errorCode,
      valueDecodeError: valDecoded.errorCode,
    });
  }

  return entries;
}

/**
 * Parse a complete URL into structured components and ordered Query parameter table.
 */
export function parseUrlStructure(
  source: string,
  options: UrlParseOptions = {},
  capabilities: UrlToolCapabilities = checkUrlToolCapabilities(),
): UrlParseOutcome {
  if (!areUrlToolCapabilitiesAvailable(capabilities)) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  const maxBytes = options.maxBytes ?? URL_TOOL_LIMITS.maxInputBytes;
  if (source.length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  const inputBytes = measureUtf8Bytes(source);
  if (inputBytes > maxBytes) {
    return {
      ok: false,
      error: {
        code: "INPUT_TOO_LARGE",
        maxBytes,
        actualBytes: inputBytes,
      },
    };
  }

  const badSurrogatePos = findUnpairedSurrogateIndex(source);
  if (badSurrogatePos !== -1) {
    return {
      ok: false,
      error: {
        code: "INVALID_RAW_SURROGATE",
        position: badSurrogatePos,
      },
    };
  }

  const trimmed = source.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: { code: "EMPTY_INPUT" } };
  }

  // Require an explicit scheme (e.g. https://, http://, ftp://) so plain fragments are not misparsed.
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return { ok: false, error: { code: "INVALID_URL" } };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: { code: "INVALID_URL" } };
  }

  // Extract raw search directly from the trimmed input when available so raw `%xx` casing
  // and exact query formatting are preserved faithfully.
  const hashIdx = trimmed.indexOf("#");
  const withoutHash = hashIdx === -1 ? trimmed : trimmed.slice(0, hashIdx);
  const queryIdx = withoutHash.indexOf("?");
  const rawSearch =
    queryIdx === -1 ? parsed.search : withoutHash.slice(queryIdx);
  const rawHash = hashIdx === -1 ? parsed.hash : trimmed.slice(hashIdx);

  const pathDecoded = decodeSegmentSafely(
    parsed.pathname,
    "component",
    capabilities,
  );
  const hashContent = rawHash.startsWith("#") ? rawHash.slice(1) : rawHash;
  const hashDecoded = decodeSegmentSafely(
    hashContent,
    "component",
    capabilities,
  );

  return {
    ok: true,
    protocol: parsed.protocol,
    host: parsed.host,
    hostname: parsed.hostname,
    port: parsed.port,
    pathname: parsed.pathname,
    decodedPathname: pathDecoded.value,
    pathnameDecodeError: pathDecoded.errorCode,
    search: rawSearch,
    hash: rawHash,
    decodedHash: rawHash.startsWith("#")
      ? `#${hashDecoded.value}`
      : hashDecoded.value,
    hashDecodeError: hashDecoded.errorCode,
    origin: parsed.origin,
    queryParams: parseRawQueryParams(rawSearch, capabilities),
    inputBytes,
  };
}
