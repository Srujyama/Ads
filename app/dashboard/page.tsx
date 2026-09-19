import Link from "next/link";
import {
  Callout,
  ChartFrame,
  DeltaFlag,
  FunnelRail,
  IntervalSeries,
  PlatformSplit,
  ShareBar,
} from "@/components";
import { Stack } from "@/components/layout";
import { PanelHead } from "@/components/dashboard/PanelHead";
import { DEMO_BRAND_SLUG, DashboardShell } from "@/components/dashboard/DashboardShell";
import { REASON_OWNER, count, intervalNote, pct } from "@/lib/format";
import { buildFunnel, getBenchmark, getBrandRecord, pairSlug } from "@/lib/metrics";

export default function DashboardOverview() {
  const { meta, brands } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;
  const leader = brands[0]!;

  // Issue ownership: roll the reason codes behind our losses up to the function that owns the
  // lever. This is the screen that decides whether the next conversation is with the product team,
  // the pricing team or the content team — and it is why reason codes carry an owner at all.
  const ownership = new Map<string, number>();
  for (const reason of record.lossReasons) {
    const owner = REASON_OWNER[reason.code];
    ownership.set(owner, (ownership.get(owner) ?? 0) + reason.share);
  }
  const owners = [...ownership].sort((a, b) => b[1] - a[1]);

  const worstPlatform = [...record.platformSplit].sort((a, b) => a.index - b.index)[0]!;
  const bestPlatform = [...record.platformSplit].sort((a, b) => b.index - a.index)[0]!;
  const topRival = record.substitution.cells[0]!;
  const rival = brands.find((item) => item.brand.id === topRival.winnerId)!;
  const weakest = [...record.clusterShares].sort((a, b) => a.share - b.share)[0]!;
  const strongest = [...record.clusterShares].sort((a, b) => b.share - a.share)[0]!;

  return (
    <DashboardShell current="overview" title="Overview">
      {/* --- Scorecard ------------------------------------------------------- */}
      <div className="score">
        {[
          { label: "Pick rate", value: pct(record.choice.share), note: `rank ${record.rank} of ${brands.length}` },
          { label: "Shortlisted", value: pct(record.consideration.share, 0), note: "of the decisions we counted" },
          { label: "Wins when shortlisted", value: pct(record.conversion, 0), note: "picked ÷ shortlisted" },
          { label: "Consistency", value: pct(record.stability, 0), note: "gives the same answer again" },
          { label: "Valid picks", value: pct(record.constraintAccuracy), note: "met what the shopper asked for" },
          { label: "Sample size", value: count(record.effectiveN), note: "decisions behind these numbers" },
        ].map((cell) => (
          <div className="score__cell" key={cell.label}>
            <span className="score__label">{cell.label}</span>
            <span className="score__value">{cell.value}</span>
            <span className="score__note">{cell.note}</span>
          </div>
        ))}
      </div>

      {/* --- The one-line answer --------------------------------------------- */}
      <section className="panel panel--wide">
        <PanelHead
          title="Where we stand"
          meta={`${intervalNote(record.choice.interval.halfWidth)} margin of error`}
        />
        <p className="lead">
          AI picks {record.brand.name} in <strong>{pct(record.choice.share)}</strong> of the
          decisions we counted, against {leader.brand.name} at {pct(leader.choice.share)}. Being
          unknown is not the problem. We get named in {pct(record.mention.share)} of answers, and we
          win {pct(record.conversion, 0)} of the shortlists we reach.
        </p>
        <div className="row row--wrap">
          <DeltaFlag
            value={record.delta}
            significant={record.significant}
            halfWidth={record.choice.interval.halfWidth}
          />
          <span className="flag">
            does better than usual on {bestPlatform.platform.name} ({bestPlatform.index.toFixed(2)}×)
          </span>
          <span className="flag flag--invalid">
            does worse than usual on {worstPlatform.platform.name} (
            {worstPlatform.index.toFixed(2)}×)
          </span>
        </div>
      </section>

      {/* --- Issue ownership + funnel ---------------------------------------- */}
      <div className="panel-grid" style={{ "--cols": "2" } as React.CSSProperties}>
        <section className="panel">
          <PanelHead title="Who owns the problem" meta="the reasons behind the decisions we lose" />
          <ShareBar
            labelWidth="9rem"
            rows={owners.map(([owner, share], index) => ({
              key: owner,
              label: owner,
              value: share,
              mark: index === 0,
            }))}
            digits={0}
          />
          <Callout label="Read this first">
            Most of the decisions we lose come down to{" "}
            <strong>{owners[0]![0].toLowerCase()}</strong>, not to being missing from the answer.
            That is a different team and a different budget from a visibility problem.
          </Callout>
        </section>

        <section className="panel">
          <PanelHead
            title="From mentioned to picked"
            meta={`sample size ${count(record.effectiveN)}`}
          />
          <FunnelRail stages={buildFunnel(record)} brandName={record.brand.name} />
        </section>
      </div>

      {/* --- Material changes ------------------------------------------------- */}
      <section className="panel panel--wide">
        <PanelHead
          title="Twelve weeks"
          meta="shaded band = margin of error · version changes marked, never smoothed over"
        />
        <IntervalSeries
          data={record.history.map((point) => ({
            label: point.label,
            value: point.value,
            interval: point.interval,
            methodVersion: point.methodVersion,
            methodChange: point.methodChange,
          }))}
          label={record.brand.name}
        />
      </section>

      {/* --- Surfaces + substitution ------------------------------------------ */}
      <div className="panel-grid" style={{ "--cols": "2" } as React.CSSProperties}>
        <section className="panel">
          <PanelHead title="By AI assistant" meta="tick = our average across all of them" />
          <PlatformSplit splits={record.platformSplit} baseline={record.choice.share} />
        </section>

        <section className="panel">
          <PanelHead
            title="Who takes the decisions we lose"
            meta={`${count(record.substitution.lostCount)} decisions we made the shortlist for and lost`}
          />
          <ShareBar
            labelWidth="7rem"
            rows={record.substitution.cells.slice(0, 5).map((cell, index) => {
              const other = brands.find((item) => item.brand.id === cell.winnerId)!;
              return {
                key: cell.winnerId,
                label: other.brand.name,
                href: `/compare/${pairSlug(record.brand.slug, other.brand.slug)}`,
                value: cell.share,
                mark: index === 0,
                note: `${count(cell.count)}`,
              };
            })}
            digits={0}
          />
        </section>
      </div>

      {/* --- Next actions -----------------------------------------------------
          Rows, not cards. Three equal plates carrying a heading, a paragraph and an arrow each is
          the card grid used as page structure, which is the shape this site does not use — and
          Mercor's own navigation column, the closest published equivalent to this list, is
          hairline-separated rows. A row also lets the sentence run to a readable measure instead
          of being squeezed into a third of the column. */}
      <section className="panel panel--wide">
        <PanelHead title="What to do next" meta="each links to the evidence behind it" />
        <Stack className="term-rows">
          <Link className="term-row" href="/dashboard/why">
            <span className="term-row__title">Diagnose the {rival.brand.name} gap</span>
            <span className="term-row__go">Why we lose →</span>
            <span className="term-row__body">
              {rival.brand.name} takes {pct(topRival.share, 0)} of the decisions we lose from the
              shortlist. See which shopping scenarios, which AI assistants, and the reasons that
              decided them.
            </span>
          </Link>

          <Link className="term-row" href="/dashboard/intents">
            <span className="term-row__title">{weakest.cluster.name} is our weakest scenario</span>
            <span className="term-row__go">Shopping scenarios →</span>
            <span className="term-row__body">
              Rank {weakest.rank} at {pct(weakest.share, 0)}, against {pct(strongest.share, 0)} in{" "}
              {strongest.cluster.name}. The overall number hides both.
            </span>
          </Link>

          <Link className="term-row" href="/dashboard/lab">
            <span className="term-row__title">Test a hunch instead of arguing about it</span>
            <span className="term-row__go">What if we changed something →</span>
            <span className="term-row__body">
              Four tests, each decided before we looked. We re-ran everything with one thing
              changed: the brand name, the price, the documentation, availability. Every result
              carries its margin of error.
            </span>
          </Link>
        </Stack>
      </section>

      <section className="panel panel--wide">
        <ChartFrame
          caption={{
            n: meta.effectiveN,
            interval: "every number on this screen carries its own margin of error",
          }}
        >
          <p className="body body--note">
            This workspace is a demo built on made-up data. No number here reports real{" "}
            {record.brand.name} performance, and nothing on it should be quoted as a measurement of
            a real brand.
          </p>
        </ChartFrame>
      </section>
    </DashboardShell>
  );
}
