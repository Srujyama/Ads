import { Link } from "@/components/ui/Link";
import { pct } from "@/lib/format";
import { pairSlug, type SubstitutionRow } from "@/lib/metrics";
import type { Brand } from "@/lib/corpus/types";

/* ═══════════════════════════════════════════════════════════════════════════════
   THE CAPPED HEAT RAMP  (docs/DESIGN-SYSTEM.md §7.6)

   Both matrices on this site stay real `<table>`s with a `<caption>`, `scope`, the number in
   every cell, a hatched diagonal and every cell a link. Colour REINFORCES the number; it never
   replaces it. That is why the heat has a ceiling.

   `--heat-1 … --heat-6` are the whole ramp, and step 6 is the cap because it is the last step at
   which `--fg` still clears 8:1 on the tinted cell — 8.36:1 dark, 8.51:1 light, measured in
   app/globals.css beside the tokens. A ramp that kept going would buy one more step of tint and
   spend the legibility of the number, which is the thing the cell is actually for.

   So magnitude is carried on TWO channels, and the split is fixed here rather than per call site:

     · the tint covers the first 60% of the cell's range (t ≤ 0.6 → steps 1…6),
     · everything above it is a solid `--accent` bar along the cell's baseline, 2px tall, its
       width proportional to the remainder (t = 0.6 → 0 wide, t = 1 → the full cell).

   The bar is the reason the cap costs nothing: the hottest cell is still visibly the hottest,
   the number in it is still 8:1, and the matrix survives being printed in greyscale — which for
   a benchmark that publishes a citable badge is a requirement, not a nicety.
   ═══════════════════════════════════════════════════════════════════════════════ */

/**
 * THE GROUND THE RAMP IS CALIBRATED AGAINST, and the reason it has to be stated.
 *
 * `--heat-*` are translucent, so the colour a cell actually paints depends on whatever is behind
 * the table. That is not a styling detail on a heat matrix — it is the scale losing its meaning:
 * the same 36% renders as a different colour on `/compare` (a lifted band inside a raised panel)
 * than it does on `/dashboard/competitors`, and the 8.36:1 / 8.51:1 that §7.6 publishes for
 * `--heat-6` was measured over the page ground and nothing else. Measured live before this was
 * fixed, the hottest cell on `/compare` came out at **7.63:1** — under the floor §7.6 promises —
 * purely because two ancestors had each laid a few percent of white under it.
 *
 * So the table paints its own ground. One known surface, one meaning per colour, in both themes,
 * wherever the matrix is mounted. It is also §7.2's light-theme rule applied without the
 * exception: a plot ground is `--surface-page` or `--surface-band`, never a panel.
 */
export const MATRIX_GROUND = { background: "var(--surface-page)" } as const;

/**
 * The matrix table itself — what the legacy data sheet carried as `.matrix` until T22 deleted it.
 *
 * Written as child selectors on the table rather than a class per cell because every `<th>` and
 * every `<td>` in here takes the same treatment and there are `brands.length + 2` of them per row;
 * a utility list repeated at each cell is the same rule stated forty times.
 *
 * THE ROW RULE STAYS. A heat cell at step 0 is transparent, so on a sparse matrix whole rows would
 * have nothing at all to sit on and the row label would float free of its numbers. This is a table,
 * and it separates the way the other tables do.
 *
 * The diagonal — a brand against itself — is hatched rather than filled, and in `--edge` rather
 * than `--rule`, for the same reason the funnel's unmeasured bar is: the em dash sits ON the
 * stripes and has to stay legible against them.
 */
export const MATRIX = [
  /* `matrix` is a HOOK, not a style. `tools/semantics.mjs` counts the shopping scenarios on
     `/intents` off `main table.matrix tbody tr th` and cross-checks that number against the copy
     on `/` and `/brands/[slug]`; it finds the table by this class. T22 deleted every rule that
     used to hang off the name, so what is left is the name. */
  "matrix",
  "w-full border-collapse text-xs tabular-nums",
  "[&_th]:p-2 [&_th]:text-right [&_th]:font-[590] [&_th]:tracking-normal [&_th]:whitespace-nowrap [&_th]:text-fg-caption",
  "[&_thead_th]:border-b [&_thead_th]:border-rule-strong",
  "[&_tbody_th]:text-left [&_tbody_th]:text-fg",
  "[&_td]:border-b [&_td]:border-rule-faint [&_td]:px-2 [&_td]:py-3 [&_td]:text-right",
  "[&_td[data-self=true]]:text-fg-caption",
  "[&_td[data-self=true]]:bg-[repeating-linear-gradient(-45deg,transparent,transparent_3px,var(--edge)_3px,var(--edge)_4px)]",
].join(" ");

/** The last legible tint step. Do not raise it without re-running `tools/contrast.mjs`. */
export const HEAT_CAP = 6;

/** Fraction of a cell's range the tint spends before the baseline bar takes over. */
export const HEAT_TINT_CEILING = 0.6;

export type HeatLevel = {
  /** 0 (untinted) … `HEAT_CAP`. Maps straight onto `var(--heat-N)`. */
  step: number;
  /** 0…1. The share of the range left over above the cap, drawn as the baseline bar. */
  over: number;
};

/**
 * Split a value into its tint step and its over-cap remainder. `peak` is the largest value in
 * the matrix, so the ramp is relative to the figure rather than to an absolute rate — a matrix
 * whose biggest cell is 12% still reads.
 */
