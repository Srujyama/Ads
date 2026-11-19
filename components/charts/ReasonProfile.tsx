import { REASON_LABEL, REASON_OWNER, pct } from "@/lib/format";
import type { ReasonShare } from "@/lib/metrics";
import type { ReasonCode } from "@/lib/corpus/types";

/**
 * Diverging profile: the reasons cited when this brand wins, against the reasons cited for whoever
 * beat it (docs/DESIGN-SYSTEM.md §7.4).
 *
 * Losses grow LEFT in `--graphic`, wins grow RIGHT in `--accent` at 35% fill with a 1px accent
 * cap, off a 1px `--rule` zero line. The zero line is drawn as a full-height rule on each bar
 * cell and the rows carry no vertical gap, so the segments join into one continuous axis — the
 * thing that makes a diverging chart readable is that the reader can trust the centre.
 *
 * THE OWNER IS A COLUMN, not a tooltip. Each row is tagged with the function that owns the lever —
 * Product, Price, Evidence, Assortment, Distribution, Representation. docs/01-strategy.md is
 * explicit that if every finding resolves to "publish more content", the category has been lost,
 * so the mapping is load-bearing product IP and it is on the page.
 *
 * WHY THE BARS ARE CSS AND NOT SVG, since every other chart in the system is `@visx` on `<Plot>`:
 * a row is a fixed-height band in a fluid column. An svg with a `viewBox` scales its height with
 * its width, so a fluid `<Plot>` row is 18px tall on a phone and 40px in a wide panel, and
 * `preserveAspectRatio="none"` fixes the height by distorting the `rx` on every bar end into an
 * ellipse. The house style in §7.2 asks for `rounded-xs` at the value end and nothing at the
 * origin; two absolutely-positioned fills give exactly that at every width, with no client JS and
 * no text inside a scaled coordinate system. The grid, the axis, the tick type and the empty-state
 * language are the shared ones, which is what §7.2 is actually asking for.
 */
