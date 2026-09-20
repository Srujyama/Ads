import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { SHEET } from "@/app/platforms/_sheet";
import { Figure } from "@/components/charts/Figure";
import { Sparkline } from "@/components/charts/Sparkline";
import { PageShell } from "@/components/chrome/PageShell";
import { BasisBadge } from "@/components/instrument/BasisBadge";
import { FigureRegister } from "@/components/instrument/FigureRegister";
import { FloorGauge } from "@/components/instrument/FloorGauge";
import { RankGutter } from "@/components/instrument/RankGutter";
import { Readout } from "@/components/instrument/Readout";
import { TieBracket } from "@/components/instrument/TieBracket";
import { NumCell, TCell, TH, THead, TRow, Table } from "@/components/ui/Table";
import { cn } from "@/lib/cn";
import { count, pct, pts, signedPts } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";
import { getReport, reportPeriods } from "@/lib/reports";
import { EDITION_BASIS, Reading } from "../_basis";

export function generateStaticParams() {
  return reportPeriods().map((period) => ({ period }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ period: string }>;
}): Promise<Metadata> {
  const { period } = await params;
  const report = getReport(period);
  if (!report) return { title: "Edition not found" };

  return {
    /* `report.title` already ends in the edition label; appending it again rendered
       "The CHOSEN Running shoes Index — Week 38, 2025 — Week 38, 2025". */
    title: report.title,
    description: report.finding.standfirst,
    alternates: { canonical: `/reports/${report.period}` },
    openGraph: {
      title: report.finding.headline,
      description: report.finding.standfirst,
      type: "article",
      publishedTime: `${report.publishedOn}T00:00:00Z`,
    },
  };
}

/**
 * `/reports/[period]` — one edition, at the §14 budget.
 *
 * It was ~1,500 words across seven sections, and five of them were arguing for figures that were
 * already on the page: a paragraph explaining how the headline is picked, a paragraph saying a
 * change is not a cause, a paragraph defining measured / implied / carried, two paragraphs on why
 * consistency carries no interval, and three of the four method notes restating the version that
 * the masthead, the dateline and the table all already print. §14.2 deletes every one.
 *
 * **WHAT §14 EXPLICITLY DOES NOT CUT, and this route is the reason the exemption exists.** The
 * limitations are the edition. They are uncertainty statements in the strict sense of §14.2(b) —
 * limits a reader cannot infer from any figure on the page — and `lib/reports.ts` derives each one
 * from this cycle rather than reusing a boilerplate list. They keep their full length and their own
 * section. So does the one method note that says whether the comparison window is like-for-like.
 *
 * THE THREE FIGURES. Standings (rank, share on the underline-as-bar, the change against that
 * brand's OWN detection floor, twelve weeks); the instrument's own readings, where a `carried`
 * value is HATCHED in its cell as well as badged, because `lib/reports.ts` makes `basis` a
 * first-class field precisely so a carried number is never passed off as a measured one; and the
 * pre-registered test this edition reports, selected by rule.
 */
