/**
 * @file Data-driven 3D Split-Flap / Flip Clock components (FlipDigit & FlipClock).
 * Triggers a single-shot 3D rotateX(-180deg) flip only when a digit actually changes,
 * supports animate={false} for lag-free timeline scrubbing, and degrades under
 * prefers-reduced-motion.
 *
 * 数据驱动的 3D 翻页时钟组件：仅在数字真实变化时触发单次平滑翻页，支持拖拽时禁用动画与无障碍降级。
 */
import { memo, useEffect, useState } from "react";
import "./FlipClock.css";

export interface FlipDigitProps {
  value: string;
  animate?: boolean;
}

interface FlipDigitState {
  current: string;
  previous: string;
  flipId: number;
  isFlipping: boolean;
}

export const FlipDigit = memo(function FlipDigit({
  value,
  animate = true,
}: FlipDigitProps) {
  const [state, setState] = useState<FlipDigitState>(() => ({
    current: value,
    previous: value,
    flipId: 0,
    isFlipping: false,
  }));

  if (value !== state.current) {
    if (animate) {
      setState({
        current: value,
        previous: state.current,
        flipId: state.flipId + 1,
        isFlipping: true,
      });
    } else {
      setState({
        current: value,
        previous: value,
        flipId: state.flipId,
        isFlipping: false,
      });
    }
  }

  // Fallback settlement timer in case animationend does not fire (e.g., hidden tab or reduced motion)
  useEffect(() => {
    if (!state.isFlipping) return;
    const activeFlipId = state.flipId;
    const timer = window.setTimeout(() => {
      setState((prev) =>
        prev.flipId === activeFlipId && prev.isFlipping
          ? { ...prev, previous: prev.current, isFlipping: false }
          : prev,
      );
    }, 460);
    return () => window.clearTimeout(timer);
  }, [state.isFlipping, state.flipId]);

  const bottomDisplay = state.isFlipping ? state.previous : state.current;

  return (
    <span className="wc-flip-digit" aria-hidden="true">
      <span className="wc-flip-half wc-flip-half--top">
        <span className="wc-flip-glyph">{state.current}</span>
      </span>

      <span className="wc-flip-half wc-flip-half--bottom">
        <span className="wc-flip-glyph">{bottomDisplay}</span>
      </span>

      {state.isFlipping && (
        <span
          key={state.flipId}
          className="wc-flip-leaf"
          onAnimationEnd={() => {
            const finishedId = state.flipId;
            setState((prev) =>
              prev.flipId === finishedId
                ? { ...prev, previous: prev.current, isFlipping: false }
                : prev,
            );
          }}
        >
          <span className="wc-flip-leaf-face wc-flip-leaf-face--front">
            <span className="wc-flip-glyph">{state.previous}</span>
          </span>
          <span className="wc-flip-leaf-face wc-flip-leaf-face--back">
            <span className="wc-flip-glyph">{state.current}</span>
          </span>
        </span>
      )}

      <span className="wc-flip-seam" />
    </span>
  );
});

export interface FlipClockProps {
  /** Formatted time string "HH:MM:SS" */
  formattedTime: string;
  /** Optional "AM" / "PM" label in 12-hour mode */
  period?: string;
  /** Enable single-shot 3D flip transitions on digit change */
  animate?: boolean;
  /** Visual size preset: "md" for multi-city grid, "lg" for hero/base card */
  size?: "md" | "lg";
  /** Show compact tabular seconds readout beside minutes */
  showSeconds?: boolean;
}

export const FlipClock = memo(function FlipClock({
  formattedTime,
  period,
  animate = true,
  size = "md",
  showSeconds = true,
}: FlipClockProps) {
  const [hours = "00", minutes = "00", seconds = "00"] =
    formattedTime.split(":");
  const h0 = hours[0] ?? "0";
  const h1 = hours[1] ?? "0";
  const m0 = minutes[0] ?? "0";
  const m1 = minutes[1] ?? "0";
  const s0 = seconds[0] ?? "0";
  const s1 = seconds[1] ?? "0";

  const accessibleLabel = period ? `${formattedTime} ${period}` : formattedTime;

  return (
    <div
      className={`wc-flip-clock${size === "lg" ? " is-lg" : ""}`}
      role="timer"
      aria-label={accessibleLabel}
    >
      <div className="wc-flip-pair">
        <FlipDigit value={h0} animate={animate} />
        <FlipDigit value={h1} animate={animate} />
      </div>

      <span className="wc-flip-colon" aria-hidden="true">
        :
      </span>

      <div className="wc-flip-pair">
        <FlipDigit value={m0} animate={animate} />
        <FlipDigit value={m1} animate={animate} />
      </div>

      {showSeconds && (
        <>
          <span className="wc-flip-colon" aria-hidden="true">
            :
          </span>

          <div className="wc-flip-pair">
            <FlipDigit value={s0} animate={animate} />
            <FlipDigit value={s1} animate={animate} />
          </div>
        </>
      )}

      {period && (
        <div className="wc-flip-side" aria-hidden="true">
          <span className="wc-flip-period">{period}</span>
        </div>
      )}
    </div>
  );
});
