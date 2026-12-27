/**
 * @file Unit & security regression tests for T-15 Local QR Code Generator (FEAT-T-15).
 *
 * Covers:
 * - ISO/IEC 18004 encoding for ASCII URL, Chinese, Emoji, multi-line, and whitespace-only inputs across L/M/Q/H
 * - Exact Version 40 Byte capacities (2953/2331/1663/1273) & A-013 5 MiB limit without leaking input text
 * - Wi-Fi payload construction and backslash escaping (\, ;, ,, :, ") + nopass handling
 * - Contrast, inverted-color, quiet-zone, and PNG 2x2 px/module scanability warnings
 * - Strict rejection of empty input, unpaired UTF-16 surrogates, invalid ECC/size/margin/colors
 * - Static source audit verifying zero storage persistence, zero console.log, zero network calls, zero dangerouslySetInnerHTML
 */

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  QR_ECC_LEVELS,
  QR_ECC_MAX_BYTES,
  QR_LIMITS,
  buildWifiPayload,
  escapeWifiField,
  generateQrCode,
  getMaxPayloadBytes,
} from "../src/utils/qrCode/index.ts";

function getModule(matrix, x, y) {
  return matrix.modules[y * matrix.size + x];
}

function assertFinderPattern(matrix, topLeftX, topLeftY) {
  for (let dy = 0; dy < 7; dy++) {
    for (let dx = 0; dx < 7; dx++) {
      const dist = Math.max(Math.abs(dx - 3), Math.abs(dy - 3));
      const expected = dist !== 2;
      assert.equal(
        getModule(matrix, topLeftX + dx, topLeftY + dy),
        expected,
        `Finder mismatch at (${topLeftX + dx}, ${topLeftY + dy})`,
      );
    }
  }
}

test("generates valid ISO/IEC 18004 QR matrices & clean SVG for ASCII URL, Chinese, Emoji, multi-line, and whitespace across L/M/Q/H", () => {
  const samples = [
    { label: "ascii-url", text: "https://example.com/path?a=1&b=2", expectEci: false },
    { label: "chinese", text: "你好，Web Box 本地二维码生成器！", expectEci: true },
    { label: "emoji", text: "Hello 🚀🎉🔒 QR!", expectEci: true },
    { label: "multiline", text: "line 1\nline 2\r\n  indented  ", expectEci: false },
    { label: "whitespace-only", text: "   \t\n  ", expectEci: false },
  ];

  for (const sample of samples) {
    for (const ecc of QR_ECC_LEVELS) {
      const res = generateQrCode({ content: sample.text, ecc });
      assert.equal(res.ok, true, `${sample.label} (${ecc}) should succeed`);
      if (!res.ok) continue;

      assert.equal(res.ecc, ecc);
      assert.equal(res.size, QR_LIMITS.defaultSize);
      assert.equal(res.margin, QR_LIMITS.defaultMargin);
      assert.equal(res.eciUtf8, sample.expectEci);
      assert.equal(res.matrix.modules.length, res.matrixSize * res.matrixSize);
      assert.equal(res.matrixSize, res.version * 4 + 17);

      // Verify all three 7x7 finder patterns and mandatory dark module (8, size - 8)
      assertFinderPattern(res.matrix, 0, 0);
      assertFinderPattern(res.matrix, res.matrixSize - 7, 0);
      assertFinderPattern(res.matrix, 0, res.matrixSize - 7);
      assert.equal(getModule(res.matrix, 8, res.matrixSize - 8), true);

      // Verify clean SVG output (no scripts, valid viewBox, background rect & dark path)
      const total = res.matrixSize + res.margin * 2;
      assert.ok(res.svg.startsWith("<svg "));
      assert.ok(res.svg.includes(`viewBox="0 0 ${total} ${total}"`));
      assert.ok(res.svg.includes(`width="${res.size}" height="${res.size}"`));
      assert.ok(res.svg.includes(`fill="#FFFFFF"`));
      assert.ok(res.svg.includes(`fill="#000000"`));
      assert.ok(!res.svg.includes("<script"));
      assert.ok(!res.svg.includes("<image"));
      assert.ok(!res.svg.includes("xlink:href"));
      assert.ok(!res.svg.includes("href="));
    }
  }
});

