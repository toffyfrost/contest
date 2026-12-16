"use client";
import { useLanguage } from "@/lib/language";
import { cx } from "./ui";

export interface WheelSeat {
  id: string;
  label: string;
  state: "done" | "live" | "next" | "waiting";
}

/**
 * The running order as a Ferris wheel: each team rides a gondola, the act on
 * stage is carried to the top and lit amber; finished acts glow mint.
 */
export function FerrisWheel({ seats, onPick, size = 320, ariaLabel }: { seats: WheelSeat[]; onPick?: (id: string) => void; size?: number; ariaLabel?: string }) {
  const { t } = useLanguage();
  const n = Math.max(seats.length, 1);
  const R = 120;
  const liveIdx = Math.max(0, seats.findIndex((s) => s.state === "live" || s.state === "next"));
  const rot = -(360 / n) * liveIdx; // carries the live seat to 12 o'clock
  const rim = Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 2);

  return (
    <svg viewBox="-170 -160 340 330" width={size} height={size * (330 / 340)} role="img" aria-label={ariaLabel ?? t("ลำดับการแสดง", "Performance order", "ဖျော်ဖြေမည့်အစဉ်")} className="max-w-full">
      {/* legs */}
      <path d="M0 0 L-70 160 M0 0 L70 160 M-92 160 H92" stroke="var(--color-line)" strokeWidth="6" strokeLinecap="round" fill="none" />
      <g style={{ transform: `rotate(${rot}deg)`, transition: "transform 1.4s var(--ease-out-expo)" }}>
        <circle r={R} fill="none" stroke="var(--color-night-3)" strokeWidth="5" />
        <circle r={R * 0.55} fill="none" stroke="var(--color-night-3)" strokeWidth="2" />
        {seats.map((_, i) => {
          const a = ((i / n) * 360 - 90) * (Math.PI / 180);
          return <line key={i} x1={0} y1={0} x2={Math.cos(a) * R} y2={Math.sin(a) * R} stroke="var(--color-night-3)" strokeWidth="2" />;
        })}
        {rim.map((a, i) => (
          <circle
            key={i}
            cx={Math.cos(a) * R}
            cy={Math.sin(a) * R}
            r={2.2}
            fill={["var(--color-amber)", "var(--color-rose)", "var(--color-mint)", "var(--color-sky)"][i % 4]}
            opacity={0.85}
          />
        ))}
        {seats.map((s, i) => {
          const deg = (i / n) * 360 - 90;
          const a = deg * (Math.PI / 180);
          const x = Math.cos(a) * R;
          const y = Math.sin(a) * R;
          const fill =
            s.state === "live" ? "var(--color-amber)" : s.state === "done" ? "var(--color-mint)" : s.state === "next" ? "var(--color-rose)" : "var(--color-night-3)";
          const ink = s.state === "waiting" ? "var(--color-cream)" : "var(--color-night)";
          return (
            <g key={s.id} transform={`translate(${x} ${y})`}>
              {/* counter-rotate so gondolas hang upright */}
              <g
                style={{ transform: `rotate(${-rot}deg)`, transition: "transform 1.4s var(--ease-out-expo)" }}
                className={cx(onPick && "cursor-pointer")}
                onClick={() => onPick?.(s.id)}
              >
                <line x1={0} y1={0} x2={0} y2={8} stroke="var(--color-line)" strokeWidth="2" />
                <rect
                  x={-17}
                  y={8}
                  width={34}
                  height={26}
                  rx={9}
                  fill={fill}
                  stroke={s.state === "waiting" ? "var(--color-dim)" : "none"}
                  strokeWidth="1.5"
                  style={s.state === "live" ? { filter: "drop-shadow(0 0 10px rgb(255 197 71 / 0.85))" } : undefined}
                />
                <text y={26} textAnchor="middle" fontSize="13" fontWeight="700" fill={ink} className="tabular">
                  {s.label}
                </text>
              </g>
            </g>
          );
        })}
      </g>
      <circle r={9} fill="var(--color-amber)" />
    </svg>
  );
}
