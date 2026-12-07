/**
 * @file Regression tests for multi-dialect cURL generation (Bash / Windows CMD / PowerShell),
 * escaping edge cases, variable substitution & secret masking, form-data/urlencoded bodies,
 * and strict zero-persistence enforcement in `src/features/api-client/`.
 *
 * 多终端 cURL 生成（Bash / Windows CMD / PowerShell）、转义边界、变量替换与脱敏、
 * 表单编码及纯内存零持久化回归测试。
 */
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  generateCurlCommand,
  escapeBashArg,
  escapeCmdArg,
  escapePowerShellArg,
  getCurlTargetFileMeta,
} from "../src/features/api-client/exporters/curlGenerator.ts";
import { buildVariableScope } from "../src/features/api-client/utils/variables.ts";
import {
  createDefaultAuth,
  createDefaultBody,
  createEmptyCollection,
  createEmptyEnvironment,
  createEmptyFormDataRow,
  createEmptyKeyValueRow,
  createEmptyRequest,
  createEmptyVariable,
} from "../src/features/api-client/utils/id.ts";

function createTestScope() {
  const collection = createEmptyCollection("Demo Collection", {
    variables: [
      createEmptyVariable({ key: "baseUrl", value: "https://col.example.com" }),
      createEmptyVariable({ key: "page", value: "2" }),
      createEmptyVariable({
        key: "apiToken",
        value: "col-token-secret",
        type: "secret",
      }),
    ],
  });
  const env = createEmptyEnvironment("Staging", {
    values: [
      createEmptyVariable({ key: "baseUrl", value: "https://api.example.com" }),
      createEmptyVariable({
        key: "apiToken",
        value: "env-super-secret-999",
        type: "secret",
      }),
    ],
  });
  return buildVariableScope(env, collection);
}

test("POST nested JSON with quotes, Chinese, newlines, $, %, & across Bash, CMD, and PowerShell", () => {
  const scope = createTestScope();
  const bodyJson = JSON.stringify(
    {
      title: "中文标题",
      note: "It's $100 & 50% off | a<b",
      nested: {
        quote: 'say "hello"',
      },
    },
    null,
    2,
  );

  const req = createEmptyRequest({
    name: "Create Order",
    method: "POST",
    url: "{{baseUrl}}/v1/orders",
    headers: [
      createEmptyKeyValueRow({ key: "X-Trace-Id", value: "trace-123" }),
    ],
    auth: createDefaultAuth({
      type: "bearer",
      bearerToken: "{{apiToken}}",
    }),
    body: createDefaultBody({
      mode: "json",
      json: bodyJson,
    }),
  });

  // 1. Bash / POSIX
  const bashCmd = generateCurlCommand(req, scope, {
    target: "bash",
    multiline: true,
    useLongFlags: false,
    resolveVariables: true,
    maskSecrets: true,
  });
  assert.ok(
    bashCmd.startsWith(
      "curl -X POST 'https://api.example.com/v1/orders' \\\n  ",
    ),
  );
  assert.ok(bashCmd.includes("-H 'Authorization: Bearer ***'"));
  assert.ok(!bashCmd.includes("env-super-secret-999"));
  assert.ok(bashCmd.includes("-H 'Content-Type: application/json'"));
  assert.ok(bashCmd.includes("-d '"));
  assert.ok(bashCmd.includes("中文标题"));
  assert.ok(bashCmd.includes("It'\\''s $100 & 50% off | a<b"));

  // 2. Windows CMD
  const cmdCmd = generateCurlCommand(req, scope, {
    target: "cmd",
    multiline: true,
    useLongFlags: false,
    resolveVariables: true,
    maskSecrets: true,
  });
  assert.ok(
    cmdCmd.startsWith('curl -X POST "https://api.example.com/v1/orders" ^\n  '),
  );
  assert.ok(cmdCmd.includes('-H "Authorization: Bearer ***"'));
  assert.ok(cmdCmd.includes('\\"title\\":\\"中文标题\\"'));
  // % must be doubled to %% in CMD
  assert.ok(cmdCmd.includes("50%% off"));
  // Raw JSON newlines must be flattened so CMD does not break the statement
  const cmdDataLine = cmdCmd.split("\n").find((line) => line.includes("-d "));
  assert.ok(cmdDataLine);
  assert.ok(!cmdDataLine.includes("\r"));
  // Special shell metacharacters outside quote parity must be caret-escaped
  assert.ok(cmdDataLine.includes("^&"));
  assert.ok(cmdDataLine.includes("^|"));
  assert.ok(cmdDataLine.includes("^<"));

  // 3. PowerShell (must use curl.exe and backtick continuation)
  const psCmd = generateCurlCommand(req, scope, {
    target: "powershell",
    multiline: true,
    useLongFlags: false,
    resolveVariables: true,
    maskSecrets: true,
  });
  assert.ok(
    psCmd.startsWith(
      "curl.exe -X POST 'https://api.example.com/v1/orders' `\n  ",
    ),
  );
  assert.ok(psCmd.includes("-H 'Authorization: Bearer ***'"));
  // Single quotes escaped as '' in PowerShell single-quoted string
  assert.ok(psCmd.includes("It''s $100 & 50% off | a<b"));
  // JSON double quotes escaped as \" for Windows PowerShell 5.1 curl.exe compatibility
  assert.ok(psCmd.includes('\\"title\\": \\"中文标题\\"'));
});