export default async function ReportEdition({
  params,
}: {
  params: Promise<{ period: string }>;
}) {
  const { period } = await params;
  const report = getReport(period);
  if (!report) notFound();

  const { meta, brands } = getBenchmark();
  const periods = reportPeriods();
  const index = periods.indexOf(report.period);
  const newer = index > 0 ? getReport(periods[index - 1]!) : undefined;
  const older = index < periods.length - 1 ? getReport(periods[index + 1]!) : undefined;

  /* A series is truncated at the week this edition was published, so an edition never draws a line
     through weeks it was published before. */
  const seriesTo = new Map(
    brands.map((record) => [
      record.brand.id,
      record.history.slice(0, report.weekIndex + 1).map((point) => point.value),
    ]),
  );

  const moves = [...report.called, ...report.watched];
  const moveOf = new Map(moves.map((move) => [move.brand.id, move]));

  const leader = report.standings[0]!;
  const editionBasis = EDITION_BASIS[report.basis];
  const peak = leader.share;

  /* One ruler for every gauge in the column: the widest of any brand's change or its own floor,
     padded. Each row still draws ITS OWN floor ticks — the shared scale only makes the rows
     comparable, it never lends one brand another brand's threshold. */
  const floorScale =
    Math.max(...moves.map((move) => Math.max(Math.abs(move.delta), move.detectable))) * 1.35;

  /* ── A COLUMN WHOSE EVERY CELL IS THE SAME MARK ENCODES NOTHING ──────────────────────────
     Measured on this route: the Rank column was six em-dashes, six nodes wide, and the Change
     column printed WATCHING on five of its six rows. Between them, eleven cells that say only
     "this table has a Rank column" and "the default is the default".

     Neither is deleted blind. A rank column is deleted only where the DATA is uniform — four of
     the eight editions have a brand change rank, and on those the column carries a reading and
     stays — and what the uniform column said is then said ONCE, above the table, as a group
     label. Same rule for the status: the modal status is stated once with its count, the rows
     that carry it stop DRAWING it (the word stays in the accessibility tree, `sr-only`, exactly
     as `<Figure captionRestated>` does it), and the minority keeps its label inline, where being
     the exception is the whole point of printing it. */

  /** `<FloorGauge>`'s own test, replicated so a group label can never contradict the bars under it. */
  const clearsFloor = (move: (typeof moves)[number]) => {
    const printed = signedPts(move.delta);
    return (printed.startsWith("+") || printed.startsWith("−")) && Math.abs(move.delta) >= move.detectable;
  };
  const rankMoved = report.standings.some((standing) => standing.rankChange !== 0);
  const calledRows = report.standings.filter((standing) =>
    clearsFloor(moveOf.get(standing.brand.id)!),
  ).length;
  const watchedRows = report.standings.length - calledRows;
  const modalCalled = calledRows > watchedRows;
  const modalCount = Math.max(calledRows, watchedRows);
  /* Two rows saying the same word is a pair; five is a column of noise. */
  const groupStatus = modalCount >= 3;

  const experiment = report.counterfactual.experiment;
  /* The same defect, one figure down: every effect in the pre-registered test clears its interval,
     so `CALLED` printed six times against six rows it cannot distinguish between. */
  const calledEffects = experiment.effects.filter((item) => item.significant).length;
  const groupEffects = calledEffects === experiment.effects.length && calledEffects >= 3;
  /* The second method note is the one built from `spansMethodChange`: whether a version change
     falls inside the comparison window. That is a limit on every number in the edition, so it is
     the one note of the four that survives §14. */
  const windowNote = report.methodNote[1];

  /* POLISH §P1.5: ONE example-data disclosure on the site, in the footer. `lib/reports.ts` ends
     every edition's limitations with a second, differently-worded one; the rest of the list is
     derived from this cycle and is protected by §14.2, so the list is filtered rather than cut. */
  const limitations = report.limitations.filter(
    (limitation) => !/example data/i.test(limitation),
  );

  const figures = [
    { id: "standings", title: `The index at ${report.label}`, n: report.effectiveN },
    { id: "instrument", title: "How the measurement behaved", n: report.effectiveN },
    { id: "test", title: experiment.question, n: meta.effectiveN },
  ];

  return (
    <PageShell>
      <article className={SHEET}>
        <h1 className="text-d3 text-fg">{report.finding.headline}</h1>

        {/* The edition's own provenance, as readouts.
            POLISH §P1.1, THIRD REQUEST: the method version and the run id are NOT printed here.
            `CYCLE … · METHOD PILOT 0.4 · RUN RUN-2026-09-18-A` is the deleted dateline rebuilt
            under another name — the same four strings, the same row, one element lower. They live
            on `/methodology` and in the API envelope. Cycle and N_EFF are facts about THIS
            edition; the other two are the same on all 30 routes, which is what made them slop. */}
        <dl className="readout mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-rule-faint py-3 text-rd-xs">
          <Readout k="Cycle" v={report.dates} />
          <Readout k="N_EFF" v={count(report.effectiveN)} />
          <div className="ml-auto flex items-center">
            <dt className="sr-only">Basis of this cycle</dt>
            <dd>
              <BasisBadge basis={editionBasis} />
            </dd>
          </div>
        </dl>

        {/* The hairline box grid (§14.3). Four readings, no scaffolding sentence. */}
        <div className="mt-8 grid grid-cols-2 gap-px border-y border-rule bg-rule lg:grid-cols-4">
          <Panel label="Leads" value={pct(leader.share)} sub={`${leader.brand.name} · ±${pts(leader.interval.halfWidth)} pts`} accent />
          <Panel
            label="Called"
            value={String(report.called.length)}
            sub={`of ${report.standings.length} · floor ±${pts(report.detectionFloor.lo, 2)}–${pts(report.detectionFloor.hi, 2)} pts`}
          />
          <Panel
            label="Too close"
            value={String(report.ties.length)}
            sub={`of ${report.standings.length - 1} adjacent pairs`}
          />
          <Panel
            label="Against"
            value={report.comparison.label}
            sub={report.comparison.dates}
          />
        </div>

        {/* --- Fig. 1 — the standings ----------------------------------------- */}
        <div className="mt-12">
          <Figure
            id="standings"
            title={`The index at ${report.label}`}
            caption={{
              n: report.effectiveN,
              uncertainty: "95% interval",
              note: "A brace joins two ranks whose intervals overlap: the order between them is presentation, not a measurement. A change is drawn against that brand's own detection floor, so a bar short of the ticks moved by less than this panel can resolve.",
            }}
          >
            {/* The two group labels, in the same `<Readout>` grammar as the edition's own strip at
                the top of the page — they are readings about this table, not a caption about it. */}
            {(groupStatus || !rankMoved) && (
              <dl className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1">
                {groupStatus && (
                  <Readout
                    k="Change"
                    v={`${modalCount} of ${report.standings.length} ${modalCalled ? "called" : "watching"}`}
                    tone={modalCalled ? "accent" : "neutral"}
                  />
                )}
                {!rankMoved && <Readout k="Rank" v="None moved" />}
              </dl>
            )}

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
                <Table cellWidth="5rem" className="text-sm">
                {/* The caption names the columns that are actually here: where no brand changed
                    rank the column is gone, and a caption promising a rank column a reader cannot
                    tab to is worse than no caption. The fact itself is not lost — it is the
                    `Rank — none moved` reading above the table, which every reader gets. */}
                <caption className="sr-only">
                  Every brand&apos;s pick rate with its 95% interval, its change over{" "}
                  {report.comparison.label} against its own detection floor,{" "}
                  {rankMoved ? "its rank movement, " : ""}and its series to this edition.
                </caption>

                <THead>
                  <tr>
                    <TH
                      aria-label="Rank"
                      className="w-(--gutter) min-w-(--gutter) pr-0 pl-3"
                    />
                    <TH>Brand</TH>
                    <TH numeric className="whitespace-nowrap">
                      Pick rate
                    </TH>
                    <TH numeric aria-label="Margin of error, 95% interval, in percentage points">
                      <span aria-hidden>±</span>
                    </TH>
                    <TH aria-label={`Change over ${report.comparison.label}, against this brand's own detection floor`}>
                      Change
                    </TH>
                    {rankMoved && <TH numeric>Rank</TH>}
                    <TH aria-label="Series to this edition">12w</TH>
                  </tr>
                </THead>

                <tbody>
                  {report.standings.map((standing, position) => {
                    const next = report.standings[position + 1];
                    const tied = next !== undefined && !standing.separableFromNext;
                    const move = moveOf.get(standing.brand.id)!;
                    const overlap = tied
                      ? Math.min(standing.interval.hi, next.interval.hi) -
                        Math.max(standing.interval.lo, next.interval.lo)
                      : 0;

                    return (
                      <TRow
                        key={standing.brand.id}
                        data-tie={tied ? "true" : undefined}
                        /* The rule between two joined rows is dropped so the pair reads as one
                           block — the bracket is the separator now. */
                        className={cn(tied && "border-b-transparent")}
                      >
                        {/* `pl-3` is the bracket's lane: `<TieBracket>` is absolute at the cell's
                            left edge and 11px wide, so without it the brace runs through the rank
                            numeral. */}
                        <td className="relative w-(--gutter) min-w-(--gutter) pr-0 pl-3 align-middle">
                          {tied && next ? (
                            <TieBracket
                              rows={2}
                              note={`${pts(overlap)} PTS`}
                              name={`Too close to call: ${standing.brand.name} and ${next.brand.name} overlap by ${pts(overlap)} points.`}
                            />
                          ) : null}
                          <RankGutter rank={standing.rank} share={standing.share / peak} />
                        </td>

                        <TCell className="w-full text-fg">
                          <Link
                            href={`/brands/${standing.brand.slug}`}
                            className="interactive rounded-sm whitespace-nowrap no-underline underline-offset-[3px] hover:underline"
                          >
                            <strong className="font-medium text-fg">{standing.brand.name}</strong>
                          </Link>
                        </TCell>

                        <NumCell
                          value={standing.share}
                          max={peak}
                          interval={standing.interval}
                          lead={standing.rank === 1}
                          format={(value) => pct(value)}
                        />

                        <TCell className="text-right whitespace-nowrap">
                          <span className="num text-n5 text-fg-caption">
                            {pts(standing.interval.halfWidth)}
                          </span>
                        </TCell>

                        {/* `[&_.readout]:sr-only` is the one reach inside `<FloorGauge>`, and it
                            takes nothing away: the status word stays in the document and in the
                            accessibility tree, on a row that also states its floor in full, and
                            only stops being DRAWN where the label above the table has already
                            said it for this row and four others. */}
                        <TCell
                          className={cn(
                            groupStatus &&
                              clearsFloor(move) === modalCalled &&
                              "[&_.readout]:sr-only",
                          )}
                        >
                          <FloorGauge
                            delta={move.delta}
                            floor={move.detectable}
                            scale={floorScale}
                            label={`${standing.brand.name}, change over ${report.comparison.label}`}
                          />
                        </TCell>

                        {rankMoved && (
                          <TCell className="text-right whitespace-nowrap">
                            <span className="num text-n5 text-fg-caption" aria-hidden>
                              {standing.rankChange === 0
                                ? "—"
                                : `${standing.rankChange > 0 ? "↑" : "↓"}${Math.abs(standing.rankChange)}`}
                            </span>
                            <span className="sr-only">
                              {standing.rankChange === 0
                                ? "Unchanged"
                                : `Was rank ${String(standing.priorRank).padStart(2, "0")}`}
                            </span>
                          </TCell>
                        )}

                        <TCell>
                          <Sparkline
                            points={seriesTo.get(standing.brand.id) ?? []}
                            label={`${standing.brand.name} pick rate to ${report.label}`}
                            width="5rem"
                            height="1.25rem"
                          />
                        </TCell>
                      </TRow>
                    );
                  })}
                </tbody>
              </Table>
            </div>
          </Figure>
        </div>

        {/* --- Fig. 2 — the instrument ---------------------------------------- */}
        <div className="mt-12 border-t border-rule pt-8">
          <Figure
            id="instrument"
            title="How the measurement behaved"
            aside={<BasisBadge basis={editionBasis} />}
            caption={{
              n: report.effectiveN,
              uncertainty: "95% interval",
              note: report.isCurrent
                ? "Every reading here was counted in this cycle."
                : "A hatched cell is CARRIED: a property of a capture that the reconstruction does not vary, so the row shows the live run's reading rather than inventing one for this week. It is not a measurement of this cycle.",
            }}
          >
            <div className="relative max-lg:scroll-aware-x max-lg:overflow-x-auto">
              <Table className="text-sm">
                <caption className="sr-only">
                  No answers, bad picks, consistency, failed runs and sample size, each with its
                  margin of error and what the published number rests on.
                </caption>

                <THead>
                  <tr>
                    <TH>Reading</TH>
                    <TH numeric>Value</TH>
                    <TH numeric aria-label="Margin of error, 95% interval, in percentage points">
                      <span aria-hidden>±</span>
                    </TH>
                    <TH className="text-right">Basis</TH>
                  </tr>
                </THead>

                <tbody>
                  {report.instrument.map((reading) => (
                    <TRow key={reading.key}>
                      <TCell className="text-fg">
                        <strong className="font-medium text-fg">{reading.label}</strong>
                      </TCell>

                      {/* The cell itself hatches when the reading is carried (§4.7): the badge is
                          the redundant channel, the hatch is the primary one. */}
                      <TCell className="text-right whitespace-nowrap">
                        <Reading basis={reading.basis} className="text-n4">
                          {reading.format === "rate" ? pct(reading.value, 2) : count(reading.value)}
                        </Reading>
                      </TCell>

                      <TCell className="text-right whitespace-nowrap">
                        <span className="num text-n5 text-fg-caption">
                          {reading.interval ? pts(reading.interval.halfWidth, 2) : "—"}
                        </span>
                      </TCell>

                      <TCell className="text-right">
                        <BasisBadge basis={reading.basis} />
                      </TCell>
                    </TRow>
                  ))}
                </tbody>
              </Table>
            </div>
          </Figure>
        </div>

        {/* --- Fig. 3 — the pre-registered test -------------------------------- */}
        <div className="mt-12 border-t border-rule pt-8">
          <Figure
            id="test"
            title={experiment.question}
            aside={<BasisBadge basis={report.counterfactual.basis} />}
            caption={{
              n: meta.effectiveN,
              uncertainty: "95% interval",
              note: report.counterfactual.selection,
            }}
          >
            {groupEffects && (
              <dl className="mb-3 flex flex-wrap items-center gap-x-5 gap-y-1">
                <Readout
                  k="Effect"
                  v={`${calledEffects} of ${experiment.effects.length} called`}
                  tone="accent"
                />
              </dl>
            )}

            <div className="relative max-lg:scroll-aware-x max-lg:overflow-x-auto">
              <Table className="text-sm">
                <caption className="sr-only">
                  Change in pick rate for every brand under {experiment.treatment}, with the
                  interval on each effect.
                </caption>

                <THead>
                  <tr>
                    <TH>Brand</TH>
                    <TH numeric>As it ran</TH>
                    <TH numeric>Changed</TH>
                    <TH numeric>Effect</TH>
                    <TH numeric>Interval</TH>
                  </tr>
                </THead>

                <tbody>
                  {experiment.effects.map((item) => (
                    <TRow key={item.brand.id}>
                      <TCell className="text-fg">
                        <Link
                          href={`/brands/${item.brand.slug}`}
                          className="interactive rounded-sm whitespace-nowrap no-underline underline-offset-[3px] hover:underline"
                        >
                          <strong className="font-medium text-fg">{item.brand.name}</strong>
                        </Link>
                      </TCell>
                      <TCell className="text-right whitespace-nowrap">
                        <span className="num text-n5 text-fg-caption">{pct(item.base)}</span>
                      </TCell>
                      <TCell className="text-right whitespace-nowrap">
                        <span className="num text-n5 text-fg-caption">{pct(item.treated)}</span>
                      </TCell>
                      <TCell className="text-right whitespace-nowrap">
                        <span
                          className={cn(
                            "num text-n4",
                            item.significant ? "text-fg" : "text-fg-caption",
                          )}
                        >
                          {signedPts(item.delta)}
                        </span>
                        {item.significant && (
                          /* Same rule as the standings' status: where every row carries it, the
                             word is read once above the table and stays in the accessibility tree
                             here rather than being printed six times down a column it cannot
                             distinguish between. */
                          <span
                            className={cn(
                              "readout ml-2 text-rd-xs text-accent",
                              groupEffects && "sr-only",
                            )}
                          >
                            CALLED
                          </span>
                        )}
                      </TCell>
                      <TCell className="text-right whitespace-nowrap">
                        <span className="num text-n5 text-fg-caption">
                          <Range interval={item.interval} />
                        </span>
                      </TCell>
                    </TRow>
                  ))}
                </tbody>
              </Table>
            </div>
          </Figure>
        </div>

        {/* --- The comparison window ------------------------------------------ */}
        {windowNote && (
          /* `data-uncertainty`: this note says whether the two ends of the comparison are
             like-for-like, which no figure on the page can say about itself. §14.2 exempts it
             from the copy budget and `tools/type-rungs.mjs` reads the attribute to honour that. */
          <section data-uncertainty className="mt-12 border-t border-rule pt-6">
            <h2 className="readout text-rd-sm">
              Comparison window
              {report.comparison.spansMethodChange ? (
                <span className="ml-2 text-flag">NOT LIKE-FOR-LIKE</span>
              ) : null}
            </h2>
            <p className="prose-measure mt-3 text-sm text-fg-secondary">{windowNote}</p>
          </section>
        )}

        {/* --- Limitations -----------------------------------------------------
            §14.2: "the copy budget never cuts an uncertainty statement." This is the section that
            holds up every figure above it, each statement is derived from THIS cycle, and it keeps
            its full length for that reason. The attribute is how that exemption is claimed in a
            form the word gate can read; without it this section alone measured 361 words against
            the route's whole 70-word budget and the gate asked for the limits to be deleted. */}
        <section data-uncertainty className="mt-12 border-t border-rule pt-6">
          <h2 className="readout text-rd-sm">
            What this edition does not establish
            <span className="ml-2 text-fg-caption">{limitations.length}</span>
          </h2>
          <ul className="mt-2">
            {limitations.map((limitation) => (
              <li
                key={limitation.slice(0, 48)}
                className="border-b border-rule-faint py-4 last:border-b-0"
              >
                <p className="prose-measure text-sm text-fg-secondary">{limitation}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* --- Adjacent editions ----------------------------------------------
            Title + date + one link (§14.2). No standfirsts. */}
        <nav
          aria-label="Adjacent editions"
          className="mt-12 grid grid-cols-1 gap-px border-y border-rule bg-rule sm:grid-cols-3"
        >
          {newer && <EditionLink report={newer} rel="Next edition" />}
          {older && <EditionLink report={older} rel="Previous edition" />}
          <Link
            href="/reports"
            className="interactive flex flex-col gap-2 bg-page p-5 hover:bg-hover"
          >
            <span className="readout text-rd-sm">Archive</span>
            <span className="text-d6 text-fg">Every edition</span>
            <span className="readout mt-auto text-rd-xs">Never revised</span>
          </Link>
        </nav>

        <FigureRegister figures={figures} className="mt-12" />
      </article>
    </PageShell>
  );
}

/** One reading in the hairline box grid: label, figure, and the qualifier under it. */
function Panel({
  label,
  value,
  sub,
  accent,
}: {
  label: string;
  value: string;
  sub: string;
  accent?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 bg-page p-5">
      <span className={cn("readout text-rd-sm", accent && "text-accent")}>{label}</span>
      <span className="num text-n3 text-fg">{value}</span>
      <span className="readout mt-auto text-rd-xs">{sub}</span>
    </div>
  );
}

/** `+1.2 to +4.8` — an interval printed as its two bounds, in points. */
function Range({ interval }: { interval: { lo: number; hi: number } }) {
  return (
    <>
      {signedPts(interval.lo)} to {signedPts(interval.hi)}
    </>
  );
}

function EditionLink({
  report,
  rel,
}: {
  report: NonNullable<ReturnType<typeof getReport>>;
  rel: string;
}) {
  return (
    <Link
      href={`/reports/${report.period}`}
      className="interactive flex flex-col gap-2 bg-page p-5 hover:bg-hover"
    >
      <span className="readout text-rd-sm">{rel}</span>
      <span className="text-d6 text-fg">{report.label}</span>
      <span className="readout mt-auto text-rd-xs">
        {report.dates} · {report.isCurrent ? "MEASURED" : "CARRIED"}
      </span>
    </Link>
  );
}
