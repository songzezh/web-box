/**
 * @file Directory scanner, metadata index (font-studio.meta.json) parser/builder,
 * chunked background reconciler, and nested tree utilities for Font Studio.
 *
 * 目录采集与元数据索引分段校验引擎：
 * - 支持 showDirectoryPicker / webkitdirectory / 拖拽文件夹(webkitGetAsEntry) / 单多文件
 * - 优先检测根目录 font-studio.meta.json 秒开渲染目录树，随后后台分段比对真实文件
 * - 自动修剪不含字体的空目录、支持搜索过滤自动展开分支与键盘遍历
 */
import {
  FONT_STUDIO_META_FILENAME,
  FONT_STUDIO_META_VERSION,
  type DirectoryScanProgress,
  type DirectorySyncResult,
  type FontDirectoryMetadata,
  type FontDocument,
  type FontFileFormat,
  type FontMetaEntry,
  type FontSyncStatus,
  type FontTreeNode,
} from "../../types/fontStudio.ts";

const SUPPORTED_EXT_RE = /\.(ttf|otf|woff2?)$/i;

export function isSupportedFontFileName(fileName: string): boolean {
  return SUPPORTED_EXT_RE.test(fileName);
}

export function inferFormatFromFileName(fileName: string): FontFileFormat {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "ttf" || ext === "otf" || ext === "woff" || ext === "woff2") {
    return ext;
  }
  return "unknown";
}

export function normalizeRelativePath(
  rawPath: string,
  stripRootSegment = false,
): string {
  const cleaned = rawPath
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/+/g, "/");
  if (!stripRootSegment) return cleaned;
  const slashIdx = cleaned.indexOf("/");
  return slashIdx >= 0 ? cleaned.slice(slashIdx + 1) : cleaned;
}

/**
 * Parse and validate font-studio.meta.json text. Returns null if malformed or unsupported version.
 */
export function parseFontDirectoryMetadata(
  jsonText: string,
): FontDirectoryMetadata | null {
  try {
    const parsed = JSON.parse(jsonText) as Partial<FontDirectoryMetadata>;
    if (
      !parsed ||
      typeof parsed !== "object" ||
      parsed.schemaVersion !== FONT_STUDIO_META_VERSION ||
      !Array.isArray(parsed.entries)
    ) {
      return null;
    }

    const entries: FontMetaEntry[] = [];
    for (const item of parsed.entries) {
      if (
        !item ||
        typeof item !== "object" ||
        typeof item.relativePath !== "string" ||
        !item.relativePath.trim()
      ) {
        continue;
      }
      const relativePath = normalizeRelativePath(item.relativePath);
      const fileName =
        typeof item.fileName === "string" && item.fileName.trim()
          ? item.fileName
          : (relativePath.split("/").pop() ?? relativePath);
      entries.push({
        relativePath,
        fileName,
        fileSize:
          typeof item.fileSize === "number" && Number.isFinite(item.fileSize)
            ? item.fileSize
            : 0,
        lastModified:
          typeof item.lastModified === "number" &&
          Number.isFinite(item.lastModified)
            ? item.lastModified
            : 0,
        format:
          item.format === "ttf" ||
          item.format === "otf" ||
          item.format === "woff" ||
          item.format === "woff2"
            ? item.format
            : inferFormatFromFileName(fileName),
        ...(typeof item.familyName === "string" && item.familyName
          ? { familyName: item.familyName }
          : {}),
        ...(typeof item.subfamilyName === "string" && item.subfamilyName
          ? { subfamilyName: item.subfamilyName }
          : {}),
        ...(typeof item.glyphCount === "number" &&
        Number.isFinite(item.glyphCount)
          ? { glyphCount: item.glyphCount }
          : {}),
        ...(typeof item.isVariable === "boolean"
          ? { isVariable: item.isVariable }
          : {}),
        ...(Array.isArray(item.axesTags)
          ? {
              axesTags: item.axesTags.filter(
                (t): t is string => typeof t === "string",
              ),
            }
          : {}),
      });
    }

    return {
      schemaVersion: FONT_STUDIO_META_VERSION,
      rootName:
        typeof parsed.rootName === "string" && parsed.rootName.trim()
          ? parsed.rootName.trim()
          : "Fonts",
      generatedAt:
        typeof parsed.generatedAt === "string"
          ? parsed.generatedAt
          : new Date().toISOString(),
      totalFonts: entries.length,
      entries,
    };
  } catch {
    return null;
  }
}

