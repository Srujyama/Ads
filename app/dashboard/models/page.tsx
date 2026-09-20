import NextLink from "next/link";
import { Panel } from "@/components/dashboard/Panel";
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
/**
 * The 16px right inset `NumCell` pins its underline-as-bar to, spelled once so a column head and
 * the figures under it cannot end on different pixels (POLISH P5.2 — the same constant the index
 * table carries for the same reason).
 */
const NUM_PAD = "pr-4";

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

  /*
   * ONE RULER FOR THE TWO FAILURE RATES (POLISH P5).
   *
   * Both columns were drawn against `max={1}`, and at these magnitudes that is not a bar: Claude's
   * 1.7% invalid rate rendered as a 3.5px stub and ChatGPT's 3.8% as 8px, which read as dirt under
   * the numeral rather than as a length anybody could compare. `NumCell`'s `max` is documented as
   * the COLUMN maximum for exactly this reason. The two rates are the same unit and the panel's own
   * head calls them two of the three ways one assistant goes wrong, so they share ONE scale rather
   * than each being normalised to its own top row — which would have drawn the worst bad-pick rate
   * as long as the worst no-answer rate and lost the 4x difference between the two failures.
   * `stability` keeps `max={1}`: it is a rate whose ceiling of 100% is the thing it is read against.
   */
  const failureScale = Math.max(
    ...platforms.map((entry) => Math.max(entry.noDecisionRate, entry.invalidRate)),
  );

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
            <TCaption className="px-3 pb-2.5">
              Rates belong to the assistant · not to any brand
            </TCaption>
            <THead>
              <TRow className="border-b-0">
                <TH>Assistant</TH>
                <TH numeric className={NUM_PAD}>
                  No answer
                </TH>
                <TH numeric className={NUM_PAD}>
                  Bad picks
                </TH>
                <TH numeric className={NUM_PAD}>
                  Repeats
                </TH>
                <TH>Weighs most</TH>
                <TH numeric className={NUM_PAD}>
                  Us vs our average
                </TH>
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
                  <TRow key={entry.platform.id} className="border-b-0">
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
                      max={failureScale}
                      interval={entry.noDecisionInterval}
                      format={(n) => pct(n)}
                    />
                    <NumCell
                      value={entry.invalidRate}
                      max={failureScale}
                      interval={entry.invalidInterval}
                      format={(n) => pct(n)}
                    />
                    <NumCell value={entry.stability} max={1} format={(n) => pct(n, 0)} />
                    <TCell className="whitespace-nowrap">
                      {WEIGHT_LABEL[weights[0]![0]]} · {WEIGHT_LABEL[weights[1]![0]]}
                    </TCell>
                    <TCell className={`num ${NUM_PAD} text-right tabular-nums text-fg`}>
                      {split.index.toFixed(2)}×
                    </TCell>
                  </TRow>
                );
              })}
            </tbody>
          </Table>
        </div>
      </Panel>

      {/*
        NOT `grid-cols-2` (POLISH P5.6). Two equal 406px columns gave the left panel's head 231px
        of text once its verdict badge had taken its 143, and in 231px the title clipped to
        *"Does the wording change t…"* while the meta broke to a second line with `95%` stranded on
        it — a measurement split across a line break, which is the one thing a readout may never do.
        The two panels do not want the same width: the left one is a head, two bars and a line, and
        the right one is a three-column table. 7/5 gives the head the 442px it needs to set the
        title, the meta and the badge on one line each, and the table still clears its columns.
      */}
      <div className="grid grid-cols-1 items-start gap-6 min-[60rem]:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Panel
          title="Does wording change the answer"
          meta="TWO WORDINGS, SAME MEANING"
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
              only safe while the gap stays under the interval we publish. `±1.3 PTS 95%` reads
              here rather than in the panel's meta — same line as the gap it has to be compared
              against, and nothing to wrap it away from its own number. */}
          <p className="readout mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-rd-xs">
            {/* Two `nowrap` chunks rather than one flowing line: the reading and the verdict each
                break as a WHOLE or not at all, so no width can strand `WORK` on a line by itself or
                split `±1.3 PTS 95%` away from the gap it qualifies. */}
            <span className="whitespace-nowrap">
              GAP {pts(gap)} PTS · OUR MARGIN ±{pts(halfWidth)} PTS 95%
            </span>
            <span className={inside ? "whitespace-nowrap" : "whitespace-nowrap text-flag"}>
              {/* The separator leads the second chunk rather than trailing the first, so a wrap
                  never leaves a dangling `·` at the end of a line. */}
              ·{" "}
              {inside
                ? "THE WORDING IS NOT DOING WORK"
                : "NOT SAFE TO PUBLISH ON ONE WORDING"}
            </span>
          </p>
        </Panel>

        {/* POLISH §P1.1 / CRITICAL 2: the model-snapshot string (`observed-snapshot-08-2026`) is
            gone from this panel — from the meta line, from the caption and from the column that
            would have printed it per row. It is one global constant, identical on every row of
            every run, and it lives on `/methodology` and in the API envelope. With it goes the
            fourth of five differently-worded restatements of "the assistant is named, not the
            model behind it"; `/methodology` keeps the one. The Mode column is the observation. */}
        <Panel title="What we actually watched" flush>
          <div className="max-lg:scroll-aware-x max-lg:overflow-x-auto">
            <Table cellWidth="4rem">
              <THead>
                <TRow className="border-b-0">
                  <TH>Assistant</TH>
                  <TH>Mode</TH>
                </TRow>
              </THead>
              <tbody>
                {platforms.map((entry) => (
                  /* `whitespace-nowrap`: both values are long enough to break inside a half-width
                     panel, and a wrapped cell makes its row 41px against the shell's 36px
                     `--row-h` — one table with two row heights in it (POLISH P5.7). */
                  <TRow key={entry.platform.id} className="border-b-0">
                    <TCell className="whitespace-nowrap text-fg">{entry.platform.name}</TCell>
                    <TCell className="whitespace-nowrap">{entry.platform.surface}</TCell>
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
