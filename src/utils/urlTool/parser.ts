/**
 * @file Pure local multi-form URL structure, Query/Hash parameter parser,
 * lossless URL builder, and JSON serializer (FEAT-T-04 / merged T-36).
 *
 * Security & correctness guarantees:
 * - Purely in-memory, zero persistence, zero logging of user input/output.
 * - Reuses `src/utils/urlTool/engine.ts` for A-013 size checks, unpaired UTF-16
 *   surrogate rejection, strict percent-encoding lexical checks, and fatal UTF-8 decoding.
 * - Supports Full URLs, Relative Path URLs, Pure Query strings, and Hash route queries
 *   (A-016 explicit rules).
 * - Preserves duplicate keys, empty values (`flag=`), valueless keys (`debug`), and order.
 * - Intercepts any malformed `%` sequence or invalid UTF-8 byte run across path, query,
 *   or hash parameters without emitting garbled U+FFFD or partial pseudo-success output.
 */
import {
  areUrlToolCapabilitiesAvailable,
  checkUrlToolCapabilities,
  decodeUrlText,
  encodeUrlText,
  findUnpairedSurrogateIndex,
  measureUtf8Bytes,
} from "./engine.ts";
import {
  URL_TOOL_LIMITS,
  type UrlBuildOptions,
  type UrlBuildOutcome,
  type UrlInputKind,
  type UrlParamScope,
  type UrlParseOptions,
  type UrlParseOutcome,
  type UrlParseSuccess,
  type UrlQueryParamEntry,
  type UrlToolCapabilities,
  type UrlToolError,
  type UrlToolFailure,
} from "./types.ts";

const EXPLICIT_SCHEME_RE = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

function decodeStrictSegment(
  raw: string,
  mode: "form" | "component",
  offsetInSource: number,
  capabilities: UrlToolCapabilities,
): { ok: true; value: string } | { ok: false; error: UrlToolError } {
  if (raw.length === 0) {
    return { ok: true, value: "" };
  }
  const decoded = decodeUrlText(raw, { mode }, capabilities);
  if (decoded.ok) {
    return { ok: true, value: decoded.output };
  }
  return {
    ok: false,
    error: {
      code: decoded.error.code,
      position:
        decoded.error.position !== undefined
          ? offsetInSource + decoded.error.position
          : offsetInSource + 1,
    },
  };
}

function encodeStrictSegment(
  value: string,
  plusAsSpace: boolean,
  strictRfc3986: boolean,
  capabilities: UrlToolCapabilities,
): { ok: true; output: string } | UrlToolFailure {
  if (value.length === 0) {
    return { ok: true, output: "" };
  }
  const encoded = encodeUrlText(
    value,
    {
      mode: plusAsSpace ? "form" : "component",
      strictRfc3986,
    },
    capabilities,
  );
  if (!encoded.ok) {
    return encoded;
  }
  return { ok: true, output: encoded.output };
}

/**
 * Strictly parse a raw query string (with or without leading `?`) into ordered parameter entries,
 * preserving duplicate keys, empty values, valueless keys, and raw encoded values.
 * Fails immediately with safe error metadata if any key or value contains invalid `%` or UTF-8.
 */
