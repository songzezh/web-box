import type { Library } from "./types";
import {
  commitLibrary,
  deleteFile,
  loadFile,
  storeFile,
  validateLibrary,
} from "./repository";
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
export interface BinaryStore {
  get: (id: string) => Promise<Blob>;
  put: (id: string, blob: Blob) => Promise<void>;
  remove: (id: string) => Promise<void>;
}
const browserFiles: BinaryStore = {
  get: loadFile,
  put: storeFile,
  remove: deleteFile,
};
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
export function parseBackup(value: unknown): Backup {
  if (!value || typeof value !== "object") throw new Error("Invalid backup");
  if (!("format" in value)) {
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
/** Write files under fresh keys first. A metadata failure rolls back staged files. */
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
