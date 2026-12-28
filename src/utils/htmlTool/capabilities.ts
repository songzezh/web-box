/**
 * @file Local browser capability checks for T-31 HTML Formatter / Minifier.
 * Never falls back to remote services when capabilities are unavailable.
 */
import type { HtmlCapabilities } from "./types.ts";

export interface HtmlCapabilityReport {
  available: boolean;
  capabilities: HtmlCapabilities;
}

export function checkHtmlCapabilities(
  override?: Partial<HtmlCapabilities>,
): HtmlCapabilityReport {
  const detected: HtmlCapabilities = {
    textEncoder: typeof TextEncoder === "function",
    engineAvailable: true,
  };

  const capabilities: HtmlCapabilities = {
    textEncoder: override?.textEncoder ?? detected.textEncoder,
    engineAvailable: override?.engineAvailable ?? detected.engineAvailable,
  };

  return {
    available: capabilities.textEncoder && capabilities.engineAvailable,
    capabilities,
  };
}
