import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SHEET } from "@/app/platforms/_sheet";
import { Figure } from "@/components/charts/Figure";
import { Sparkline } from "@/components/charts/Sparkline";
import { PageShell } from "@/components/chrome/PageShell";
import { FloorGauge } from "@/components/instrument/FloorGauge";
import { RankGutter } from "@/components/instrument/RankGutter";
import { Readout } from "@/components/instrument/Readout";
import { NumCell, TCell, TH, THead, TRow, Table } from "@/components/ui/Table";
import { pct, pts } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";
import { DEFAULT_DRAWS } from "@/lib/metrics/bootstrap";

export const metadata: Metadata = {
  title: "Movers—what changed, and what is too close to call",
  description:
    "Every brand's 30-day change in pick rate, drawn against that brand's own detection floor. A change below the floor is published as watched, never as nothing. Example data.",
  alternates: { canonical: "/movers" },
};

/**
 * `/movers` — one figure, at the §14 budget.
 *
 * ## The page was two lists, and that was the bug
 *
 * It ran CALLED in one table and WATCHED in a separate `.bars` figure underneath, with 240 words of
 * prose between them explaining the difference. The split is what made the second list read as an
 * afterthought — and the bars in it were drawn as `|delta| / detectable` clamped to 1, i.e. every
 * watched brand as a fraction of a track whose end was its floor. A brand at a tenth of its floor
 * and a brand at nine tenths of a different floor looked like the same kind of object, and a brand
 * that barely moved looked like it had not moved at all.
 *
 * **Watched is not zero.** It is a real change that this panel cannot separate from run-to-run
 * noise, and §4.8 draws exactly that: `<FloorGauge>` puts the signed delta as a bar from zero
 * against a pair of ticks at ±that brand's OWN floor. One row per brand, called and watched in the
 * same column, on one shared ruler — so the ticks move row to row (they are per-brand thresholds,
 * and a smaller brand's is tighter) while the bars stay comparable. The accent is EARNED by
 * clearing the ticks rather than handed out by direction, and every row says `CALLED` or
 * `WATCHING` in words beside the geometry.
 *
 * ## What §14 deleted
 *
 * The 18-word display headline and its 40-word lead; the "smallest change we can spot" callout
 * (77 words) whose entire content is now the caption's uncertainty line plus the ticks themselves;
 * the "these are changes, not reasons" paragraph (53 words); two section decks; and the sentence
 * under the bars explaining what the tick at the end of each bar meant, which the gauge now says
 * in one word per row. What is kept is the one limit a reader cannot infer from the figure: a
 * change is not a cause.
 */
