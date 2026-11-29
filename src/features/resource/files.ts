import type { Resource } from "./types";
import { loadFile } from "./repository";
export function fileUrl(ref: string) {
  return import.meta.env.BASE_URL + "fonts/" + ref.slice("builtin:".length);
}
export async function openResource(resource: Resource) {
  if (resource.url && !resource.fileRef) return;
  if (!resource.fileRef) throw new Error("Missing file");
  if (resource.fileRef.startsWith("builtin:")) {
    window.open(fileUrl(resource.fileRef), "_blank", "noopener,noreferrer");
    return;
  }
  const blob = await loadFile(resource.fileRef.slice(4));
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = resource.title;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
