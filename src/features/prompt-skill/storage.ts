import { domainConfigs } from "./config";
import type { PromptSkillDomain } from "./types";
import { emptyLibrary, parseResourceLibrary } from "./domain";
import type { PromptSkillResource, PromptSkillLibrary } from "./types";
/** Independent binary store: no Resource repository or bookmark seeds are imported.
 * 独立二进制存储：不引入资源仓库或书签种子数据。 */
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("web-box-image-prompts", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("media");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function mediaStore(id: string, blob?: Blob): Promise<Blob> {
  const db = await database();
  try {
    return await new Promise<Blob>((resolve, reject) => {
      const tx = db.transaction("media", blob ? "readwrite" : "readonly");
      const req = blob
        ? tx.objectStore("media").put(blob, id)
        : tx.objectStore("media").get(id);
      tx.oncomplete = () =>
        blob || req.result instanceof Blob
          ? resolve(blob ?? req.result)
          : reject(new Error("Missing media"));
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export function readLibrary(
  domain: PromptSkillDomain = "image-design",
): PromptSkillLibrary {
  const raw =
    localStorage.getItem(domainConfigs[domain].storageKey) ??
    (domain === "image-design"
      ? localStorage.getItem("web-box:image-prompts:v1")
      : null);
  return raw ? parseResourceLibrary(JSON.parse(raw), domain) : emptyLibrary();
}
export function writeLibrary(
  library: PromptSkillLibrary,
  domain: PromptSkillDomain = "image-design",
) {
  const validated = parseResourceLibrary(library, domain);
  localStorage.setItem(
    domainConfigs[domain].storageKey,
    JSON.stringify(validated),
  );
}
function toDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}
/** Export resolves local bytes; no session-only blob URLs can escape into a backup.
 * 导出时嵌入本地字节；备份不得包含无法恢复的临时 blob URL。 */
export async function exportLibrary(
  prompts: PromptSkillResource[],
  deletedIds: string[],
) {
  const data: PromptSkillLibrary = {
    version: 2,
    seedVersion: 1,
    prompts: structuredClone(prompts),
    deletedIds,
  };
  for (const p of data.prompts)
    for (const m of p.media ?? []) {
      if (m.src.startsWith("idb:"))
        m.src = await toDataUrl(await mediaStore(m.src.slice(4)));
      else if (m.src.startsWith("blob:"))
        m.src = await toDataUrl(await (await fetch(m.src)).blob());
    }
  return JSON.stringify(data, null, 2);
}
/** Import restores embedded image bytes into IndexedDB before publishing metadata.
 * 导入先恢复嵌入图片到 IndexedDB，完成后才发布元数据。 */
export async function restoreMedia(data: PromptSkillLibrary) {
  for (const p of data.prompts)
    for (const m of p.media ?? []) {
      if (m.src.startsWith("data:")) {
        const id = crypto.randomUUID();
        await mediaStore(id, await (await fetch(m.src)).blob());
        m.src = "idb:" + id;
      } else if (m.src.startsWith("blob:") || m.src.startsWith("idb:"))
        throw new Error("Backup missing media bytes");
    }
  return data;
}
