/**
 * @file Comprehensive regression tests for multi-dialect cURL parsing
 * (Bash / Windows CMD / PowerShell curl.exe), PowerShell script parsing
 * (Chrome DevTools Invoke-WebRequest, Postman Dictionary + Here-String Invoke-RestMethod,
 * iwr / irm / curl alias), and unified requestImporter auto-detection.
 *
 * 多方言 cURL 解析、PowerShell 脚本解析与统一格式识别分发回归测试。
 */
import test from "node:test";
import assert from "node:assert/strict";
import {
  detectImportFormat,
  parseImportedText,
} from "../src/features/api-client/parsers/requestImporter.ts";
import { generateCurlCommand } from "../src/features/api-client/exporters/curlGenerator.ts";
import { buildVariableScope } from "../src/features/api-client/utils/variables.ts";
import {
  createDefaultAuth,
  createDefaultBody,
  createEmptyKeyValueRow,
  createEmptyRequest,
} from "../src/features/api-client/utils/id.ts";

test("Chrome DevTools Copy as cURL (bash) with comments, single-quote escapes, ANSI-C, and runtime flags", () => {
  const bashScript = `
# Exported from Chrome DevTools
curl 'https://api.example.com/v1/orders?page=1&sort=desc' \\
  -H 'accept: application/json' \\
  -H 'authorization: Bearer tok_bash_123' \\
  -H 'content-type: application/json' \\
  -b 'sid=s1; theme=dark' \\
  -A 'Mozilla/5.0 TestAgent' \\
  --data-raw $'{\\n  "title":"中文",\\n  "note":"It\\'s ok\\\\nline2"\\n}' \\
  --compressed -k -L -s
`;

  assert.deepEqual(detectImportFormat(bashScript), { kind: "curl-bash" });
  const outcome = parseImportedText(bashScript);
  assert.equal(outcome.kind, "curl");
  assert.equal(outcome.dialect, "bash");
  assert.equal(outcome.request.method, "POST");
  assert.equal(
    outcome.request.url,
    "https://api.example.com/v1/orders?page=1&sort=desc",
  );
  assert.equal(outcome.request.params.length, 2);
  assert.equal(outcome.request.auth.type, "bearer");
  assert.equal(outcome.request.auth.bearerToken, "tok_bash_123");
  assert.equal(outcome.request.body.mode, "json");
  assert.deepEqual(JSON.parse(outcome.request.body.json), {
    title: "中文",
    note: "It's ok\nline2",
  });
  assert.ok(outcome.warnings.forbiddenHeaders.includes("Cookie"));
  assert.ok(outcome.warnings.forbiddenHeaders.includes("User-Agent"));
});

test('Chrome DevTools Copy as cURL (cmd) with ^" caret-quoting, ^\\^", ^&, ^{, ^}, and multiline continuations', () => {
  const chromeCmd = `
REM Chrome DevTools CMD export
curl ^"https://api.example.com/v1/orders?page=1^&sort=desc^" ^
  -H ^"accept: application/json^" ^
  -H ^"content-type: application/json^" ^
  -H ^"x-custom: a:b:c^" ^
  --data-raw ^"^{^\\^"title^\\^":^\\^"中文标题^\\^",^\\^"note^\\^":^\\^"a ^& b 50%%^\\^",^\\^"nested^\\^":^{^\\^"k^\\^":1^}^}^" ^
  --compressed
`;

  assert.deepEqual(detectImportFormat(chromeCmd), { kind: "curl-cmd" });
  const outcome = parseImportedText(chromeCmd);
  assert.equal(outcome.kind, "curl");
  assert.equal(outcome.dialect, "cmd");
  assert.equal(outcome.request.method, "POST");
  assert.equal(
    outcome.request.url,
    "https://api.example.com/v1/orders?page=1&sort=desc",
  );
  assert.equal(
    outcome.request.headers.find((h) => h.key === "x-custom")?.value,
    "a:b:c",
  );
  assert.equal(outcome.request.body.mode, "json");
  assert.deepEqual(JSON.parse(outcome.request.body.json), {
    title: "中文标题",
    note: "a & b 50%",
    nested: { k: 1 },
  });
});

test("PowerShell curl.exe with backtick continuation, backtick escapes, and --% stop-parsing", () => {
  const psCurl = `
curl.exe -X PUT "https://api.example.com/v1/profile?lang=zh" \`
  -H "Content-Type: application/json" \`
  -H "X-Note: hello \`$world" \`
  -d "{\`n\`"name\`":\`"张三\`",\`n\`"bio\`":\`"line1\\nline2\`"\`n}"
`;

  assert.deepEqual(detectImportFormat(psCurl), { kind: "curl-powershell" });
  const outcome = parseImportedText(psCurl);
  assert.equal(outcome.kind, "curl");
  assert.equal(outcome.dialect, "powershell");
  assert.equal(outcome.request.method, "PUT");
  assert.equal(
    outcome.request.headers.find((h) => h.key === "X-Note")?.value,
    "hello $world",
  );
  assert.equal(outcome.request.body.mode, "json");
  assert.deepEqual(JSON.parse(outcome.request.body.json), {
    name: "张三",
    bio: "line1\nline2",
  });

  // Stop-parsing --%
  const stopParseCurl = `curl.exe --% -X DELETE "https://api.example.com/v1/items/42" -H "X-Tag: a$b"`;
  const stopRes = parseImportedText(stopParseCurl);
  assert.equal(stopRes.kind, "curl");
  assert.equal(stopRes.dialect, "powershell");
  assert.equal(stopRes.request.method, "DELETE");
  assert.equal(stopRes.request.url, "https://api.example.com/v1/items/42");
  assert.equal(
    stopRes.request.headers.find((h) => h.key === "X-Tag")?.value,
    "a$b",
  );
});

