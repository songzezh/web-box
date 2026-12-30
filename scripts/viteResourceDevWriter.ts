/**
 * @file Development-only Vite middleware plugin for writing validated ResourceScope
 * JSON files directly back to src/data/resources/ during local maintenance mode.
 *
 * Strictly uses `apply: "serve"` and `configureServer` so it is never bundled into
 * production `vite build` output. Enforces path-traversal protection, existing-file
 * whitelist, schema validation, and minimal Git Diff formatting preservation.
 */
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";

export const RESOURCE_DEV_SAVE_ROUTE = "/__dev/resource-save";
const MAX_BODY_BYTES = 10 * 1024 * 1024; // 10 MiB safety cap
const SAFE_JSON_FILENAME_RE = /^[a-z0-9][a-z0-9._-]*\.json$/i;

export interface ResourceDevSavePayload {
  fileName: string;
  data: unknown;
}

export interface ResourceDevSaveSuccess {
  ok: true;
  filePath: string;
  bytesWritten: number;
}

export interface ResourceDevSaveFailure {
  ok: false;
  error: string;
}

export type ResourceDevSaveResponse =
  | ResourceDevSaveSuccess
  | ResourceDevSaveFailure;

export interface JsonStyleMeta {
  indent: string | number;
  eol: "\r\n" | "\n";
  trailingNewline: boolean;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validate that fileName is a single safe .json file name without any path traversal. */
export function validateResourceFileName(
  fileName: unknown,
):
  | { ok: true; fileName: string }
  | { ok: false; status: 400 | 403; error: string } {
  if (typeof fileName !== "string" || fileName.trim().length === 0) {
    return {
      ok: false,
      status: 400,
      error: "Invalid fileName: must be a non-empty string.",
    };
  }

  const trimmed = fileName.trim();
  if (
    trimmed.includes("..") ||
    trimmed.includes("/") ||
    trimmed.includes("\\") ||
    trimmed.includes("\0")
  ) {
    return {
      ok: false,
      status: 403,
      error:
        "Forbidden fileName: path traversal or directory separators are not allowed.",
    };
  }

  if (!SAFE_JSON_FILENAME_RE.test(trimmed)) {
    return {
      ok: false,
      status: 400,
      error: "Invalid fileName: only safe .json filenames are permitted.",
    };
  }

  return { ok: true, fileName: trimmed };
}

/**
 * Resolve fileName within resourcesDir with strict boundary & existing-file checks.
 * Only existing JSON files inside resourcesDir may be overwritten.
 */
export function resolveSafeResourceFilePath(
  resourcesDir: string,
  fileName: unknown,
):
  | { ok: true; filePath: string; fileName: string }
  | { ok: false; status: 400 | 403; error: string } {
  const nameCheck = validateResourceFileName(fileName);
  if (!nameCheck.ok) {
    return nameCheck;
  }

  const resolvedBaseDir = path.resolve(resourcesDir);
  const resolvedPath = path.resolve(resolvedBaseDir, nameCheck.fileName);

  // Strict containment check
  if (!resolvedPath.startsWith(resolvedBaseDir + path.sep)) {
    return {
      ok: false,
      status: 403,
      error: "Forbidden path: resolved target escapes resources directory.",
    };
  }

  if (!fs.existsSync(resolvedPath)) {
    return {
      ok: false,
      status: 403,
      error: `Target resource file does not exist: ${nameCheck.fileName}`,
    };
  }

  let stat: fs.Stats;
  try {
    stat = fs.statSync(resolvedPath);
  } catch {
    return {
      ok: false,
      status: 403,
      error: `Unable to inspect target file: ${nameCheck.fileName}`,
    };
  }

  if (!stat.isFile()) {
    return {
      ok: false,
      status: 403,
      error: `Target path is not a regular file: ${nameCheck.fileName}`,
    };
  }

  return { ok: true, filePath: resolvedPath, fileName: nameCheck.fileName };
}

function isValidResourceLink(value: unknown): boolean {
  if (!isPlainRecord(value)) return false;
  if (
    value.status !== undefined &&
    value.status !== "active" &&
    value.status !== "deprecated"
  ) {
    return false;
  }
  return (
    typeof value.id === "string" &&
    value.id.length > 0 &&
    typeof value.title === "string" &&
    typeof value.url === "string"
  );
}

/** Validate that data conforms to the ResourceScope root and nested structure. */
export function validateResourceScopeData(
  data: unknown,
  expectedFileName?: string,
): { ok: true } | { ok: false; error: string } {
  if (!isPlainRecord(data)) {
    return {
      ok: false,
      error: "Invalid data: root payload must be a JSON object.",
    };
  }

  if (typeof data.id !== "string" || data.id.trim().length === 0) {
    return { ok: false, error: "Invalid data: missing non-empty string 'id'." };
  }

  if (expectedFileName && `${data.id}.json` !== expectedFileName) {
    return {
      ok: false,
      error: `Scope id '${data.id}' does not match target file '${expectedFileName}'.`,
    };
  }

  if (typeof data.name !== "string" || data.name.trim().length === 0) {
    return {
      ok: false,
      error: "Invalid data: missing non-empty string 'name'.",
    };
  }

  if (!Array.isArray(data.categories)) {
    return { ok: false, error: "Invalid data: 'categories' must be an array." };
  }

  for (const cat of data.categories) {
    if (
      !isPlainRecord(cat) ||
      typeof cat.id !== "string" ||
      typeof cat.order !== "string" ||
      typeof cat.name !== "string" ||
      !Array.isArray(cat.subCategories)
    ) {
      return {
        ok: false,
        error:
          "Invalid data: each category must contain id, order, name, and subCategories[].",
      };
    }

    for (const sub of cat.subCategories) {
      if (
        !isPlainRecord(sub) ||
        typeof sub.id !== "string" ||
        typeof sub.name !== "string"
      ) {
        return {
          ok: false,
          error: "Invalid data: each subCategory must contain id and name.",
        };
      }

      if (sub.links !== undefined) {
        if (
          !Array.isArray(sub.links) ||
          !sub.links.every(isValidResourceLink)
        ) {
          return {
            ok: false,
            error: `Invalid data: subCategory '${sub.id}' has malformed links[].`,
          };
        }
      }

      if (sub.subCategories !== undefined) {
        if (!Array.isArray(sub.subCategories)) {
          return {
            ok: false,
            error: `Invalid data: subCategory '${sub.id}' has non-array subCategories.`,
          };
        }
        for (const tert of sub.subCategories) {
          if (
            !isPlainRecord(tert) ||
            typeof tert.id !== "string" ||
            typeof tert.name !== "string" ||
            !Array.isArray(tert.links) ||
            !tert.links.every(isValidResourceLink)
          ) {
            return {
              ok: false,
              error: `Invalid data: tertiary category under '${sub.id}' is malformed.`,
            };
          }
        }
      }
    }
  }

  return { ok: true };
}

/** Detect indentation, EOL sequence, and trailing newline from an existing JSON file. */
export function detectJsonFormatting(rawContent: string): JsonStyleMeta {
  const eol: "\r\n" | "\n" = rawContent.includes("\r\n") ? "\r\n" : "\n";
  const trailingNewline = rawContent.endsWith("\n");
  const indentMatch = rawContent.match(/\r?\n([ \t]+)"/);
  const indent: string | number = indentMatch ? indentMatch[1] : 2;
  return { indent, eol, trailingNewline };
}

/** Serialize JSON data preserving the original file's indent, EOL, and trailing newline. */
export function formatJsonPreservingStyle(
  data: unknown,
  originalRawContent: string,
): string {
  const { indent, eol, trailingNewline } =
    detectJsonFormatting(originalRawContent);
  let serialized = JSON.stringify(data, null, indent);
  if (eol === "\r\n") {
    serialized = serialized.replace(/\n/g, "\r\n");
  }
  if (trailingNewline) {
    serialized += eol;
  }
  return serialized;
}

/** Execute validation, style-preserving serialization, and local file overwrite. */
export function handleResourceDevSave(
  payload: unknown,
  resourcesDir: string,
): { status: number; body: ResourceDevSaveResponse } {
  if (!isPlainRecord(payload)) {
    return {
      status: 400,
      body: { ok: false, error: "Invalid request body: expected JSON object." },
    };
  }

  const pathCheck = resolveSafeResourceFilePath(resourcesDir, payload.fileName);
  if (!pathCheck.ok) {
    return {
      status: pathCheck.status,
      body: { ok: false, error: pathCheck.error },
    };
  }

  const dataCheck = validateResourceScopeData(payload.data, pathCheck.fileName);
  if (!dataCheck.ok) {
    return {
      status: 400,
      body: { ok: false, error: dataCheck.error },
    };
  }

  try {
    const originalRaw = fs.readFileSync(pathCheck.filePath, "utf8");
    const nextContent = formatJsonPreservingStyle(payload.data, originalRaw);
    fs.writeFileSync(pathCheck.filePath, nextContent, "utf8");
    const bytesWritten = Buffer.byteLength(nextContent, "utf8");
    return {
      status: 200,
      body: {
        ok: true,
        filePath: path
          .relative(process.cwd(), pathCheck.filePath)
          .replace(/\\/g, "/"),
        bytesWritten,
      },
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to write resource file.";
    return {
      status: 500,
      body: { ok: false, error: message },
    };
  }
}

function sendJson(
  res: ServerResponse,
  status: number,
  body: ResourceDevSaveResponse,
): void {
  const json = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(json);
}

function readJsonBody(req: IncomingMessage): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    req.on("data", (chunk: Buffer | string) => {
      if (settled) return;
      const buf =
        typeof chunk === "string" ? Buffer.from(chunk, "utf8") : chunk;
      totalBytes += buf.length;
      if (totalBytes > MAX_BODY_BYTES) {
        settled = true;
        reject(new Error("Request body exceeds maximum allowed size."));
        return;
      }
      chunks.push(buf);
    });

    req.on("end", () => {
      if (settled) return;
      settled = true;
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error("Invalid JSON body."));
      }
    });

    req.on("error", (err) => {
      if (settled) return;
      settled = true;
      reject(err);
    });
  });
}

/**
 * Vite dev-only plugin registering `POST /__dev/resource-save`.
 * Never included in `vite build` production bundles (`apply: "serve"` + `configureServer` only).
 */
export function resourceDevWriterPlugin(options?: {
  resourcesDir?: string;
}): Plugin {
  const resourcesDir =
    options?.resourcesDir ?? path.resolve(process.cwd(), "src/data/resources");

  return {
    name: "resource-dev-writer",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use(RESOURCE_DEV_SAVE_ROUTE, (req, res) => {
        if (req.method !== "POST") {
          sendJson(res, 405, {
            ok: false,
            error: "Method Not Allowed. Use POST.",
          });
          return;
        }

        void readJsonBody(req)
          .then((body) => {
            const result = handleResourceDevSave(body, resourcesDir);
            sendJson(res, result.status, result.body);
          })
          .catch((err) => {
            const message =
              err instanceof Error ? err.message : "Invalid request payload.";
            sendJson(res, 400, { ok: false, error: message });
          });
      });
    },
  };
}
