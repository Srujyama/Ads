import { cn } from "@/lib/cn";
import { Measure } from "@/components/instrument/Measure";
import type { Interval } from "@/lib/metrics";

/**
 * The account's standing, as ONE strip (docs/DESIGN-SYSTEM.md §8.5).
 *
 * It is deliberately **not** six flat stat cards. `docs/18-anti-slop.md` bans that shape by name as
 * the hero-metric template, and the dashboard shipped it anyway — six `.score__cell` plates, each
 * with its own border, each carrying a 48px numeral. This is ONE object divided by hairlines: the
 * reading changes per cell, the object does not.
 *
 * **It is a hairline outline with no fill, not a `bezel`** — the same `rounded-lg border border-rule`
 * every public readout resolves to (POLISH §P5). It was a `bezel`, and in the dark edition that made
 * the strip a filled slab four steps lighter than the page while `/` and `/brands/[slug]` drew the
 * identical anatomy as a hairline box. See `components/dashboard/Panel.tsx` for the measurement and
 * the argument; this is the same change to the same grammar.
 *
 * **The value is 17–24px, not 48px.** A share cell draws through `<Measure>` (§4.8) — value, 3px
 * track, the 95% interval under it, and the interval stated in words for a screen reader — which
 * sets its numeral at `text-n4`, the bottom of that band. Reusing the instrument the whole system
 * measures with is worth more than the 7px to `text-n3`, and §8.5's own instruction on this row is
 * *resist the giant number*.
 *
 * A cell with no interval is not a share: a rank, a count, an effective n. Those take `figure` and
 * print at `num text-n3` with no track, because drawing a track under a quantity that has no
 * interval would be inventing one (§4.7 — missing uncertainty is shown as missing).
 *
 * `lead` is the account's own cell and it is the one accent in the strip (§2.6 rule 2).
 */
export type MetricCell = {
  /** `readout text-rd-xs`, and short: two words at the outside. */
  label: string;
  /** A share in 0..1. With `interval`, draws the full `<Measure>`. */
  value?: number;
  interval?: Interval | null;
  /**
   * Domain maximum of the track. Pass the RULER the reading is against — on this dashboard that
   * is the category leader's share, so the track says "us against the best in the panel" rather
   * than "us against a hypothetical 100%", which puts a 6.5% bar in the first 6% of its track
   * and makes the interval on it too short to see.
   */
  scale?: number;
  /** A figure that is not a share — `4 of 6`, `821`. Printed, not tracked. */
  figure?: string;
  /** The account's own reading. At most one per strip. */
  lead?: boolean;
};

export function MetricStrip({ cells, className }: { cells: MetricCell[]; className?: string }) {
  return (
    /* One strip, and below `--rail-min` it is its own scroller rather than a wrapping grid: a
       wrapped row turns the hairlines into a plaid and loses the "one instrument, six readings"
       reading the shape exists for. */
    <div
      className={cn("scroll-aware-x overflow-x-auto rounded-lg border border-rule", className)}
    >
      <dl className="flex w-full">
        {cells.map((cell) => (
          <div
            key={cell.label}
            className="flex min-w-[8.5rem] flex-1 flex-col gap-1.5 border-r border-rule-faint px-[var(--pad,1rem)] py-3 last:border-r-0"
          >
            <dt className="readout text-rd-xs">{cell.label}</dt>
            {/* `text-right`, because `<Measure>` is `items-end` and a strip that mixes the two
                would step its numerals in and out cell by cell. Label top-left, reading
                bottom-right, track under it: the cell reads as a gauge either way. */}
            <dd className="text-right">
              {cell.value === undefined ? (
                <span className={cn("num text-n3", cell.lead ? "text-accent" : "text-fg")}>
                  {cell.figure}
                </span>
              ) : (
                /* NOT `w-full`. §4.8: the interval is drawn "at the value's own width", and a
                   track stretched to the whole cell puts a 6.5%-of-30.5% band at the far LEFT of
                   a 160px rule while its numeral sits at the right — measured, the band landed
                   14px wide, 100px from the number it belongs to, and read as a smudge rather
                   than as a gauge. Intrinsic width (`min-w-14`) keeps band, tick and numeral in
                   one right-aligned object. */
                <Measure
                  value={cell.value}
                  interval={cell.interval ?? null}
                  scale={cell.scale}
                  tone={cell.lead ? "lead" : "neutral"}
                />
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
