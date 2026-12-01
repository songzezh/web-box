import { useCallback, useState } from "react";
import { Shapes } from "lucide-react";
import type { PromptMedia } from "../types";
import { safeMedia } from "../domain";
import { getCoverTheme } from "../data/coverThemes";
import { PromptImage } from "./PromptImage";

/** From Uiverse.io by KSAplay — layered landscape, sun halo and water reflections.
 * 灵感来自 Uiverse.io by KSAplay；保留分层风景、太阳光晕及水面倒影语言。
 * All tasks reuse this small SVG, with composition/palette controlled by scoped CSS.
 * 所有任务复用这份轻量 SVG，以局部 CSS 控制图形组合与配色。 */
function CoverArtwork({ scene }: { scene: string }) {
  const landscape = scene === "landscape" || scene === "composition";
  return (
    <svg
      className="ip-cover-artwork"
      viewBox="0 0 400 225"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      {landscape ? (
        <>
          <circle
            className="ip-art-halo ip-art-halo-outer"
            cx="120"
            cy="104"
            r="35"
          />
          <circle className="ip-art-halo" cx="120" cy="104" r="29" />
          <circle className="ip-art-sun" cx="120" cy="104" r="23" />
          <ellipse
            className="ip-art-hill-back"
            cx="370"
            cy="168"
            rx="110"
            ry="40"
          />
          <ellipse
            className="ip-art-hill-middle"
            cx="386"
            cy="184"
            rx="116"
            ry="54"
          />
          <path className="ip-art-water" d="M0 166H400V225H0Z" />
          <g className="ip-art-reflection">
            <path d="M102 172h42l-21 4z M125 181h80l-30 4h-30z M243 189h60l-24 2h-12z M204 200h70l-28 2h-14z M292 211h70l-28 3h-14z" />
            <ellipse cx="370" cy="166" rx="110" ry="26" />
          </g>
          <ellipse
            className="ip-art-hill-front"
            cx="-8"
            cy="252"
            rx="190"
            ry="74"
          />
          <ellipse
            className="ip-art-hill-near"
            cx="420"
            cy="272"
            rx="178"
            ry="84"
          />
          {[
            "translate(24 132) scale(.65)",
            "translate(92 154) scale(.5)",
            "translate(337 151) scale(.75)",
          ].map((transform) => (
            <path
              className="ip-art-tree"
              key={transform}
              transform={transform}
              d="M32 0C18 0 12 23 12 32c0 10 7 18 16 20v8a4 4 0 008 0v-8c9-2 16-10 16-20C52 23 46 0 32 0z"
            />
          ))}
        </>
      ) : (
        <>
          <circle className="ip-art-orbit" cx="280" cy="107" r="105" />
          <circle className="ip-art-disc" cx="288" cy="120" r="62" />
          <rect
            className="ip-art-panel-back"
            x="72"
            y="61"
            width="167"
            height="119"
            rx="14"
            transform="rotate(-12 155 120)"
          />
          <rect
            className="ip-art-panel"
            x="112"
            y="82"
            width="168"
            height="112"
            rx="12"
            transform="rotate(8 196 138)"
          />
          <path
            className="ip-art-mountains"
            d="M124 178l44-51 31 31 26-21 44 57z"
          />
          <circle className="ip-art-dot" cx="235" cy="115" r="14" />
          <path
            className="ip-art-grid"
            d="M92 58v140m36-140v140m36-140v140m36-140v140m36-140v140m36-140v140M70 82h224M70 118h224M70 154h224M70 190h224"
          />
          <path
            className="ip-art-corners"
            d="M107 107V80h28m117 0h28v28m0 59v28h-28m-117 0h-28v-28"
          />
          <path className="ip-art-scan" d="M85 140h215" />
          <path
            className="ip-art-spark"
            d="M208 64l9 27 27 9-27 9-9 27-9-27-27-9 27-9z"
          />
          <g className="ip-art-pixels">
            <rect x="79" y="77" width="25" height="25" />
            <rect x="48" y="109" width="25" height="25" />
            <rect x="78" y="141" width="25" height="25" />
            <rect x="48" y="173" width="25" height="25" />
          </g>
        </>
      )}
    </svg>
  );
}

/** Prefer a result/example, then reference/input. Failed images use a neutral fallback.
 * 优先选结果或示例，再选参考或输入；加载失败使用中性默认封面。
 * Keying the media renderer resets errors when records change without altering data.
 * 媒体渲染器按源地址重挂载，切换记录时重置错误状态，不修改业务数据。 */
function ResolvedCover({
  media,
  theme,
  category,
}: {
  media?: PromptMedia;
  theme: ReturnType<typeof getCoverTheme>;
  category: string;
}) {
  const [failed, setFailed] = useState(false);
  const fail = useCallback(() => setFailed(true), []);
  const scene = failed ? "abstract" : theme.scene;
  const Icon = failed ? Shapes : theme.icon;
  return (
    <div className="ip-card-cover" data-scene={scene}>
      <CoverArtwork scene={scene} />
      {media && !failed && (
        <PromptImage
          key={media.src}
          media={media}
          className="ip-cover-image"
          onError={fail}
        />
      )}
      <div className="ip-cover-overlay" aria-hidden="true" />
      <div className="ip-cover-metadata">
        <span>{category}</span>
        <Icon size={19} strokeWidth={1.6} aria-hidden="true" />
      </div>
    </div>
  );
}

export function PromptCardCover({
  task,
  categoryId,
  category,
  media,
}: {
  task: string;
  categoryId: string;
  category: string;
  media?: PromptMedia[];
}) {
  const selected = (
    ["output", "example", "after", "reference", "input", "before"] as const
  )
    .map((role) =>
      media?.find((item) => item.role === role && safeMedia(item.src)),
    )
    .find(Boolean);
  return (
    <ResolvedCover
      key={selected?.src ?? "artwork"}
      media={selected}
      theme={getCoverTheme(task, categoryId)}
      category={category}
    />
  );
}