export function parseRawQueryParamsStrict(
  rawSearch: string,
  options: {
    plusAsSpace?: boolean;
    scope?: UrlParamScope;
    offsetInSource?: number;
  } = {},
  capabilities: UrlToolCapabilities = checkUrlToolCapabilities(),
): { ok: true; entries: UrlQueryParamEntry[] } | UrlToolFailure {
  const plusAsSpace = options.plusAsSpace ?? true;
  const scope: UrlParamScope = options.scope ?? "query";
  const offsetInSource = options.offsetInSource ?? 0;
  const decodeMode = plusAsSpace ? "form" : "component";

  const hasLeadingQ = rawSearch.startsWith("?");
  const query = hasLeadingQ ? rawSearch.slice(1) : rawSearch;
  if (query.length === 0) {
    return { ok: true, entries: [] };
  }

  const queryStartOffset = offsetInSource + (hasLeadingQ ? 1 : 0);
  const entries: UrlQueryParamEntry[] = [];
  let cursor = 0;

  while (cursor <= query.length) {
    const ampIdx = query.indexOf("&", cursor);
    const segEnd = ampIdx === -1 ? query.length : ampIdx;
    const seg = query.slice(cursor, segEnd);
    const segStartOffset = queryStartOffset + cursor;

    if (seg.length > 0) {
      const eqIdx = seg.indexOf("=");
      const hasEquals = eqIdx !== -1;
      const rawKey = hasEquals ? seg.slice(0, eqIdx) : seg;
      const rawValue = hasEquals ? seg.slice(eqIdx + 1) : "";
      const nextIndex = entries.length + 1;

      const keyDecoded = decodeStrictSegment(
        rawKey,
        decodeMode,
        segStartOffset,
        capabilities,
      );
      if (!keyDecoded.ok) {
        return {
          ok: false,
          error: {
            ...keyDecoded.error,
            paramIndex: nextIndex,
            paramPart: "key",
            paramScope: scope,
          },
        };
      }

      const valOffset = hasEquals
        ? segStartOffset + eqIdx + 1
        : segStartOffset + seg.length;
      const valDecoded = decodeStrictSegment(
        rawValue,
        decodeMode,
        valOffset,
        capabilities,
      );
      if (!valDecoded.ok) {
        return {
          ok: false,
          error: {
            ...valDecoded.error,
            paramIndex: nextIndex,
            paramPart: "value",
            paramScope: scope,
          },
        };
      }

      entries.push({
        id: `${scope}-${nextIndex}`,
        index: nextIndex,
        enabled: true,
        rawKey,
        decodedKey: keyDecoded.value,
        rawValue,
        decodedValue: valDecoded.value,
        hasEquals,
      });
    }

    if (ampIdx === -1) {
      break;
    }
    cursor = ampIdx + 1;
  }

  return { ok: true, entries };
}

/**
 * Convenience helper for parsing valid raw query strings into ordered entries.
 * Returns an empty array if input fails strict decoding (prefer `parseRawQueryParamsStrict`
 * or `parseUrlStructure` when error reporting is required).
 */
export function parseRawQueryParams(
  rawSearch: string,
  capabilities: UrlToolCapabilities = checkUrlToolCapabilities(),
  plusAsSpace = true,
): UrlQueryParamEntry[] {
  const res = parseRawQueryParamsStrict(
    rawSearch,
    { plusAsSpace },
    capabilities,
  );
  return res.ok ? res.entries : [];
}

function classifyUrlInput(trimmed: string): UrlInputKind {
  if (EXPLICIT_SCHEME_RE.test(trimmed)) {
    return "full-url";
  }
  if (
    trimmed.startsWith("/") ||
    trimmed.startsWith("./") ||
    trimmed.startsWith("../") ||
    trimmed.startsWith("#")
  ) {
    return "relative-url";
  }
  return "query-string";
}

function extractPathSegments(
  pathname: string,
  pathOffsetInSource: number,
  capabilities: UrlToolCapabilities,
): { ok: true; segments: string[] } | UrlToolFailure {
  if (pathname.length === 0) {
    return { ok: true, segments: [] };
  }
  const segments: string[] = [];
  let cursor = 0;
  while (cursor <= pathname.length) {
    const slashIdx = pathname.indexOf("/", cursor);
    const end = slashIdx === -1 ? pathname.length : slashIdx;
    const rawSeg = pathname.slice(cursor, end);
    if (rawSeg.length > 0) {
      const decoded = decodeStrictSegment(
        rawSeg,
        "component",
        pathOffsetInSource + cursor,
        capabilities,
      );
      if (!decoded.ok) {
        return { ok: false, error: decoded.error };
      }
      segments.push(decoded.value);
    }
    if (slashIdx === -1) break;
    cursor = slashIdx + 1;
  }
  return { ok: true, segments };
}

