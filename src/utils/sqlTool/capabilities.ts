/**
 * @file Local capability detection for T-30 SQL Formatter (FR-059).
 * Verifies required browser/runtime capabilities before running SQL processing;
 * never falls back to online services.
 */
import type { SqlCapabilities } from "./types.ts";

export interface SqlCapabilityCheckResult {
  available: boolean;
  capabilities: SqlCapabilities;
}

export function checkSqlCapabilities(
  override?: Partial<SqlCapabilities>,
): SqlCapabilityCheckResult {
  const hasTextEncoder =
    override?.textEncoder !== undefined
      ? override.textEncoder
      : typeof TextEncoder === "function";
  const hasEngine =
    override?.engineAvailable !== undefined ? override.engineAvailable : true;

  const capabilities: SqlCapabilities = {
    textEncoder: hasTextEncoder,
    engineAvailable: hasEngine,
  };

  return {
    available: capabilities.textEncoder && capabilities.engineAvailable,
    capabilities,
  };
}
