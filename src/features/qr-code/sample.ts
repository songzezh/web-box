/**
 * @file Explicit on-demand examples for T-15 Local QR Code Generator.
 * Never auto-loaded on initial render (SRS-08 compliance).
 */

import type { WifiPayloadInput } from "../../utils/qrCode/index.ts";

export const QR_TEXT_SAMPLE = "https://github.com/songzezh/web-box";

export const QR_WIFI_SAMPLE: WifiPayloadInput = {
  ssid: "Office_Guest_5G",
  encryption: "WPA",
  password: "Guest;Pass:2026!",
  hidden: false,
};
