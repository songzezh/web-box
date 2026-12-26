/**
 * @file User-triggered example inputs for T-13 Text Diff.
 * Never auto-populated on mount; only loaded when the user clicks "Load Example".
 */

export const TEXT_DIFF_SAMPLE_LEFT = [
  "# Release Notes v1.0",
  "service: web-toolbox",
  "mode: browser-local",
  "timeoutMs: 3000",
  "",
  "features:",
  "  - Text statistics & case converter",
  "  - JSON formatter (RFC 8259)",
  "  - Legacy color stub",
  "",
  "notes: 纯本地内存运行 🚀",
  "owner: frontend-team",
].join("\n");

export const TEXT_DIFF_SAMPLE_RIGHT = [
  "# Release Notes v1.1",
  "service: web-toolbox",
  "mode: browser-local",
  "timeoutMs: 5000",
  "",
  "features:",
  "  - Text statistics & case converter",
  "  - Text Diff compare (Split / Unified)",
  "  - JSON formatter (RFC 8259)",
  "",
  "notes: 纯本地内存运行，零持久化 ✨",
  "owner: frontend-team",
  "exportFormat: unified-patch",
].join("\n");
