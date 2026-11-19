import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { room } from "@/app/platforms/_room";
import { Figure } from "@/components/charts/Figure";
import { RankedBars } from "@/components/charts/RankedBars";
import { Breadcrumb } from "@/components/chrome/Breadcrumb";
import { PageShell } from "@/components/chrome/PageShell";
import { Readout } from "@/components/instrument/Readout";
import { getCorpus } from "@/lib/corpus/generate";
import { count, pct } from "@/lib/format";
import { getBenchmark, getClusterRecord } from "@/lib/metrics";
import { noDecisionRate } from "@/lib/metrics/shares";
import { SHEET, RIGHT_CELL } from "@/app/platforms/_sheet";

export function generateStaticParams() {
  return getBenchmark().clusters.map((record) => ({ slug: record.cluster.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const record = getClusterRecord(slug);
  if (!record) return { title: "Shopping scenario not found" };

  const leader = [...record.shares].sort((a, b) => b.share - a.share)[0]!;

  return {
    title: `${record.cluster.name}—who AI picks`,
    description: `${record.cluster.summary} AI picks ${leader.brand.name} in ${pct(leader.share)} of these decisions, and gives no answer in ${pct(record.noDecisionRate)} of them. ${count(record.scenarioCount)} standard questions. Example data.`,
    alternates: { canonical: `/intents/${record.cluster.slug}` },
  };
}

/**
 * One shopping scenario (docs/DESIGN-SYSTEM.md §8, §14).
 *
 * The room is lit from the assistant that answers here most readily rather than from a brand: on a
 * scenario page the interesting platform fact is who is willing to commit, and Fig. 2 is that same
 * fact as bars, so the light is never the only place it appears.
 *
 * Fig. 1 carries a rank change in each bar's note — `#3 → #1` — which is the whole reason this
 * page exists, in four characters instead of the paragraph that used to sit above it.
 */
export default async function IntentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = getClusterRecord(slug);
  if (!record) notFound();

  const { brands } = getBenchmark();
  const benchmarkRank = new Map(brands.map((entry) => [entry.brand.id, entry.rank]));

  const here = [...record.shares].sort((a, b) => b.share - a.share);
  const leader = here[0]!;

  /* Who is willing to answer in this scenario. Counted straight off the corpus over this
     cluster's own scenarios, so the figure and `mostDecisive` cannot drift apart. */
  const corpus = getCorpus();
  const scenarioIds = new Set(record.scenarios.map((scenario) => scenario.id));
  const answering = corpus.platforms
    .map((platform) => {
      const subset = corpus.evaluations.filter(
        (evaluation) =>
          evaluation.platformId === platform.id && scenarioIds.has(evaluation.scenarioId),
      );
      return { platform, rate: 1 - noDecisionRate(subset), n: subset.length };
    })
    .sort((a, b) => b.rate - a.rate);

  return (
    <PageShell
      inSection="index"
      /* §4.5: the decisions made in this scenario, in the colours of the assistants that made
         them — not the whole corpus. */
      residue={{ kind: "cluster", slug: record.cluster.slug }}
    >
      <div
        {...room(record.mostDecisive.id)}
        className={SHEET}
      >

        <Breadcrumb
          trail={[{ label: "Scenarios", href: "/intents" }, { label: record.cluster.name }]}
        />

        <header className="mt-8 grid grid-cols-1 items-end gap-8 lg:grid-cols-[minmax(0,1fr)_21rem]">
          <div>
            <p className="readout text-rd-sm">
              <span className="tabular-nums">{count(record.scenarioCount)} questions</span>
              <span className="ml-3">{record.mostDecisive.name} answers most</span>
            </p>

            <h1 className="mt-3 text-d2 text-fg">{record.cluster.name}</h1>

            <p className="mt-4 max-w-[34rem] text-lg text-fg-secondary">{record.cluster.summary}</p>
          </div>

          {/* Hairline, no fill, 8px (POLISH P5 and P3). It was `bezel rounded-2xl`: a filled,
              gradient-veiled, shadow-cast card at a radius (`--radius-2xl`) the system has since
              DELETED, standing beside type already stripped back to rules and air - two grammars
              on one screen. The reasoning is written out once, at the same panel in
              `app/brands/[slug]/page.tsx`. Every row and every number below is unchanged. */}
          <dl className="rounded-lg border border-rule px-5 py-4">
            <div className="flex items-baseline justify-between gap-3 border-b border-rule-faint pb-3">
              <dt className="readout text-rd-sm">{leader.brand.name}</dt>
              <dd className="num text-n2 text-fg">{pct(leader.share)}</dd>
            </div>
            <Readout
              className="justify-between border-b border-rule-faint py-2.5"
              k="No answer"
              v={pct(record.noDecisionRate)}
            />
            <Readout
              className="justify-between border-b border-rule-faint py-2.5"
              k="Bad picks"
              v={pct(record.invalidRate)}
            />
            <Readout
              className="justify-between pt-2.5"
              k="Decisions"
              v={count(record.evaluationCount)}
            />
          </dl>
        </header>

        <hr className="mt-12 border-0 border-t border-rule" />

        <div className="mt-px grid grid-cols-1 gap-px bg-rule lg:grid-cols-2">
          {/* --- Fig. 1 — who wins here, and what that cost the index rank ----- */}
          <div className="bg-page py-8 lg:pr-8">
            <Figure
              id="here"
              title="Who wins here"
              caption={{
                n: record.effectiveN,
                uncertainty: "95% interval",
                note: "The note on each bar is the index rank, then the rank here.",
              }}
            >
              <RankedBars
                labelWidth="7rem"
                rows={here.map((share, rank) => ({
                  key: share.brand.id,
                  label: share.brand.name,
                  href: `/brands/${share.brand.slug}`,
                  value: share.share,
                  interval: share.interval,
                  mark: rank === 0,
                  note: `#${benchmarkRank.get(share.brand.id)} → #${rank + 1}`,
                }))}
              />
            </Figure>
          </div>

          {/* --- Fig. 2 — who is willing to answer here ----------------------- */}
          <div className={`bg-page py-8 ${RIGHT_CELL}`}>
            <Figure
              id="answering"
              title="Which assistant commits here"
              caption={{
                n: record.evaluationCount,
                uncertainty: "no interval",
              }}
            >
              <RankedBars
                labelWidth="6rem"
                max={1}
                rows={answering.map((entry, rank) => ({
                  key: entry.platform.id,
                  label: entry.platform.name,
                  href: `/platforms/${entry.platform.slug}`,
                  value: entry.rate,
                  mark: rank === 0,
                  note: count(entry.n),
                }))}
              />
            </Figure>
          </div>
        </div>

        <p className="mt-10">
          <Link
            className="interactive readout inline-flex min-h-6 items-center text-rd-sm underline-offset-4 hover:underline"
            href={`/decisions?cluster=${record.cluster.id}`}
          >
            Every decision here →
          </Link>
        </p>
      </div>
    </PageShell>
  );
}