/**
 * Parse Full URL, Relative Path URL, or Pure Query String into structured components,
 * ordered Query parameters, and Hash route Query parameters (A-016).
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
  const plusAsSpace = options.plusAsSpace ?? true;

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

  const leadingTrimOffset = source.indexOf(trimmed);
  const inputKind = classifyUrlInput(trimmed);

  const hashIdx = trimmed.indexOf("#");
  const withoutHash = hashIdx === -1 ? trimmed : trimmed.slice(0, hashIdx);
  const rawHash = hashIdx === -1 ? "" : trimmed.slice(hashIdx);
  const hashOffsetInSource =
    hashIdx === -1 ? leadingTrimOffset + trimmed.length : leadingTrimOffset + hashIdx;

  let protocol = "";
  let origin = "";
  let host = "";
  let hostname = "";
  let port = "";
  let username = "";
  let decodedUsername = "";
  let password = "";
  let decodedPassword = "";
  let pathname = "";
  let decodedPathname = "";
  let pathSegments: string[] = [];
  let rawSearch: string;
  let searchOffsetInSource: number;
  let baseUrl: string;
  let hasLeadingQuestionMark: boolean;

  if (inputKind === "full-url") {
    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return { ok: false, error: { code: "INVALID_URL" } };
    }

    const queryIdx = withoutHash.indexOf("?");
    baseUrl = queryIdx === -1 ? withoutHash : withoutHash.slice(0, queryIdx);
    rawSearch = queryIdx === -1 ? "" : withoutHash.slice(queryIdx);
    searchOffsetInSource =
      queryIdx === -1
        ? leadingTrimOffset + withoutHash.length
        : leadingTrimOffset + queryIdx;
    hasLeadingQuestionMark = rawSearch.startsWith("?");

    protocol = parsed.protocol;
    origin = parsed.origin;
    host = parsed.host;
    hostname = parsed.hostname;
    port = parsed.port;
    username = parsed.username;
    password = parsed.password;
    pathname = parsed.pathname;

    if (username.length > 0) {
      const userOffset = trimmed.indexOf(username);
      const userDec = decodeStrictSegment(
        username,
        "component",
        leadingTrimOffset + (userOffset >= 0 ? userOffset : 0),
        capabilities,
      );
      if (!userDec.ok) {
        return { ok: false, error: userDec.error };
      }
      decodedUsername = userDec.value;
    }

    if (password.length > 0) {
      const passOffset = trimmed.indexOf(password);
      const passDec = decodeStrictSegment(
        password,
        "component",
        leadingTrimOffset + (passOffset >= 0 ? passOffset : 0),
        capabilities,
      );
      if (!passDec.ok) {
        return { ok: false, error: passDec.error };
      }
      decodedPassword = passDec.value;
    }

    // Locate raw pathname in baseUrl so error positions align with original input.
    const schemeSep = baseUrl.indexOf("://");
    const pathStartInBase =
      schemeSep !== -1
        ? baseUrl.indexOf("/", schemeSep + 3)
        : baseUrl.indexOf(":") + 1;
    const rawPathname =
      pathStartInBase !== -1 && pathStartInBase < baseUrl.length
        ? baseUrl.slice(pathStartInBase)
        : pathname;
    const pathOffset =
      leadingTrimOffset + (pathStartInBase !== -1 ? pathStartInBase : 0);

    const pathDec = decodeStrictSegment(
      rawPathname,
      "component",
      pathOffset,
      capabilities,
    );
    if (!pathDec.ok) {
      return { ok: false, error: pathDec.error };
    }
    decodedPathname = pathDec.value;

    const segs = extractPathSegments(rawPathname, pathOffset, capabilities);
    if (!segs.ok) {
      return segs;
    }
    pathSegments = segs.segments;
  } else if (inputKind === "relative-url") {
    const queryIdx = withoutHash.indexOf("?");
    pathname = queryIdx === -1 ? withoutHash : withoutHash.slice(0, queryIdx);
    baseUrl = pathname;
    rawSearch = queryIdx === -1 ? "" : withoutHash.slice(queryIdx);
    searchOffsetInSource =
      queryIdx === -1
        ? leadingTrimOffset + withoutHash.length
        : leadingTrimOffset + queryIdx;
    hasLeadingQuestionMark = rawSearch.startsWith("?");

    if (pathname.length > 0) {
      const pathDec = decodeStrictSegment(
        pathname,
        "component",
        leadingTrimOffset,
        capabilities,
      );
      if (!pathDec.ok) {
        return { ok: false, error: pathDec.error };
      }
      decodedPathname = pathDec.value;

      const segs = extractPathSegments(
        pathname,
        leadingTrimOffset,
        capabilities,
      );
      if (!segs.ok) {
        return segs;
      }
      pathSegments = segs.segments;
    }
  } else {
    // Pure query string (`?a=1&b=2` or `a=1&b=2`)
    hasLeadingQuestionMark = withoutHash.startsWith("?");
    rawSearch = withoutHash;
    searchOffsetInSource = leadingTrimOffset;
    baseUrl = "";
  }

  // Strictly parse main Query parameters
  const parsedQuery = parseRawQueryParamsStrict(
    rawSearch,
    {
      plusAsSpace,
      scope: "query",
      offsetInSource: searchOffsetInSource,
    },
    capabilities,
  );
  if (!parsedQuery.ok) {
    return parsedQuery;
  }

  // Parse Hash and optional Hash route Query parameters (e.g. `#/users?id=10&sort=asc`)
  let hashBase = rawHash;
  let hashSearch = "";
  let decodedHash = "";
  let hashQueryParams: UrlQueryParamEntry[] = [];

  if (rawHash.length > 0) {
    const hashQueryIdx = rawHash.indexOf("?");
    if (hashQueryIdx !== -1) {
      hashBase = rawHash.slice(0, hashQueryIdx);
      hashSearch = rawHash.slice(hashQueryIdx);
    }

    const hashBaseContent = hashBase.startsWith("#")
      ? hashBase.slice(1)
      : hashBase;
    const hashBaseDec = decodeStrictSegment(
      hashBaseContent,
      "component",
      hashOffsetInSource + (hashBase.startsWith("#") ? 1 : 0),
      capabilities,
    );
    if (!hashBaseDec.ok) {
      return { ok: false, error: hashBaseDec.error };
    }

    if (hashSearch.length > 0) {
      const parsedHashQuery = parseRawQueryParamsStrict(
        hashSearch,
        {
          plusAsSpace,
          scope: "hash",
          offsetInSource: hashOffsetInSource + hashQueryIdx,
        },
        capabilities,
      );
      if (!parsedHashQuery.ok) {
        return parsedHashQuery;
      }
      hashQueryParams = parsedHashQuery.entries;
      decodedHash = `${hashBase.startsWith("#") ? "#" : ""}${hashBaseDec.value}${hashSearch}`;
    } else {
      decodedHash = `${hashBase.startsWith("#") ? "#" : ""}${hashBaseDec.value}`;
    }
  }

  return {
    ok: true,
    inputKind,
    plusAsSpace,
    baseUrl,
    hasLeadingQuestionMark,
    protocol,
    origin,
    host,
    hostname,
    port,
    username,
    decodedUsername,
    password,
    decodedPassword,
    pathname,
    decodedPathname,
    pathSegments,
    search: rawSearch,
    hash: rawHash,
    decodedHash,
    hashBase,
    hashSearch,
    queryParams: parsedQuery.entries,
    hashQueryParams,
    inputBytes,
  };
}

/**
 * Serialize enabled Query parameter entries into an encoded query string (without leading `?`).
 */
