/**
 * @file Sample payload for T-25 Text Find & Replace.
 * Loaded strictly on explicit user click of "Load Example" (never auto-populated on mount).
 */
export const FIND_REPLACE_SAMPLE = {
  source: [
    "[2026-12-26 09:15:02] INFO  service=auth_api  user_id=u_1042  latency=42ms",
    "[2026-12-26 09:15:08] WARN  service=order_api user_id=u_2089  latency=318ms",
    "[2026-12-26 09:16:14] ERROR service=auth_api  user_id=u_1042  latency=905ms",
    "[2026-12-26 09:17:20] INFO  service=pay_api   user_id=u_3310  latency=64ms",
    "[2026-12-26 09:18:01] INFO  service=auth_api  user_id=u_4091  latency=51ms",
  ].join("\n"),
  find: "auth_api",
  replacement: "identity_gateway",
};