/**
 * Build a fresh FontDirectoryMetadata object for export, automatically excluding missing entries.
 */
export function buildDirectoryMetadata(
  rootName: string,
  entries: Iterable<FontMetaEntry>,
  statusByPath?: Map<string, FontSyncStatus>,
): FontDirectoryMetadata {
  const validEntries: FontMetaEntry[] = [];
  for (const entry of entries) {
    if (statusByPath?.get(entry.relativePath) === "missing") continue;
    validEntries.push({ ...entry });
  }
  validEntries.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
  return {
    schemaVersion: FONT_STUDIO_META_VERSION,
    rootName: rootName || "Fonts",
    generatedAt: new Date().toISOString(),
    totalFonts: validEntries.length,
    entries: validEntries,
  };
}

/**
 * Merge newly parsed FontDocument summary fields into an existing FontMetaEntry.
 */
export function mergeDocumentSummaryIntoEntry(
  entry: FontMetaEntry,
  doc: FontDocument,
): FontMetaEntry {
  return {
    ...entry,
    format: doc.format !== "unknown" ? doc.format : entry.format,
    familyName: doc.metadata.familyName || entry.familyName,
    subfamilyName:
      doc.metadata.subfamilyName && doc.metadata.subfamilyName !== "—"
        ? doc.metadata.subfamilyName
        : entry.subfamilyName,
    glyphCount: doc.vectorSupported ? doc.metrics.glyphCount : entry.glyphCount,
    isVariable: doc.axes.length > 0,
    axesTags: doc.axes.length > 0 ? doc.axes.map((a) => a.tag) : undefined,
  };
}

/**
 * Build a nested, empty-pruned FontTreeNode[] from flat FontMetaEntry items.
 */
