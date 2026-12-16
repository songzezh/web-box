/**
 * @file 3D Developer Pass / Ticket real-world preview component for Gradient Studio
 * (adapted from Uiverse.io by zeeshan_2112 with full dynamic gradient linkage,
 * Light/Dark ticket theming, live Title/Subtitle sync, and scoped `.gs-ticket-*` styles).
 *
 * 渐变实验室 3D 开发者通行证（Pass）实景组件：动态消费当前渐变色组驱动强调色、发光网格、标题渐变、票面氛围光与座位号辉光，支持亮/暗票面切换与 3D 悬停/按压撕票微动效。
 */
import { useMemo, type CSSProperties } from "react";
import { hexToHsl, hexToRgb, hslToHex } from "../../color-palette/colorMath.ts";
import type {
  GradientStudioState,
  SceneOverlayConfig,
} from "../../../types/gradientStudio.ts";
import { getEffectiveStops } from "../../../utils/gradientStudio/engine.ts";

export interface DevPassTicketProps {
  state: GradientStudioState;
  overlay: SceneOverlayConfig;
}

function pickVibrantAccent(colors: readonly string[]): {
  accent: string;
  highlight: string;
} {
  if (colors.length === 0) {
    return { accent: "#7C3AED", highlight: "#C084FC" };
  }
  let best = colors[0];
  let bestScore = -1;
  let brightest = colors[colors.length - 1] ?? colors[0];
  let maxL = -1;

  for (const hex of colors) {
    const hsl = hexToHsl(hex);
    const score = hsl.s * (1 - Math.abs(hsl.l - 55) / 60);
    if (score > bestScore) {
      bestScore = score;
      best = hex;
    }
    if (hsl.l > maxL) {
      maxL = hsl.l;
      brightest = hex;
    }
  }
  return { accent: best, highlight: brightest };
}

export default function DevPassTicket({ state, overlay }: DevPassTicketProps) {
  // Light text theme = Dark sleek card (default); Dark text theme = Crisp light card
  const isDarkCard = overlay.theme === "light";

  const ticketVars = useMemo(() => {
    const palette =
      state.mode === "mesh"
        ? [state.meshBaseColor, ...state.meshNodes.map((n) => n.color)]
        : getEffectiveStops(state).map((s) => s.color);

    const { accent, highlight } = pickVibrantAccent(palette);
    const accentHsl = hexToHsl(accent);
    const readableAccent = isDarkCard
      ? hslToHex({
          h: accentHsl.h,
          s: Math.max(accentHsl.s, 55),
          l: Math.max(accentHsl.l, 58),
        })
      : hslToHex({
          h: accentHsl.h,
          s: Math.max(accentHsl.s, 55),
          l: Math.min(accentHsl.l, 44),
        });

    const { r, g, b } = hexToRgb(readableAccent);
    const titleStart = isDarkCard ? "#FFFFFF" : "#161616";
    const titleMid = readableAccent;
    const titleEnd = isDarkCard
      ? hslToHex({
          h: hexToHsl(highlight).h,
          s: Math.max(hexToHsl(highlight).s, 45),
          l: Math.max(hexToHsl(highlight).l, 72),
        })
      : hslToHex({
          h: hexToHsl(highlight).h,
          s: Math.max(hexToHsl(highlight).s, 45),
          l: Math.min(hexToHsl(highlight).l, 38),
        });

    return {
      "--t-accent": readableAccent,
      "--t-accent-glow": `rgba(${r}, ${g}, ${b}, ${isDarkCard ? 0.48 : 0.32})`,
      "--t-accent-grid": `rgba(${r}, ${g}, ${b}, ${isDarkCard ? 0.16 : 0.14})`,
      "--t-accent-soft": `rgba(${r}, ${g}, ${b}, ${isDarkCard ? 0.16 : 0.12})`,
      "--t-title-gradient": `linear-gradient(135deg, ${titleStart} 0%, ${titleMid} 55%, ${titleEnd} 100%)`,
    } as CSSProperties;
  }, [state, isDarkCard]);

  const rawTitle = overlay.title.trim() || "Syntax\nError '26";
  const titleLines = rawTitle.split(/\r?\n/);
  const subtitle = overlay.subtitle.trim() || "Global Developer Conference";

  return (
    <div
      className={`gs-ticket-canvas${isDarkCard ? " is-dark-card" : " is-light-card"}`}
      style={ticketVars}
    >
      <div className="gs-ticket-wrapper">
        <div className="gs-ticket">
          <div className="gs-ticket-main">
            <div className="gs-ticket-ambient" aria-hidden="true" />
            <div className="gs-ticket-grid" aria-hidden="true" />
            <div className="gs-ticket-content">
              <div className="gs-ticket-header">
                <div className="gs-ticket-logo">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      fill="none"
                    />
                  </svg>
                  <span>WEB BOX</span>
                </div>
                <div className="gs-ticket-type">Dev Pass</div>
              </div>

              <div className="gs-ticket-title">
                {titleLines.map((line, i) => (
                  <span key={`${line}-${i}`} className="gs-ticket-title-line">
                    {line}
                  </span>
                ))}
              </div>
              <div className="gs-ticket-subtitle">{subtitle}</div>

              <div className="gs-ticket-details">
                <div className="gs-ticket-detail-item">
                  <span className="gs-ticket-label">Name</span>
                  <span className="gs-ticket-value">Alex Developer</span>
                </div>
                <div className="gs-ticket-detail-item">
                  <span className="gs-ticket-label">Date</span>
                  <span className="gs-ticket-value">Oct 24, 2026</span>
                </div>
                <div className="gs-ticket-detail-item">
                  <span className="gs-ticket-label">Venue</span>
                  <span className="gs-ticket-value">Neon Nexus Arena</span>
                </div>
                <div className="gs-ticket-detail-item">
                  <span className="gs-ticket-label">Gateway</span>
                  <span className="gs-ticket-value">Sector 7G</span>
                </div>
              </div>
            </div>

            <div className="gs-ticket-perforation" aria-hidden="true">
              <div className="gs-ticket-perf-line" />
            </div>
          </div>

          <div className="gs-ticket-stub">
            <div className="gs-ticket-barcode-box">
              <div className="gs-ticket-barcode" aria-hidden="true" />
              <div className="gs-ticket-barcode-id">UI-77-9X04-DEV</div>
            </div>
            <div className="gs-ticket-admit">
              <div className="gs-ticket-admit-text">Seat</div>
              <div className="gs-ticket-admit-num">42</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