test("enforces exact ISO/IEC 18004 Version 40 byte capacities and A-013 5 MiB cap without leaking sensitive input", () => {
  // Verify exact Version 40 Byte capacities
  assert.equal(getMaxPayloadBytes("L", false), QR_ECC_MAX_BYTES.L);
  assert.equal(getMaxPayloadBytes("M", false), QR_ECC_MAX_BYTES.M);
  assert.equal(getMaxPayloadBytes("Q", false), QR_ECC_MAX_BYTES.Q);
  assert.equal(getMaxPayloadBytes("H", false), QR_ECC_MAX_BYTES.H);

  // Exact upper boundary for H (1273 ASCII bytes) succeeds at Version 40
  const maxH = generateQrCode({ content: "A".repeat(1273), ecc: "H" });
  assert.equal(maxH.ok, true);
  if (maxH.ok) {
    assert.equal(maxH.version, 40);
    assert.equal(maxH.byteLength, 1273);
  }

  // 1 byte over H capacity (1274 bytes) fails cleanly without echoing secret text
  const secretToken = "SUPER_SECRET_WIFI_PASS_9999";
  const overH = generateQrCode({
    content: secretToken + "B".repeat(1274 - secretToken.length),
    ecc: "H",
  });
  assert.equal(overH.ok, false);
  if (!overH.ok) {
    assert.equal(overH.error.code, "CAPACITY_EXCEEDED");
    assert.equal(overH.error.byteLength, 1274);
    assert.equal(overH.error.maxBytes, 1273);
    assert.equal(overH.error.ecc, "H");
    assert.ok(!JSON.stringify(overH.error).includes(secretToken));
  }

  // Exact upper boundary for L (2953 ASCII bytes) succeeds at Version 40; 2954 fails
  const maxL = generateQrCode({ content: "L".repeat(2953), ecc: "L" });
  assert.equal(maxL.ok, true);
  const overL = generateQrCode({ content: "L".repeat(2954), ecc: "L" });
  assert.equal(overL.ok, false);
  if (!overL.ok) {
    assert.equal(overL.error.code, "CAPACITY_EXCEEDED");
  }

  // A-013 5 MiB text upper limit
  const over5MiB = generateQrCode({
    content: "X".repeat(QR_LIMITS.maxTextInputBytes + 1),
    ecc: "L",
  });
  assert.equal(over5MiB.ok, false);
  if (!over5MiB.ok) {
    assert.equal(over5MiB.error.code, "INPUT_TOO_LARGE");
    assert.equal(over5MiB.error.maxBytes, QR_LIMITS.maxTextInputBytes);
  }
});

test("builds and escapes Wi-Fi payloads accurately and omits password for nopass", () => {
  assert.equal(
    escapeWifiField('My\\Net;Name,1:2"3'),
    'My\\\\Net\\;Name\\,1\\:2\\"3',
  );

  const wpa = buildWifiPayload({
    ssid: 'Cafe;Guest:5G\\"',
    encryption: "WPA",
    password: 'p@ss,word;1:2\\"',
    hidden: true,
  });
  assert.deepEqual(wpa, {
    ok: true,
    payload:
      'WIFI:T:WPA;S:Cafe\\;Guest\\:5G\\\\\\";P:p@ss\\,word\\;1\\:2\\\\\\";H:true;;',
  });

  const openNet = buildWifiPayload({
    ssid: "Public_WiFi",
    encryption: "nopass",
    password: "should-be-ignored",
    hidden: false,
  });
  assert.deepEqual(openNet, {
    ok: true,
    payload: "WIFI:T:nopass;S:Public_WiFi;H:false;;",
  });

  // Generated QR from Wi-Fi payload succeeds
  if (wpa.ok) {
    const qr = generateQrCode({ content: wpa.payload, ecc: "M" });
    assert.equal(qr.ok, true);
  }

  // Empty SSID and unpaired surrogate are rejected
  assert.deepEqual(
    buildWifiPayload({ ssid: "", encryption: "WPA", password: "abc", hidden: false }),
    { ok: false, code: "WIFI_SSID_REQUIRED" },
  );
  assert.deepEqual(
    buildWifiPayload({ ssid: "Net", encryption: "WPA", password: "\uD800", hidden: false }),
    { ok: false, code: "INVALID_UNICODE" },
  );
});