export function buildFontTreeFromEntries(
  entries: readonly FontMetaEntry[],
  filesByPath?: Map<string, File>,
  statusByPath?: Map<string, FontSyncStatus>,
): FontTreeNode[] {
  interface MutableDir {
    id: string;
    name: string;
    relativePath: string;
    dirs: Map<string, MutableDir>;
    fonts: FontTreeNode[];
  }

  const root: MutableDir = {
    id: "dir:__root__",
    name: "",
    relativePath: "",
    dirs: new Map(),
    fonts: [],
  };

  for (const entry of entries) {
    const normalized = normalizeRelativePath(entry.relativePath);
    const parts = normalized.split("/").filter(Boolean);
    if (parts.length === 0) continue;

    let current = root;
    for (let i = 0; i < parts.length - 1; i += 1) {
      const seg = parts[i];
      const dirPath = parts.slice(0, i + 1).join("/");
      let childDir = current.dirs.get(seg);
      if (!childDir) {
        childDir = {
          id: `dir:${dirPath}`,
          name: seg,
          relativePath: dirPath,
          dirs: new Map(),
          fonts: [],
        };
        current.dirs.set(seg, childDir);
      }
      current = childDir;
    }

    const fileName = parts[parts.length - 1];
    current.fonts.push({
      id: `font:${normalized}`,
      name: fileName,
      relativePath: normalized,
      type: "font",
      entry,
      fileRef: filesByPath?.get(normalized),
      syncStatus: statusByPath?.get(normalized),
    });
  }

  const naturalCompare = (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

  function finalize(dir: MutableDir): FontTreeNode[] {
    const dirNodes: FontTreeNode[] = [];
    const sortedDirs = Array.from(dir.dirs.values()).sort((a, b) =>
      naturalCompare(a.name, b.name),
    );
    for (const sub of sortedDirs) {
      const children = finalize(sub);
      const count = children.reduce(
        (sum, node) => sum + (node.type === "font" ? 1 : (node.fontCount ?? 0)),
        0,
      );
      // Automatically prune empty directories containing no fonts
      if (count > 0) {
        dirNodes.push({
          id: sub.id,
          name: sub.name,
          relativePath: sub.relativePath,
          type: "directory",
          children,
          fontCount: count,
        });
      }
    }

    const sortedFonts = [...dir.fonts].sort((a, b) =>
      naturalCompare(a.name, b.name),
    );
    return [...dirNodes, ...sortedFonts];
  }

  return finalize(root);
}

/**
 * Collect all directory node IDs in a tree (for Expand All).
 */
export function collectAllDirectoryIds(
  nodes: readonly FontTreeNode[],
): string[] {
  const ids: string[] = [];
  const walk = (list: readonly FontTreeNode[]) => {
    for (const node of list) {
      if (node.type === "directory") {
        ids.push(node.id);
        if (node.children) walk(node.children);
      }
    }
  };
  walk(nodes);
  return ids;
}

/**
 * Filter a font tree by query (matching filename, directory name, or cached familyName).
 * Returns filtered tree and directory IDs that should auto-expand.
 */
export function filterFontTree(
  nodes: readonly FontTreeNode[],
  query: string,
): { filtered: FontTreeNode[]; autoExpandIds: Set<string> } {
  const trimmed = query.trim().toLowerCase();
  const autoExpandIds = new Set<string>();
  if (!trimmed) {
    return { filtered: [...nodes], autoExpandIds };
  }

  function walk(list: readonly FontTreeNode[]): FontTreeNode[] {
    const out: FontTreeNode[] = [];
    for (const node of list) {
      if (node.type === "font") {
        const hay = [
          node.name,
          node.relativePath,
          node.entry?.familyName ?? "",
          node.entry?.subfamilyName ?? "",
        ]
          .join(" ")
          .toLowerCase();
        if (hay.includes(trimmed)) {
          out.push(node);
        }
      } else {
        const dirNameMatch = node.name.toLowerCase().includes(trimmed);
        const matchedChildren = dirNameMatch
          ? (node.children ?? [])
          : walk(node.children ?? []);
        if (matchedChildren.length > 0) {
          autoExpandIds.add(node.id);
          const count = matchedChildren.reduce(
            (sum, c) => sum + (c.type === "font" ? 1 : (c.fontCount ?? 0)),
            0,
          );
          out.push({
            ...node,
            children: matchedChildren,
            fontCount: count,
          });
        }
      }
    }
    return out;
  }

  return { filtered: walk(nodes), autoExpandIds };
}

/**
 * Flatten currently visible font nodes (respecting expanded directories) for ↑/↓ navigation.
 */
export function flattenVisibleFontNodes(
  nodes: readonly FontTreeNode[],
  expandedDirs: ReadonlySet<string>,
): FontTreeNode[] {
  const out: FontTreeNode[] = [];
  const walk = (list: readonly FontTreeNode[]) => {
    for (const node of list) {
      if (node.type === "font") {
        out.push(node);
      } else if (expandedDirs.has(node.id) && node.children) {
        walk(node.children);
      }
    }
  };
  walk(nodes);
  return out;
}

function yieldMainThread(): Promise<void> {
  if (typeof requestAnimationFrame === "function") {
    return new Promise((resolve) => requestAnimationFrame(() => resolve()));
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}

export interface ScannedRawFontFile {
  relativePath: string;
  file: File;
}

/**
 * Chunked background reconciliation between optional cached metadata and real directory files.
 * Yields to the main thread every `chunkSize` files to prevent UI stalls and supports cancellation.
 */
export async function reconcileDirectoryChunked(params: {
  rootName: string;
  cachedMetadata: FontDirectoryMetadata | null;
  realFiles: readonly ScannedRawFontFile[];
  chunkSize?: number;
  signal?: AbortSignal;
  onProgress?: (progress: DirectoryScanProgress) => void;
}): Promise<DirectorySyncResult> {
  const {
    rootName,
    cachedMetadata,
    realFiles,
    chunkSize = 40,
    signal,
    onProgress,
  } = params;

  const cachedMap = new Map<string, FontMetaEntry>();
  if (cachedMetadata) {
    for (const entry of cachedMetadata.entries) {
      cachedMap.set(normalizeRelativePath(entry.relativePath), entry);
    }
  }

  const entriesByPath = new Map<string, FontMetaEntry>();
  const filesByPath = new Map<string, File>();
  const statusByPath = new Map<string, FontSyncStatus>();
  const seenPaths = new Set<string>();

  let verified = 0;
  let added = 0;
  let modified = 0;
  const total = realFiles.length;

  for (let i = 0; i < total; i += 1) {
    if (signal?.aborted) {
      onProgress?.({
        phase: "cancelled",
        scanned: i,
        total,
        verified,
        added,
        modified,
        missing: 0,
      });
      break;
    }

    const item = realFiles[i];
    const relPath = normalizeRelativePath(item.relativePath);
    const file = item.file;
    seenPaths.add(relPath);
    filesByPath.set(relPath, file);

    const prev = cachedMap.get(relPath);
    if (!cachedMetadata) {
      entriesByPath.set(relPath, {
        relativePath: relPath,
        fileName: file.name,
        fileSize: file.size,
        lastModified: file.lastModified,
        format: inferFormatFromFileName(file.name),
      });
      statusByPath.set(relPath, "verified");
      verified += 1;
    } else if (!prev) {
      entriesByPath.set(relPath, {
        relativePath: relPath,
        fileName: file.name,
        fileSize: file.size,
        lastModified: file.lastModified,
        format: inferFormatFromFileName(file.name),
      });
      statusByPath.set(relPath, "added");
      added += 1;
    } else if (
      prev.fileSize === file.size &&
      prev.lastModified === file.lastModified
    ) {
      entriesByPath.set(relPath, { ...prev, relativePath: relPath });
      statusByPath.set(relPath, "verified");
      verified += 1;
    } else {
      // File changed: refresh basic info and clear stale summary
      entriesByPath.set(relPath, {
        relativePath: relPath,
        fileName: file.name,
        fileSize: file.size,
        lastModified: file.lastModified,
        format: inferFormatFromFileName(file.name),
      });
      statusByPath.set(relPath, "modified");
      modified += 1;
    }

    if ((i + 1) % chunkSize === 0 || i === total - 1) {
      onProgress?.({
        phase: "verifying",
        scanned: i + 1,
        total,
        verified,
        added,
        modified,
        missing: 0,
      });
      await yieldMainThread();
    }
  }

  let missing = 0;
  if (cachedMetadata && !signal?.aborted) {
    for (const [relPath, entry] of cachedMap.entries()) {
      if (!seenPaths.has(relPath)) {
        entriesByPath.set(relPath, { ...entry, relativePath: relPath });
        statusByPath.set(relPath, "missing");
        missing += 1;
      }
    }
  }

  const tree = buildFontTreeFromEntries(
    Array.from(entriesByPath.values()),
    filesByPath,
    statusByPath,
  );

  const hasDiff = Boolean(
    cachedMetadata && (added > 0 || modified > 0 || missing > 0),
  );

  if (!signal?.aborted) {
    onProgress?.({
      phase: "done",
      scanned: total,
      total,
      verified,
      added,
      modified,
      missing,
    });
  }

  return {
    rootName,
    tree,
    entriesByPath,
    filesByPath,
    statusByPath,
    hasMetadataFile: Boolean(cachedMetadata),
    hasDiff,
    stats: {
      total: entriesByPath.size,
      verified,
      added,
      modified,
      missing,
    },
  };
}

// ── Browser Collectors (File System Access API / webkitdirectory / Drag & Drop) ──

interface FsHandleLike {
  kind: "file" | "directory";
  name: string;
}

interface FsFileHandleLike extends FsHandleLike {
  kind: "file";
  getFile: () => Promise<File>;
}

interface FsDirectoryHandleLike extends FsHandleLike {
  kind: "directory";
  getFileHandle: (name: string) => Promise<FsFileHandleLike>;
  values: () => AsyncIterable<FsFileHandleLike | FsDirectoryHandleLike>;
}

export interface CollectedDirectorySource {
  rootName: string;
  cachedMetadata: FontDirectoryMetadata | null;
  collectRealFiles: (
    onCount?: (count: number) => void,
    signal?: AbortSignal,
  ) => Promise<ScannedRawFontFile[]>;
}

export function isDirectoryPickerSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as unknown as { showDirectoryPicker?: unknown })
      .showDirectoryPicker === "function"
  );
}