export function serializeQueryParams(
  params: readonly UrlQueryParamEntry[],
  options: { plusAsSpace?: boolean; strictRfc3986?: boolean } = {},
  capabilities: UrlToolCapabilities = checkUrlToolCapabilities(),
): { ok: true; queryString: string } | UrlToolFailure {
  if (!areUrlToolCapabilitiesAvailable(capabilities)) {
    return { ok: false, error: { code: "CAPABILITY_UNAVAILABLE" } };
  }

  const plusAsSpace = options.plusAsSpace ?? true;
  const strictRfc3986 = options.strictRfc3986 ?? false;
  const parts: string[] = [];

  for (let i = 0; i < params.length; i += 1) {
    const entry = params[i];
    if (!entry.enabled) {
      continue;
    }
    // Skip completely empty placeholder rows without '='
    if (
      entry.decodedKey.length === 0 &&
      entry.decodedValue.length === 0 &&
      !entry.hasEquals
    ) {
      continue;
    }

    const encKey = encodeStrictSegment(
      entry.decodedKey,
      plusAsSpace,
      strictRfc3986,
      capabilities,
    );
    if (!encKey.ok) {
      return {
        ok: false,
        error: {
          ...encKey.error,
          paramIndex: i + 1,
          paramPart: "key",
          paramScope: "query",
        },
      };
    }

    const encVal = encodeStrictSegment(
      entry.decodedValue,
      plusAsSpace,
      strictRfc3986,
      capabilities,
    );
    if (!encVal.ok) {
      return {
        ok: false,
        error: {
          ...encVal.error,
          paramIndex: i + 1,
          paramPart: "value",
          paramScope: "query",
        },
      };
    }

    if (entry.hasEquals || entry.decodedValue.length > 0) {
      parts.push(`${encKey.output}=${encVal.output}`);
    } else {
      parts.push(encKey.output);
    }
  }

  return { ok: true, queryString: parts.join("&") };
}