export function ReasonProfile({
  wins,
  losses,
  limit = 7,
}: {
  wins: ReasonShare[];
  losses: ReasonShare[];
  limit?: number;
}) {
  const codes = new Set<ReasonCode>();
  for (const entry of [...wins.slice(0, limit), ...losses.slice(0, limit)]) codes.add(entry.code);

  const winMap = new Map(wins.map((entry) => [entry.code, entry.share]));
  const lossMap = new Map(losses.map((entry) => [entry.code, entry.share]));

  const rows = [...codes]
    .map((code) => ({
      code,
      win: winMap.get(code) ?? 0,
      loss: lossMap.get(code) ?? 0,
    }))
    .sort((a, b) => b.win + b.loss - (a.win + a.loss))
    .slice(0, limit);

  const peak = Math.max(0.0001, ...rows.map((row) => Math.max(row.win, row.loss)));

  /* The empty state is the system's, word for word (§7.2): the figure keeps its frame and says
     the question was asked, rather than collapsing to nothing and hiding that it was. */
  if (rows.length === 0) {
    return (
      <>
        <ReasonProfileStyle />
        <div className="unmeasured flex h-24 items-center justify-center rounded-xs border border-rule-faint">
          <span className="readout text-rd-xs">NO DATA AT THIS GRANULARITY</span>
        </div>
      </>
    );
  }

  /* Half the track is available to each side, so a share at the peak fills 50% of the cell. */
  const extent = (value: number) => `${(value / peak) * 50}%`;

  return (
    <div className="rp">
      <ReasonProfileStyle />

      {/*
        The bars are the visual channel and the table below is the accessible one, so the bars must
        not also be read. They were not hidden, and a screen reader announced every reason twice:
        once as a bare pair of strings off the bar row ("Review evidence Evidence") carrying none of
        the two figures the row is drawing, and then again off the table, with them. The head has
        always been `aria-hidden`; the rows it heads were the half that was missed.
      */}
      <div className="rp-head readout text-rd-xs" aria-hidden="true">
        <span className="rp-label">Reason</span>
        <span className="rp-owner">Owner</span>
        <span className="rp-loss">Loses</span>
        <span className="rp-headbar" />
        <span className="rp-win">Wins</span>
      </div>

      {rows.map((row) => (
        <div className="rp-row" key={row.code} aria-hidden="true">
          <span className="rp-label text-sm text-fg">{REASON_LABEL[row.code]}</span>
          <span className="rp-owner readout text-rd-xs">{REASON_OWNER[row.code]}</span>
          <span className="rp-loss num text-n5 text-fg">{pct(row.loss)}</span>
          <span className="rp-bar">
            {row.loss > 0 && (
              <span
                className="rp-fill rp-fill--loss"
                style={{ "--v": extent(row.loss) } as React.CSSProperties}
              />
            )}
            {row.win > 0 && (
              <span
                className="rp-fill rp-fill--win"
                style={{ "--v": extent(row.win) } as React.CSSProperties}
              />
            )}
          </span>
          <span className="rp-win num text-n5 text-fg">{pct(row.win)}</span>
        </div>
      ))}

      {/* `sr-only` clips with `width: 1px`, which does not constrain a <table>: a
          table's used width is at least its min-content width, so this laid out at 543px and
          scrolled the whole document 168px sideways on a phone. A div takes the clip; the
          table sits inside it. */}
      {/* `visually-hidden` beside it is a HOOK, not a style: `tools/semantics.mjs` finds every
          chart-plus-hidden-table pair by `.visually-hidden table` and checks that the visible
          drawing of the same rows is out of the accessibility tree, so the two are not announced
          twice. T22 deleted the rule the name used to carry; `sr-only` does the clipping now. */}
      <div className="sr-only visually-hidden">
        {/* `role="table"` for the reason data.css gives: overriding `display` on a <table> drops its
            implicit role, and the rule there is that every table in the codebase carries the role
            explicitly so the `scope` and `<caption>` work cannot be taken down with it. Nothing
            overrides `display` on this one today — it is the one table that was missing the role,
            and an invariant with an exception in it is not an invariant. */}
        <table role="table">
          <caption>
            How often each reason is given when this brand wins and when it loses, and the function
            that owns it
          </caption>
          <thead>
            <tr>
              <th scope="col">Reason</th>
              <th scope="col">Owner</th>
              <th scope="col">When this brand wins</th>
              <th scope="col">When it loses</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.code}>
                <th scope="row">{REASON_LABEL[row.code]}</th>
                <td>{REASON_OWNER[row.code]}</td>
                <td>{pct(row.win)}</td>
                <td>{pct(row.loss)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/**
 * The profile's own CSS, hoisted into `<head>` by React and deduped by `href` — the same pattern
 * `ChartLayerStyle` and `FigureNumberingStyle` use, and for the same reason: this is chart
 * grammar, not system vocabulary. `.rp-bar` has no meaning outside this component, and `@utility`
 * is legal only in app/globals.css.
 *
 * Two layouts, one DOM, switched on the CONTAINER's width rather than the viewport's. In the
 * narrow one the label and the owner each take a line above the bar; in the wide one they are
 * columns. Named grid areas do the whole switch, so the owner is never dropped to buy width — it
 * is the column the strategy argument rests on.
 */
export function ReasonProfileStyle() {
  return (
    <style href="chosen-reason-profile" precedence="medium">
      {REASON_PROFILE_CSS}
    </style>
  );
}

const REASON_PROFILE_CSS = `
/* A CONTAINER QUERY, NOT A MEDIA QUERY, and the difference is the whole layout. This figure is
   mounted in a full-width panel on /dashboard/why, in a half-width one on /brands/[slug], and in
   an article column in <ArticleFigure>. A viewport query got all three wrong at once: at a 700px
   viewport the brand page hands it a 234px column, the 640px media query said "wide", and the
   reason labels wrapped one letter per line down a zero-width track — verified in the browser,
   which is the only way that is ever going to be found. */
.rp { display: grid; container-type: inline-size; }

/* NARROW IS THE DEFAULT, because it is the width this figure is hardest at. A reason label is two
   or three words and it wraps in a 234px column, so the label and the owner each take a line of
   their own and the bar line below them carries the two figures it belongs to. Squeezing all five
   into one row at 390px set "Specification evidence" down a 100px column and butted "Appearance"
   straight into "19.5%" — measured in the browser, not guessed. */
.rp-head, .rp-row {
  display: grid;
  align-items: center;
  column-gap: 0.75rem;
  row-gap: 0.125rem;
  padding-block: 0.375rem;
  grid-template-columns: 3.25rem minmax(0, 1fr) 3.25rem;
  grid-template-areas: "label label label" "owner owner owner" "loss bar win";
}
.rp-row + .rp-row { border-block-start: 1px solid var(--rule-faint); }
.rp-head { padding-block-end: 0.5rem; border-block-end: 1px solid var(--rule); }

.rp-label { grid-area: label; min-inline-size: 0; text-align: start; overflow-wrap: anywhere; }
.rp-owner { grid-area: owner; text-align: start; white-space: nowrap; }
.rp-loss  { grid-area: loss; text-align: end; }
.rp-win   { grid-area: win; text-align: start; }
.rp-headbar { grid-area: bar; }

/* The bar cell STRETCHES to whatever the row turns out to be, rather than fixing its own height.
   That is what keeps the zero rule honest: a label that wraps to two lines makes the row taller,
   and a fixed-height bar cell would leave the axis with a gap through it exactly where the eye is
   trying to follow it down the figure. 1.25rem of bar, centred — §7.2's figure bar. */
.rp-bar {
  grid-area: bar; position: relative; align-self: stretch; min-block-size: 2.5rem;
}
.rp-bar::before {
  content: ""; position: absolute; inset-block: 0; inset-inline-start: 50%;
  inline-size: 1px; background: var(--rule);
}

.rp-fill { position: absolute; inset-block: calc(50% - 0.625rem); inline-size: var(--v); }

/* Both fills are anchored to the zero line and grow outward, so only the growing end rounds. A
   rounded end on the axis side would put a gap between the bar and the thing it measures from. */
.rp-fill--loss {
  inset-inline-end: 50%;
  border-start-start-radius: var(--radius-xs); border-end-start-radius: var(--radius-xs);
  background: var(--graphic);
}
.rp-fill--win {
  inset-inline-start: 50%;
  border-start-end-radius: var(--radius-xs); border-end-end-radius: var(--radius-xs);
  background: color-mix(in oklch, var(--accent) 35%, transparent);
  border-inline-end: 1px solid var(--accent);
}

/* One row, five columns, and no vertical gap anywhere — so the per-row zero rules butt together
   into one continuous axis down the whole figure, which is the thing that makes a diverging chart
   readable at all. The row rule goes away because the axis is doing the separating. */
@container (min-width: 31rem) {
  .rp-head, .rp-row {
    /* EVERY TRACK IS FIXED OR fr, AND THAT IS NOT A STYLE CHOICE. Each row is its own grid, so an
       \`auto\` track sizes to that row's own content and the columns stop agreeing: measured, the
       owner track came out 52.6px on the Evidence rows and 65.7px on Assortment, which pushed the
       1fr label track around and left the owner column looking centred and ragged. 6.5rem holds
       REPRESENTATION, the longest owner in \`REASON_OWNER\`, at rd-xs tracking. */
    grid-template-columns: minmax(0, 1fr) 6.5rem 3rem minmax(4rem, 1.3fr) 3rem;
    grid-template-areas: "label owner loss bar win";
    row-gap: 0;
    padding-block: 0;
  }
  .rp-head { padding-block-end: 0.5rem; }
  .rp-row + .rp-row { border-block-start: 0; }
}

/* §4.13 — a 35% wash is exactly what a high-contrast reader cannot see, so the fill firms up and
   the loss side takes an outline that survives a greyscale print. */
@media (prefers-contrast: more) {
  .rp-fill--win { background: color-mix(in oklch, var(--accent) 60%, transparent); }
  .rp-fill--loss { border-inline-start: 1px solid var(--fg-faint); }
}
`;