/**
 * Open a local directory via File System Access API (showDirectoryPicker).
 * Immediately inspects root font-studio.meta.json before recursive scanning.
 */
export async function pickDirectoryWithFsAccess(): Promise<CollectedDirectorySource | null> {
  const picker = (
    window as unknown as {
      showDirectoryPicker?: (opts?: {
        mode?: "read";
      }) => Promise<FsDirectoryHandleLike>;
    }
  ).showDirectoryPicker;
  if (!picker) return null;

  let dirHandle: FsDirectoryHandleLike;
  try {
    dirHandle = await picker({ mode: "read" });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return null;
    }
    throw err;
  }

  let cachedMetadata: FontDirectoryMetadata | null = null;
  try {
    const metaHandle = await dirHandle.getFileHandle(FONT_STUDIO_META_FILENAME);
    const metaFile = await metaHandle.getFile();
    cachedMetadata = parseFontDirectoryMetadata(await metaFile.text());
  } catch {
    // No root metadata file present — normal first-time scan
  }

  return {
    rootName: dirHandle.name || "Fonts",
    cachedMetadata,
    collectRealFiles: async (onCount, signal) => {
      const collected: ScannedRawFontFile[] = [];
      let visited = 0;

      async function walk(
        handle: FsDirectoryHandleLike,
        prefix: string,
      ): Promise<void> {
        for await (const entry of handle.values()) {
          if (signal?.aborted) return;
          const relPath = prefix ? `${prefix}/${entry.name}` : entry.name;
          if (entry.kind === "directory") {
            await walk(entry, relPath);
          } else if (isSupportedFontFileName(entry.name)) {
            const file = await entry.getFile();
            collected.push({ relativePath: relPath, file });
            visited += 1;
            if (visited % 35 === 0) {
              onCount?.(visited);
              await yieldMainThread();
            }
          }
        }
      }

      await walk(dirHandle, "");
      onCount?.(collected.length);
      return collected;
    },
  };
}

