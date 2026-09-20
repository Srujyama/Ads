import NextLink from "next/link";
import { Panel } from "@/components/ui/Panel";
import { Badge } from "@/components/ui/Badge";
import { NumCell, Table, TCaption, TCell, TH, THead, TRow } from "@/components/ui/Table";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { PlatformSplit } from "@/components/charts/PlatformSplit";
import { RankedBars } from "@/components/charts/RankedBars";
import { DashboardShell, DEMO_BRAND_SLUG } from "@/components/dashboard/DashboardShell";
import { MetricStrip } from "@/components/dashboard/MetricStrip";
import { WEIGHT_LABEL, count, pct, pts, type WeightKey } from "@/lib/format";
import { getBenchmark, getBrandRecord, getCorpus } from "@/lib/metrics";
import { isValidDecision } from "@/lib/metrics/shares";

/**
 * Surface behaviour and drift.
 *
 * Paraphrase sensitivity is COMPUTED here rather than asserted: variants A and B are semantically
 * equivalent renderings of the same buyer situation, so the difference between our share under each
 * is a direct measurement of how much a result depends on wording. A benchmark that cannot report
 * this number has not earned the right to publish a ranking.
 *
 * §14 removed three callouts (196 words) and the closing "when we change how we measure" paragraph.
 * Two of the three were arguing for a limit that the numbers beside them already state — the
 * paraphrase gap against our own half-width, and the fact that a `modelSnapshot` is what we
 * OBSERVED rather than what we were told. Those survive as readouts, which is where a screenshot
 * keeps them.
 */
