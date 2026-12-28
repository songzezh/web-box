/**
 * @file Local capability verification for T-35 HTML Entity Encode / Decode.
 * Zero DOM dependencies, zero network fallbacks (fail-closed when missing).
 *
 * 本地运行能力检查：校验 TextEncoder、String.fromCodePoint 与本地实体表是否可用；
 * 缺失时停止受影响操作，严禁降级调用在线服务或使用 DOM API。
 */
import { NAMED_ENTITIES, NAMED_ENTITY_TABLE_COUNT } from "./namedEntities.ts";
import type { HtmlEntityCapabilities } from "./types.ts";

export function checkHtmlEntityCapabilities(
  overrides?: Partial<HtmlEntityCapabilities>,
): HtmlEntityCapabilities {
  const detected: HtmlEntityCapabilities = {
    textEncoder: typeof TextEncoder === "function",
    fromCodePoint: typeof String.fromCodePoint === "function",
    entityTableLoaded:
      NAMED_ENTITY_TABLE_COUNT > 0 &&
      typeof NAMED_ENTITIES === "object" &&
      NAMED_ENTITIES !== null &&
      NAMED_ENTITIES["amp"] === "&",
  };

  if (!overrides) return detected;
  return {
    textEncoder: overrides.textEncoder ?? detected.textEncoder,
    fromCodePoint: overrides.fromCodePoint ?? detected.fromCodePoint,
    entityTableLoaded:
      overrides.entityTableLoaded ?? detected.entityTableLoaded,
  };
}

export function areHtmlEntityCapabilitiesAvailable(
  overrides?: Partial<HtmlEntityCapabilities>,
): boolean {
  const caps = checkHtmlEntityCapabilities(overrides);
  return caps.textEncoder && caps.fromCodePoint && caps.entityTableLoaded;
}
