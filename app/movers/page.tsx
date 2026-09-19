import type { Metadata } from "next";
import Link from "next/link";
import {
  Breadcrumb,
  Callout,
  ChartFrame,
  DeltaFlag,
  PageShell,
  ProvenanceStamp,
  SectionHead,
  Sparkline,
} from "@/components";
import { TextReveal } from "@/components/motion/TextReveal";
import { count, intervalNote, pct, signedPts } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";

export const metadata: Metadata = {
  title: "Movers—what changed, and what is too close to call",
  description:
    "Week-to-week change in how often AI picks each brand. We report a change only when it is bigger than chance and big enough to matter. Everything else is listed as watched. Example data.",
};

export default function MoversPage() {
  const { meta, movers, brands, clusters } = getBenchmark();

  const called = movers.filter((mover) => mover.significant);
  const watched = movers.filter((mover) => !mover.significant);
  const risers = called.filter((mover) => mover.delta > 0);
  const fallers = called.filter((mover) => mover.delta < 0);

  const floor = Math.min(...movers.map((mover) => mover.detectable));
  const ceiling = Math.max(...movers.map((mover) => mover.detectable));

  return (
    <PageShell inSection="index" context="WEEKLY MOVERS">
      <section className="band band--tight frame">
        <Breadcrumb trail={[{ label: "Index", href: "/index" }, { label: "Movers" }]} />

        <div style={{ marginBlockStart: "var(--space-6)" }}>
          {/*
            The measure was set on the h1 in `ch` of the display size. TextReveal owns the h1 now,
            so the wrapper carrying that measure is sized like the heading — otherwise 18ch would
            resolve against body copy and the line length would change.
          */}
          <div
            style={{ marginBlock: "var(--space-5)", maxWidth: "18ch", fontSize: "var(--step-5)" }}
          >
            <TextReveal
              className="display-2"
              lines={[
                { text: "What changed, and what is" },
                { text: "too close to call.", em: true },
              ]}
              delay={0.1}
            />
          </div>
          <p className="lead measure">
            {called.length === 0
              ? "Nothing moved beyond its margin of error this week."
              : `${called.length} of ${movers.length} brands moved more than we can put down to chance.`}{" "}
            The rest are listed as watched. A benchmark that calls every wiggle a change is
            reporting noise.
          </p>
        </div>
      </section>

      {/* --- The detection floor --------------------------------------------- */}
      <section className="band band--tight frame">
        <Callout label="The smallest change we can spot" tone="limit">
          Every week we ask the <strong>same {meta.scenarioCount} questions</strong> again. Nothing
          else changes, so most of the week-to-week wobble cancels out when we subtract one week
          from the other. That puts the smallest change we can spot between{" "}
          <strong>±{(floor * 100).toFixed(2)}</strong> and{" "}
          <strong>±{(ceiling * 100).toFixed(2)} points</strong>, depending on the brand. Smaller
          brands have tighter margins of error, so we can spot a smaller change for them. Anything
          below a brand’s own limit is not reported as a change, however large the percentage
          looks.
        </Callout>
      </section>

      {/* --- Called ----------------------------------------------------------- */}
      <section className="band" data-surface="dark">
        <SectionHead
          title={<>Movement we stand behind</>}
          deck="Each of these is bigger than chance and big enough to matter. The margin of error and the smallest change we can spot sit beside every number."
          note={`Sample size ${count(meta.effectiveN)} · every change carries its margin of error · version ${meta.version}`}
        />

        {called.length === 0 ? (
          <p className="lead measure">
            No brand moved more than the smallest change we can spot this week. That is a result,
            not a gap, and we publish it rather than lowering the bar until something shows up.
          </p>
        ) : (
          <table role="table" className="dt dt--roomy">
            <caption className="visually-hidden">
              Brands whose change we are calling, each with its margin of error
            </caption>
            <thead>
              <tr>
                <th scope="col">Brand</th>
                <th scope="col">Pick rate now</th>
                <th scope="col">Change</th>
                <th scope="col">Smallest we can spot</th>
                <th scope="col">12 weeks</th>
                <th scope="col">Strongest situations</th>
              </tr>
            </thead>
            <tbody>
              {[...risers, ...fallers].map((mover) => {
                const record = brands.find((item) => item.brand.id === mover.brand.id)!;
                return (
                  <tr key={mover.brand.id}>
                    <td>
                      <Link className="dt__link" href={`/brands/${mover.brand.slug}`}>
                        <strong>{mover.brand.name}</strong>
                      </Link>
                    </td>
                    <td>
                      <span className="dt__share">
                        {pct(mover.share)}
                      </span>
                      <span className="dt__sub">
                        {intervalNote(mover.interval.halfWidth)}
                      </span>
                    </td>
                    <td>
                      <DeltaFlag
                        value={mover.delta}
                        significant
                        halfWidth={mover.interval.halfWidth}
                      />
                    </td>
                    <td className="mono">±{(mover.detectable * 100).toFixed(2)}</td>
                    <td>
                      <Sparkline
                        points={record.history.map((point) => point.value)}
                        label={`${mover.brand.name} pick rate`}
                      />
                    </td>
                    <td className="body" style={{ textAlign: "right" }}>
                      {mover.drivers.map((driver) => driver.cluster.name).join(", ")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {called.length > 0 && (
          <div style={{ marginBlockStart: "var(--space-6)", maxWidth: "48rem" }}>
            <p className="body">
              <strong>These are changes, not reasons.</strong> A move in pick rate could come from
              a new product, a price change, new documentation, drift on one assistant, or a change
              in what shoppers in these situations are asking for. This measurement cannot tell
              those apart. The Choice Lab can.
            </p>
          </div>
        )}
      </section>

      {/* --- Watched ---------------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>Changes we cannot tell apart from noise</>}
          deck="These brands moved. We are not calling it a change, because the move is smaller than what we can reliably spot."
          note="Publishing this list is the point. A benchmark that only ever shows you what it found never shows you where its limit is."
        />

        <ChartFrame
          title="Each change against the smallest change we can spot for that brand"
          caption={{
            n: meta.effectiveN,
            interval: "margin of error on the change itself; the same questions are asked again every week",
            method: meta.version,
          }}
        >
          <div className="bars" style={{ "--bar-label": "7rem" } as React.CSSProperties}>
            {watched.map((mover) => {
              const ratio = Math.min(1, Math.abs(mover.delta) / mover.detectable);
              return (
                <div key={mover.brand.id}>
                  <div className="bar-row">
                    <div className="bar-row__label">
                      <Link href={`/brands/${mover.brand.slug}`}>{mover.brand.name}</Link>
                    </div>
                    <div className="bar-track">
                      <div
                        className="bar-fill"
                        style={{ "--v": `${ratio * 100}%` } as React.CSSProperties}
                      />
                      <div
                        className="small__base"
                        style={{ insetInlineStart: "100%" } as React.CSSProperties}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="bar-row__value">
                      {signedPts(mover.delta)}
                      <small>can spot ±{(mover.detectable * 100).toFixed(2)}</small>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </ChartFrame>

        <p className="body measure" style={{ marginBlockStart: "var(--space-5)" }}>
          The tick at the right of each bar is the smallest change we can spot for that brand. A
          bar that does not reach it is a change we can see but cannot tell apart from ordinary
          run-to-run wobble.
        </p>
      </section>

      {/* --- Where movement would show up ------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>Situations most likely to move</>}
          deck="Situations where the leader's lead is thin are where a real change shows up first. These are the ones to watch. It is not a prediction."
        />

        <table role="table" className="dt">
          <caption className="visually-hidden">
            Shopping scenarios ranked by how close the top two brands are
          </caption>
          <thead>
            <tr>
              <th scope="col">Shopping scenario</th>
              <th scope="col">Leader</th>
              <th scope="col">Runner-up</th>
              <th scope="col">Lead</th>
              <th scope="col">No answer</th>
            </tr>
          </thead>
          <tbody>
            {clusters
              .map((cluster) => ({
                cluster,
                margin: (cluster.shares[0]?.share ?? 0) - (cluster.shares[1]?.share ?? 0),
              }))
              .sort((a, b) => a.margin - b.margin)
              .slice(0, 6)
              .map(({ cluster, margin }) => (
                <tr key={cluster.cluster.id}>
                  <td>
                    <Link className="dt__link" href={`/intents/${cluster.cluster.slug}`}>
                      <strong>{cluster.cluster.name}</strong>
                    </Link>
                  </td>
                  <td className="body" style={{ textAlign: "right" }}>
                    {cluster.shares[0]!.brand.name} {pct(cluster.shares[0]!.share, 0)}
                  </td>
                  <td className="body" style={{ textAlign: "right" }}>
                    {cluster.shares[1]!.brand.name} {pct(cluster.shares[1]!.share, 0)}
                  </td>
                  <td className="tnum">{(margin * 100).toFixed(1)} pts</td>
                  <td className="tnum">{pct(cluster.noDecisionRate, 0)}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </section>

      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p className="body" style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--step--1)" }}>
          We need two comparable weeks before we publish a trend at all. If the method changes in a
          way that matters, we start a new series instead of rewriting the old one. Current
          version {meta.version}, {intervalNote(movers[0]!.interval.halfWidth)} on the leading
          number.
        </p>
      </section>
    </PageShell>
  );
}