export function heatLevel(value: number, peak: number): HeatLevel {
  if (!(peak > 0) || !(value > 0)) return { step: 0, over: 0 };
  const t = Math.min(1, value / peak);
  const step = Math.min(HEAT_CAP, Math.max(1, Math.ceil((t / HEAT_TINT_CEILING) * HEAT_CAP)));
  const over = t <= HEAT_TINT_CEILING ? 0 : (t - HEAT_TINT_CEILING) / (1 - HEAT_TINT_CEILING);
  return { step, over };
}

/**
 * One cell of either matrix: the number, the capped tint, the remainder bar, and the link.
 *
 * `text-fg` is set explicitly rather than inherited. `Link` deliberately keeps the colour
 * of the text it sits in, and the tinted grounds below are exactly where that inheritance must
 * not be allowed to drift to `--fg-caption` or `--fg-faint`: the 8:1 figure in §7.6 is measured
 * against `--fg` and nothing else.
 */
export function HeatCell({
  value,
  peak,
  href,
  digits = 0,
  emphasis = false,
  ...rest
}: {
  value: number;
  peak: number;
  /**
   * Every cell is a link (§7.6) — the destination is the page that explains the number. Omitted
   * only where the call site has switched linking off wholesale.
   */
  href?: string;
  digits?: number;
  /** The subject brand's column, when the grid is being read on its behalf. */
  emphasis?: boolean;
} & React.TdHTMLAttributes<HTMLTableCellElement>) {
  const { step, over } = heatLevel(value, peak);
  const figure = `${emphasis ? "font-semibold " : ""}num text-n5 text-fg`;

  return (
    <td
      {...rest}
      className="relative"
      style={{ background: step > 0 ? `var(--heat-${step})` : "transparent" }}
    >
      {href ? (
        <Link href={href} className={figure}>
          {pct(value, digits)}
        </Link>
      ) : (
        <span className={figure}>{pct(value, digits)}</span>
      )}
      {over > 0 && (
        <span
          aria-hidden
          className="absolute inset-x-1 bottom-0 h-[2px] bg-accent"
          style={{ transform: `scaleX(${over})`, transformOrigin: "left" }}
        />
      )}
    </td>
  );
}

/**
 * "When this brand is a serious candidate and loses, who takes the decision?"
 *
 * A table rather than a drawn heatmap: the number stays in every cell, so colour is reinforcement
 * rather than the only channel carrying the value. The diagonal is hatched because a brand cannot
 * substitute for itself, and a row with nothing under it is hatched for the same reason — a brand
 * that never lost has no substitution shares, and printing six zeroes would be inventing six
 * measurements out of an absent denominator.
 */
export function SubstitutionMatrix({
  rows,
  brands,
  linkPairs = true,
}: {
  rows: SubstitutionRow[];
  brands: Brand[];
  linkPairs?: boolean;
}) {
  const peak = Math.max(
    0.0001,
    ...rows.flatMap((row) => row.cells.map((cell) => cell.share)),
  );

  const nameOf = (id: string) => brands.find((brand) => brand.id === id)?.name ?? id;

  /*
   * The matrix is `brands.length + 2` columns wide and does not fold: a heat cell with the number
   * in it is the unit, so wrapping or dropping columns would be dropping readings. Below `lg` it
   * becomes a scroller instead — `scroll-aware-x` is the system's own scroll frame (§4.6), which
   * fades the edge the content continues past so the reader can see there is more. `tabIndex`
   * because a scrollable region has to be reachable from the keyboard.
   *
   * Until T22 the wrapper was not here, and it was not missing — it was invisible:
   * the legacy base sheet set `body { overflow-x: clip }`, which swallowed every horizontal
   * overflow on the site. Deleting that sheet is what surfaced this one.
   */
  return (
    <div
      className="max-lg:scroll-aware-x max-lg:overflow-x-auto"
      tabIndex={0}
      role="group"
      aria-label="When a brand loses, how often each other brand is the one that gets picked instead"
    >
      <table role="table" className={MATRIX} style={MATRIX_GROUND}>
        <caption className="sr-only">
          When a brand loses, how often each other brand is the one that gets picked instead
        </caption>
        <thead>
          <tr>
            <th scope="col">Loses to →</th>
            {brands.map((brand) => (
              <th scope="col" key={brand.id}>
                {brand.name}
              </th>
            ))}
            <th scope="col">Times it lost</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.brandId}>
              <th scope="row">{nameOf(row.brandId)}</th>
              {brands.map((brand) => {
                if (brand.id === row.brandId) {
                  return (
                    <td
                      key={brand.id}
                      data-self="true"
                      aria-label="a brand cannot lose to itself"
                    >
                      —
                    </td>
                  );
                }

                /* No denominator, so no share. The hatch is the same grammar the funnel's
                   unmeasured stage uses: the region stays at full extent and says what it is. */
                if (row.lostCount === 0) {
                  return (
                    <td key={brand.id} className="unmeasured">
                      <span className="num text-n5 text-fg">—</span>
                      <span className="sr-only">
                        not measured — this brand lost no decisions in this run
                      </span>
                    </td>
                  );
                }

                const cell = row.cells.find((entry) => entry.winnerId === brand.id);
                return (
                  <HeatCell
                    key={brand.id}
                    value={cell?.share ?? 0}
                    peak={peak}
                    href={
                      linkPairs ? `/compare/${pairSlug(row.brandId, brand.id)}` : undefined
                    }
                  />
                );
              })}
              <td className="num text-n5 text-fg">{row.lostCount.toLocaleString("en-US")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
