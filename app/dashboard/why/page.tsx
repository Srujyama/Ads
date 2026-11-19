import NextLink from "next/link";
import { Panel } from "@/components/dashboard/Panel";
import { RankedBars } from "@/components/charts/RankedBars";
import { ReasonProfile } from "@/components/charts/ReasonProfile";
import { StackedPair } from "@/components/charts/StackedPair";
import { DashboardShell, DEMO_BRAND_SLUG } from "@/components/dashboard/DashboardShell";
import { MetricStrip } from "@/components/dashboard/MetricStrip";
import { cn } from "@/lib/cn";
import { REASON_LABEL, REASON_OWNER, count, pct } from "@/lib/format";
import {
  getBenchmark,
  getBrandRecord,
  getHeadToHead,
  getLedger,
  lookupCluster,
  lookupPlatform,
} from "@/lib/metrics";

/**
 * The screen the private product exists for (docs/DESIGN-SYSTEM.md §8.5).
 *
 * A visibility dashboard can say a brand is mentioned less. This answers the question a brand team
 * actually asks — which competitor is taking our decisions, in which buying situations, on which
 * assistants, for which stated reason.
 *
 * §14: the four paragraphs that used to narrate each panel are gone. `<StackedPair>` already says
 * "a third brand took 118 of these" in the picture; the cluster and platform bars already rank
 * themselves; the reason table already names the team that owns each code. What survives is the one
 * thing a figure cannot carry — that these are CONTESTED decisions only, which is a limit on the
 * population and not a description of it (§14.2b) — and it is a readout, not a paragraph.
 *
 * The rival selector is a row of plain links, so every view has a URL you can paste into a ticket
 * and the whole diagnosis stays server-rendered with zero client JavaScript.
 */
