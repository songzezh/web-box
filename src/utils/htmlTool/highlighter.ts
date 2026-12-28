/**
 * @file Pure React Token HTML syntax highlighter for T-31.
 *
 * Security guarantee:
 * - Emits plain token objects rendered as React <span> text children; NEVER uses
 *   dangerouslySetInnerHTML or innerHTML.
 * - Automatically degrades to plain text above candidate size/line thresholds.
 */
import { HTML_TOOL_LIMITS, type HtmlToolLimits } from "./types.ts";

export type HtmlHighlightKind =
  | "plain"
  | "doctype"
  | "comment"
  | "tag"
  | "attr-name"
  | "attr-value"
  | "entity"
  | "punctuation";

export interface HtmlHighlightSegment {
  kind: HtmlHighlightKind;
  text: string;
}

export function shouldDegradeHighlight(
  text: string,
  limits: Pick<
    HtmlToolLimits,
    "highlightThresholdBytes" | "highlightThresholdLines"
  > = HTML_TOOL_LIMITS,
): boolean {
  if (text.length > limits.highlightThresholdBytes) return true;
  let lines = 1;
  for (let i = 0; i < text.length; i += 1) {
    if (text.charCodeAt(i) === 0x0a) {
      lines += 1;
      if (lines > limits.highlightThresholdLines) return true;
    }
  }
  return false;
}

function pushSegment(
  segments: HtmlHighlightSegment[],
  kind: HtmlHighlightKind,
  text: string,
): void {
  if (text.length === 0) return;
  const last = segments[segments.length - 1];
  if (last && last.kind === kind) {
    last.text += text;
  } else {
    segments.push({ kind, text });
  }
}

function tokenizeEntities(
  text: string,
  segments: HtmlHighlightSegment[],
  fallbackKind: HtmlHighlightKind,
): void {
  const re = /&(?:#[0-9]+|#[xX][0-9a-fA-F]+|[a-zA-Z][a-zA-Z0-9]+);/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    if (match.index > lastIndex) {
      pushSegment(segments, fallbackKind, text.slice(lastIndex, match.index));
    }
    pushSegment(segments, "entity", match[0]);
    lastIndex = match.index + match[0].length;
  }
  if (lastIndex < text.length) {
    pushSegment(segments, fallbackKind, text.slice(lastIndex));
  }
}

export function tokenizeHtmlForHighlight(text: string): HtmlHighlightSegment[] {
  const segments: HtmlHighlightSegment[] = [];
  const len = text.length;
  let i = 0;

  while (i < len) {
    if (text[i] !== "<") {
      const nextLt = text.indexOf("<", i);
      const end = nextLt === -1 ? len : nextLt;
      tokenizeEntities(text.slice(i, end), segments, "plain");
      i = end;
      continue;
    }

    // Comment
    if (text.startsWith("<!--", i)) {
      const close = text.indexOf("-->", i + 4);
      const end = close === -1 ? len : close + 3;
      pushSegment(segments, "comment", text.slice(i, end));
      i = end;
      continue;
    }

    // CDATA
    if (text.startsWith("<![CDATA[", i)) {
      const close = text.indexOf("]]>", i + 9);
      const end = close === -1 ? len : close + 3;
      pushSegment(segments, "comment", text.slice(i, end));
      i = end;
      continue;
    }

    // DOCTYPE
    if (text.slice(i, i + 9).toLowerCase() === "<!doctype") {
      const close = text.indexOf(">", i + 9);
      const end = close === -1 ? len : close + 1;
      pushSegment(segments, "doctype", text.slice(i, end));
      i = end;
      continue;
    }

    // Closing tag
    if (i + 2 < len && text[i + 1] === "/" && /[a-zA-Z]/.test(text[i + 2])) {
      pushSegment(segments, "punctuation", "</");
      i += 2;
      const nameStart = i;
      while (i < len && !/[\s>]/.test(text[i])) i += 1;
      pushSegment(segments, "tag", text.slice(nameStart, i));
      const wsStart = i;
      while (i < len && text[i] !== ">") i += 1;
      if (i > wsStart) {
        pushSegment(segments, "plain", text.slice(wsStart, i));
      }
      if (i < len && text[i] === ">") {
        pushSegment(segments, "punctuation", ">");
        i += 1;
      }
      continue;
    }

    // Opening tag
    if (i + 1 < len && /[a-zA-Z]/.test(text[i + 1])) {
      pushSegment(segments, "punctuation", "<");
      i += 1;
      const nameStart = i;
      while (i < len && !/[\s/>]/.test(text[i])) i += 1;
      const tagName = text.slice(nameStart, i);
      const lowerTag = tagName.toLowerCase();
      pushSegment(segments, "tag", tagName);

      while (i < len) {
        const wsStart = i;
        while (i < len && /\s/.test(text[i])) i += 1;
        if (i > wsStart) {
          pushSegment(segments, "plain", text.slice(wsStart, i));
        }
        if (i >= len) break;
        if (text[i] === ">") {
          pushSegment(segments, "punctuation", ">");
          i += 1;
          break;
        }
        if (text[i] === "/" && text[i + 1] === ">") {
          pushSegment(segments, "punctuation", "/>");
          i += 2;
          break;
        }

        // Attr name
        const attrStart = i;
        while (i < len && !/[\s=/>"']/.test(text[i])) i += 1;
        if (i > attrStart) {
          pushSegment(segments, "attr-name", text.slice(attrStart, i));
        } else {
          pushSegment(segments, "plain", text[i]);
          i += 1;
          continue;
        }

        const eqWsStart = i;
        while (i < len && /\s/.test(text[i])) i += 1;
        if (i > eqWsStart) {
          pushSegment(segments, "plain", text.slice(eqWsStart, i));
        }

        if (i < len && text[i] === "=") {
          pushSegment(segments, "punctuation", "=");
          i += 1;
          const postEqWs = i;
          while (i < len && /\s/.test(text[i])) i += 1;
          if (i > postEqWs) {
            pushSegment(segments, "plain", text.slice(postEqWs, i));
          }
          if (i < len && (text[i] === '"' || text[i] === "'")) {
            const q = text[i];
            const closeQ = text.indexOf(q, i + 1);
            const endQ = closeQ === -1 ? len : closeQ + 1;
            pushSegment(segments, "attr-value", text.slice(i, endQ));
            i = endQ;
          } else {
            const valStart = i;
            while (
              i < len &&
              !/[\s>]/.test(text[i]) &&
              !(text[i] === "/" && text[i + 1] === ">")
            ) {
              i += 1;
            }
            pushSegment(segments, "attr-value", text.slice(valStart, i));
          }
        }
      }

      // Skip raw text body for <script> / <style> so inner `<` doesn't get mis-highlighted
      if (lowerTag === "script" || lowerTag === "style") {
        const needle = `</${lowerTag}`;
        const lowerSlice = text.slice(i).toLowerCase();
        const relClose = lowerSlice.indexOf(needle);
        if (relClose !== -1) {
          pushSegment(segments, "plain", text.slice(i, i + relClose));
          i += relClose;
        } else {
          pushSegment(segments, "plain", text.slice(i));
          i = len;
        }
      }
      continue;
    }

    pushSegment(segments, "plain", "<");
    i += 1;
  }

  return segments;
}
