import NextLink from "next/link";
import { Panel } from "@/components/dashboard/Panel";
import { NumCell, Table, TCaption, TCell, TH, THead, TRow } from "@/components/ui/Table";
import { FloorGauge } from "@/components/instrument/FloorGauge";
import { RankedBars } from "@/components/charts/RankedBars";
import { SubstitutionMatrix } from "@/components/charts/SubstitutionMatrix";
import { DashboardShell, DEMO_BRAND_SLUG } from "@/components/dashboard/DashboardShell";
import { MetricStrip } from "@/components/dashboard/MetricStrip";
import { count, pct } from "@/lib/format";
import { getBenchmark, getBrandRecord, getHeadToHead, pairSlug } from "@/lib/metrics";

/**
 * Who takes the decisions this account loses.
 *
 * Three readings of one quantity, at three granularities: the account's own substitution row, the
 * whole panel's substitution matrix, and the pairwise contest. §14 removed every sentence between
 * them — the matrix's row/column meaning is in the `meta` line where a screenshot keeps it, and
 * the "only decisions we both reached" limit is stated once, on the panel it constrains.
 *
 * `NO INTERVAL` is said out loud on both split figures, because a substitution share is a
 * decomposition of losses that were already counted, not a bootstrap estimate — and §4.7's rule is
 * that missing uncertainty is shown as missing rather than implied away.
 */
export default function DashboardCompetitors() {
  const { meta, brands } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;
  const rivals = brands.filter((item) => item.brand.id !== record.brand.id);

  const pairs = rivals.map((rival) => {
    const pair = getHeadToHead(record.brand.slug, rival.brand.slug)!;
    const weAreA = pair.a === record.brand.id;
    return {
      rival,
      pair,
      ourShare: weAreA ? pair.aShare : pair.bShare,
      theirShare: weAreA ? pair.bShare : pair.aShare,
      otherShare: pair.otherWins / pair.contestedCount,
    };
  });

  const topTaker = record.substitution.cells[0];
  const floorScale = Math.max(
    ...brands.map((entry) => Math.max(Math.abs(entry.delta), entry.choice.interval.halfWidth)),
  );

  return (
    <DashboardShell current="competitors" title="Competitors">
      <MetricStrip
        cells={[
          { label: "Lost from shortlist", figure: count(record.substitution.lostCount) },
          {
            label: "Top taker",
            figure: topTaker ? pct(topTaker.share, 0) : "—",
            lead: true,
          },
          { label: "Rivals", figure: count(rivals.length) },
          { label: "N_eff", figure: count(meta.effectiveN) },
        ]}
      />

      <Panel
        title="Who takes our losses"
        meta={`${count(record.substitution.lostCount)} DECISIONS WE REACHED AND LOST · NO INTERVAL: A SPLIT, NOT AN ESTIMATE`}
      >
        <RankedBars
          labelWidth="8rem"
          digits={0}
          rows={record.substitution.cells.map((cell, index) => {
            const other = brands.find((item) => item.brand.id === cell.winnerId)!;
            return {
              key: cell.winnerId,
              label: other.brand.name,
              href: `/dashboard/why?vs=${other.brand.slug}`,
              value: cell.share,
              mark: index === 0,
              note: count(cell.count),
            };
          })}
        />
      </Panel>

      <Panel
        title="Every brand's losses"
        meta={`ROW = LOST · COLUMN = WON · N_EFF ${count(meta.effectiveN)} · NO INTERVAL: A SPLIT, NOT AN ESTIMATE`}
      >
        <SubstitutionMatrix
          rows={brands.map((entry) => entry.substitution)}
          brands={brands.map((entry) => entry.brand)}
        />
      </Panel>

      <Panel title="Head to head" meta="CONTESTED DECISIONS ONLY · BOTH ON THE SHORTLIST" flush>
        {/* `relative`: `sr-only` is `position: absolute`, and a static `overflow-x: auto` wrapper
            is not a containing block — so every screen-reader span in this table resolved against
            an ancestor OUTSIDE the scrollport, escaped its clip, laid out at its static position
            beside a 610px table and pushed the document 49px sideways at 390. Measured with
            `node tools/audit.mjs --mobile`. The spans stay; the scroller becomes their containing
            block and clips them. */}
        <div className="relative max-lg:scroll-aware-x max-lg:overflow-x-auto">
          <Table cellWidth="4.5rem">
            <TCaption>
              Shares within each contest · a third brand takes the rest
            </TCaption>
            <THead>
              <TRow>
                <TH>Rival</TH>
                <TH numeric>Contested</TH>
                <TH numeric>We win</TH>
                <TH numeric>They win</TH>
                <TH numeric>A third brand</TH>
                <TH numeric>Their 4-week change</TH>
              </TRow>
            </THead>
            <tbody>
              {pairs.map(({ rival, pair, ourShare, theirShare, otherShare }) => (
                <TRow key={rival.brand.id}>
                  <TCell>
                    <NextLink
                      href={`/compare/${pairSlug(record.brand.slug, rival.brand.slug)}`}
                      className="interactive text-fg hover:underline"
                    >
                      {rival.brand.name}
                    </NextLink>
                  </TCell>
                  <TCell className="num text-right tabular-nums">
                    {count(pair.contestedCount)}
                  </TCell>
                  <NumCell value={ourShare} max={1} format={(n) => pct(n, 0)} lead />
                  <NumCell value={theirShare} max={1} format={(n) => pct(n, 0)} />
                  <NumCell value={otherShare} max={1} format={(n) => pct(n, 0)} />
                  <TCell className="text-right">
                    <FloorGauge
                      delta={rival.delta}
                      floor={rival.choice.interval.halfWidth}
                      label={`${rival.brand.name} change against the detection floor`}
                      scale={floorScale}
                    />
                  </TCell>
                </TRow>
              ))}
            </tbody>
          </Table>
        </div>
      </Panel>
    </DashboardShell>
  );
}
