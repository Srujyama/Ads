import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Breadcrumb,
  Callout,
  ChartFrame,
  DeltaFlag,
  MetricCell,
  PageShell,
  ProvenanceStamp,
  SectionHead,
  Sparkline,
} from "@/components";
import { HoverLift } from "@/components/motion/HoverLift";
import { count, intervalNote, pct, pts, signedPts } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";
import { getReport, reportPeriods, type InstrumentReading } from "@/lib/reports";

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
    // `report.title` already ends in the edition label; appending it again rendered
    // "The CHOSEN Running shoes Index — Week 38, 2025 — Week 38, 2025".
    title: report.title,
    description: report.finding.standfirst,
    openGraph: {
      title: report.finding.headline,
      description: report.finding.standfirst,
      type: "article",
      publishedTime: `${report.publishedOn}T00:00:00Z`,
    },
  };
}

const BASIS_FLAG: Record<InstrumentReading["basis"], string> = {
  measured: "flag flag--sig",
  implied: "flag flag--watch",
  carried: "flag flag--hedged",
};

export default async function ReportEdition({
  params,
}: {
  params: Promise<{ period: string }>;
}) {
  const { period } = await params;
  const report = getReport(period);
  if (!report) notFound();

  const { meta, brands, overall } = getBenchmark();
  const periods = reportPeriods();
  const index = periods.indexOf(report.period);
  const newer = index > 0 ? getReport(periods[index - 1]!) : undefined;
  const older = index < periods.length - 1 ? getReport(periods[index + 1]!) : undefined;

  // The series truncated at this edition's week: a point-in-time document should not draw a line
  // through weeks it was published before.
  const seriesTo = new Map(
    brands.map((record) => [
      record.brand.id,
      record.history.slice(0, report.weekIndex + 1).map((point) => point.value),
    ]),
  );

  const leader = report.standings[0]!;
  const effect = report.counterfactual.leaderEffect;
  const topEffect = report.counterfactual.experiment.effects[0]!;

  const captionExtra = report.isCurrent
    ? ["cycle really measured; the week it is compared against is rebuilt"]
    : ["rebuilt cycle, not a real capture"];

  return (
    <PageShell context={`REPORT ${report.period.toUpperCase()}`}>
      <article>
        {/* --- Masthead ------------------------------------------------------- */}
        <section className="band band--tight frame">
          <Breadcrumb
            trail={[
              { label: "Index", href: "/index" },
              { label: "Reports", href: "/reports" },
              { label: report.label },
            ]}
          />

          <div style={{ marginBlockStart: "var(--space-6)", maxWidth: "58rem" }}>
            {/*
              The h1 settles rather than being set word by word: TextReveal needs its line breaks
              declared, and this headline is written by the edition rule, so there are no authored
              breaks to declare.
            */}
            <h1 className="display-3" style={{ marginBlock: "var(--space-5)" }}>
              {report.finding.headline}
            </h1>
            <p className="lead">{report.finding.standfirst}</p>

            <div
              className="row row--between row--wrap"
              style={{ marginBlockStart: "var(--space-6)" } as React.CSSProperties}
            >
              <span className="mono" style={{ color: "var(--fg-subtle)" }}>
                CHOSEN Research, {meta.category}, {meta.market} · run {meta.runId}, sample size{" "}
                {count(report.effectiveN)}
              </span>
              <span className={report.isCurrent ? "flag flag--sig" : "flag flag--watch"}>
                {report.isCurrent ? "measured cycle" : "rebuilt cycle"}
              </span>
            </div>
          </div>
        </section>

        {/* --- 01 The finding ------------------------------------------------- */}
        <section className="band band--tight frame">
          <div className="split" style={{ "--split-a": "0.32fr", "--split-b": "0.68fr" } as React.CSSProperties}>
            <h2 className="display-4">The finding</h2>
            <p className="micro" style={{ marginBlockStart: "var(--space-4)", color: "var(--fg-subtle)" }}>
              Picked by rule, not by an editor
            </p>

            <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
              <div className="prose" style={{ maxWidth: "44rem" }}>
                <p>
                  The data picks this edition&apos;s headline. The rule asks, in order: did the lead
                  change, and can the two brands be told apart; then did any brand move more than
                  this cycle could spot; then can the top of the table be told apart at all. The
                  first one that holds writes the headline, which is why{" "}
                  {report.called.length === 0 ? "an edition with no movement to call still leads with a result" : "an edition reports the movement it can defend rather than the movement that reads best"}.
                </p>
              </div>

              {/* The list keeps its own `ul`, so it settles as one block rather than as a group of
                  items — a `RevealGroup` would have to replace the list element itself. */}
              <ul
                className="stack"
                style={{ "--stack-gap": "var(--space-3)", listStyle: "none", padding: 0 } as React.CSSProperties}
              >
                {report.finding.support.map((line) => (
                  <li
                    className="body"
                    key={line.slice(0, 48)}
                    style={{ borderBlockStart: "1px solid var(--hairline)", paddingBlockStart: "var(--space-3)" }}
                  >
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* One block: `.metric + .metric` draws the dividers, so a wrapper per cell would take
              those rules away. */}
          <div className="metrics" style={{ marginBlockStart: "var(--space-7)" }}>
            <MetricCell
              label="Leads the index"
              value={pct(leader.share)}
              note={`${leader.brand.name}, rank 01 of ${report.standings.length}`}
              interval={`±${pts(leader.interval.halfWidth)} points`}
            />
            <MetricCell
              label="Movement we will call"
              value={String(report.called.length)}
              note={`of ${report.standings.length} brands, over ${report.comparison.label}`}
              interval={`smallest change we can spot: ±${pts(report.detectionFloor.lo, 2)}–${pts(report.detectionFloor.hi, 2)} points`}
            />
            <MetricCell
              label="Too close to call"
              value={String(report.ties.length)}
              note={`pairs side by side, out of ${report.standings.length - 1}`}
              interval="their margins of error overlap"
            />
            <MetricCell
              label="Sample size"
              value={count(report.effectiveN)}
              note="After grouping the repeats of one shopping situation"
              interval={report.isCurrent ? "counted in this cycle" : "worked back from the margin of error"}
            />
          </div>
        </section>

        {/* --- 02 Standings --------------------------------------------------- */}
        <section className="band" data-surface="dark">
          <SectionHead
            title={<>The index at {report.label}</>}
            deck={`How often each brand is the final pick, across ${meta.scenarioCount} questions on ${meta.platformCount} AI assistants. Where two ranks' margins of error overlap, we publish them as too close to call, and the order between them means nothing.`}
            note={`${report.ties.length} of ${report.standings.length - 1} side-by-side pairs are too close to call in this edition`}
          />

          <ChartFrame
            title={`Pick rate by brand, ${report.dates}`}
            caption={{
              n: report.effectiveN,
              interval: `margin of error from resampling whole situations · ${intervalNote(leader.interval.halfWidth)} on the leading number`,
              method: report.methodVersion,
              extra: captionExtra,
            }}
          >
            <table role="table" className="dt dt--roomy">
              <caption className="visually-hidden">
                Pick rate by brand with its margin of error, change over{" "}
                {report.comparison.label}, and rank movement
              </caption>
              <thead>
                <tr>
                  <th scope="col">Rank / brand</th>
                  <th scope="col">Pick rate</th>
                  <th scope="col">Change</th>
                  <th scope="col">Rank move</th>
                  <th scope="col">Trend so far</th>
                </tr>
              </thead>
              <tbody>
                {report.standings.map((standing, position) => {
                  const move = [...report.called, ...report.watched].find(
                    (entry) => entry.brand.id === standing.brand.id,
                  )!;
                  const next = report.standings[position + 1];
                  return (
                    <StandingRow key={standing.brand.id}>
                      <tr className={standing.separableFromNext ? undefined : "dt__tie"}>
                        <td>
                          <Link className="dt__link" href={`/brands/${standing.brand.slug}`}>
                            <span className="dt__rank">{String(standing.rank).padStart(2, "0")}</span>
                            <strong>{standing.brand.name}</strong>
                          </Link>
                        </td>
                        <td>
                          <span className="dt__share">{pct(standing.share)}</span>
                          <span className="dt__sub">
                            {intervalNote(standing.interval.halfWidth)}
                          </span>
                        </td>
                        <td>
                          <DeltaFlag
                            value={move.delta}
                            significant={move.called}
                            halfWidth={standing.interval.halfWidth}
                            window={report.comparison.label.split(",")[0]}
                          />
                        </td>
                        <td className="tnum">
                          {standing.rankChange === 0
                            ? "—"
                            : `${standing.rankChange > 0 ? "↑" : "↓"} ${Math.abs(standing.rankChange)} (was ${String(standing.priorRank).padStart(2, "0")})`}
                        </td>
                        <td>
                          <Sparkline
                            points={seriesTo.get(standing.brand.id) ?? []}
                            label={`${standing.brand.name} pick rate to ${report.label}`}
                          />
                        </td>
                      </tr>
                      {!standing.separableFromNext && next && (
                        <tr className="dt__tienote">
                          <td colSpan={5}>
                            <span>
                              {standing.brand.name} and {next.brand.name} are too close to call.
                              Their margins of error overlap by{" "}
                              {pts(
                                Math.min(standing.interval.hi, next.interval.hi) -
                                  Math.max(standing.interval.lo, next.interval.lo),
                              )}{" "}
                              points on a gap of {pts(standing.share - next.share)}. Treat the
                              order as provisional.
                            </span>
                          </td>
                        </tr>
                      )}
                    </StandingRow>
                  );
                })}
              </tbody>
            </table>
          </ChartFrame>

          <p className="body measure" style={{ marginBlockStart: "var(--space-6)" }}>
            {report.ties.length === 0
              ? "No two ranks side by side in this edition overlap, so every step in this table is a real gap. That is true of this cycle's margins of error, not of the index in general."
              : `A rank quoted out of this table without its margin of error is a number we did not measure. ${report.ties.map((tie) => `${tie.upper.name}/${tie.lower.name}`).join(", ")} ${report.ties.length === 1 ? "is" : "are"} published as ${report.ties.length === 1 ? "a tie" : "ties"}.`}
          </p>
        </section>

        {/* --- 03 What moved -------------------------------------------------- */}
        <section className="band frame">
          <SectionHead
            title={<>What moved, and what we are <em>declining to call.</em></>}
            deck={`Measured against ${report.comparison.label} (${report.comparison.dates}) on the same shopping situations. The same questions at both ends, so most of the run-to-run noise cancels out in the difference.`}
            note={`Smallest change we can spot: ±${pts(report.detectionFloor.lo, 2)} to ±${pts(report.detectionFloor.hi, 2)} points, per brand · ${report.comparison.spansMethodChange ? `the version changed inside this window: ${report.comparison.methodVersion} → ${report.methodVersion}` : `${report.methodVersion} in force at both ends`}`}
          />

          <ChartFrame
            title="Movement this edition stands behind"
            aside={
              report.called.length > 0 ? (
                <span className="flag flag--sig">{report.called.length} called</span>
              ) : (
                <span className="flag flag--watch">nothing called</span>
              )
            }
            caption={{
              n: report.effectiveN,
              interval: "margin of error on the difference, same shopping situations each cycle",
              method: report.methodVersion,
              extra: [`compared against ${report.comparison.label}`, ...captionExtra],
            }}
          >
            {report.called.length === 0 ? (
              <p className="body measure">
                No brand moved more than we could reliably spot this cycle. That is a result, not a
                gap, and we publish it rather than lower the bar until something appears.
              </p>
            ) : (
              <table role="table" className="dt">
                <caption className="visually-hidden">
                  Movement we will call, with margins of error and the smallest change we could have
                  spotted for each brand
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Brand</th>
                    <th scope="col">Now</th>
                    <th scope="col">{report.comparison.label}</th>
                    <th scope="col">Change</th>
                    <th scope="col">Smallest we can spot</th>
                  </tr>
                </thead>
                <tbody>
                  {report.called.map((move) => (
                    <tr key={move.brand.id}>
                      <td>
                        <Link className="dt__link" href={`/brands/${move.brand.slug}`}>
                          <strong>{move.brand.name}</strong>
                        </Link>
                      </td>
                      <td>
                        <span className="dt__share">{pct(move.share)}</span>
                        <span className="dt__sub">
                          {intervalNote(move.interval.halfWidth)}
                        </span>
                      </td>
                      <td className="tnum">{pct(move.priorShare)}</td>
                      <td>
                        <DeltaFlag
                          value={move.delta}
                          significant
                          halfWidth={move.interval.halfWidth}
                          window={report.comparison.label.split(",")[0]}
                        />
                      </td>
                      <td className="mono">±{pts(move.detectable, 2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </ChartFrame>

          <div style={{ marginBlockStart: "var(--space-7)" }}>
            <ChartFrame
              title="Watching: change against the smallest we can spot for each brand"
              aside={<span className="flag flag--watch">declining to call</span>}
              caption={{
                n: report.effectiveN,
                interval: "margin of error on the difference · the tick on each bar is the smallest change we could have spotted for that brand",
                method: report.methodVersion,
                extra: [`${report.watched.length} of ${report.standings.length} brands`, ...captionExtra],
              }}
            >
              {report.watched.length === 0 ? (
                <p className="body measure">
                  Every brand moved more than we could spot this cycle. An empty watch list is
                  unusual enough to be worth saying out loud.
                </p>
              ) : (
                <div
                  className="bars"
                  style={{ "--bar-label": "7rem" } as React.CSSProperties}
                >
                  {report.watched.map((move) => (
                    <div key={move.brand.id}>
                      <div className="bar-row">
                        <div className="bar-row__label">
                          <Link href={`/brands/${move.brand.slug}`}>{move.brand.name}</Link>
                        </div>
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={
                              {
                                "--v": `${Math.min(100, (Math.abs(move.delta) / move.detectable) * 100)}%`,
                              } as React.CSSProperties
                            }
                          />
                          <div
                            className="small__base"
                            style={{ insetInlineStart: "100%" } as React.CSSProperties}
                            aria-hidden="true"
                          />
                        </div>
                        <div className="bar-row__value">
                          {signedPts(move.delta)}
                          <small>smallest we can spot ±{pts(move.detectable, 2)}</small>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </ChartFrame>
          </div>

          <p className="body measure" style={{ marginBlockStart: "var(--space-6)" }}>
            A bar that does not reach its tick is a change we can see but cannot tell apart from
            run-to-run noise. These are changes, not causes. A shift in pick rate could be a
            catalogue change, a price change, a documentation change, or drift on one assistant.
            This section does not separate them.
          </p>
        </section>

        {/* --- 04 The instrument ---------------------------------------------- */}
        <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
          <SectionHead
            title={<>How the measurement itself behaved</>}
            deck="A benchmark that reports only what it found, and never how often it found nothing, is asking to be trusted rather than checked. These are the measurement's own numbers for the cycle."
            note={`No answers and bad picks are counted separately and never folded into the headline · ${report.isCurrent ? "every reading measured in this cycle" : "run-level readings carried over from the current run"}`}
          />

          <ChartFrame
            title="How the measurement behaved"
            caption={{
              n: report.effectiveN,
              interval: "a margin of error where the number is an estimate; straight proportions carry none",
              method: report.methodVersion,
              extra: [
                `${count(meta.evaluationCount)} tests · ${count(meta.validDecisionCount)} decisions counted`,
                ...captionExtra,
              ],
            }}
          >
            <table role="table" className="dt">
              <caption className="visually-hidden">
                No answers, bad picks, consistency, failed runs and sample size, each with its
                margin of error and where the number came from
              </caption>
              <thead>
                <tr>
                  <th scope="col">Reading</th>
                  <th scope="col">Value</th>
                  <th scope="col">Margin of error (± points)</th>
                  <th scope="col">Where from</th>
                </tr>
              </thead>
              <tbody>
                {report.instrument.map((reading) => (
                  <tr key={reading.key}>
                    <td>
                      <strong>{reading.label}</strong>
                      <span className="dt__sub" style={{ whiteSpace: "normal", maxWidth: "34rem" }}>
                        {reading.note}
                      </span>
                    </td>
                    <td>
                      <span className="dt__share">
                        {reading.format === "rate" ? pct(reading.value, 2) : count(reading.value)}
                      </span>
                    </td>
                    <td className="mono">
                      {reading.interval ? `±${pts(reading.interval.halfWidth, 2)}` : "—"}
                    </td>
                    <td style={{ textAlign: "right" }}>
                      <span className={BASIS_FLAG[reading.basis]}>{reading.basis}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ChartFrame>

          <div
            className="split"
            style={{ "--split-a": "1fr", "--split-b": "1fr", marginBlockStart: "var(--space-6)" } as React.CSSProperties}
          >
            <p className="body">
              <strong>Measured</strong> means counted in this cycle.{" "}
              <strong>Implied</strong> means worked back from this cycle&apos;s margin of error
              rather than counted. <strong>Carried</strong> means the number belongs to a whole run
              that this edition&apos;s history does not vary, so we show the current run&apos;s
              number and label it rather than invent one for the week.
            </p>
            <p className="body">
              Consistency and the failed-run rate are published with no margin of error, because
              neither is an estimate. One is a straight proportion over{" "}
              {count(overall.stabilityCells)} repeated runs of the same question, the other a count
              of runs lost to the assistant itself. Printing a margin of error would be worse than
              printing none.
            </p>
          </div>
        </section>

        {/* --- 05 Counterfactual ---------------------------------------------- */}
        <section className="band frame">
          <SectionHead
            title={<>{report.counterfactual.experiment.name}: <em>{report.counterfactual.experiment.question}</em></>}
            deck={report.counterfactual.selection}
            note={`Decided before we looked · margin of error worked out on the difference, same situations both ways · ${report.counterfactual.basis === "measured" ? "run on this cycle's data" : "run on the current data, not re-run for this cycle"}`}
          />

          <div className="split" style={{ "--split-a": "0.85fr", "--split-b": "1.15fr" } as React.CSSProperties}>
            <dl className="prereg">
              <dt>What we measured</dt>
              <dd>{report.counterfactual.experiment.estimand}</dd>
              <dt>What we changed</dt>
              <dd>{report.counterfactual.experiment.treatment}</dd>
              <dt>What we compared against</dt>
              <dd>{report.counterfactual.experiment.control}</dd>
              <dt>Big enough to call</dt>
              <dd>
                {report.counterfactual.significant.length} of{" "}
                {report.counterfactual.experiment.effects.length} brands,{" "}
                {pts(report.counterfactual.movement)} points of movement in total
              </dd>
            </dl>

            <ChartFrame
              title={`Effect on pick rate: ${report.counterfactual.experiment.treatment.toLowerCase()}`}
              aside={<span className="flag flag--sig">same situations both ways</span>}
              caption={{
                n: meta.effectiveN,
                interval: "margin of error on the difference; both versions run on the same shopping situations",
                method: meta.version,
                extra: [
                  "an effect inside our test setup, not something we measured happening to shoppers",
                ],
              }}
            >
              <table role="table" className="dt">
                <caption className="visually-hidden">
                  Change in pick rate under {report.counterfactual.experiment.treatment}, with the
                  likely range for each brand
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Brand</th>
                    <th scope="col">As it ran</th>
                    <th scope="col">With the change</th>
                    <th scope="col">Effect</th>
                    <th scope="col">Likely range</th>
                  </tr>
                </thead>
                <tbody>
                  {report.counterfactual.experiment.effects.map((item) => (
                    <tr key={item.brand.id}>
                      <td>
                        <Link className="dt__link" href={`/brands/${item.brand.slug}`}>
                          <strong>{item.brand.name}</strong>
                        </Link>
                      </td>
                      <td className="tnum">{pct(item.base)}</td>
                      <td className="tnum">{pct(item.treated)}</td>
                      <td>
                        <DeltaFlag
                          value={item.delta}
                          significant={item.significant}
                          window="effect"
                        />
                      </td>
                      <td className="mono">
                        {signedPts(item.interval.lo)} to {signedPts(item.interval.hi)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ChartFrame>
          </div>

          <div className="prose" style={{ marginBlockStart: "var(--space-6)", maxWidth: "48rem" }}>
            <p>
              {effect && effect.significant
                ? `${leader.brand.name} leads this edition at ${pct(leader.share)}. Keep the questions, the seeds and every product fact the same, change only this one thing, and ${leader.brand.name} moves ${signedPts(effect.delta)} points. The likely range runs ${signedPts(effect.interval.lo)} to ${signedPts(effect.interval.hi)}, and it does not include zero. ${Math.abs(effect.delta) >= leader.share / 2 ? "That is more than half the lead itself, down to one factor rather than to the product." : "The lead survives the change, but not intact."}`
                : `${leader.brand.name} leads this edition at ${pct(leader.share)} and this change does not move it by enough to call. The biggest effect belongs to ${topEffect.brand.name} at ${signedPts(topEffect.delta)} points.`}
            </p>
            <p>
              Asking an assistant why it picked something does not give you a reliable answer. The
              explanation is written after the fact and changes with how you ask. Re-running the
              same decision with one thing changed does give you an answer. Separating brand
              familiarity from price, from documentation and from where you can buy it is the thing
              a visibility tool cannot do at all.
            </p>
            <p>
              <Link className="link" href="/dashboard/lab">
                All four things we tested ↗
              </Link>
            </p>
          </div>
        </section>

        {/* --- 06 Method change ------------------------------------------------ */}
        <section className="band band--tight frame">
          <div className="split" style={{ "--split-a": "0.32fr", "--split-b": "0.68fr" } as React.CSSProperties}>
            <h2 className="display-4">What changed in how we measure</h2>
            <p className="micro" style={{ marginBlockStart: "var(--space-4)", color: "var(--fg-subtle)" }}>
              {report.methodVersion}
              {report.comparison.spansMethodChange ? " · changed inside the window" : " · no change inside the window"}
            </p>

            <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
              <div className="prose" style={{ maxWidth: "44rem" }}>
                {report.methodNote.map((note) => (
                  <p key={note.slice(0, 48)}>{note}</p>
                ))}
              </div>

              {report.comparison.spansMethodChange && (
                <Callout label="This comparison is not like-for-like" tone="warn">
                  The window opens under {report.comparison.methodVersion} and closes under{" "}
                  {report.methodVersion}. Any movement reported in section 03 mixes a change in how
                  we measure with a change in what we measured, and this edition does not try to
                  separate the two. If you need a clean comparison, use an edition whose window sits
                  entirely inside one version.
                </Callout>
              )}
            </div>
          </div>
        </section>

        {/* --- 07 Limitations --------------------------------------------------- */}
        <section className="band" data-surface="dark">
          <SectionHead
            title={<>What this edition does <em>not</em> establish</>}
            deck="This is the section that holds up the rest. Everything above is only worth quoting if this list is complete, specific to this cycle, and given the same space as the findings."
            note={`${report.limitations.length} statements · ${report.basis} cycle · version ${report.methodVersion}`}
          />

          <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {report.limitations.map((limitation, position) => (
              <li
                key={limitation.slice(0, 48)}
                className="split"
                style={{
                  "--split-a": "4rem",
                  "--split-b": "1fr",
                  gap: "var(--space-5)",
                  paddingBlock: "var(--space-5)",
                  borderBlockStart: "1px solid var(--hairline)",
                } as React.CSSProperties}
              >
                <span className="mono" style={{ color: "var(--fg-subtle)" }}>
                  {String(position + 1).padStart(2, "0")}
                </span>
                <p className="body" style={{ maxWidth: "52rem" }}>
                  {limitation}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* --- Adjacent editions ------------------------------------------------ */}
        <section className="band frame">
          <h2 className="display-4">Adjacent editions</h2>
          <div
            className="cards"
            style={{ "--cols": "3", marginBlockStart: "var(--space-5)" } as React.CSSProperties}
          >
            {newer && (
              <div style={{ display: "grid" }}>
                <HoverLift>
                  <Link
                    className="card"
                    href={`/reports/${newer.period}`}
                    style={{ blockSize: "100%" }}
                  >
                    <span className="card__title">{newer.finding.headline}</span>
                    <span className="card__body">{newer.dates}</span>
                    <span className="card__foot">
                      {newer.methodVersion} · {newer.isCurrent ? "measured" : "rebuilt"}
                    </span>
                  </Link>
                </HoverLift>
              </div>
            )}
            {older && (
              <div style={{ display: "grid" }}>
                <HoverLift>
                  <Link
                    className="card"
                    href={`/reports/${older.period}`}
                    style={{ blockSize: "100%" }}
                  >
                    <span className="card__title">{older.finding.headline}</span>
                    <span className="card__body">{older.dates}</span>
                    <span className="card__foot">
                      {older.methodVersion} · rebuilt
                    </span>
                  </Link>
                </HoverLift>
              </div>
            )}
            <div style={{ display: "grid" }}>
              <HoverLift>
                <Link className="card" href="/reports" style={{ blockSize: "100%" }}>
                  <span className="card__title">Every edition, as published</span>
                  <span className="card__body">
                    How often we publish, and what starts a new edition.
                  </span>
                  <span className="card__foot">Editions are never revised</span>
                </Link>
              </HoverLift>
            </div>
          </div>
        </section>
      </article>

      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p className="body" style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--step--1)", maxWidth: "52rem" }}>
          {report.isCurrent
            ? `This edition reports the live run. The cycle it is measured against, ${report.comparison.label}, is rebuilt from this run's history rather than captured on its own.`
            : `This edition is rebuilt from the current run's history. Nothing here was captured in the week of ${report.dates}. It is published to show the shape of a recurring edition, and must not be quoted as a historical measurement.`}{" "}
          Current version {meta.version}, run {meta.runId}.
        </p>
      </section>
    </PageShell>
  );
}

/** Keeps a standings row and its tie note together without introducing a wrapper element. */
function StandingRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
