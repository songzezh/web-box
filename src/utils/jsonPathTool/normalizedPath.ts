/**
 * @file RFC 9535 Section 2.7 Normalized Path formatting helpers.
 *
 * RFC 9535 规范路径（Normalized Path）构造工具，例如 `$['store']['book'][0]['price']`。
 */

/**
 * Escape a single member name for RFC 9535 Normalized Path single-quoted format.
 * Escapes `\b`, `\f`, `\n`, `\r`, `\t`, `'`, `\`, and other C0 control characters.
 */
export function escapeNormalizedName(name: string): string {
  let out = "";
  for (let i = 0; i < name.length; i += 1) {
    const cu = name.charCodeAt(i);
    switch (cu) {
      case 0x08:
        out += "\\b";
        break;
      case 0x0c:
        out += "\\f";
        break;
      case 0x0a:
        out += "\\n";
        break;
      case 0x0d:
        out += "\\r";
        break;
      case 0x09:
        out += "\\t";
        break;
      case 0x27:
        out += "\\'";
        break;
      case 0x5c:
        out += "\\\\";
        break;
      default:
        if (cu <= 0x1f) {
          out += `\\u${cu.toString(16).padStart(4, "0")}`;
        } else {
          out += name[i];
        }
        break;
    }
  }
  return out;
}

/**
 * Format a single path segment (object key or array index) as RFC 9535 bracket notation.
 */
export function formatNormalizedSegment(segment: string | number): string {
  if (typeof segment === "number") {
    return `[${segment}]`;
  }
  return `['${escapeNormalizedName(segment)}']`;
}

/**
 * Append a segment to an existing RFC 9535 Normalized Path.
 */
export function joinNormalizedPath(
  parent: string,
  segment: string | number,
): string {
  return `${parent}${formatNormalizedSegment(segment)}`;
}