test("Round-trip consistency: curlGenerator -> parseImportedText across Bash, CMD, and PowerShell", () => {
  const scope = buildVariableScope(null, null);
  const original = createEmptyRequest({
    method: "POST",
    url: "https://api.example.com/v1/echo?a=1&b=2",
    params: [
      createEmptyKeyValueRow({ key: "a", value: "1" }),
      createEmptyKeyValueRow({ key: "b", value: "2" }),
    ],
    headers: [createEmptyKeyValueRow({ key: "X-Custom", value: "val:1" })],
    auth: createDefaultAuth({ type: "bearer", bearerToken: "secret-123" }),
    body: createDefaultBody({
      mode: "json",
      json: JSON.stringify({
        title: "中文",
        note: "It's $100 & 50% off",
        nested: { q: 'say "hi"' },
      }),
    }),
  });

  for (const target of ["bash", "cmd", "powershell"]) {
    const generated = generateCurlCommand(original, scope, {
      target,
      multiline: true,
      maskSecrets: false,
    });
    const parsed = parseImportedText(generated);
    assert.equal(parsed.kind, "curl", `Target ${target} should parse as curl`);
    assert.equal(parsed.dialect, target);
    assert.equal(parsed.request.method, "POST");
    assert.equal(parsed.request.url, "https://api.example.com/v1/echo?a=1&b=2");
    assert.equal(parsed.request.auth.type, "bearer");
    assert.equal(parsed.request.auth.bearerToken, "secret-123");
    assert.deepEqual(
      JSON.parse(parsed.request.body.json),
      JSON.parse(original.body.json),
    );
  }
});

test("cURL special flags: -I HEAD, -G GET query conversion, --json auto headers, -u basic auth, -F file placeholder", () => {
  // -I -> HEAD
  const headRes = parseImportedText("curl -I 'https://api.example.com/health'");
  assert.equal(headRes.kind, "curl");
  assert.equal(headRes.request.method, "HEAD");

  // -G + multiple -d -> GET + Query Params
  const getRes = parseImportedText(
    "curl -G 'https://api.example.com/search' -d 'q=web' --data-urlencode 'tag=api client'",
  );
  assert.equal(getRes.kind, "curl");
  assert.equal(getRes.request.method, "GET");
  assert.equal(getRes.request.body.mode, "none");
  assert.equal(getRes.request.params.length, 2);
  assert.equal(getRes.request.params[0].key, "q");
  assert.equal(getRes.request.params[1].key, "tag");

  // --json -> auto Content-Type & Accept + Basic auth -u
  const jsonFlagRes = parseImportedText(
    `curl --json '{"ok":true}' -u 'alice:p@ss:word' 'https://api.example.com/v1/check'`,
  );
  assert.equal(jsonFlagRes.kind, "curl");
  assert.equal(jsonFlagRes.request.method, "POST");
  assert.equal(jsonFlagRes.request.auth.type, "basic");
  assert.equal(jsonFlagRes.request.auth.basicUsername, "alice");
  assert.equal(jsonFlagRes.request.auth.basicPassword, "p@ss:word");
  assert.equal(
    jsonFlagRes.request.headers.find((h) => h.key.toLowerCase() === "accept")
      ?.value,
    "application/json",
  );

  // -F with @file placeholder emits warning
  const formRes = parseImportedText(
    `curl -F 'title=report' -F 'file=@/tmp/report.pdf' 'https://api.example.com/upload'`,
  );
  assert.equal(formRes.kind, "curl");
  assert.equal(formRes.request.body.mode, "form-data");
  assert.equal(formRes.request.body.formData.length, 2);
  assert.equal(formRes.request.body.formData[1].type, "file");
  assert.equal(formRes.request.body.formData[1].fileName, "report.pdf");
  assert.deepEqual(formRes.warnings.filePlaceholders, ["report.pdf"]);
});