test("detects low contrast, inverted colors, small quiet zone, and PNG 2x2 px/module limit", () => {
  // Low contrast (#777777 on #FFFFFF -> ~4.48:1 < 4.5:1)
  const lowContrast = generateQrCode({
    content: "contrast-test",
    foreground: "#777777",
    background: "#FFFFFF",
  });
  assert.equal(lowContrast.ok, true);
  if (lowContrast.ok) {
    assert.ok(lowContrast.warnings.some((w) => w.code === "LOW_CONTRAST"));
    assert.ok(!lowContrast.warnings.some((w) => w.code === "INVERTED_COLORS"));
  }

  // Inverted colors (#FFFFFF on #000000 -> high contrast 21:1, but inverted!)
  const inverted = generateQrCode({
    content: "inverted-test",
    foreground: "#FFFFFF",
    background: "#000000",
  });
  assert.equal(inverted.ok, true);
  if (inverted.ok) {
    assert.ok(inverted.warnings.some((w) => w.code === "INVERTED_COLORS"));
    assert.ok(!inverted.warnings.some((w) => w.code === "LOW_CONTRAST"));
  }

  // Quiet zone < 2 modules
  const smallMargin = generateQrCode({
    content: "margin-test",
    margin: 1,
  });
  assert.equal(smallMargin.ok, true);
  if (smallMargin.ok) {
    assert.ok(smallMargin.warnings.some((w) => w.code === "SMALL_QUIET_ZONE"));
  }

  // PNG module size < 2 px: dense QR at size=128 disables PNG but keeps SVG
  const denseSmallPng = generateQrCode({
    content: "D".repeat(400),
    ecc: "M",
    size: 128,
    margin: 4,
  });
  assert.equal(denseSmallPng.ok, true);
  if (denseSmallPng.ok) {
    assert.equal(denseSmallPng.canExportPng, false);
    assert.ok(
      denseSmallPng.warnings.some((w) => w.code === "PNG_SIZE_TOO_SMALL"),
    );
    assert.ok(denseSmallPng.svg.startsWith("<svg "));
  }
});

test("rejects empty input, unpaired surrogates, and invalid ECC/size/margin/color without fake success", () => {
  const cases = [
    [{ content: "" }, "EMPTY_INPUT"],
    [{ content: "bad\uD800surrogate" }, "INVALID_UNICODE"],
    [{ content: "bad\uDC00surrogate" }, "INVALID_UNICODE"],
    [{ content: "ok", ecc: "X" }, "INVALID_ECC"],
    [{ content: "ok", size: 127 }, "INVALID_SIZE"],
    [{ content: "ok", size: 2049 }, "INVALID_SIZE"],
    [{ content: "ok", size: 256.5 }, "INVALID_SIZE"],
    [{ content: "ok", margin: -1 }, "INVALID_MARGIN"],
    [{ content: "ok", margin: 9 }, "INVALID_MARGIN"],
    [{ content: "ok", margin: 1.5 }, "INVALID_MARGIN"],
    [{ content: "ok", foreground: "#000" }, "INVALID_COLOR"],
    [{ content: "ok", background: "white" }, "INVALID_COLOR"],
    [{ content: "ok", foreground: "#ZZZZZZ" }, "INVALID_COLOR"],
  ];

  for (const [req, expectedCode] of cases) {
    const res = generateQrCode(req);
    assert.equal(res.ok, false, `Expected failure for ${JSON.stringify(req)}`);
    if (!res.ok) {
      assert.equal(res.error.code, expectedCode);
    }
  }
});

test("static security & privacy audit: zero storage persistence, zero console.log, zero network calls, zero dangerouslySetInnerHTML", () => {
  const dirs = [
    join(process.cwd(), "src/utils/qrCode"),
    join(process.cwd(), "src/features/qr-code"),
  ];

  const forbiddenPatterns = [
    /\blocalStorage\b/,
    /\bsessionStorage\b/,
    /\bindexedDB\b/,
    /\bconsole\.(log|debug|info|warn|error)\b/,
    /\bfetch\s*\(/,
    /\bXMLHttpRequest\b/,
    /\bsendBeacon\b/,
    /\bdangerouslySetInnerHTML\b/,
  ];

  for (const dir of dirs) {
    for (const file of readdirSync(dir)) {
      if (!file.endsWith(".ts") && !file.endsWith(".tsx")) continue;
      const rawSource = readFileSync(join(dir, file), "utf8");
      const source = rawSource
        .replace(/\/\*[\s\S]*?\*\//g, "")
        .replace(/\/\/.*$/gm, "");
      for (const pattern of forbiddenPatterns) {
        assert.equal(
          pattern.test(source),
          false,
          `Forbidden pattern ${pattern} found in ${join(dir, file)}`,
        );
      }
    }
  }
});