/**
 * Collect a directory from an <input type="file" webkitdirectory multiple /> FileList.
 */
export async function collectFromWebkitDirectoryInput(
  fileList: FileList | File[],
): Promise<CollectedDirectorySource | null> {
  const files = Array.from(fileList);
  if (files.length === 0) return null;

  const firstRel = (
    (files[0] as File & { webkitRelativePath?: string }).webkitRelativePath ||
    ""
  ).replace(/\\/g, "/");
  const rootName = firstRel.split("/")[0] || "Fonts";

  let cachedMetadata: FontDirectoryMetadata | null = null;
  const metaFile = files.find((f) => {
    const rel = normalizeRelativePath(
      (f as File & { webkitRelativePath?: string }).webkitRelativePath ||
        f.name,
      true,
    );
    return rel === FONT_STUDIO_META_FILENAME;
  });
  if (metaFile) {
    cachedMetadata = parseFontDirectoryMetadata(await metaFile.text());
  }

  const fontFiles: ScannedRawFontFile[] = [];
  for (const file of files) {
    if (!isSupportedFontFileName(file.name)) continue;
    const rawRel =
      (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
      file.name;
    fontFiles.push({
      relativePath: normalizeRelativePath(rawRel, Boolean(firstRel)),
      file,
    });
  }

  return {
    rootName,
    cachedMetadata,
    collectRealFiles: async (onCount) => {
      onCount?.(fontFiles.length);
      return fontFiles;
    },
  };
}

// ── Drag & Drop (supports both Folders via webkitGetAsEntry & Single/Multi Files) ──

interface WebkitEntryLike {
  isFile: boolean;
  isDirectory: boolean;
  name: string;
  file?: (cb: (f: File) => void, err?: (e: unknown) => void) => void;
  createReader?: () => {
    readEntries: (
      cb: (entries: WebkitEntryLike[]) => void,
      err?: (e: unknown) => void,
    ) => void;
  };
}

function readAllDirectoryEntries(
  dirEntry: WebkitEntryLike,
): Promise<WebkitEntryLike[]> {
  return new Promise((resolve, reject) => {
    const reader = dirEntry.createReader?.();
    if (!reader) {
      resolve([]);
      return;
    }
    const all: WebkitEntryLike[] = [];
    const readBatch = () => {
      reader.readEntries((batch) => {
        if (batch.length === 0) {
          resolve(all);
        } else {
          all.push(...batch);
          readBatch();
        }
      }, reject);
    };
    readBatch();
  });
}

function entryToFile(entry: WebkitEntryLike): Promise<File> {
  return new Promise((resolve, reject) => {
    if (!entry.file) {
      reject(new Error("Entry is not a file"));
      return;
    }
    entry.file(resolve, reject);
  });
}

export type DroppedPayload =
  | { kind: "directory"; source: CollectedDirectorySource }
  | { kind: "files"; files: File[] };

/**
 * Inspect a browser DragEvent DataTransfer and classify it as either a dropped
 * folder (with recursive scanning & metadata detection) or dropped font files.
 */
export async function inspectDroppedDataTransfer(
  dataTransfer: DataTransfer,
): Promise<DroppedPayload | null> {
  const items = Array.from(dataTransfer.items ?? []);
  const entries = items
    .map(
      (item) =>
        (
          item as unknown as {
            webkitGetAsEntry?: () => WebkitEntryLike | null;
          }
        ).webkitGetAsEntry?.() ?? null,
    )
    .filter((e): e is WebkitEntryLike => e !== null);

  const firstDir = entries.find((e) => e.isDirectory);
  if (firstDir) {
    // Check root children for font-studio.meta.json first
    let cachedMetadata: FontDirectoryMetadata | null = null;
    try {
      const rootChildren = await readAllDirectoryEntries(firstDir);
      const metaEntry = rootChildren.find(
        (c) => c.isFile && c.name === FONT_STUDIO_META_FILENAME,
      );
      if (metaEntry) {
        const metaFile = await entryToFile(metaEntry);
        cachedMetadata = parseFontDirectoryMetadata(await metaFile.text());
      }
    } catch {
      // Ignore metadata read failure
    }

    return {
      kind: "directory",
      source: {
        rootName: firstDir.name || "Fonts",
        cachedMetadata,
        collectRealFiles: async (onCount, signal) => {
          const collected: ScannedRawFontFile[] = [];
          let visited = 0;

          async function walk(
            dir: WebkitEntryLike,
            prefix: string,
          ): Promise<void> {
            const children = await readAllDirectoryEntries(dir);
            for (const child of children) {
              if (signal?.aborted) return;
              const relPath = prefix ? `${prefix}/${child.name}` : child.name;
              if (child.isDirectory) {
                await walk(child, relPath);
              } else if (child.isFile && isSupportedFontFileName(child.name)) {
                const file = await entryToFile(child);
                collected.push({ relativePath: relPath, file });
                visited += 1;
                if (visited % 35 === 0) {
                  onCount?.(visited);
                  await yieldMainThread();
                }
              }
            }
          }

          await walk(firstDir, "");
          onCount?.(collected.length);
          return collected;
        },
      },
    };
  }

  const files = Array.from(dataTransfer.files ?? []);
  if (files.length === 0) return null;
  return { kind: "files", files };
}