test("URL with multiple & query params, {{var}} resolution toggle, and secret masking toggle", () => {
  const scope = createTestScope();
  const req = createEmptyRequest({
    method: "GET",
    url: "{{baseUrl}}/v1/items?page={{page}}&limit=20&sort=desc",
    params: [
      createEmptyKeyValueRow({ key: "page", value: "{{page}}" }),
      createEmptyKeyValueRow({ key: "limit", value: "20" }),
      createEmptyKeyValueRow({ key: "sort", value: "desc" }),
    ],
    headers: [
      createEmptyKeyValueRow({ key: "X-Api-Key", value: "{{apiToken}}" }),
    ],
  });

  // GET without body omits -X GET consistently across all targets
  const resolvedMasked = generateCurlCommand(req, scope, {
    target: "cmd",
    multiline: false,
    useLongFlags: true,
    resolveVariables: true,
    maskSecrets: true,
    followRedirects: true,
  });
  assert.ok(!resolvedMasked.includes("--request GET"));
  assert.ok(resolvedMasked.includes("--location"));
  // URL inside CMD quotes has no internal quotes, so & must stay clean (no stray ^&)
  assert.ok(
    resolvedMasked.includes(
      '"https://api.example.com/v1/items?page=2&limit=20&sort=desc"',
    ),
  );
  assert.ok(resolvedMasked.includes('--header "X-Api-Key: ***"'));
  assert.ok(!resolvedMasked.includes("\n"));

  // Unmasked + resolved exposes actual secret token
  const resolvedUnmasked = generateCurlCommand(req, scope, {
    target: "bash",
    multiline: false,
    useLongFlags: false,
    resolveVariables: true,
    maskSecrets: false,
  });
  assert.ok(resolvedUnmasked.includes("-H 'X-Api-Key: env-super-secret-999'"));

  // Preserve raw {{var}} placeholders when resolveVariables is false
  const rawVarsCmd = generateCurlCommand(req, scope, {
    target: "powershell",
    multiline: false,
    useLongFlags: false,
    resolveVariables: false,
    maskSecrets: false,
  });
  assert.ok(
    rawVarsCmd.includes(
      "curl.exe '{{baseUrl}}/v1/items?page={{page}}&limit=20&sort=desc'",
    ),
  );
  assert.ok(rawVarsCmd.includes("-H 'X-Api-Key: {{apiToken}}'"));
});

