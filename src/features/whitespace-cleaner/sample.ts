/**
 * @file User-triggered sample text for T-22 Whitespace & Empty Line Cleaner.
 * Never loaded automatically on page mount; only inserted when the user clicks "Load Example".
 * Includes consecutive empty lines, whitespace-only lines, leading/trailing spaces & tabs,
 * consecutive inline spaces, full-width space (\u3000), and NBSP (\u00A0).
 */

export const WHITESPACE_CLEANER_SAMPLE = [
  "",
  "   \t  ",
  "  Project   Release\t\tNotes   ",
  "",
  "",
  "\t- Fix   login    redirect\u00A0issue  ",
  "    ",
  "  - 支持\u3000全角空格与\u00A0不间断空格清理\t",
  "\t\t- Optimize   bundle    size  ",
  "",
  "",
  "   Deploy   Checklist:   ",
  "    1.  Run   unit    tests  ",
  "    2.  Verify   zero\u3000persistence   ",
  "  ",
  "",
].join("\n");
