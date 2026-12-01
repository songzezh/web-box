import { useEffect, useState } from "react";
import type { PromptMedia as Media } from "../types";
import { mediaStore } from "../storage";
import { safeMedia } from "../domain";
import { usePromptTranslation } from "../i18n";
/** Object URLs live only while the image is mounted; bytes stay in IndexedDB.
 * 对象 URL 仅在图片挂载期间存在，二进制内容保留在 IndexedDB。 */
function MediaImage({ media }: { media: Media }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    let temporary = "";
    if (media.src.startsWith("idb:"))
      void mediaStore(media.src.slice(4))
        .then((blob) => {
          if (active) {
            temporary = URL.createObjectURL(blob);
            setUrl(temporary);
          }
        })
        .catch(() => {});
    return () => {
      active = false;
      if (temporary) URL.revokeObjectURL(temporary);
    };
  }, [media.src]);
  const src = media.src.startsWith("idb:")
    ? url
    : safeMedia(media.src)
      ? media.src
      : "";
  return src ? (
    <img src={src} alt={media.alt ?? ""} loading="lazy" decoding="async" />
  ) : null;
}
export function PromptMedia({ media }: { media?: Media[] }) {
  const { label } = usePromptTranslation();
  if (!media?.length) return null;
  return (
    <div className="ip-media">
      {media.map((m) => (
        <figure key={m.id}>
          <MediaImage media={m} />
          <figcaption>
            {label(m.role)}
            {m.caption ? ` · ${m.caption}` : ""}
          </figcaption>
        </figure>
      ))}
    </div>
  );
}