test("Chrome DevTools Copy as PowerShell ($session, Cookies.Add, UserAgent, UTF8.GetBytes)", () => {
  const chromePs = `
# Copied from Chrome DevTools
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$session.UserAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
$session.Cookies.Add((New-Object System.Net.Cookie("sid", "abc123", "/", "api.example.com")))
$session.Cookies.Add((New-Object System.Net.Cookie("csrf", "xyz789", "/", "api.example.com")))
Invoke-WebRequest -UseBasicParsing -Uri "https://api.example.com/v1/orders?page=1&sort=desc" \`
-Method "POST" \`
-WebSession $session \`
-Headers @{
"accept"="application/json"
  "origin"="https://app.example.com"
  "referer"="https://app.example.com/checkout"
  "x-trace-id"="trace-001"
} \`
-ContentType "application/json" \`
-Body ([System.Text.Encoding]::UTF8.GetBytes("{\`"title\`":\`"中文订单\`",\`"count\`":2}"))
`;

  const detected = detectImportFormat(chromePs);
  assert.deepEqual(detected, {
    kind: "powershell",
    detail: "Invoke-WebRequest",
  });

  const outcome = parseImportedText(chromePs);
  assert.equal(outcome.kind, "powershell");
  assert.equal(outcome.cmdlet, "Invoke-WebRequest");
  assert.equal(outcome.request.method, "POST");
  assert.equal(
    outcome.request.url,
    "https://api.example.com/v1/orders?page=1&sort=desc",
  );
  assert.equal(outcome.request.params.length, 2);
  assert.equal(
    outcome.request.headers.find((h) => h.key === "User-Agent")?.value,
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
  );
  assert.equal(
    outcome.request.headers.find((h) => h.key === "Cookie")?.value,
    "sid=abc123; csrf=xyz789",
  );
  assert.equal(
    outcome.request.headers.find((h) => h.key === "x-trace-id")?.value,
    "trace-001",
  );
  assert.equal(outcome.request.body.mode, "json");
  assert.deepEqual(JSON.parse(outcome.request.body.json), {
    title: "中文订单",
    count: 2,
  });
  assert.ok(outcome.warnings.forbiddenHeaders.includes("Cookie"));
  assert.ok(outcome.warnings.forbiddenHeaders.includes("User-Agent"));
  assert.ok(outcome.warnings.forbiddenHeaders.includes("origin"));
});

test('Postman PowerShell export (Dictionary $headers.Add + @"..."@ Here-String + Invoke-RestMethod)', () => {
  const postmanPs = `
$headers = New-Object "System.Collections.Generic.Dictionary[[String],[String]]"
$headers.Add("Content-Type", "application/json")
$headers.Add("Authorization", "Bearer pm_secret_token")
$headers.Add("X-Client", "postman-ps")

$body = @"
{
  "name": "测试项目",
  "tags": ["dev", "api"]
}
"@

$response = Invoke-RestMethod 'https://api.example.com/v1/projects' -Method 'POST' -Headers $headers -Body $body
$response | ConvertTo-Json
`;

  assert.deepEqual(detectImportFormat(postmanPs), {
    kind: "powershell",
    detail: "Invoke-RestMethod",
  });

  const outcome = parseImportedText(postmanPs);
  assert.equal(outcome.kind, "powershell");
  assert.equal(outcome.cmdlet, "Invoke-RestMethod");
  assert.equal(outcome.request.method, "POST");
  assert.equal(outcome.request.url, "https://api.example.com/v1/projects");
  assert.equal(outcome.request.auth.type, "bearer");
  assert.equal(outcome.request.auth.bearerToken, "pm_secret_token");
  assert.equal(
    outcome.request.headers.find((h) => h.key === "X-Client")?.value,
    "postman-ps",
  );
  assert.equal(outcome.request.body.mode, "json");
  assert.deepEqual(JSON.parse(outcome.request.body.json), {
    name: "测试项目",
    tags: ["dev", "api"],
  });
});

test("Handwritten PowerShell aliases (iwr / irm / curl -Uri) with hashtable bodies and block comments", () => {
  // irm with inline hashtable urlencoded body & block comment
  const irmScript = `
<# Handwritten PowerShell script #>
$headers = @{ Accept = "application/json"; "X-Mode" = 'fast' }
irm -Uri "https://api.example.com/v1/login" -Method Post -Headers $headers -Body @{ username = "alice"; grant_type = "password" }
`;
  const irmRes = parseImportedText(irmScript);
  assert.equal(irmRes.kind, "powershell");
  assert.equal(irmRes.cmdlet, "irm");
  assert.equal(irmRes.request.method, "POST");
  assert.equal(irmRes.request.body.mode, "urlencoded");
  assert.equal(irmRes.request.body.urlencoded.length, 2);
  assert.equal(irmRes.request.body.urlencoded[0].key, "username");
  assert.equal(irmRes.request.body.urlencoded[0].value, "alice");

  // PowerShell `curl` alias with -Uri / -Headers routes to PowerShell parser, NOT native cURL
  const psCurlAlias = `curl -Uri "https://api.example.com/v1/ping" -Headers @{ "X-Ping" = "1" }`;
  assert.deepEqual(detectImportFormat(psCurlAlias), {
    kind: "powershell",
    detail: "curl",
  });
  const aliasRes = parseImportedText(psCurlAlias);
  assert.equal(aliasRes.kind, "powershell");
  assert.equal(aliasRes.request.url, "https://api.example.com/v1/ping");
  assert.equal(
    aliasRes.request.headers.find((h) => h.key === "X-Ping")?.value,
    "1",
  );
});
