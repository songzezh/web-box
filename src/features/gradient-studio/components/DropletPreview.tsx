import { useEffect, useRef, useState, type CSSProperties } from "react";
import type { SceneOverlayConfig } from "../../../types/gradientStudio.ts";

interface DropletPreviewProps {
  overlay: SceneOverlayConfig;
}

const BASE_DROPLET_SIZE = 200;

export function DropletPreview({ overlay }: DropletPreviewProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const sx = (rect.width - 48) / (BASE_DROPLET_SIZE + 24);
      const sy = (rect.height - 40) / (BASE_DROPLET_SIZE + 24);
      const next = Math.max(0.6, Math.min(1.65, Math.min(sx, sy)));
      setScale(Math.round(next * 1000) / 1000);
    };

    updateScale();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isLightText = overlay.theme === "light";
  const titleText = overlay.title.trim();
  const subtitleText = overlay.subtitle.trim();
  const hasCopy = titleText.length > 0 || subtitleText.length > 0;

  const stageVars = {
    "--gs-droplet-scale": String(scale),
  } as CSSProperties;

  return (
    <div
      ref={stageRef}
      className={`gs-droplet-stage ${isLightText ? "is-light-ink" : "is-dark-ink"}`}
      style={stageVars}
    >
      <div className="gs-droplet-scale-box">
        <div className="gs-droplet-card">
          {hasCopy && (
            <div className="gs-droplet-copy">
              {titleText && <h2 className="gs-droplet-title">{titleText}</h2>}
              {subtitleText && <p className="gs-droplet-sub">{subtitleText}</p>}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
