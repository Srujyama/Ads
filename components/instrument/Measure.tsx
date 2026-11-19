import clsx from "clsx";
import { pct, pts } from "@/lib/format";
import type { Interval } from "@/lib/metrics";

/**
 * A value with its 95% interval drawn directly beneath it, at the value's own width
 * (docs/DESIGN-SYSTEM.md §4.8). This is the table-row instrument, and it never blurs, defocuses
 * or masks: a 44px row needs a hard edge, and softness in a table reads as a rendering bug.
 * The gradient falloff (`.ci-band`) is the chart layer's job and only the chart layer's.
 *
 * Three nested heights, and the nesting is the whole instrument: **3px track · 5px interval band ·
 * 7px point-estimate needle**, each one overhanging the one beneath it by a pixel top and bottom,
 * so the reading is legible as an object even when the interval is only a few pixels wide.
 *
 * TONES (§2.2). The track was `--rule` — ink-200, 1.29:1 on the page and 1.09:1 on the card a
 * table cell sits in. At 3px that is not a track at all: only the band read, so a row showed an
 * interval with no ruler to measure it against. A graphical object owes 3:1, and ink-500
 * (`--graphic`) is the first stop on the ramp that clears it against every ground this component
 * lands on — 3.99:1 page, 3.61:1 panel, 3.36:1 card, and paper-500 does the same job at 3.59:1 /
 * 3.28:1 in the light edition, so one token covers both. That spends `--graphic` on the track, so
 * the band moves up to `--fg-caption`: 3.24:1 against the track beneath it, and the tier §2.3
 * assigns to intervals in the first place. The needle keeps `--fg` and keeps its overhang —
 * inside the band it is 1.38:1, and the overhang, not the band, is what a needle is read from.
 *
 * ## THE BAND HAD TO OVERHANG THE TRACK, AND THE TRACK HAD TO GET LONGER (POLISH P5.5)
 *
 * Measured on `/dashboard/models`: the strip's own cell draws 6.5% against a ruler scaled to the
 * category leader's 30.5%, and a ±1.3pt interval on a 56px ruler is **4.9px wide**. Flush inside a
 * 3px track and in a tone one step off it, that is not a band — it is a smudge, and the one number
 * on the strip that the whole product is about was the one number that could not be read. Nothing
 * about the SCALE is wrong there: a small share against the leader's ruler is the true picture, and
 * widening the interval to make it visible would be inventing certainty in the other direction.
 * So the band keeps its exact width and gains 1px of height at the top and bottom instead — a
 * narrow interval now reads as a chip standing proud of the rule rather than as a colour change
 * inside it — and the ruler's floor goes 56px → 88px, which is as wide as the instrument can be
 * before it detaches from the right-aligned numeral it belongs to.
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
      <span
        aria-hidden
        className="relative block h-[3px] w-full min-w-[5.5rem] rounded-xs bg-graphic"
      >
        {interval && (
          <span
            className="absolute inset-y-[-1px] rounded-xs bg-fg-caption"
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
