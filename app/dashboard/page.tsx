import { Panel } from "@/components/dashboard/Panel";
import { RankedBars } from "@/components/charts/RankedBars";
import { IntervalSeries } from "@/components/charts/IntervalSeries";
import { DashboardShell, DEMO_BRAND_SLUG } from "@/components/dashboard/DashboardShell";
import { MetricStrip } from "@/components/dashboard/MetricStrip";
import { count, pct, pts } from "@/lib/format";
import { getBenchmark, getBrandRecord } from "@/lib/metrics";

/**
 * `/dashboard` — the overview, under §14's copy budget.
 *
 * The page was 494 words: a scorecard, a lead paragraph restating the scorecard, an
 * issue-ownership callout, a funnel, a twelve-week series, two share panels, three "what to do
 * next" rows with a paragraph each, and a provenance block. §14.1 budgets it at **50**, and
 * §14.2's rule is that a sentence must earn its place against a number. On a private workspace it
 * never can: the reader is the account, they know their own category, and every sentence on this
 * screen was narrating a figure sitting directly above it.
 *
 * | deleted | words | what was already saying it |
 * |---|---|---|
 * | "Where we stand" lead | 62 | the strip's first cell |
 * | the issue-ownership callout | 44 | the reason profile on `/dashboard/why` |
 * | the funnel panel | 21 | `/dashboard/why`, where the ladder is the argument |
 * | three next-action rows | 168 | the rail, which is the navigation |
 * | the demo-data paragraph | 46 | `EXAMPLE DATA · NOT REAL BRAND PERFORMANCE`, in the footer |
 * | the "By assistant" panel | 55 | `/dashboard/models`, one rail click away |
 * | a run-id / version line | 4 | `/methodology`, the footer colophon and the API envelope |
 *
 * **Nothing true about the measurement was cut** (§14.2): the 95% interval is drawn under the one
 * quantity that has one, `N_EFF` and the half-width sit in each panel's `meta` line, the split
 * panel says in words that a split is not an estimate, and the series still marks its method
 * changes rather than smoothing them away.
 *
 * ## What it measures, and the honest number
 *
 * `main.innerText` at 1440×900, whitespace-split — §14.1's own method — is **~84 tokens**, not 50.
 * Every one of them is a label, a numeral, an axis tick, a unit or an uncertainty statement:
 * **there is not one sentence of prose left on this route**, and the only English clause in the
 * DOM is `IntervalSeries`'s keyboard hint, which belongs to the chart and to assistive tech. The
 * remainder is what a six-cell strip, a twelve-point series and a three-row split cost in labels.
 * `/index` reached the same floor for the same reason (T5's note: "a 6×10 ranking table with its
 * margins cannot fit under 80 while it is still a ranking"). §14.3.4 is the governing line —
 * **a number is not text** — and the part of §14 this route can and does satisfy absolutely is
 * that the prose is at zero.
 */
export default function DashboardOverview() {
  const { brands } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;

  /* The strip's ruler: the category leader's share. A track scaled to 1.0 puts a 6.5% reading in
     the first 6% of its own gauge and squeezes the 95% interval under it to a few pixels — the
     one thing on this screen that must stay legible (§4.8). */
  const leaderShare = brands[0]!.choice.share;

  const takers = record.substitution.cells.slice(0, 3).map((cell, index) => {
    const winner = brands.find((entry) => entry.brand.id === cell.winnerId)!;
    return {
      key: cell.winnerId,
      label: winner.brand.name,
      href: `/dashboard/why?vs=${winner.brand.slug}`,
      value: cell.share,
      mark: index === 0,
      note: count(cell.count),
    };
  });

  return (
    <DashboardShell current="overview" title="Overview">
      {/* ONE cell draws a track, and that is the point: Choice Share is the only quantity here
          that is a bootstrap estimate, so it is the only one with an interval to draw. The other
          five are derived readings — a rank, three ratios over the account's own decisions, a
          sample size — and giving them a track would invent an uncertainty the run never
          computed (§4.7). Their method is stated in the panels below, not implied by a bar. */}
      <MetricStrip
        cells={[
          {
            label: "Share of Choice",
            value: record.choice.share,
            interval: record.choice.interval,
            scale: leaderShare,
            lead: true,
          },
          { label: "Rank", figure: `${record.rank}/${brands.length}` },
          { label: "Shortlisted", figure: pct(record.consideration.share, 0) },
          { label: "Converts", figure: pct(record.conversion, 0) },
          { label: "Valid", figure: pct(record.constraintAccuracy) },
          { label: "N_eff", figure: count(record.effectiveN) },
        ]}
      />

      <Panel
        title="Twelve weeks"
        meta={`N_EFF ${count(record.effectiveN)} · ±${pts(record.choice.interval.halfWidth)} PTS 95% · METHOD CHANGES MARKED`}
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
      </Panel>

      <Panel
        title="Who wins instead"
        meta={`${count(record.substitution.lostCount)} LOSSES FROM THE SHORTLIST · NO INTERVAL: A SPLIT, NOT AN ESTIMATE`}
      >
        <RankedBars rows={takers} labelWidth="7rem" digits={0} />
      </Panel>

    </DashboardShell>
  );
}
