import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Breadcrumb,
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
import { Band, Grid, Split, Stack } from "@/components/layout";
import { TextReveal } from "@/components/motion/TextReveal";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { count, intervalNote, pct } from "@/lib/format";
import {
  buildFunnel,
  getBenchmark,
  getBrandRecord,
  getExperiments,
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

/**
 * A brand page answers one question: **how does this brand do, and why?**
 *
 * Which is narrower than it was. It ran 7.8 screens because it also explained what a decision
 * record is (`/decisions` owns that, and two full records cost 2.3 screens), pitched the private
 * product under a display heading (`/partners`), and spent its decks re-explaining the measurement
 * (`/methodology`). What is left is this brand's pick rate with its interval, where it wins and
 * loses, which assistants favour it, and who takes the decisions it loses.
 *
 * Nothing true about the measurement was cut to get there: every interval, sample size, "too small
 * to call", bad-pick rule and example-data mark is still on the page.
 */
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

  const evidenceExperiment = getExperiments().find(
    (experiment) => experiment.id === "evidence-equalised",
  )!;
  const evidenceEffect = evidenceExperiment.effects.find(
    (effect) => effect.brand.id === record.brand.id,
  );

  return (
    <PageShell inSection="index">
      {/* --- Headline -------------------------------------------------------- */}
      <Band pad="tight" gap={6}>
        <Breadcrumb
          trail={[
            { label: "Index", href: "/index" },
            { label: meta.category, href: "/index" },
            { label: record.brand.name },
          ]}
        />

        <Split ratio="evidence">
          <Stack gap={5}>
            <div style={{ viewTransitionName: `brand-${record.brand.slug}` } as React.CSSProperties}>
              <TextReveal className="display-1" lines={[{ text: record.brand.name }]} delay={0.1} />
            </div>
            <p className="lead measure">{record.brand.position}</p>
          </Stack>

          <Stack gap={3}>
            <span className="metric__label">Pick rate</span>
            <span className="figure figure--display">
              {pct(record.choice.share)}
            </span>
            <DeltaFlag
              value={record.delta}
              significant={record.significant}
              halfWidth={record.choice.interval.halfWidth}
            />
            <span className="mono mono--quiet">
              ±{(record.choice.interval.halfWidth * 100).toFixed(1)} points ·{" "}
              {count(record.choice.count)} decisions won
            </span>
            <ProvenanceStamp />
          </Stack>
        </Split>
      </Band>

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
      <Band>
        <SectionHead
          title={<>Named, shortlisted, picked</>}
          deck={`Named in ${pct(record.mention.share)} of answers, picked in ${pct(record.choice.share)} of decisions.`}
          note={`Sample size ${count(record.effectiveN)} · ${intervalNote(record.choice.interval.halfWidth)} on the pick rate`}
        />

        <Grid cols={2} gap={7}>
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
        </Grid>
      </Band>

      {/* --- Platforms ------------------------------------------------------- */}
      <Band width="bleed" surface="dark">
        <SectionHead
          title={<>Not one ranking. <em>Five.</em></>}
          deck={`The tick on each bar is ${record.brand.name}'s pick rate across all five assistants together. Past the tick is an assistant that favours it.`}
          note="We name the AI assistant, not the model version behind it."
        />
        <PlatformSplit splits={record.platformSplit} baseline={record.choice.share} />
      </Band>

      {/* --- Situations ------------------------------------------------------ */}
      <Band>
        <SectionHead
          title={<>Where {record.brand.name} wins, and where it does not</>}
          deck="The headline is an average across twelve shopping scenarios. Underneath it, brands win in very different places."
        />

        <Grid cols={2} gap={7}>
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
        </Grid>
      </Band>

      {/* --- Why ------------------------------------------------------------- */}
      <Band surface="sunken" width="bleed">
        <SectionHead
          title={<>The reasons, and whose job they are</>}
          deck="Read from what carried each decision, not from asking the assistant to explain itself. Each reason is tagged with the team that can do something about it."
        />

        <Grid cols={2} gap={7}>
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
        </Grid>

        {evidenceEffect && (
          <div className="row row--between row--wrap">
            <p className="body measure">
              Re-run with every product documented equally well, {record.brand.name} moves{" "}
              <strong>
                {evidenceEffect.delta > 0 ? "+" : "−"}
                {(Math.abs(evidenceEffect.delta) * 100).toFixed(1)} points
              </strong>{" "}
              ({pct(evidenceEffect.base)} → {pct(evidenceEffect.treated)}), somewhere between{" "}
              {(evidenceEffect.interval.lo * 100).toFixed(1)} and{" "}
              {(evidenceEffect.interval.hi * 100).toFixed(1)}.{" "}
              {evidenceEffect.significant
                ? "Big enough to call."
                : "Too close to call."}
            </p>
            <Link className="link" href="/dashboard/lab">
              Every test we ran ↗
            </Link>
          </div>
        )}
      </Band>

      {/* --- Where to go next -------------------------------------------------

        Two sections used to sit here: two full decision records, and a claim pitch with a display
        heading. `/decisions` owns what a record is and `/partners` owns the pitch, and both are one
        click away — so they are one line each, and the page gets 2.7 screens back.
      */}
      <Band pad="tight" gap={4}>
        <div className="row row--between row--wrap">
          <p className="body measure">
            Every number here opens into the decisions behind it — the ones{" "}
            {record.brand.name} lost as well as the ones it won.
          </p>
          <div className="row row--wrap" style={{ "--row-gap": "var(--space-5)" } as React.CSSProperties}>
            <Link className="link" href={`/decisions?brand=${record.brand.id}`}>
              Every decision involving {record.brand.name} →
            </Link>
            {rivalBrand && (
              <Link className="link" href={`/compare/${pairSlug(record.brand.slug, rivalBrand.brand.slug)}`}>
                vs {rivalBrand.brand.name}, head to head →
              </Link>
            )}
            <Link className="link" href="/partners">
              Claim {record.brand.name} →
            </Link>
          </div>
        </div>
      </Band>

      <Band pad="tight" gap={4}>
        <ProvenanceStamp variant="block" />
        <p className="body body--note">
          {PRODUCT_NAMING_NOTE} This page shows what a real brand page would look like. It does not
          report how {record.brand.name} actually performs.
        </p>
      </Band>
    </PageShell>
  );
}
