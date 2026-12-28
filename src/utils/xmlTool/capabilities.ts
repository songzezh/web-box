/**
 * @file Local capability detection for T-27 XML tool (FR-053).
 * Ensures required browser/runtime capabilities are available before executing
 * XML processing; never falls back to online services.
 */
import type { XmlCapabilities } from "./types.ts";

export interface XmlCapabilityCheckResult {
  available: boolean;
  capabilities: XmlCapabilities;
}

export function checkXmlCapabilities(
  override?: Partial<XmlCapabilities>,
): XmlCapabilityCheckResult {
  const hasTextEncoder =
    override?.textEncoder !== undefined
      ? override.textEncoder
      : typeof TextEncoder === "function";
  const hasParserEngine =
    override?.parserEngine !== undefined ? override.parserEngine : true;

  const capabilities: XmlCapabilities = {
    textEncoder: hasTextEncoder,
    parserEngine: hasParserEngine,
  };

  return {
    available: capabilities.textEncoder && capabilities.parserEngine,
    capabilities,
  };
}