test("form-data file upload and x-www-form-urlencoded generation across flags & dialects", () => {
  const scope = createTestScope();

  // form-data with text + file
  const formReq = createEmptyRequest({
    method: "POST",
    url: "https://api.example.com/upload",
    headers: [
      createEmptyKeyValueRow({
        key: "Content-Type",
        value: "multipart/form-data",
      }),
    ],
    body: createDefaultBody({
      mode: "form-data",
      formData: [
        createEmptyFormDataRow({ key: "desc", value: "封面图", type: "text" }),
        createEmptyFormDataRow({
          key: "avatar",
          type: "file",
          fileName: "photo.png",
        }),
        createEmptyFormDataRow({
          key: "ignored",
          value: "skip",
          type: "text",
          enabled: false,
        }),
      ],
    }),
  });

  const formShort = generateCurlCommand(formReq, scope, {
    target: "bash",
    multiline: true,
    useLongFlags: false,
  });
  assert.ok(!formShort.includes("Content-Type"));
  assert.ok(formShort.includes("-F 'desc=封面图'"));
  assert.ok(formShort.includes("-F 'avatar=@/path/to/photo.png'"));
  assert.ok(!formShort.includes("ignored"));

  const formLong = generateCurlCommand(formReq, scope, {
    target: "cmd",
    multiline: false,
    useLongFlags: true,
  });
  assert.ok(formLong.includes('--form "desc=封面图"'));
  assert.ok(formLong.includes('--form "avatar=@/path/to/photo.png"'));

  // x-www-form-urlencoded emits per-field --data-urlencode
  const urlencodedReq = createEmptyRequest({
    method: "POST",
    url: "https://api.example.com/oauth/token",
    body: createDefaultBody({
      mode: "urlencoded",
      urlencoded: [
        createEmptyKeyValueRow({
          key: "grant_type",
          value: "client_credentials",
        }),
        createEmptyKeyValueRow({ key: "client_secret", value: "{{apiToken}}" }),
        createEmptyKeyValueRow({
          key: "disabled_key",
          value: "x",
          enabled: false,
        }),
      ],
    }),
  });

  const urlencodedPs = generateCurlCommand(urlencodedReq, scope, {
    target: "powershell",
    multiline: true,
    resolveVariables: true,
    maskSecrets: true,
  });
  assert.ok(
    urlencodedPs.includes("--data-urlencode 'grant_type=client_credentials'"),
  );
  assert.ok(urlencodedPs.includes("--data-urlencode 'client_secret=***'"));
  assert.ok(!urlencodedPs.includes("disabled_key"));
  assert.ok(!urlencodedPs.includes("env-super-secret-999"));
});

test("escape helpers and file metadata return expected formats", () => {
  assert.equal(escapeBashArg("a'b"), "'a'\\''b'");
  assert.equal(escapeCmdArg("100%"), '"100%%"');
  assert.equal(escapePowerShellArg("a'b"), "'a''b'");
  assert.equal(getCurlTargetFileMeta("bash").ext, "sh");
  assert.equal(getCurlTargetFileMeta("cmd").ext, "bat");
  assert.equal(getCurlTargetFileMeta("powershell").ext, "ps1");
});

test("api-client feature strictly avoids localStorage, sessionStorage, and IndexedDB", () => {
  const rootDir = path.resolve("src/features/api-client");
  const collectFiles = (dir) => {
    const out = [];
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) out.push(...collectFiles(full));
      else if (/\.(ts|tsx)$/.test(entry.name)) out.push(full);
    }
    return out;
  };

  for (const filePath of collectFiles(rootDir)) {
    const source = fs.readFileSync(filePath, "utf8");
    // Strip block & line comments so documentation notes do not trigger false positives
    const withoutComments = source
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "");
    assert.ok(
      !/\b(localStorage|sessionStorage|indexedDB)\b/.test(withoutComments),
      `Forbidden browser storage API found in ${filePath}`,
    );
  }
});
