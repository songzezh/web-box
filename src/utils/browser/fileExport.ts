/**
 * @file Shared browser file/Canvas export helpers: offscreen canvas bitmap memory
 * release, Blob download trigger, PNG encoding, and Clipboard image copy.
 *
 * 公共浏览器导出与资源回收工具：统一离屏 Canvas 位图内存释放、Blob 下载触发、PNG 编码与剪贴板图片写入。
 */

/**
 * Explicitly detach GPU/bitmap backing store of a temporary offscreen canvas.
 *
 * 显式释放临时离屏 Canvas 占用的位图与显存缓冲区。
 */
export function releaseCanvas(
  canvas: HTMLCanvasElement | null | undefined,
): void {
  if (!canvas) return;
  canvas.width = 0;
  canvas.height = 0;
}

/**
 * Trigger a browser file download from an in-memory Blob and revoke the Object URL.
 *
 * 通过临时 Object URL 触发浏览器 Blob 文件下载，并在 finally 中及时回收 URL。
 */
export function downloadBlob(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Encode an HTMLCanvasElement into a PNG Blob.
 *
 * 将 Canvas 编码为 PNG Blob，支持 toBlob 不可用时的 dataURL 回退。
 */
export async function canvasToPngBlob(
  canvas: HTMLCanvasElement,
): Promise<Blob> {
  if (typeof canvas.toBlob === "function") {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), "image/png");
    });
    if (blob) return blob;
  }
  const dataUrl = canvas.toDataURL("image/png");
  const commaIdx = dataUrl.indexOf(",");
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : "";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: "image/png" });
}

/**
 * Detect whether the current browser supports copying PNG images to the clipboard.
 *
 * 检测当前浏览器是否支持将 PNG 图片写入剪贴板。
 */
export function isClipboardImageSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.clipboard?.write === "function" &&
    typeof ClipboardItem !== "undefined"
  );
}

/**
 * Copy a PNG Blob to the system clipboard. Returns false on unsupported browsers or denial.
 *
 * 将 PNG Blob 写入系统剪贴板；不支持或权限被拒时返回 false。
 */
export async function copyBlobImageToClipboard(blob: Blob): Promise<boolean> {
  if (!isClipboardImageSupported()) return false;
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
    return true;
  } catch {
    return false;
  }
}