export default function DashboardModels() {
  const { meta, brands, platforms } = getBenchmark();
  const record = getBrandRecord(DEMO_BRAND_SLUG)!;

  /* The strip's ruler: the category leader's share. A track scaled to 1.0 puts a 6.5% reading in
     the first 6% of its own gauge and squeezes the 95% interval under it to a few pixels — the
     one thing on this screen that must stay legible (§4.8). */
  const leaderShare = brands[0]!.choice.share;
  const corpus = getCorpus();

  const variantShare = (variant: "a" | "b") => {
    const subset = corpus.evaluations.filter(
      (evaluation) => evaluation.variant === variant && isValidDecision(evaluation),
    );
    const total = subset.reduce((sum, evaluation) => sum + evaluation.weight, 0);
    const ours = subset
      .filter((evaluation) => evaluation.chosenBrandId === record.brand.id)
      .reduce((sum, evaluation) => sum + evaluation.weight, 0);
    return total === 0 ? 0 : ours / total;
  };

  const shareA = variantShare("a");
  const shareB = variantShare("b");
  const gap = Math.abs(shareA - shareB);
  const halfWidth = record.choice.interval.halfWidth;
  const inside = gap < halfWidth;

  const ranked = [...record.platformSplit].sort((a, b) => b.index - a.index);
  const best = ranked[0]!;
  const worst = ranked[ranked.length - 1]!;

  return (
    <DashboardShell current="models" title="AI assistants">
      <MetricStrip
        cells={[
          {
            label: "Our average",
            value: record.choice.share,
            interval: record.choice.interval,
            scale: leaderShare,
            lead: true,
          },
          { label: "Best", figure: `${best.index.toFixed(2)}×` },
          { label: "Worst", figure: `${worst.index.toFixed(2)}×` },
          { label: "Wording gap", figure: `${pts(gap)} pts` },
          { label: "Our margin", figure: `±${pts(halfWidth)} pts` },
          { label: "Assistants", figure: count(meta.platformCount) },
        ]}
      />

      <Panel
        title="Our pick rate on each assistant"
        meta={`N_EFF ${count(record.effectiveN)} · 95% · TICK = ${pct(record.choice.share)} CROSS-ASSISTANT AVERAGE`}
      >
        <PlatformSplit splits={record.platformSplit} baseline={record.choice.share} />
      </Panel>

      <Panel title="How each assistant behaves" meta="THREE WAYS IT GOES WRONG, MEASURED SEPARATELY" flush>
        <div className="max-lg:scroll-aware-x max-lg:overflow-x-auto">
          <Table cellWidth="4.5rem">
            <TCaption>
              No-answer and bad-pick rates are properties of the assistant, not of any brand — but a
              shopper lives with both.
            </TCaption>
            <THead>
              <TRow>
                <TH>Assistant</TH>
                <TH numeric>No answer</TH>
                <TH numeric>Bad picks</TH>
                <TH numeric>Repeats</TH>
                <TH>Weighs most</TH>
                <TH numeric>Us vs our average</TH>
              </TRow>
            </THead>
            <tbody>
              {platforms.map((entry) => {
                const split = record.platformSplit.find(
                  (item) => item.platform.id === entry.platform.id,
                )!;
                const weights = (
                  Object.entries(entry.platform.weights) as Array<[WeightKey, number]>
                ).sort((a, b) => b[1] - a[1]);
                return (
                  <TRow key={entry.platform.id}>
                    <TCell>
                      <NextLink
                        href={`/platforms/${entry.platform.slug}`}
                        className="interactive inline-flex items-center gap-2 text-fg hover:underline"
                      >
                        <PlatformDot id={entry.platform.id} />
                        {entry.platform.name}
                      </NextLink>
                    </TCell>
                    <NumCell
                      value={entry.noDecisionRate}
                      max={1}
                      interval={entry.noDecisionInterval}
                      format={(n) => pct(n)}
                    />
                    <NumCell
                      value={entry.invalidRate}
                      max={1}
                      interval={entry.invalidInterval}
                      format={(n) => pct(n)}
                    />
                    <NumCell value={entry.stability} max={1} format={(n) => pct(n, 0)} />
                    <TCell>
                      {WEIGHT_LABEL[weights[0]![0]]} · {WEIGHT_LABEL[weights[1]![0]]}
                    </TCell>
                    <TCell className="num text-right tabular-nums text-fg">
                      {split.index.toFixed(2)}×
                    </TCell>
                  </TRow>
                );
              })}
            </tbody>
          </Table>
        </div>
      </Panel>

      <div className="grid gap-3 min-[60rem]:grid-cols-2">
        <Panel
          title="Does the wording change the answer"
          meta={`TWO WORDINGS, SAME MEANING · OUR MARGIN ±${pts(halfWidth)} PTS 95%`}
          action={
            <Badge tone={inside ? "outline" : "flag"}>
              {inside ? "INSIDE THE MARGIN" : "OUTSIDE THE MARGIN"}
            </Badge>
          }
        >
          <RankedBars
            labelWidth="6rem"
            rows={[
              { key: "a", label: "Wording A", value: shareA },
              { key: "b", label: "Wording B", value: shareB, mark: true },
            ]}
          />
          {/* The limit, and no figure states it: a conclusion resting on one exact wording is
              only safe while the gap stays under the interval we publish. */}
          <p className="readout mt-2.5 text-rd-xs">
            GAP {pts(gap)} PTS ·{" "}
            <span className={inside ? undefined : "text-flag"}>
              {inside
                ? "NOT DOING WORK: SMALLER THAN OUR OWN MARGIN"
                : "NOT SAFE TO PUBLISH ON ONE WORDING"}
            </span>
          </p>
        </Panel>

        <Panel title="What we actually watched" meta="CONSUMER PRODUCTS IN ONE MODE · NOT MODEL VERSIONS" flush>
          <div className="max-lg:scroll-aware-x max-lg:overflow-x-auto">
            <Table cellWidth="4rem">
              <TCaption>
                A result belongs to the assistant we observed, never to a named model version. If the
                assistants start telling us more, we report more.
              </TCaption>
              <THead>
                <TRow>
                  <TH>Assistant</TH>
                  <TH>Mode</TH>
                  <TH>Snapshot we saw</TH>
                </TRow>
              </THead>
              <tbody>
                {platforms.map((entry) => (
                  <TRow key={entry.platform.id}>
                    <TCell className="text-fg">{entry.platform.name}</TCell>
                    <TCell>{entry.platform.surface}</TCell>
                    <TCell className="ident text-xs">{entry.platform.modelSnapshot}</TCell>
                  </TRow>
                ))}
              </tbody>
            </Table>
          </div>
        </Panel>
      </div>
    </DashboardShell>
  );
}
