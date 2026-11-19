import type { CSSProperties } from "react";
import Link from "next/link";
import { scaleLinear } from "@visx/scale";
import { pct } from "@/lib/format";
import { TAP_SELF } from "@/components/ui/tapTarget";

/**
 * `RankedBars` — the workhorse figure (docs/DESIGN-SYSTEM.md §7.2, §7.4).
 *
 * Horizontal share bars, ranked by the order they are handed in, with the 95% interval drawn
 * **on** the bar rather than whiskered above it. Twenty-three call sites, so the row shape is the
 * one `ShareBar` published and nothing above had to change.
 *
 * THE HOUSE STYLE THIS FILE IS THE ENFORCEMENT POINT FOR (§7.2):
 *   · bar — `rounded-xs` at the value end only, 0 at the origin. 20px in a figure, 10px in a row.
 *   · interval — a 1px `--fg` cap pair with a `--graphic` span between them, ON the bar.
 *   · colour — `--accent` for the marked quantity, `--graphic` for the rest. **Hue is never spent
 *     on rank**; the ranking is carried by position and length, which is what the data means.
 *   · null — full extent, hatched, labelled. Never omitted, never drawn as a zero.
 *   · empty — `NO DATA AT THIS GRANULARITY` on a hatched track, in the words every other chart
 *     in the family uses.
 *
 * GEOMETRY IN HTML, MAPPING IN visx. The scale is `@visx/scale`'s `scaleLinear` with `clamp`, so
 * the domain→range mapping is the same object every other chart in the system builds its geometry
 * from; the marks are CSS percentages of a grid cell. That is deliberate and it is what deletes
 * the eight lines of character counting the old component carried: **the browser measures text far
 * better than we can guess at it**, so the label column truncates at whatever width the call site
 * asked for and the value column is `minmax(0, auto)` — max-content when the row can afford it,
 * shrinking to its longest word when it cannot. `--bar-value-fit`, the escape hatch that existed
 * only to tell a container query how many characters were in the longest note, is gone with it.
 * `valueWidth` survives it and is a different thing: an author pinning two figures side by side to
 * one column so their values line up. It is almost never needed now.
 *
 * (`@visx/text`'s `<Text width>` is the one part of §7.4 that could not be taken literally: its
 * wrapping is driven by `getStringWidth`, which returns `null` the moment `document` is undefined
 * — so under RSC every word lands on one line and `width` is inert. Labels stay in HTML, which is
 * also what `<Plot>`'s own note recommends, and they stay real links.)
 *
 * Server Component. The only client JS on the page from this file is `next/link`.
 */

export type ShareRow = {
  key: string;
  label: string;
  href?: string;
  /**
   * `null` is a quantity we did not measure — not a zero. It renders at full extent under the
   * hatch with `unmeasuredLabel` on it (§7.2, §4.7).
   */
  value: number | null;
  interval?: { lo: number; hi: number };
  /** The measured quantity being highlighted. At most one row per figure — see below. */
  mark?: boolean;
  note?: string;
};