/**
 * Losslessly reconstruct a full URL, relative path URL, or pure Query string
 * from parsed base components and edited Query (and optional Hash Query) parameters.
 */
export function rebuildUrl(
  parsed: UrlParseSuccess,
  queryParams: readonly UrlQueryParamEntry[],
  options: UrlBuildOptions = {},
  capabilities: UrlToolCapabilities = checkUrlToolCapabilities(),
): UrlBuildOutcome {
  const plusAsSpace = options.plusAsSpace ?? parsed.plusAsSpace;
  const strictRfc3986 = options.strictRfc3986 ?? false;

  const mainSerialized = serializeQueryParams(
    queryParams,
    { plusAsSpace, strictRfc3986 },
    capabilities,
  );
  if (!mainSerialized.ok) {
    return mainSerialized;
  }

  let hashPart = parsed.hash;
  if (options.hashQueryParams !== undefined) {
    const hashSerialized = serializeQueryParams(
      options.hashQueryParams,
      { plusAsSpace, strictRfc3986 },
      capabilities,
    );
    if (!hashSerialized.ok) {
      return {
        ok: false,
        error: {
          ...hashSerialized.error,
          paramScope: "hash",
        },
      };
    }
    hashPart =
      hashSerialized.queryString.length > 0
        ? `${parsed.hashBase || "#"}?${hashSerialized.queryString}`
        : parsed.hashBase;
  }

  const qs = mainSerialized.queryString;
  let url: string;
  if (parsed.inputKind === "query-string") {
    const prefix = qs.length > 0 && parsed.hasLeadingQuestionMark ? "?" : "";
    url = `${prefix}${qs}${hashPart}`;
  } else {
    const searchPart = qs.length > 0 ? `?${qs}` : "";
    url = `${parsed.baseUrl}${searchPart}${hashPart}`;
  }

  return {
    ok: true,
    url,
    queryString: qs,
  };
}

/**
 * Serialize enabled Query parameters into formatted JSON (2-space indent).
 * Duplicate keys are automatically aggregated into arrays; single keys remain strings;
 * empty parameter lists return `{}`. Uses a null-prototype accumulator to avoid prototype pollution.
 */
export function serializeParamsToJson(
  params: readonly UrlQueryParamEntry[],
): string {
  const acc: Record<string, string | string[]> = Object.create(null);

  for (let i = 0; i < params.length; i += 1) {
    const entry = params[i];
    if (!entry.enabled) {
      continue;
    }
    if (
      entry.decodedKey.length === 0 &&
      entry.decodedValue.length === 0 &&
      !entry.hasEquals
    ) {
      continue;
    }

    const key = entry.decodedKey;
    const val = entry.decodedValue;
    if (Object.prototype.hasOwnProperty.call(acc, key)) {
      const existing = acc[key];
      if (Array.isArray(existing)) {
        existing.push(val);
      } else {
        acc[key] = [existing, val];
      }
    } else {
      acc[key] = val;
    }
  }

  return JSON.stringify(acc, null, 2);
}