export default function MoversPage() {
  const { meta, movers, brands, clusters } = getBenchmark();

  const called = movers.filter((mover) => mover.significant);
  const watched = movers.filter((mover) => !mover.significant);

  const floorLo = Math.min(...movers.map((mover) => mover.detectable));
  const floorHi = Math.max(...movers.map((mover) => mover.detectable));

  /*
   * Ordered by how close the change came to ITS OWN floor, not by raw size: on this page a 0.9-point
   * move against a ±0.98 floor is the more interesting row than a 1.2-point move against ±1.81, and
   * sorting by magnitude alone would bury it.
   */
  const rows = [...movers].sort(
    (a, b) => Math.abs(b.delta) / b.detectable - Math.abs(a.delta) / a.detectable,
  );

  /* One ruler down the column. Each gauge still draws its own floor ticks — the shared scale makes
     the bars comparable, it never lends one brand another brand's threshold. */
  const floorScale =
    Math.max(...movers.map((mover) => Math.max(Math.abs(mover.delta), mover.detectable))) * 1.35;
  const widest = Math.max(...movers.map((mover) => Math.abs(mover.delta)));
  const peak = Math.max(...movers.map((mover) => mover.share));

  const historyOf = new Map(
    brands.map((record) => [record.brand.id, record.history.map((point) => point.value)]),
  );

  /* Where a real change would surface first: the scenarios whose top two brands are closest. It is
     a statement about the current gaps, not a prediction, and the caption says so once. */
  const thinnest = clusters
    .map((entry) => ({
      entry,
      margin: (entry.shares[0]?.share ?? 0) - (entry.shares[1]?.share ?? 0),
    }))
    .sort((a, b) => a.margin - b.margin)
    .slice(0, 6);

  return (
    <PageShell inSection="index" residue={{ kind: "corpus" }}>
      <div className={SHEET}>
        <h1 className="text-d1 font-[450] text-fg">What moved</h1>

        {/* The hairline box grid (§14.3): three readings where three paragraphs were. */}
        <div className="mt-10 grid grid-cols-1 gap-px border-y border-rule bg-rule sm:grid-cols-3">
          <div className="flex flex-col gap-2 bg-page p-5">
            <span className="readout text-rd-sm text-accent">Called</span>
            <span className="num text-n2 text-fg">{called.length}</span>
            <span className="readout mt-auto text-rd-xs">of {movers.length} brands · 30 days</span>
          </div>
          <div className="flex flex-col gap-2 bg-page p-5">
            <span className="readout text-rd-sm">Watching</span>
            <span className="num text-n2 text-fg">{watched.length}</span>
            <span className="readout mt-auto text-rd-xs">moved, below their own floor</span>
          </div>
          <div className="flex flex-col gap-2 bg-page p-5">
            <span className="readout text-rd-sm">Floor</span>
            <span className="num text-n2 text-fg">
              ±{pts(floorLo, 2)}–{pts(floorHi, 2)}
            </span>
            <span className="readout mt-auto text-rd-xs">points, per brand</span>
          </div>
        </div>

        {/* --- Fig. 1 — every change against its own floor --------------------- */}
        <div className="mt-12">
          <Figure
            id="floor"
            title="Every change against its own floor"
            caption={{
              n: meta.effectiveN,
              uncertainty: `95% cluster bootstrap over scenarios (${DEFAULT_DRAWS} draws) on the paired difference · detection floor ±${pts(floorLo, 2)} to ±${pts(floorHi, 2)} pts, per brand`,
              note: "A bar short of its own ticks moved by less than this panel can resolve — not by nothing. And a change is not a cause: a pick rate shifts with the catalogue, the price, the documentation or one assistant drifting.",
            }}
          >
            {/*
                `relative` on the scroller, and it is load-bearing: `<FloorGauge>` states its
                floor in an `sr-only` span, `sr-only` is `position: absolute`, and an absolutely
                positioned box is clipped by an ancestor scroller ONLY when that scroller is also
                its containing block. Without it the span's containing block was `<Figure>`'s
                `relative` wrapper OUTSIDE the scroll container, so it kept its static position
                inside the scrolled-off part of the table and pushed the whole DOCUMENT to 526px
                at 390 — a page that scrolls sideways on a phone because of text nobody can see.
                Measured with playwright, not guessed.
              */}
              <div className="relative max-lg:scroll-aware-x max-lg:overflow-x-auto">
              {/*
                `--gutter` is restated on the table: app/styles/tokens.css declares a PAGE gutter of
                the same name on `:root` and loads after the Tailwind layers, so `w-(--gutter)`
                resolves to 16px on a phone and the numerals collide with the brand column. T22
                deletes that sheet and this line becomes a no-op.
              */}
              <Table
                cellWidth="5rem"
                className="text-sm"
                style={{ "--gutter": "2.75rem" } as CSSProperties}
              >
                <caption className="sr-only">
                  Every brand&apos;s 30-day change in pick rate, ordered by how close the change came
                  to that brand&apos;s own detection floor, with the current pick rate, its 95%
                  interval, that floor, and the twelve-week series.
                </caption>

                <THead>
                  <tr>
                    <TH
                      aria-label="Position by size of change"
                      className="w-(--gutter) min-w-(--gutter) pr-0 pl-3"
                    />
                    <TH>Brand</TH>
                    <TH numeric className="whitespace-nowrap">
                      Pick rate
                    </TH>
                    <TH numeric aria-label="Margin of error, 95% interval, in percentage points">
                      <span aria-hidden>±</span>
                    </TH>
                    <TH aria-label="30-day change against this brand's own detection floor">30d</TH>
                    {/* The threshold as a number as well as as a pair of ticks: the gauge draws it,
                        and a reader quoting a watched brand needs the figure it fell short of. */}
                    <TH numeric aria-label="Smallest change this panel could have called for this brand">
                      Floor
                    </TH>
                    <TH aria-label="Twelve weeks">12w</TH>
                  </tr>
                </THead>

                <tbody>
                  {rows.map((mover, position) => (
                    <TRow key={mover.brand.id}>
                      <td className="w-(--gutter) min-w-(--gutter) pr-0 pl-3 align-middle">
                        {/* The ruler encodes the size of the CHANGE here, not the share: this is
                            the movement table, and the column beside it is the one being ranked. */}
                        <RankGutter
                          rank={position + 1}
                          share={Math.abs(mover.delta) / widest}
                          lead={mover.significant}
                        />
                      </td>

                      {/* The label column absorbs the table's slack (`w-full`), so every measured
                          column packs to the right and the gauge sits beside the floor it is drawn
                          against instead of 450px away from it. */}
                      <TCell className="w-full text-fg">
                        <Link
                          href={`/brands/${mover.brand.slug}`}
                          className="interactive rounded-sm whitespace-nowrap no-underline underline-offset-[3px] hover:underline"
                        >
                          <strong className="font-medium text-fg">{mover.brand.name}</strong>
                        </Link>
                      </TCell>

                      <NumCell
                        value={mover.share}
                        max={peak}
                        interval={mover.interval}
                        lead={mover.significant}
                        format={(value) => pct(value)}
                      />

                      <TCell className="text-right whitespace-nowrap">
                        <span className="num text-n5 text-fg-caption">
                          {pts(mover.interval.halfWidth)}
                        </span>
                      </TCell>

                      {/*
                        THE PAGE, IN ONE CELL. The delta is a bar from zero; the ticks are ±this
                        brand's own floor. A watched brand is drawn at its real magnitude against
                        its real threshold, never collapsed to a zero or to a fraction of somebody
                        else's ruler.
                      */}
                      <TCell className="whitespace-nowrap">
                        <FloorGauge
                          delta={mover.delta}
                          floor={mover.detectable}
                          scale={floorScale}
                          label={`${mover.brand.name}, 30-day change in pick rate`}
                        />
                      </TCell>

                      <TCell className="text-right whitespace-nowrap">
                        <span className="num text-n5 text-fg-caption">
                          {pts(mover.detectable, 2)}
                        </span>
                      </TCell>

                      <TCell>
                        <Sparkline
                          points={historyOf.get(mover.brand.id) ?? []}
                          label={`${mover.brand.name} pick rate`}
                          width="5rem"
                          height="1.25rem"
                        />
                      </TCell>
                    </TRow>
                  ))}
                </tbody>
              </Table>
            </div>
          </Figure>
        </div>

        {/* --- Fig. 2 — where the next change would show up -------------------- */}
        <div className="mt-12 border-t border-rule pt-8">
          <Figure
            id="thin"
            title="Thinnest leads"
            caption={{
              n: meta.effectiveN,
              uncertainty:
                "no interval on the gap: a difference between two cluster shares, each of which carries one",
              note: "Where the top two brands are closest is where a real change would surface first. It is a reading of this cycle's gaps, not a forecast.",
            }}
          >
            <div className="relative max-lg:scroll-aware-x max-lg:overflow-x-auto">
              <Table className="text-sm">
                <caption className="sr-only">
                  The six shopping scenarios whose leading two brands are closest together, with the
                  gap between them and how often the assistant gave no answer.
                </caption>

                <THead>
                  <tr>
                    <TH>Scenario</TH>
                    <TH>Leader</TH>
                    <TH>Runner-up</TH>
                    <TH numeric>Gap</TH>
                    <TH numeric>No answer</TH>
                  </tr>
                </THead>

                <tbody>
                  {thinnest.map(({ entry, margin }) => (
                    <TRow key={entry.cluster.id}>
                      <TCell className="text-fg">
                        <Link
                          href={`/intents/${entry.cluster.slug}`}
                          className="interactive rounded-sm no-underline underline-offset-[3px] hover:underline"
                        >
                          <strong className="font-medium text-fg">{entry.cluster.name}</strong>
                        </Link>
                      </TCell>
                      <TCell className="whitespace-nowrap">
                        {entry.shares[0]!.brand.name}{" "}
                        <span className="num text-n5 text-fg">
                          {pct(entry.shares[0]!.share, 0)}
                        </span>
                      </TCell>
                      <TCell className="whitespace-nowrap">
                        {entry.shares[1]!.brand.name}{" "}
                        <span className="num text-n5 text-fg-caption">
                          {pct(entry.shares[1]!.share, 0)}
                        </span>
                      </TCell>
                      <TCell className="text-right whitespace-nowrap">
                        <span className="num text-n4 text-fg">{pts(margin)}</span>
                      </TCell>
                      <TCell className="text-right whitespace-nowrap">
                        <span className="num text-n5 text-fg-caption">
                          {pct(entry.noDecisionRate, 0)}
                        </span>
                      </TCell>
                    </TRow>
                  ))}
                </tbody>
              </Table>
            </div>
          </Figure>
        </div>

        {/* The one statement left standing: a trend needs two comparable cycles, and this page is
            a change between two of them rather than a trend. A limit, not a paragraph. */}
        <dl className="readout mt-10 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-rule pt-3 text-rd-xs">
          <Readout k="Window" v="30 days, same scenarios both ends" />
          <Readout k="Trend" v="Not published from one cycle" />
        </dl>
      </div>
    </PageShell>
  );
}
