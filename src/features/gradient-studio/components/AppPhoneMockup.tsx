import { useEffect, useMemo, useRef, useState } from "react";
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
} from "react";
import type {
  GradientStudioState,
  SceneOverlayConfig,
} from "../../../types/gradientStudio";
import { getEffectiveStops } from "../../../utils/gradientStudio/engine";

interface AppPhoneMockupProps {
  state: GradientStudioState;
  overlay: SceneOverlayConfig;
  scrimAlpha: number;
  scrimColor: string;
}

const BASE_PHONE_W = 180;
const BASE_PHONE_H = 350;

export function AppPhoneMockup({
  state,
  overlay,
  scrimAlpha,
  scrimColor,
}: AppPhoneMockupProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [scale, setScale] = useState(0.92);
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [isIslandExpanded, setIsIslandExpanded] = useState(false);

  // Measure available stage dimensions so 180x350 phone scales cleanly across 16:9, 1:1, 4:5, 9:16 & fullscreen
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const sx = (rect.width - 28) / (BASE_PHONE_W + 12);
      const sy = (rect.height - 24) / (BASE_PHONE_H + 14);
      const next = Math.max(0.55, Math.min(1.38, Math.min(sx, sy)));
      setScale(Math.round(next * 1000) / 1000);
    };

    updateScale();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Derive album cover gradient & soundwave accent from current live gradient stops
  const { albumBg, accentColor } = useMemo(() => {
    const stops = getEffectiveStops(state);
    const colors = stops.map((s) => s.color);
    const c0 = colors[0] ?? "#6366F1";
    const c1 = colors[Math.min(1, colors.length - 1)] ?? "#EC4899";
    const c2 = colors[colors.length - 1] ?? "#F59E0B";
    return {
      albumBg: `linear-gradient(135deg, ${c0}, ${c1}, ${c2})`,
      accentColor: colors.length >= 2 ? c1 : c0,
    };
  }, [state]);

  // theme === "light" means light text (for dark wallpaper); theme === "dark" means dark text (for light wallpaper)
  const isLightText = overlay.theme === "light";
  const trackTitle = overlay.title.trim() || "Playing Music";
  const trackSubtitle = overlay.subtitle.trim() || "Artist Name";

  const handleToggleUnlock = () => {
    setIsUnlocked((prev) => !prev);
  };

  const handleDeviceKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      handleToggleUnlock();
    }
  };

  const handleToggleIsland = (e: ReactMouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    setIsIslandExpanded((prev) => !prev);
  };

  const phoneVars = {
    "--gs-phone-scale": String(scale),
    "--gs-phone-accent": accentColor,
  } as CSSProperties;

  return (
    <div
      ref={stageRef}
      className={`gs-phone-stage ${isLightText ? "is-light-ink" : "is-dark-ink"}`}
      style={phoneVars}
    >
      <div className="gs-phone-scale-box">
        <div
          className={`gs-phone-device${isUnlocked ? " is-unlocked" : ""}`}
          role="button"
          tabIndex={0}
          aria-pressed={isUnlocked}
          aria-label="Toggle lock screen and home screen preview"
          onClick={handleToggleUnlock}
          onKeyDown={handleDeviceKeyDown}
        >
          {/* Inner metallic bezel highlight */}
          <div className="gs-phone-bezel-ring" aria-hidden="true" />

          {/* Screen viewport: transparent so 60fps live WebGL/CSS gradient + grain shines directly through */}
          <div className="gs-phone-screen">
            {scrimAlpha > 0.001 && (
              <span
                className="gs-phone-scrim"
                aria-hidden="true"
                style={{ backgroundColor: scrimColor }}
              />
            )}

            {/* Status Bar */}
            <div className="gs-phone-status-bar" aria-hidden="true">
              <span>9:41</span>
              <div className="gs-phone-status-icons">
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="gs-phone-sig-icon"
                >
                  <path d="M3 20h18V2L3 20z" />
                </svg>
                <svg
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  className="gs-phone-bat-icon"
                >
                  <path
                    fillRule="evenodd"
                    d="M3 5.25a.75.75 0 01.75-.75h14.5a.75.75 0 01.75.75v13.5a.75.75 0 01-.75.75H3.75a.75.75 0 01-.75-.75V5.25zm17.5 4.5a.75.75 0 01.75.75v3a.75.75 0 01-.75.75h-1.5v-4.5h1.5z"
                    clipRule="evenodd"
                  />
                </svg>
              </div>
            </div>

            {/* Lock Screen Layer (fades out on hover / click) */}
            <div className="gs-phone-lock-layer">
              <div className="gs-phone-clock-group">
                <span className="gs-phone-date">TUESDAY, 10 DEC</span>
                <span className="gs-phone-time">09:41</span>
              </div>

              <div className="gs-phone-lock-actions" aria-hidden="true">
                <span className="gs-phone-lock-btn">
                  <svg
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.6}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M11.412 15.655L9.75 21.75l3.745-4.012M9.257 13.5H3.75l2.659-2.849m2.048-2.194L14.25 2.25 12 10.5h8.25l-4.707 5.043M8.457 8.457L3 3m5.457 5.457l7.086 7.086m0 0L21 21"
                    />
                  </svg>
                </span>
                <span className="gs-phone-lock-btn">
                  <svg
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.6}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z"
                    />
                  </svg>
                </span>
              </div>

              <div className="gs-phone-home-bar" aria-hidden="true" />
            </div>

            {/* Home Screen Layer (fades in on hover / click) */}
            <div className="gs-phone-home-layer" aria-hidden="true">
              <div className="gs-phone-app-grid">
                <div className="gs-phone-app-tile is-blue">
                  <svg
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M8.625 9.75a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H8.25m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0H12m4.125 0a.375.375 0 11-.75 0 .375.375 0 01.75 0zm0 0h-.375m-13.5 3.01c0 1.6 1.123 2.994 2.707 3.227 1.087.16 2.185.283 3.293.369V21l4.184-4.183a1.14 1.14 0 01.778-.332 48.294 48.294 0 005.83-.498c1.585-.233 2.708-1.626 2.708-3.228V6.741c0-1.602-1.123-2.995-2.707-3.228A48.394 48.394 0 0012 3c-2.392 0-4.744.175-7.043.513C3.373 3.746 2.25 5.14 2.25 6.741v6.018z"
                    />
                  </svg>
                </div>
                <div className="gs-phone-app-tile is-amber">
                  <svg
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z"
                    />
                  </svg>
                </div>
                <div className="gs-phone-app-tile is-rose">
                  <svg
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M2.25 15.75l5.159-5.159a2.25 2.25 0 013.182 0l5.159 5.159m-1.5-1.5l1.409-1.409a2.25 2.25 0 013.182 0l2.909 2.909M3.75 20.25h16.5a1.5 1.5 0 001.5-1.5V5.25a1.5 1.5 0 00-1.5-1.5H3.75a1.5 1.5 0 00-1.5 1.5v13.5a1.5 1.5 0 001.5 1.5z"
                    />
                  </svg>
                </div>
                <div className="gs-phone-app-tile is-slate">
                  <svg
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M10.5 6h9.75M10.5 6a1.5 1.5 0 11-3 0m3 0a1.5 1.5 0 10-3 0M3.75 6H7.5m3 12h9.75m-9.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-3.75 0H7.5m9-6h3.75m-3.75 0a1.5 1.5 0 01-3 0m3 0a1.5 1.5 0 00-3 0m-9.75 0h9.75"
                    />
                  </svg>
                </div>
              </div>

              <div className="gs-phone-dock">
                <div className="gs-phone-dock-icon is-emerald">
                  <svg
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M2.25 6.75c0 8.284 6.716 15 15 15h2.25a2.25 2.25 0 002.25-2.25v-1.372c0-.516-.351-.966-.852-1.091l-4.423-1.106c-.44-.11-.902.055-1.173.417l-.97 1.293c-.282.376-.769.542-1.21.38a12.035 12.035 0 01-7.143-7.143c-.162-.441.004-.928.38-1.21l1.293-.97c.363-.271.527-.734.417-1.173L6.963 3.102a1.125 1.125 0 00-1.091-.852H4.5A2.25 2.25 0 002.25 4.5v2.25z"
                    />
                  </svg>
                </div>
                <div className="gs-phone-dock-icon is-sky">
                  <svg
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 21a9.004 9.004 0 008.716-6.747M12 21a9.004 9.004 0 01-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9S9.515 3 12 3m0 0a8.997 8.997 0 017.843 4.582M12 3a8.997 8.997 0 00-7.843 4.582m15.686 0A11.953 11.953 0 0112 10.5c-2.998 0-5.74-1.1-7.843-2.918m15.686 0A8.959 8.959 0 0121 12c0 .778-.099 1.533-.284 2.253m0 0A17.919 17.919 0 0112 16.5c-3.162 0-6.133-.815-8.716-2.247m0 0A9.015 9.015 0 013 12c0-1.605.42-3.113 1.157-4.418"
                    />
                  </svg>
                </div>
                <div className="gs-phone-dock-icon is-fuchsia">
                  <svg
                    fill="none"
                    viewBox="0 0 24 24"
                    strokeWidth={1.8}
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M9 9l10.5-3m0 6.553v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 11-.99-3.467l2.31-.66a2.25 2.25 0 001.632-2.163zm0 0V2.25L9 5.25v10.303m0 0v3.75a2.25 2.25 0 01-1.632 2.163l-1.32.377a1.803 1.803 0 01-.99-3.467l2.31-.66A2.25 2.25 0 009 15.553z"
                    />
                  </svg>
                </div>
              </div>
            </div>

            {/* Diagonal Glass Reflection Sweep */}
            <div className="gs-phone-sheen" aria-hidden="true" />
          </div>

          {/* Expandable Dynamic Island */}
          <button
            type="button"
            className={`gs-phone-island${isIslandExpanded ? " is-expanded" : ""}`}
            aria-expanded={isIslandExpanded}
            aria-label="Toggle Dynamic Island music capsule"
            onClick={handleToggleIsland}
          >
            <span
              className="gs-phone-island-art"
              style={{ backgroundImage: albumBg }}
              aria-hidden="true"
            />
            <span className="gs-phone-island-meta">
              <span className="gs-phone-island-title">{trackTitle}</span>
              <span className="gs-phone-island-sub">{trackSubtitle}</span>
            </span>
            <span className="gs-phone-island-waves" aria-hidden="true">
              <span className="gs-phone-wave-bar is-b1" />
              <span className="gs-phone-wave-bar is-b2" />
              <span className="gs-phone-wave-bar is-b3" />
            </span>
          </button>

          {/* Physical Side Buttons */}
          <span className="gs-phone-btn-power" aria-hidden="true" />
          <span className="gs-phone-btn-mute" aria-hidden="true" />
          <span className="gs-phone-btn-vol-up" aria-hidden="true" />
          <span className="gs-phone-btn-vol-down" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