export function RankedBars({
  rows,
  max,
  labelWidth,
  valueWidth,
  height = "1.25rem",
  digits = 1,
  unmeasuredLabel = "NOT MEASURED",
}: {
  rows: ShareRow[];
  /** Scale ceiling. Defaults to the largest value — interval included — padded by 6%. */
  max?: number;
  /** Width of the label column, as a CSS length. Defaults to 7rem. */
  labelWidth?: string;
  /**
   * Pins the value column to a CSS length instead of letting the grid size it. Reach for it only
   * to make two figures beside each other measure against the same column.
   */
  valueWidth?: string;
  /** Track height. 20px in a figure, 10px in a table row (§7.2). */
  height?: string;
  digits?: number;
  /** The words on a `null` bar. The default is the shortest honest one. */
  unmeasuredLabel?: string;
}) {
  const vars = {
    "--rb-label": labelWidth ?? "7rem",
    /* A grid track, not a length: `auto` lets the browser take max-content when the row can
       afford it and fall back to the longest word in the note when it cannot. */
    "--rb-value": valueWidth ?? "minmax(0,auto)",
    "--rb-h": height,
    /* The interval sits inside the bar at a fixed fraction of it, so a 20px figure bar carries a
       9px interval and a 10px table row carries a 4.5px one rather than both carrying 9. */
    "--rb-ci": "calc(var(--rb-h) * 0.45)",
  } as CSSProperties;

  if (rows.length === 0) {
    return (
      <div style={vars}>
        <EmptyTrack label="NO DATA AT THIS GRANULARITY" />
      </div>
    );
  }

  const ceiling =
    max ??
    Math.max(0.0001, ...rows.map((row) => row.interval?.hi ?? row.value ?? 0)) * 1.06;

  /* One scale for the whole figure, clamped, so a value or an interval bound above the ceiling
     stops at the end of the track instead of running out of it. */
  const x = scaleLinear<number>({ domain: [0, ceiling], range: [0, 100], clamp: true });
  const at = (value: number) => `${x(value).toFixed(2)}%`;

  /*
   * A highlight that covers every row is not a highlight.
   *
   * `mark` is documented above as "at most one row per figure". One call site passes `mark: true`
   * unconditionally, which renders four saturated accent bars stacked on each other — and because
   * nothing is *un*marked beside them the colour carries no information at all. So: a figure where
   * every row is marked has no marked row. Marking a subset is untouched, which is the case where
   * the colour still says something.
   */
  const marked = rows.filter((row) => row.mark).length;
  const markCarriesMeaning = marked > 0 && marked < rows.length;

  return (
    /* `grid-cols-1` is not redundant: it pins the single column to `minmax(0,1fr)` so a long
       label cannot blow the track out to its own min-content. Until T22 a second reason applied —
       the legacy base sheet owned a class literally named `.grid` and
       gives it `repeat(var(--cols, 2), minmax(0, 1fr))`. Layering legacy under Tailwind's
       utilities only settles the properties a utility actually sets — `grid` sets `display` and
       nothing else — so without a template of our own the legacy one applied and five rows laid
       out across the figure in three columns, tracks collapsed to 0. Verified in the browser. */
    <div className="@container grid grid-cols-1 gap-3" style={vars}>
      {rows.map((row) => (
        <div
          key={row.key}
          /* Three columns, and the two outer ones give their space back as the figure narrows:
             the label loses 1.5rem at 26rem and takes its own line at 18rem, where the bar is
             worth more than the row height it costs. The value column is sized by the browser. */
          className="grid grid-cols-[var(--rb-label)_minmax(0,1fr)_var(--rb-value)] items-center gap-x-4 gap-y-1.5 @max-[26rem]:[--rb-label:5.5rem] @max-[18rem]:grid-cols-[minmax(0,1fr)_var(--rb-value)]"
        >
          <div className="truncate text-sm font-medium text-fg @max-[18rem]:col-span-2">
            {row.href ? (
              <Link
                href={row.href}
                className={`interactive rounded-xs underline decoration-transparent underline-offset-2 hover:decoration-current ${TAP_SELF}`}
              >
                {row.label}
              </Link>
            ) : (
              row.label
            )}
          </div>

          {row.value === null ? (
            <EmptyTrack label={unmeasuredLabel} />
          ) : (
            <div className="relative h-(--rb-h) rounded-xs bg-rule">
              {/* The track is the baseline — the only thing on the row saying where the ceiling
                  would be — so it is `--rule`: the one step that sits above every dark ground and
                  below every light one, on the page, on a panel and on a card alike. */}
              <div
                aria-hidden
                data-mark={row.mark && markCarriesMeaning ? "true" : undefined}
                className="absolute inset-y-0 start-0 rounded-e-xs bg-graphic data-[mark=true]:bg-accent"
                style={{ inlineSize: at(row.value) }}
              />
              {row.interval && (
                <div
                  aria-hidden
                  /* On the bar, never above it: a 1px `--fg` cap at each bound with a `--graphic`
                     span between them. Over the bar the span reads as a band; past the bar's end
                     it reads as the interval continuing onto the track, which is the half of the
                     figure a whisker throws away. */
                  className="absolute top-1/2 h-(--rb-ci) -translate-y-1/2 border-x border-fg"
                  style={{
                    insetInlineStart: at(row.interval.lo),
                    insetInlineEnd: `${(100 - x(row.interval.hi)).toFixed(2)}%`,
                  }}
                >
                  <div className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-graphic" />
                </div>
              )}
            </div>
          )}

          <div className="text-end">
            {row.value === null ? (
              <span className="num text-n4 text-fg-faint">—</span>
            ) : (
              <span className="num text-n4 text-fg">{pct(row.value, digits)}</span>
            )}
            {row.note && <span className="readout mt-0.5 block text-rd-xs">{row.note}</span>}
          </div>
        </div>
      ))}
    </div>
  );
}

/**
 * A track with no reading on it: the hatch at full extent plus the words for why (§4.7, §7.2).
 * The label is punched out of the diagonals in `--surface-band`, the colour the hatch is painted
 * on — the HTML twin of the halo `<Unmeasured>` paints under its own label in SVG. The page colour
 * would be right only on the page; on a card it reads as a black pill (seen, then fixed).
 */
function EmptyTrack({ label }: { label: string }) {
  return (
    <div className="unmeasured flex h-(--rb-h) items-center justify-center rounded-xs">
      <span className="readout bg-band px-1 text-rd-xs">{label}</span>
    </div>
  );
}