export default async function WhyWeLose({
  searchParams,
}: {
  searchParams: Promise<{ vs?: string }>;
}) {
  const { vs } = await searchParams;
  const { brands } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;

  const rivals = brands.filter((item) => item.brand.id !== record.brand.id);
  const defaultRival = brands.find(
    (item) => item.brand.id === record.substitution.cells[0]?.winnerId,
  )!;
  const rival = rivals.find((item) => item.brand.slug === vs) ?? defaultRival;

  const pair = getHeadToHead(record.brand.slug, rival.brand.slug)!;
  // `getHeadToHead` orders by the slugs given, so establish which side of the pair we are.
  const weAreA = pair.a === record.brand.id;
  const ourWins = weAreA ? pair.aWins : pair.bWins;
  const theirWins = weAreA ? pair.bWins : pair.aWins;
  const ourShare = weAreA ? pair.aShare : pair.bShare;
  const theirShare = weAreA ? pair.bShare : pair.aShare;

  const clusterGaps = pair.byCluster
    .map((entry) => {
      const cluster = lookupCluster(entry.key)!;
      const ours = weAreA ? entry.aShare : entry.bShare;
      const theirs = weAreA ? entry.bShare : entry.aShare;
      return { cluster, ours, theirs, gap: ours - theirs, count: entry.count };
    })
    .sort((a, b) => a.gap - b.gap);

  const platformGaps = pair.byPlatform
    .map((entry) => {
      const ours = weAreA ? entry.aShare : entry.bShare;
      const theirs = weAreA ? entry.bShare : entry.aShare;
      return { key: entry.key, ours, theirs, gap: ours - theirs, count: entry.count };
    })
    .sort((a, b) => a.gap - b.gap);

  /* The reasons cited FOR THE WINNER over contested decisions this rival took. They are the
     rival's reasons, never ours — which is why the panel head says whose they are. */
  const losses = getLedger({ brand: record.brand.id, outcome: "decision" }, 600).filter(
    (evaluation) =>
      evaluation.chosenBrandId === rival.brand.id &&
      evaluation.considered.some((item) => item.brandId === record.brand.id),
  );

  const reasonTally = new Map<string, number>();
  for (const evaluation of losses) {
    for (const code of evaluation.reasons) {
      reasonTally.set(code, (reasonTally.get(code) ?? 0) + evaluation.weight);
    }
  }
  const reasonTotal = [...reasonTally.values()].reduce((sum, value) => sum + value, 0) || 1;
  const topReasons = [...reasonTally]
    .map(([code, share]) => ({ code, share: share / reasonTotal }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 6);

  return (
    <DashboardShell
      current="why"
      title={`Why we lose to ${rival.brand.name}`}
      action={
        <div className="flex flex-wrap items-center gap-1.5">
          {rivals.map((item) => {
            const active = item.brand.id === rival.brand.id;
            return (
              <NextLink
                key={item.brand.id}
                href={`/dashboard/why?vs=${item.brand.slug}`}
                aria-current={active ? "true" : undefined}
                /* Selection is carried by weight and `aria-current`, never by the accent: the
                   hue belongs to the measured quantity, not to a control (§2.6 rule 2). */
                className={cn(
                  "interactive flex h-11 items-center rounded-md px-2.5 text-sm min-[75rem]:h-8",
                  active ? "bg-hover text-fg" : "text-fg-secondary hover:bg-hover hover:text-fg",
                )}
              >
                {item.brand.name}
              </NextLink>
            );
          })}
        </div>
      }
    >
      <MetricStrip
        cells={[
          { label: "Contested", figure: count(pair.contestedCount) },
          { label: "We win", figure: pct(ourShare, 0), lead: true },
          { label: `${rival.brand.name} wins`, figure: pct(theirShare, 0) },
          { label: "A third brand", figure: pct(pair.otherWins / pair.contestedCount, 0) },
        ]}
      />

      <Panel
        title="Head to head"
        meta={`${count(pair.contestedCount)} DECISIONS WE BOTH REACHED · NOT THE WHOLE RUN`}
      >
        <StackedPair
          a={{ name: record.brand.name, share: ourShare, count: ourWins }}
          b={{ name: rival.brand.name, share: theirShare, count: theirWins }}
          other={{ share: pair.otherWins / pair.contestedCount, count: pair.otherWins }}
        />
      </Panel>

      {/* ONE COLUMN, FULL WIDTH — and it is a measured fix, not a preference.
          These two panels sat in `min-[60rem]:grid-cols-2`, which gives each one 400px at 1440.
          `RankedBars` asks for a 10rem label track but the track is `minmax(0, …)`, so the note
          column ("DISTRIBUTION", "us 34%") wins the contest for the remaining space and the label
          collapses: measured at **88px against the 106-145px the labels need**, so five of six
          rows on this panel rendered as `Retail availa…`, `Specificatio…`, `Brand famili…`.
          Widening the panel is what widens the label — the track is capped, not fixed — and at the
          full 824px every label resolves whole. POLISH P6 for this pass: double its size. */}
      <div className="flex flex-col gap-6">
        <Panel
          title="Widest gap, by scenario"
          meta={`${rival.brand.name.toUpperCase()}'S SHARE OF THE CONTEST · NO INTERVAL AT THIS GRANULARITY`}
        >
          <RankedBars
            labelWidth="10rem"
            digits={0}
            unmeasuredLabel="NEVER MET HERE"
            rows={clusterGaps.slice(0, 6).map((entry, index) => ({
              key: entry.cluster.id,
              label: entry.cluster.name,
              href: `/intents/${entry.cluster.slug}`,
              /* `null` where the pair never met in this scenario: a contest with no decisions
                 has no share, and §4.7 hatches it rather than printing a 0%. */
              value: entry.count === 0 ? null : entry.theirs,
              /* Exactly one row is marked: the widest gap, which is the reading the panel is
                 about. Marking all six painted the accent onto nothing. */
              mark: index === 0,
              note: `us ${pct(entry.ours, 0)}`,
            }))}
          />
        </Panel>

        <Panel
          title="Widest gap, by assistant"
          meta={`${rival.brand.name.toUpperCase()}'S SHARE OF THE CONTEST · NO INTERVAL AT THIS GRANULARITY`}
        >
          <RankedBars
            labelWidth="7rem"
            digits={0}
            unmeasuredLabel="NEVER MET HERE"
            rows={platformGaps.map((entry, index) => ({
              key: entry.key,
              label: lookupPlatform(entry.key)?.name ?? entry.key,
              href: `/platforms/${entry.key}`,
              value: entry.count === 0 ? null : entry.theirs,
              mark: index === 0,
              note: `us ${pct(entry.ours, 0)}`,
            }))}
          />
        </Panel>
      </div>

      {/* ONE COLUMN, FULL WIDTH — and it is a measured fix, not a preference.
          These two panels sat in `min-[60rem]:grid-cols-2`, which gives each one 400px at 1440.
          `RankedBars` asks for a 10rem label track but the track is `minmax(0, …)`, so the note
          column ("DISTRIBUTION", "us 34%") wins the contest for the remaining space and the label
          collapses: measured at **88px against the 106-145px the labels need**, so five of six
          rows on this panel rendered as `Retail availa…`, `Specificatio…`, `Brand famili…`.
          Widening the panel is what widens the label — the track is capped, not fixed — and at the
          full 824px every label resolves whole. POLISH P6 for this pass: double its size. */}
      <div className="flex flex-col gap-6">
        <Panel
          title={`Reasons given for ${rival.brand.name}`}
          meta={`${count(losses.length)} DECISIONS · THEIR REASONS, NOT OUR FAULTS`}
        >
          <RankedBars
            labelWidth="10rem"
            digits={0}
            rows={topReasons.map((entry, index) => ({
              key: entry.code,
              label: REASON_LABEL[entry.code as keyof typeof REASON_LABEL],
              value: entry.share,
              mark: index === 0,
              note: REASON_OWNER[entry.code as keyof typeof REASON_OWNER],
            }))}
          />
        </Panel>

        <Panel
          title="Win reasons against loss reasons"
          meta={`N_EFF ${count(record.ownEffectiveN)} · NO INTERVAL: A SPLIT OF CITED REASONS, NOT A RATE`}
        >
          <ReasonProfile wins={record.winReasons} losses={record.lossReasons} limit={6} />
        </Panel>
      </div>
    </DashboardShell>
  );
}
