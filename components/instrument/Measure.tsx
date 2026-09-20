import clsx from "clsx";
import { pct, pts } from "@/lib/format";
import type { Interval } from "@/lib/metrics";

/**
 * A value with its 95% interval drawn directly beneath it, at the value's own width
 * (DESIGN-SYSTEM.md §4.8). This is the table-row instrument, and it never blurs, defocuses
 * or masks: a 44px row needs a hard edge, and softness in a table reads as a rendering bug.
 * The gradient falloff (`.ci-band`) is the chart layer's job and only the chart layer's.
 *
 * 3px track · the interval as a `--graphic` span · the point estimate as a 1px tick that
 * overhangs the track by 2px top and bottom so it reads as a gauge needle.
 *
 * Where the interval is genuinely `null` — mention share and consideration share have no
 * cluster bootstrap at this granularity — the track renders EMPTY with the readout note.
 * Missing uncertainty is shown as missing, never as certainty, and never as zero.
 */
export type MeasureTone = "neutral" | "lead";

export type MeasureProps = {
  value: number;
  interval: Interval | null;
  /**
   * Domain maximum of the track. One scale per column, passed by the table, so every row
   * measures against the same ruler.
   */
  scale?: number;
  tone?: MeasureTone;
  className?: string;
};

/**
 * The spec's `at()` is unclamped, which lets a value above `scale` produce
 * `right: calc(100% - 118%)` — a negative inset that paints the band past the track's right
 * edge and over the next cell. Clamping keeps the geometry inside the track; a column whose
 * values clip is a `scale` that was passed wrong, and that is visible rather than silent.
 */
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export function Measure({
  value,
  interval,
  scale = 0.35,
  tone = "neutral",
  className,
}: MeasureProps) {
  const at = (n: number) => `${(clamp01(n / scale) * 100).toFixed(2)}%`;

  return (
    <div className={clsx("inline-flex flex-col items-end gap-1", className)}>
      <span className="num text-n4 text-fg">{pct(value)}</span>
      <span aria-hidden className="relative block h-[3px] w-full min-w-14 rounded-xs bg-rule">
        {interval && (
          <span
            className="absolute inset-y-0 rounded-xs bg-graphic"
            style={{ left: at(interval.lo), right: `calc(100% - ${at(interval.hi)})` }}
          />
        )}
        <span
          className="absolute inset-y-[-2px] w-px bg-fg data-[tone=lead]:bg-accent"
          data-tone={tone}
          style={{ left: at(value) }}
        />
      </span>
      {interval ? (
        /* The geometry is aria-hidden, so the interval has to reach a screen reader as words.
           Every figure ships with its uncertainty — including to someone who cannot see the
           track. */
        <span className="sr-only">
          95% interval {pct(interval.lo)} to {pct(interval.hi)}, ±{pts(interval.halfWidth)} points
        </span>
      ) : (
        <span className="readout text-rd-xs">NO INTERVAL AT THIS GRANULARITY</span>
      )}
    </div>
  );
}
