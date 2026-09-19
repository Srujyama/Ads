import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Breadcrumb,
  Callout,
  ChartFrame,
  DeltaFlag,
  FunnelRail,
  IntervalSeries,
  MetricCell,
  PageShell,
  PlatformSplit,
  ProvenanceStamp,
  ReasonProfile,
  SectionHead,
  ShareBar,
} from "@/components";
import { RecordCard } from "@/components/ledger/RecordCard";
import { Magnetic } from "@/components/motion/Magnetic";
import { TextReveal } from "@/components/motion/TextReveal";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { count, intervalNote, pct } from "@/lib/format";
import {
  buildFunnel,
  getBenchmark,
  getBrandRecord,
  getExperiments,
  getLedger,
  pairSlug,
} from "@/lib/metrics";

export function generateStaticParams() {
  return getBenchmark().brands.map((record) => ({ slug: record.brand.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const record = getBrandRecord(slug);
  if (!record) return { title: "Brand not found" };

  return {
    title: `${record.brand.name}—how often AI picks it`,
    description: `AI assistants pick ${record.brand.name} in ${pct(record.choice.share)} of running-shoe decisions—rank ${record.rank} of ${getBenchmark().brands.length}. Example data, made up to show how this works.`,
  };
}

export default async function BrandPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = getBrandRecord(slug);
  if (!record) notFound();

  const benchmark = getBenchmark();
  const { meta, brands } = benchmark;

  const strongest = [...record.clusterShares].sort((a, b) => b.share - a.share);
  const weakest = [...strongest].reverse();
  const topRival = record.substitution.cells[0];
  const rivalBrand = topRival ? brands.find((item) => item.brand.id === topRival.winnerId) : undefined;

  // A loss is as informative as a win, so the sampled records deliberately include one.
  const wins = getLedger({ brand: record.brand.id, outcome: "decision" }, 400).filter(
    (evaluation) => evaluation.chosenBrandId === record.brand.id,
  );
  const losses = getLedger({ brand: record.brand.id, outcome: "decision" }, 400).filter(
    (evaluation) => evaluation.chosenBrandId !== record.brand.id,
  );
  const samples = [wins[0], losses[0]].filter(Boolean).slice(0, 2);

  const evidenceExperiment = getExperiments().find(
    (experiment) => experiment.id === "evidence-equalised",
  )!;
  const evidenceEffect = evidenceExperiment.effects.find(
    (effect) => effect.brand.id === record.brand.id,
  );

  return (
    <PageShell inSection="index" context="BRAND PAGE">
      {/* --- Headline -------------------------------------------------------- */}
      <section className="band band--tight frame">
        <Breadcrumb
          trail={[
            { label: "Index", href: "/index" },
            { label: meta.category, href: "/index" },
            { label: record.brand.name },
          ]}
        />

        <div
          className="split"
          style={{ "--split-a": "1.1fr", "--split-b": "0.9fr", marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <div>
            <div style={{ viewTransitionName: `brand-${record.brand.slug}` } as React.CSSProperties}>
              <TextReveal className="display-1" lines={[{ text: record.brand.name }]} delay={0.1} />
            </div>
            <p className="lead measure" style={{ marginBlockStart: "var(--space-5)" }}>
              {record.brand.position}
            </p>
          </div>

          <div className="stack" style={{ "--stack-gap": "var(--space-3)" } as React.CSSProperties}>
            <span className="metric__label">Pick rate</span>
            <span className="figure" style={{ fontSize: "var(--step-6)" }}>
              {pct(record.choice.share)}
            </span>
            <DeltaFlag
              value={record.delta}
              significant={record.significant}
              halfWidth={record.choice.interval.halfWidth}
            />
            <span className="mono" style={{ color: "var(--fg-subtle)" }}>
              ±{(record.choice.interval.halfWidth * 100).toFixed(1)} points ·{" "}
              {count(record.choice.count)} decisions won
            </span>
            <ProvenanceStamp />
          </div>
        </div>
      </section>

      {/* --- Metric strip ---------------------------------------------------- */}
      <section className="frame">
        <div className="metrics">
          <MetricCell
            label="Shortlisted"
            value={pct(record.consideration.share, 0)}
            note="Makes the shortlist"
            interval={`shortlisted in ${count(record.consideration.count)} decisions`}
          />
          <MetricCell
            label="Wins when shortlisted"
            value={pct(record.conversion, 0)}
            note="Wins once it is on the shortlist"
            interval="picked ÷ shortlisted"
          />
          <MetricCell
            label="Consistency"
            value={pct(record.stability, 0)}
            note="Gives the same answer again"
            interval={`${meta.repeatCount} runs × ${meta.variantCount} wordings`}
          />
          <MetricCell
            label="Valid picks"
            value={pct(record.constraintAccuracy, 1)}
            note="Met what the shopper asked for"
            interval="bad picks never count as wins"
          />
        </div>
      </section>

      {/* --- Funnel + history ------------------------------------------------ */}
      <section className="band frame">
        <SectionHead
          title={<>Named, shortlisted, picked</>}
          deck={`${record.brand.name} gets named in ${pct(record.mention.share)} of answers and picked in ${pct(record.choice.share)} of decisions. The gap between those two numbers is what a visibility tool cannot see.`}
          note={`Sample size ${count(record.effectiveN)} · ${intervalNote(record.choice.interval.halfWidth)} on the pick rate`}
        />

        <div className="grid" style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}>
          <ChartFrame
            title={`${record.brand.name}: named, shortlisted, picked`}
            caption={{
              n: record.ownEffectiveN,
              interval: `${intervalNote(record.choice.interval.halfWidth)} on the picked stage; the other two are straight counts over the same tests`,
              method: meta.version,
            }}
          >
            <FunnelRail stages={buildFunnel(record)} brandName={record.brand.name} />
          </ChartFrame>

          <ChartFrame
            title="Twelve weeks of pick rate"
            caption={{
              n: record.effectiveN,
              interval: "margin of error shown as the band",
              method: meta.version,
              extra: ["we mark every change to the method; we never quietly rewrite the line"],
            }}
          >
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
          </ChartFrame>
        </div>
      </section>

      {/* --- Platforms ------------------------------------------------------- */}
      <section className="band" data-surface="dark">
        <SectionHead
          title={<>Not one ranking. <em>Five.</em></>}
          deck={`${record.brand.name} does not do the same everywhere. The tick on each bar is its pick rate across all five assistants, so you can see where it does better or worse than usual without reading a number.`}
          note="We name the AI assistant, not the model version behind it."
        />
        <PlatformSplit splits={record.platformSplit} baseline={record.choice.share} />
      </section>

      {/* --- Situations ------------------------------------------------------ */}
      <section className="band frame">
        <SectionHead
          title={<>Where {record.brand.name} wins, and where it does not</>}
          deck="The headline number is an average across twelve shopping scenarios. Underneath it, brands win in very different places."
        />

        <div className="grid" style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}>
          <ChartFrame
            title="Its best shopping scenarios"
            aside={<span className="flag flag--mark">wins</span>}
            caption={{
              interval: "margin of error drawn on each bar",
              method: meta.version,
              extra: ["each scenario uses only part of the data, so these margins are wider than the headline one"],
            }}
          >
            <ShareBar
              labelWidth="11rem"
              rows={strongest.slice(0, 5).map((entry) => ({
                key: entry.cluster.id,
                label: entry.cluster.name,
                href: `/intents/${entry.cluster.slug}`,
                value: entry.share,
                interval: entry.interval,
                mark: true,
                note: `rank ${entry.rank} · ${count(entry.count)} decisions`,
              }))}
            />
          </ChartFrame>

          <ChartFrame
            title="Its worst shopping scenarios"
            aside={<span className="flag">loses</span>}
            caption={{
              interval: "margin of error drawn on each bar",
              method: meta.version,
              extra: ["scaled to the chart above, so the two compare directly"],
            }}
          >
            <ShareBar
              labelWidth="11rem"
              max={strongest[0]?.share}
              rows={weakest.slice(0, 5).map((entry) => ({
                key: entry.cluster.id,
                label: entry.cluster.name,
                href: `/intents/${entry.cluster.slug}`,
                value: entry.share,
                interval: entry.interval,
                note: `rank ${entry.rank} · ${count(entry.count)} decisions`,
              }))}
            />
          </ChartFrame>
        </div>
      </section>

      {/* --- Why ------------------------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>The reasons, and whose job they are</>}
          deck="We read the reasons from what actually carried each decision, not from asking the assistant to explain itself. Each one is tagged with the team that can do something about it."
          note="If every finding came back as “publish more content”, this would be an SEO tool."
        />

        <div className="grid" style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}>
          <ChartFrame
            title={`Why ${record.brand.name} wins, and why it loses`}
            caption={{
              n: record.ownEffectiveN,
              interval: "no margin of error: this is a breakdown of the reasons given, not an estimated rate",
              method: meta.version,
            }}
          >
            <ReasonProfile wins={record.winReasons} losses={record.lossReasons} />
          </ChartFrame>

          <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
            <ChartFrame
              title={`When ${record.brand.name} loses, who wins instead`}
              caption={{
                n: record.substitution.lostCount,
                interval: "no margin of error: this is a breakdown of the decisions this brand lost, not an estimated rate",
                method: meta.version,
                extra: ["only decisions where this brand made the shortlist"],
              }}
            >
              <ShareBar
                labelWidth="8rem"
                rows={record.substitution.cells.slice(0, 5).map((cell) => {
                  const rival = brands.find((item) => item.brand.id === cell.winnerId)!;
                  return {
                    key: cell.winnerId,
                    label: rival.brand.name,
                    href: `/compare/${pairSlug(record.brand.slug, rival.brand.slug)}`,
                    value: cell.share,
                    mark: cell.winnerId === topRival?.winnerId,
                    note: `${count(cell.count)} decisions`,
                  };
                })}
              />
            </ChartFrame>

            {evidenceEffect && (
              <Callout label="A test we ran" tone="limit">
                We asked the same questions again, with every product documented equally well. That
                moves {record.brand.name} by{" "}
                <strong>
                  {evidenceEffect.delta > 0 ? "+" : "−"}
                  {(Math.abs(evidenceEffect.delta) * 100).toFixed(1)} points
                </strong>{" "}
                ({pct(evidenceEffect.base)} → {pct(evidenceEffect.treated)}). The change lands
                somewhere between {(evidenceEffect.interval.lo * 100).toFixed(1)} and{" "}
                {(evidenceEffect.interval.hi * 100).toFixed(1)} points.{" "}
                {evidenceEffect.significant
                  ? "That is big enough to call."
                  : "That is too close to call."}{" "}
                <Link className="link" href="/dashboard/lab">
                  See every test we ran ↗
                </Link>
              </Callout>
            )}
          </div>
        </div>
      </section>

      {/* --- Records --------------------------------------------------------- */}
      {samples.length > 0 && (
        <section className="band frame">
          <SectionHead
            title={<>A decision {record.brand.name} won, and one it lost</>}
            deck="Every number above comes from records like these. We publish the losses too, because a page of wins is not evidence."
          />
          <div className="stack" style={{ "--stack-gap": "var(--space-6)" } as React.CSSProperties}>
            {samples.map((evaluation) => (
              <RecordCard evaluation={evaluation!} key={evaluation!.id} compact />
            ))}
          </div>
          <div style={{ marginBlockStart: "var(--space-6)" }}>
            <Link className="link" href={`/decisions?brand=${record.brand.id}`}>
              Every decision involving {record.brand.name} →
            </Link>
          </div>
        </section>
      )}

      {/* --- Claim ----------------------------------------------------------- */}
      <section className="band" data-surface="dark">
        <div className="split" style={{ "--split-a": "1fr", "--split-b": "0.75fr" } as React.CSSProperties}>
          <h2 className="display-2">
            What would change
            <br />
            <em>the decision?</em>
          </h2>
          <div className="stack">
            <p className="lead">
              {rivalBrand
                ? `${rivalBrand.brand.name} wins ${pct(topRival!.share, 0)} of the decisions ${record.brand.name} loses from the shortlist. The private version shows which shopping scenarios, on which AI assistants, and what changed them.`
                : `The private version shows which shopping scenarios ${record.brand.name} loses, on which AI assistants, and what changed them.`}
            </p>
            <Magnetic>
              <a
                className="button button--ghost"
                href={`mailto:research@chosen.ai?subject=Claim%20${encodeURIComponent(record.brand.name)}`}
              >
                Claim {record.brand.name} <span aria-hidden="true">↗</span>
              </a>
            </Magnetic>
            {rivalBrand && (
              <Link className="link" href={`/compare/${pairSlug(record.brand.slug, rivalBrand.brand.slug)}`}>
                {record.brand.name} vs {rivalBrand.brand.name}, head to head →
              </Link>
            )}
          </div>
        </div>
      </section>

      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p
          className="body"
          style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--step--1)" }}
        >
          {PRODUCT_NAMING_NOTE} This page shows what a real brand page would look like. It does not
          report how {record.brand.name} actually performs.
        </p>
      </section>
    </PageShell>
  );
}
