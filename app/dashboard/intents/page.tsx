import NextLink from "next/link";
import { Panel } from "@/components/ui/Panel";
import { NumCell, Table, TCaption, TCell, TH, THead, TRow } from "@/components/ui/Table";
import { IntentGrid } from "@/components/charts/IntentGrid";
import { RankedBars } from "@/components/charts/RankedBars";
import { DashboardShell, DEMO_BRAND_SLUG } from "@/components/dashboard/DashboardShell";
import { MetricStrip } from "@/components/dashboard/MetricStrip";
import { count, pct } from "@/lib/format";
import { getBenchmark, getBrandRecord } from "@/lib/metrics";

/**
 * The headline pick rate is an average over twelve different contests, and this is the screen that
 * takes it apart. §14's replacement for the paragraph that used to say so is the strip: `ABOVE
 * AVERAGE 5` beside `BELOW AVERAGE 7` is the same claim as a number, and §14.3.4 prefers the
 * number every time.
 *
 * The two "strongest / weakest" tables are one table now. The bars above already rank every
 * scenario against our own average — a second ranking of the same rows in a different container
 * was the page saying it twice. What the bars cannot carry is WHO leads a scenario we are losing,
 * so that is the column the surviving table exists for.
 */
export default function DashboardIntents() {
  const { meta, brands, clusters } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;

  /* The strip's ruler: the category leader's share. A track scaled to 1.0 puts a 6.5% reading in
     the first 6% of its own gauge and squeezes the 95% interval under it to a few pixels — the
     one thing on this screen that must stay legible (§4.8). */
  const leaderShare = brands[0]!.choice.share;

  const ours = [...record.clusterShares].sort((a, b) => b.share - a.share);
  const above = ours.filter((entry) => entry.share > record.choice.share);
  const below = ours.filter((entry) => entry.share <= record.choice.share);

  const weakest = [...below].reverse().slice(0, 6).map((entry) => {
    const cluster = clusters.find((item) => item.cluster.id === entry.cluster.id)!;
    const leader = cluster.shares[0]!;
    return { entry, leader };
  });

  return (
    <DashboardShell current="intents" title="Shopping scenarios">
      <MetricStrip
        cells={[
          {
            label: "Our average",
            value: record.choice.share,
            interval: record.choice.interval,
            scale: leaderShare,
            lead: true,
          },
          { label: "Scenarios", figure: count(clusters.length) },
          { label: "Above average", figure: count(above.length) },
          { label: "Below average", figure: count(below.length) },
          { label: "Best rank", figure: `${Math.min(...ours.map((e) => e.rank))}/${brands.length}` },
          { label: "Worst rank", figure: `${Math.max(...ours.map((e) => e.rank))}/${brands.length}` },
        ]}
      />

      <Panel
        title="Our pick rate, scenario by scenario"
        meta={`AVERAGE ${pct(record.choice.share)} · RANK AND DECISION COUNT PER ROW · NO INTERVAL AT THIS GRANULARITY`}
      >
        <RankedBars
          labelWidth="11rem"
          digits={0}
          unmeasuredLabel="NO DECISIONS WE WERE IN"
          rows={ours.map((entry, index) => ({
            key: entry.cluster.id,
            label: entry.cluster.name,
            href: `/intents/${entry.cluster.slug}`,
            /* `null`, not 0, where we appear in none of the scenario's decisions. A brand that
               was never on the shortlist here has no measured pick rate, and §4.7 is explicit:
               a quantity the instrument cannot see is hatched and labelled, never drawn as a
               zero. Two of the twelve rows are in that state and they used to read `0%`. */
            value: entry.count === 0 ? null : entry.share,
            /* One mark, on the strongest contest — the reading this figure is ordered by. */
            mark: index === 0,
            note: `rank ${entry.rank} · ${count(entry.count)}`,
          }))}
        />
      </Panel>

      <Panel
        title="The whole category"
        meta={`N_EFF ${count(meta.effectiveN)} · EACH CELL CARRIES ITS OWN 95% INTERVAL · NO-ANSWER RATE AT RIGHT`}
      >
        <IntentGrid
          clusters={clusters}
          brands={brands.map((entry) => entry.brand)}
          highlightBrandId={record.brand.id}
        />
      </Panel>

      <Panel title="Below our average" meta="AND WHO LEADS EACH ONE" flush>
        <Table cellWidth="5rem">
          <TCaption>
            Scenarios where we sit under our own cross-scenario average, weakest first.
          </TCaption>
          <THead>
            <TRow>
              <TH>Scenario</TH>
              <TH numeric>Us</TH>
              <TH numeric>Rank</TH>
              <TH>Leader</TH>
              <TH numeric>Leader pick rate</TH>
            </TRow>
          </THead>
          <tbody>
            {weakest.map(({ entry, leader }) => (
              <TRow key={entry.cluster.id}>
                <TCell>
                  <NextLink
                    href={`/intents/${entry.cluster.slug}`}
                    className="interactive text-fg hover:underline"
                  >
                    {entry.cluster.name}
                  </NextLink>
                </TCell>
                <NumCell value={entry.share} max={1} format={(n) => pct(n, 0)} lead />
                <TCell className="num text-right tabular-nums">
                  {entry.rank}/{brands.length}
                </TCell>
                <TCell>{leader.brand.name}</TCell>
                <NumCell value={leader.share} max={1} format={(n) => pct(n, 0)} />
              </TRow>
            ))}
          </tbody>
        </Table>
      </Panel>
    </DashboardShell>
  );
}
