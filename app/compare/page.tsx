import type { Metadata } from "next";
import Link from "next/link";
import {
  Breadcrumb,
  ChartFrame,
  MetricCell,
  PageShell,
  ProvenanceStamp,
  SectionHead,
  SubstitutionMatrix,
} from "@/components";
import { TextReveal } from "@/components/motion/TextReveal";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { count, pct, pts, signedPts } from "@/lib/format";
import { getBenchmark, getHeadToHead, overlaps, pairSlug } from "@/lib/metrics";

export const metadata: Metadata = {
  title: "Head to head—every pair of brands",
  description:
    "Every pair of brands in the CHOSEN running-shoe index: how often AI picks each one, the gap between them, whether that gap is big enough to call, and how often a third brand took the decision instead. Example data.",
  alternates: { canonical: "/compare" },
};

export default function ComparePairsPage() {
  const benchmark = getBenchmark();
  const { meta, brands } = benchmark;

  // Every unordered pair, canonicalised the same way the route is, so this index and the pages it
  // links to can never disagree about which URL owns a comparison.
  const pairs = brands
    .flatMap((a, index) =>
      brands.slice(index + 1).map((b) => {
        const h2h = getHeadToHead(a.brand.slug, b.brand.slug)!;
        return {
          slug: pairSlug(a.brand.slug, b.brand.slug),
          a,
          b,
          h2h,
          gap: a.choice.share - b.choice.share,
          separable: !overlaps(a.choice.interval, b.choice.interval),
        };
      }),
    )
    .sort((x, y) => y.h2h.contestedCount - x.h2h.contestedCount);

  const unsettled = pairs.filter((entry) => !entry.separable);
  const widest = pairs.reduce((worst, entry) =>
    Math.abs(entry.gap) > Math.abs(worst.gap) ? entry : worst,
  );
  const busiest = pairs[0]!;

  return (
    <PageShell inSection="index" context="HEAD TO HEAD">
      {/* --- Headline -------------------------------------------------------- */}
      <section className="band band--tight frame">
        <Breadcrumb
          trail={[
            { label: "Index", href: "/index" },
            { label: "Head to head" },
          ]}
        />

        <div
          className="split"
          style={{ "--split-a": "1.1fr", "--split-b": "0.9fr", marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <div>
            <TextReveal
              className="display-1"
              lines={[{ text: "Every pair," }, { text: "measured", em: true }]}
              delay={0.1}
            />
            <p className="lead measure" style={{ marginBlockStart: "var(--space-5)" }}>
              {pairs.length} comparisons across {brands.length} brands. Each one counts only the
              decisions where both brands made the shortlist. {unsettled.length} of them are too
              close to call.
            </p>
          </div>

          <div className="stack" style={{ "--stack-gap": "var(--space-3)" } as React.CSSProperties}>
            <span className="metric__label">Pairs too close to call</span>
            <span className="figure" style={{ fontSize: "var(--step-6)" }}>
              {unsettled.length}
            </span>
            <span className="mono" style={{ color: "var(--fg-subtle)" }}>
              of {pairs.length} · their margins of error overlap
            </span>
            <ProvenanceStamp />
          </div>
        </div>
      </section>

      {/* --- Metric strip ---------------------------------------------------- */}
      <section className="frame">
        <div className="metrics">
          <MetricCell
            label="Comparisons published"
            value={String(pairs.length)}
            note="Every pair, one page each"
            interval={`${brands.length} brands in the index`}
          />
          <MetricCell
            label="Too close to call"
            value={String(unsettled.length)}
            note="We do not say which one is ahead"
            interval="their margins of error overlap"
          />
          <MetricCell
            label="Widest gap"
            value={`${pts(Math.abs(widest.gap))} points`}
            note={`${widest.a.brand.name} and ${widest.b.brand.name}`}
            interval={widest.separable ? "far enough apart to call" : "still too close to call"}
          />
          <MetricCell
            label="Pair that met most"
            value={count(busiest.h2h.contestedCount)}
            note={`${busiest.a.brand.name} and ${busiest.b.brand.name} on the same shortlist`}
            interval={`of ${count(meta.validDecisionCount)} decisions counted`}
          />
        </div>
      </section>

      {/* --- The pair table -------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={
            <>
              Ordered by <em>how often they met</em>
            </>
          }
          deck="A pair only tells you something when the shopper had both in front of them. That is what the “times they met” column counts. The gap is the overall difference, measured across every shopping scenario, not only the shared ones."
          note={`Sample size ${count(meta.effectiveN)} · margin of error from the spread across shopping scenarios · version ${meta.version}`}
        />

        <ChartFrame
          title="Every pair in the index"
          caption={{
            n: meta.effectiveN,
            interval:
              "margin of error on each brand’s pick rate; we only call a pair when the two do not overlap",
            method: meta.version,
            extra: ["the times-they-met column is a straight count of decisions, not an estimate"],
          }}
        >
          <table role="table" className="dt dt--roomy">
            <caption className="visually-hidden">
              Every pair of brands with the gap in pick rate, whether that gap is big enough to
              call, the number of decisions where both were shortlisted, and how often a third
              brand took the decision instead
            </caption>
            <thead>
              <tr>
                <th scope="col">Pair</th>
                <th scope="col">Gap</th>
                <th scope="col">Can we call it?</th>
                <th scope="col">Times they met</th>
                <th scope="col">A third brand took</th>
              </tr>
            </thead>
            <tbody>
              {pairs.map((entry) => {
                const leader = entry.gap >= 0 ? entry.a : entry.b;
                const otherShare = Math.max(0, 1 - entry.h2h.aShare - entry.h2h.bShare);
                return (
                  <Row key={entry.slug}>
                    <tr className={entry.separable ? undefined : "dt__tie"}>
                      <td>
                        <Link className="dt__link" href={`/compare/${entry.slug}`}>
                          <strong>
                            {entry.a.brand.name} vs {entry.b.brand.name}
                          </strong>
                        </Link>
                        <span className="dt__sub">
                          {pct(entry.a.choice.share)} · {pct(entry.b.choice.share)}
                        </span>
                      </td>
                      <td>
                        <span className="dt__share">{signedPts(entry.gap)} points</span>
                        {/* The gap is always reported. Which way round it points is only claimed
                            when the intervals allow it. */}
                        <span className="dt__sub">
                          {entry.separable ? `${leader.brand.name} ahead` : "too close to call"}
                        </span>
                      </td>
                      <td>
                        <span className={entry.separable ? "flag flag--sig" : "flag flag--watch"}>
                          {entry.separable ? "yes" : "no"}
                        </span>
                      </td>
                      <td className="tnum">{count(entry.h2h.contestedCount)}</td>
                      <td>
                        <span className="tnum">{count(entry.h2h.otherWins)}</span>
                        <span className="dt__sub">{pct(otherShare)} of the times they met</span>
                      </td>
                    </tr>
                    {!entry.separable && (
                      <tr className="dt__tienote">
                        <td colSpan={5}>
                          <span>
                            {entry.a.brand.name} and {entry.b.brand.name} are too close to call:
                            their margins of error overlap. We still show the gap, but we do not
                            say which one is ahead.
                          </span>
                        </td>
                      </tr>
                    )}
                  </Row>
                );
              })}
            </tbody>
          </table>
        </ChartFrame>
      </section>

      {/* --- Substitution overview ------------------------------------------- */}
      <section className="band" data-surface="dark">
        <SectionHead
          title={
            <>
              Who gets picked <em>when each one loses</em>
            </>
          }
          deck="Read a row like this: this brand made the shortlist and lost anyway, and the cells show who got picked instead. Every cell opens that pair. The diagonal is hatched because a brand cannot lose to itself."
          note="Only decisions where the brand made the shortlist. Losing a decision you were never in is a different problem, and we measure it elsewhere."
        />

        <ChartFrame
          title="Who wins instead, brand by brand"
          caption={{
            n: meta.validDecisionCount,
            interval:
              "no margin of error: these are shares of the decisions each brand lost, with the counts in the last column",
            method: meta.version,
            extra: ["every cell opens that pair"],
          }}
        >
          <SubstitutionMatrix
            rows={brands.map((record) => record.substitution)}
            brands={brands.map((record) => record.brand)}
          />
        </ChartFrame>
      </section>

      {/* --- Provenance ------------------------------------------------------ */}
      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p className="body" style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--step--1)" }}>
          {PRODUCT_NAMING_NOTE} These comparisons show what the public head-to-head page will look
          like. They are example data and do not say how these brands actually do.
        </p>
      </section>
    </PageShell>
  );
}

/** Fragment helper so a row and its tie-note stay a single list item. */
function Row({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
