import { useEffect, useState } from "react";
import type { PromptMedia } from "../types";
import { mediaStore } from "../storage";
import { safeMedia } from "../domain";

/** Shared preview/detail loader. Every local URL is revoked, including unmount races.
 * 封面与详情共享加载器；释放本地对象 URL，并处理卸载期间的异步读取。
 * The caller keys by src so stale success/error state cannot leak into a new image.
 * 调用方以 src 为 key，避免旧图片成功或失败状态影响新图片。 */
export function PromptImage({
  media,
  className,
  onError,
}: {
  media: PromptMedia;
  className?: string;
  onError?: () => void;
}) {
  const [localUrl, setLocalUrl] = useState("");
  useEffect(() => {
    if (!media.src.startsWith("idb:")) return;
    let active = true;
    let temporary = "";
    void mediaStore(media.src.slice(4))
      .then((blob) => {
        if (!active) return;
        temporary = URL.createObjectURL(blob);
        setLocalUrl(temporary);
      })
      .catch(() => {
        if (active) onError?.();
      });
    return () => {
      active = false;
      if (temporary) URL.revokeObjectURL(temporary);
    };
  }, [media.src, onError]);
  const src = media.src.startsWith("idb:")
    ? localUrl
    : safeMedia(media.src)
      ? media.src
      : "";
  return src ? (
    <img
      className={className}
      src={src}
      alt={media.alt ?? ""}
      width={640}
      height={360}
      loading="lazy"
      decoding="async"
      onError={onError}
    />
  ) : null;
}
