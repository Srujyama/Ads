import type { Metadata } from "next";
import Link from "next/link";
import {
  Breadcrumb,
  Callout,
  ChartFrame,
  MetricCell,
  PageShell,
  ProvenanceStamp,
  SectionHead,
} from "@/components";
import { HoverLift } from "@/components/motion/HoverLift";
import { count, pct, pts } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";
import { getReports, reportCadence } from "@/lib/reports";

export const metadata: Metadata = {
  title: "Reports—what moved, cycle by cycle",
  description:
    "Every cycle of the CHOSEN Running Index, written up: the standings with their margins of error, what moved, what we are not calling movement, and how the measurement itself behaved.",
};

export default function ReportsArchive() {
  const { meta } = getBenchmark();
  const reports = getReports();
  const cadence = reportCadence();
  const current = reports[0]!;
  const prior = reports.slice(1);

  // Archive-level ranges, derived rather than stated, so the caption on the index cannot drift
  // from the editions it indexes.
  const sampleLo = Math.min(...reports.map((report) => report.effectiveN));
  const sampleHi = Math.max(...reports.map((report) => report.effectiveN));
  const floorLo = Math.min(...reports.map((report) => report.detectionFloor.lo));
  const floorHi = Math.max(...reports.map((report) => report.detectionFloor.hi));
  const leader = current.standings[0]!;

  return (
    <PageShell context="REPORTS">
      {/* --- Masthead --------------------------------------------------------- */}
      <section className="band band--tight frame">
        <Breadcrumb trail={[{ label: "Index", href: "/index" }, { label: "Reports" }]} />

        <div style={{ marginBlockStart: "var(--space-6)" }}>
          {/*
            The measure was set on the h1 in `ch` of the display size. TextReveal owns the h1 now,
            so the wrapper carrying that measure is sized like the heading — otherwise 19ch would
            resolve against body copy and the line length would change.
          */}
          <div
            style={{ marginBlock: "var(--space-5)", maxWidth: "19ch", fontSize: "var(--step-5)" }}
          >
            <h1 className="display-2">
              The cycle, written down and
              <br />
              <em>left on the record.</em>
            </h1>
          </div>
          <p className="lead measure">
            Each edition is a write-up rather than a dashboard. It gives the standings with their
            margins of error. It names the movement we will call and the movement we will not. It
            reports how often the measurement itself failed, and it ends with what the edition does
            not prove. We never revise an edition after publishing it.
          </p>
        </div>
      </section>

      {/* --- Current edition -------------------------------------------------- */}
      <section className="band" data-surface="dark">
        <Link
          href={`/reports/${current.period}`}
          className="split"
          style={{ "--split-a": "1fr", "--split-b": "0.72fr", marginBlockStart: "var(--space-5)" } as React.CSSProperties}
        >
          <div>
            <h2 className="display-3" style={{ marginBlockEnd: "var(--space-5)" }}>
              {current.finding.headline}
            </h2>
            <p className="lead measure">{current.finding.standfirst}</p>
          </div>

          <div className="stack" style={{ "--stack-gap": "var(--space-4)", alignSelf: "end" } as React.CSSProperties}>
            <span className="mono">
              Version {current.methodVersion} · run {meta.runId} · sample size{" "}
              {count(current.effectiveN)}
            </span>
            <span className="flag flag--sig">measured cycle</span>
            <span className="link">Read the edition →</span>
          </div>
        </Link>

        {/* The row of cells settles as one block: `.metric + .metric` draws the dividers between
            them, so a wrapper per cell would take those rules away. */}
        <div className="metrics" style={{ marginBlockStart: "var(--space-7)" }}>
          <MetricCell
            label="Leads the index"
            value={`${leader.brand.name} ${pct(leader.share)}`}
            note={leader.separableFromNext ? "Clear of rank 02" : "Too close to call against rank 02"}
            interval={`±${pts(leader.interval.halfWidth)} points`}
          />
          <MetricCell
            label="Movement we will call"
            value={String(current.called.length)}
            note={`of ${current.standings.length} brands, over ${cadence.comparisonWeeks} weeks`}
            interval={`smallest change we can spot: ±${pts(current.detectionFloor.lo, 2)}–${pts(current.detectionFloor.hi, 2)} points`}
          />
          <MetricCell
            label="Too close to call"
            value={String(current.ties.length)}
            note={`pairs side by side, out of ${current.standings.length - 1}`}
            interval="published as ties, not ranked"
          />
          <MetricCell
            label="No answer"
            value={pct(current.instrument[0]!.value)}
            note="The assistant would not pick one"
            interval={
              current.instrument[0]!.interval
                ? `±${pts(current.instrument[0]!.interval!.halfWidth)} points`
                : undefined
            }
          />
        </div>
      </section>

      {/* --- Cadence ---------------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>What triggers a new edition</>}
          deck={`One edition every ${cadence.days} days, each measured against the cycle ${cadence.comparisonWeeks} weeks before it. The rule is fixed in advance so that nothing about when we publish depends on what we found.`}
          note={`${cadence.editions} editions from a ${cadence.seriesWeeks}-week run · versions ${cadence.methodVersions.join(" → ")}`}
        />

        <div className="split" style={{ "--split-a": "0.9fr", "--split-b": "1.1fr" } as React.CSSProperties}>
          <dl className="prereg">
            <dt>How often</dt>
            <dd>
              Every {cadence.days} days, when a cycle finishes. The same{" "}
              {meta.scenarioCount} questions on the same {meta.platformCount} AI
              assistants, every time.
            </dd>
            <dt>What starts one</dt>
            <dd>
              A finished cycle. Not a news story, not a customer request, and not an interesting
              result showing up. A cycle that fails to capture is published as a failed cycle.
            </dd>
            <dt>What we compare against</dt>
            <dd>
              The cycle {cadence.comparisonWeeks} weeks earlier, on the same shopping situations. The
              same questions at both ends, so most of the run-to-run noise cancels out.
            </dd>
            <dt>First edition</dt>
            <dd>
              Week {cadence.firstPublishableWeek} of a run. The opening{" "}
              {cadence.comparisonWeeks} weeks have nothing to compare against, so they carry
              standings but no published change.
            </dd>
            <dt>Corrections</dt>
            <dd>
              None. A real change to how we measure starts a new run rather than restating old
              numbers, which is why every edition carries its version in the header.
            </dd>
          </dl>

          {/* The stack spaces its children with `gap`, so each one is wrapped on its own rather
              than grouped — grouping them would collapse the spacing between them. */}
          <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
            <p className="body">
              A benchmark that publishes when it has something to say is a magazine. One that
              publishes on a fixed cycle whether or not anything moved is an instrument.{" "}
              {reports.filter((report) => report.called.length === 0).length} of these{" "}
              {cadence.editions} editions report no movement we would call at all, and we published
              them anyway.
            </p>
            <p className="body">
              Each edition names the smallest change it could have spotted, brand by brand. Across
              the archive that runs from ±{pts(floorLo, 2)} to ±{pts(floorHi, 2)} points, because
              earlier cycles had smaller samples and wider margins of error. A change below a
              brand&apos;s own limit is never reported as movement, however big the percentage looks.
            </p>
            {/* The link was a flex item of the stack, so its rule ran the full column width.
                The wrapper is a column too, so wrapping it does not shorten that rule. */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <Link className="link" href="/methodology">
                Read how we measure ↗
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* --- Archive ---------------------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>Every edition, as published</>}
          deck="Each edition is listed with the version in force, the movement it called, and the ranks it could not tell apart. Nothing here has been restated."
        />

        <ChartFrame
          title="Editions of the Running Index"
          caption={{
            n: current.effectiveN,
            interval: `95% margins of error · smallest change each edition could spot: ±${pts(floorLo, 2)} to ±${pts(floorHi, 2)} points`,
            method: cadence.methodVersions.join(" and "),
            extra: [
              `sample size ${count(sampleLo)}–${count(sampleHi)} across editions`,
              "one cycle really measured; the earlier editions are rebuilt from its history",
            ],
          }}
        >
          <table role="table" className="dt">
            <caption className="visually-hidden">
              Editions with the version in force, the leading brand, the movement called, and the
              ranks too close to call
            </caption>
            <thead>
              <tr>
                <th scope="col">Edition</th>
                <th scope="col">Cycle</th>
                <th scope="col">Version</th>
                <th scope="col">Leads</th>
                <th scope="col">Movement called</th>
                <th scope="col">Too close to call</th>
                <th scope="col">Sample size</th>
                <th scope="col">Where from</th>
              </tr>
            </thead>
            <tbody>
              {reports.map((report) => (
                <tr key={report.period}>
                  <td>
                    <Link className="dt__link" href={`/reports/${report.period}`}>
                      <strong>{report.label}</strong>
                    </Link>
                  </td>
                  <td className="body" style={{ textAlign: "right" }}>
                    {report.dates}
                  </td>
                  <td className="mono">{report.methodVersion}</td>
                  <td className="body" style={{ textAlign: "right" }}>
                    {report.standings[0]!.brand.name} {pct(report.standings[0]!.share, 0)}
                  </td>
                  <td className="tnum">{report.called.length}</td>
                  <td className="tnum">{report.ties.length}</td>
                  <td className="tnum">{count(report.effectiveN)}</td>
                  <td style={{ textAlign: "right" }}>
                    <span className={report.isCurrent ? "flag flag--sig" : "flag flag--watch"}>
                      {report.isCurrent ? "measured" : "rebuilt"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ChartFrame>
      </section>

      {/* --- Prior editions --------------------------------------------------- */}
      <section className="band frame">
        <h2 className="display-4">Prior editions</h2>
        <div
          className="cards"
          style={{ "--cols": "3", marginBlockStart: "var(--space-5)" } as React.CSSProperties}
        >
          {prior.map((report) => (
            <div key={report.period} style={{ display: "grid" }}>
              <HoverLift>
                <Link
                  className="card"
                  href={`/reports/${report.period}`}
                  style={{ blockSize: "100%" }}
                >
                  <span className="card__title">{report.finding.headline}</span>
                  <span className="card__body">{report.finding.standfirst}</span>
                  <span className="card__foot">
                    {report.dates} · {report.methodVersion} · rebuilt
                  </span>
                </Link>
              </HoverLift>
            </div>
          ))}
        </div>
      </section>

      {/* --- The reconstruction disclosure ------------------------------------ */}
      <section className="band band--tight frame">
        <Callout label="What these editions are, and are not" tone="limit">
          <p>
            One cycle here was really measured: {current.label}, the live run. The other{" "}
            {prior.length} editions are <strong>rebuilt</strong>. Every brand carries a{" "}
            {cadence.seriesWeeks}-week history generated backwards from the current run so that it
            lands exactly on the published number, and the earlier weeks of that history are what
            the older editions report.
          </p>
          <p style={{ marginBlockStart: "var(--space-3)" }}>
            So they are not real past runs, and presenting them as real would be a fabrication. They
            are published here because the shape of a recurring edition is the thing being shown:
            its standings, its restraint about movement, its account of how the measurement
            behaved. That shape is real even where the week behind it is not. Every edition repeats
            this on its own page.
          </p>
        </Callout>
      </section>

      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
      </section>
    </PageShell>
  );
}
