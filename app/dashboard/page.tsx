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
import { PanelHead } from "@/components/dashboard/PanelHead";
import { Counter } from "@/components/motion/Counter";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/Reveal";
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
      <RevealGroup className="score" stagger={0.05} amount={0.3}>
        {[
          { label: "Pick rate", value: record.choice.share, scale: 100, decimals: 1, suffix: "%", group: false, note: `rank ${record.rank} of ${brands.length}` },
          { label: "Shortlisted", value: record.consideration.share, scale: 100, decimals: 0, suffix: "%", group: false, note: "of the decisions we counted" },
          { label: "Wins when shortlisted", value: record.conversion, scale: 100, decimals: 0, suffix: "%", group: false, note: "picked ÷ shortlisted" },
          { label: "Consistency", value: record.stability, scale: 100, decimals: 0, suffix: "%", group: false, note: "gives the same answer again" },
          { label: "Valid picks", value: record.constraintAccuracy, scale: 100, decimals: 1, suffix: "%", group: false, note: "met what the shopper asked for" },
          { label: "Sample size", value: record.effectiveN, scale: 1, decimals: 0, suffix: "", group: true, note: "decisions behind these numbers" },
        ].map((cell, index) => (
          <RevealItem className="score__cell" key={cell.label}>
            <span className="score__label">{cell.label}</span>
            <span className="score__value">
              <Counter
                value={cell.value}
                scale={cell.scale}
                decimals={cell.decimals}
                suffix={cell.suffix}
                group={cell.group}
                delay={index * 0.05}
              />
            </span>
            <span className="score__note">{cell.note}</span>
          </RevealItem>
        ))}
      </RevealGroup>

      {/* --- The one-line answer --------------------------------------------- */}
      <Reveal as="section" className="panel panel--wide">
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
      </Reveal>

      {/* --- Issue ownership + funnel ---------------------------------------- */}
      <div className="panel-grid" style={{ "--cols": "2" } as React.CSSProperties}>
        <Reveal as="section" className="panel">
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
        </Reveal>

        <Reveal as="section" className="panel">
          <PanelHead
            title="From mentioned to picked"
            meta={`sample size ${count(record.effectiveN)}`}
          />
          <FunnelRail stages={buildFunnel(record)} brandName={record.brand.name} />
        </Reveal>
      </div>

      {/* --- Material changes ------------------------------------------------- */}
      <Reveal as="section" className="panel panel--wide">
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
      </Reveal>

      {/* --- Surfaces + substitution ------------------------------------------ */}
      <div className="panel-grid" style={{ "--cols": "2" } as React.CSSProperties}>
        <Reveal as="section" className="panel">
          <PanelHead title="By AI assistant" meta="tick = our average across all of them" />
          <PlatformSplit splits={record.platformSplit} baseline={record.choice.share} />
        </Reveal>

        <Reveal as="section" className="panel">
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
        </Reveal>
      </div>

      {/* --- Next actions ----------------------------------------------------- */}
      <Reveal as="section" className="panel panel--wide">
        <PanelHead title="What to do next" meta="each links to the evidence behind it" />
        <div className="cards" style={{ "--cols": "3", background: "var(--hairline)" } as React.CSSProperties}>
          <Link className="card" href="/dashboard/why" style={{ background: "var(--bg-raised)" }}>
            <span className="card__index">01</span>
            <span className="card__title">Diagnose the {rival.brand.name} gap</span>
            <span className="card__body">
              {rival.brand.name} takes {pct(topRival.share, 0)} of the decisions we lose from the
              shortlist. See which shopping scenarios, which AI assistants, and the reasons that
              decided them.
            </span>
            <span className="card__foot">Why we lose →</span>
          </Link>

          <Link className="card" href="/dashboard/intents" style={{ background: "var(--bg-raised)" }}>
            <span className="card__index">02</span>
            <span className="card__title">
              {weakest.cluster.name} is our weakest scenario
            </span>
            <span className="card__body">
              Rank {weakest.rank} at {pct(weakest.share, 0)}, against {pct(strongest.share, 0)} in{" "}
              {strongest.cluster.name}. The overall number hides both.
            </span>
            <span className="card__foot">Shopping scenarios →</span>
          </Link>

          <Link className="card" href="/dashboard/lab" style={{ background: "var(--bg-raised)" }}>
            <span className="card__index">03</span>
            <span className="card__title">Test a hunch instead of arguing about it</span>
            <span className="card__body">
              Four tests, each decided before we looked. We re-ran everything with one thing
              changed: the brand name, the price, the documentation, availability. Every result
              carries its margin of error.
            </span>
            <span className="card__foot">What if we changed something →</span>
          </Link>
        </div>
      </Reveal>

      <Reveal as="section" className="panel panel--wide">
        <ChartFrame
          caption={{
            n: meta.effectiveN,
            interval: "every number on this screen carries its own margin of error",
            method: meta.version,
            extra: ["Demo · example data, not real brand performance"],
          }}
        >
          <p className="body" style={{ fontSize: "var(--step--1)" }}>
            This workspace is a demo built on made-up data. No number here reports real{" "}
            {record.brand.name} performance, and nothing on it should be quoted as a measurement of
            a real brand.
          </p>
        </ChartFrame>
      </Reveal>
    </DashboardShell>
  );
}
