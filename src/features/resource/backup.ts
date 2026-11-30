/**
 * @file Versioned JSON backups embed local IndexedDB bytes as Base64 and restore them
 * under fresh IDs before committing metadata. Bundled fonts remain static references.
 *
 * 版本化 JSON 备份以 Base64 嵌入 IndexedDB 文件内容，恢复时先使用新 ID 写文件再提交元数据。内置字体保留静态引用。
 */
import type { Library } from "./types";
import {
  commitLibrary,
  deleteFile,
  loadFile,
  storeFile,
  validateLibrary,
  discardResourceFavorites,
} from "./repository";
/**
 * Portable version-1 envelope: library metadata plus Base64 bytes/MIME type keyed by full
 * idb: references; builtin references need no embedded bytes.
 *
 * 可移植版本 1 备份封装：资源库元数据及以完整 idb: 引用为键的 Base64 内容与 MIME 类型；builtin 引用不需嵌入内容。
 */
export interface Backup {
  format: "web-box-resource-library";
  version: 1;
  library: Library;
  files: Record<
    string,
    {
      data: string;
      type: string;
    }
  >;
}
/**
 * Injectable file store using unprefixed IDs; allows testing binary backup/rollback
 * without browser IndexedDB.
 *
 * 使用不带前缀 ID 的可注入文件存储接口，便于不依赖浏览器 IndexedDB 验证二进制备份与回滚。
 */
export interface BinaryStore {
  get: (id: string) => Promise<Blob>;
  put: (id: string, blob: Blob) => Promise<void>;
  remove: (id: string) => Promise<void>;
}
/**
 * Default binary store delegates to repository IndexedDB operations.
 *
 * 默认二进制存储委托给仓库 IndexedDB 操作。
 */
const browserFiles: BinaryStore = {
  get: loadFile,
  put: storeFile,
  remove: deleteFile,
};
/**
 * Read each unique local file once and encode bytes into a portable envelope.
 * Missing/read failures reject; the library object is included by reference and built-in
 * files are not embedded.
 *
 * 每个唯一的本地文件仅读取一次并编码到可移植封装。文件缺失或读取失败时拒绝；资源库对象按引用纳入，不嵌入内置文件。
 */
export async function createBackup(
  library: Library,
  binaryStore = browserFiles,
): Promise<Backup> {
  const files: Backup["files"] = {};
  for (const ref of new Set(
    library.resources
      .map((r) => r.fileRef)
      .filter((ref): ref is string => !!ref?.startsWith("idb:")),
  )) {
    const blob = await binaryStore.get(ref.slice(4));
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = "";
    for (const byte of bytes) binary += String.fromCharCode(byte);
    files[ref] = { data: btoa(binary), type: blob.type };
  }
  return { format: "web-box-resource-library", version: 1, library, files };
}
/**
 * Validate a backup envelope or legacy bare library. Bare libraries with local file
 * references are rejected; referenced embedded files must have Base64 data/MIME strings.
 * Throws on unsupported formats or missing data.
 *
 * 验证备份封装或旧版裸资源库。含本地文件引用的裸资源库被拒绝；被引用的嵌入文件须具有 Base64 内容和 MIME 字符串。不支持的格式或数据缺失会抛出异常。
 */
export function parseBackup(value: unknown): Backup {
  if (!value || typeof value !== "object") throw new Error("Invalid backup");
  if (!("format" in value)) {
    discardResourceFavorites(value);
    validateLibrary(value);
    if (value.resources.some((r) => r.fileRef?.startsWith("idb:")))
      throw new Error("Backup is missing local file data");
    return {
      format: "web-box-resource-library",
      version: 1,
      library: value,
      files: {},
    };
  }
  const backup = value as Backup;
  if (
    backup.format !== "web-box-resource-library" ||
    backup.version !== 1 ||
    !backup.files ||
    typeof backup.files !== "object"
  )
    throw new Error("Invalid backup envelope");
  discardResourceFavorites(backup.library);
  validateLibrary(backup.library);
  for (const r of backup.library.resources)
    if (r.fileRef?.startsWith("idb:")) {
      const file = backup.files[r.fileRef];
      if (
        !file ||
        typeof file.data !== "string" ||
        typeof file.type !== "string" ||
        !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
          file.data,
        )
      )
        throw new Error("Missing or invalid file data");
    }
  return backup;
}
/**
 * Write files under fresh keys first. A metadata failure rolls back staged files.
 *
 * 先使用新键暂存文件；元数据提交失败时回滚暂存文件。
 */
export async function restoreBackup(
  backup: Backup,
  binaryStore = browserFiles,
) {
  parseBackup(backup);
  const db = structuredClone(backup.library);
  const staged: string[] = [];
  try {
    const refs = new Map<string, string>();
    for (const resource of db.resources)
      if (resource.fileRef?.startsWith("idb:")) {
        const old = resource.fileRef;
        if (!refs.has(old)) {
          const file = backup.files[old];
          const bytes = Uint8Array.from(atob(file.data), (ch) =>
            ch.charCodeAt(0),
          );
          const id = crypto.randomUUID();
          await binaryStore.put(id, new Blob([bytes], { type: file.type }));
          staged.push(id);
          refs.set(old, "idb:" + id);
        }
        resource.fileRef = refs.get(old);
      }
    commitLibrary(db, true);
  } catch (error) {
    await Promise.allSettled(staged.map((id) => binaryStore.remove(id)));
    throw error;
  }
}
