import type { Metadata } from "next";
import Link from "next/link";
import {
  Callout,
  ChartFrame,
  MetricCell,
  PageShell,
  ProvenanceStamp,
  SectionHead,
  ShareBar,
} from "@/components";
import { Band, Grid, Split, Stack } from "@/components/layout";
import { TextReveal } from "@/components/motion/TextReveal";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { count, indexLabel, intervalNote, pct, signedPts } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";

/**
 * The six terms a decision function weighs, in the order the platform record stores them.
 * Each carries a plain-language gloss because "evidence" and "fit" are jargon until they are
 * defined against something a buyer would actually say.
 */
const WEIGHTS = [
  ["fit", "Fit", "requirement match"],
  ["price", "Price", "budget fit"],
  ["evidence", "Evidence", "documented record"],
  ["availability", "Availability", "purchasable now"],
  ["style", "Style", "appearance"],
  ["brand", "Brand", "familiarity"],
] as const;

type WeightKey = (typeof WEIGHTS)[number][0];

export function generateMetadata(): Metadata {
  const { meta } = getBenchmark();

  return {
    title: "How each AI assistant decides",
    description: `How often ${meta.platformCount} AI assistants give no answer, make a bad pick and repeat themselves, plus what each one weighs. Measured over ${count(meta.validDecisionCount)} valid ${meta.category.toLowerCase()} decisions. Example data, version ${meta.version}.`,
  };
}

export default function PlatformsPage() {
  const benchmark = getBenchmark();
  const { meta, platforms, brands, overall } = benchmark;

  const leader = brands[0]!;
  const dissenting = platforms.filter(
    (record) => record.shares[0]!.brand.id !== leader.brand.id,
  );

  // The headline is a reading of the table directly beneath it, not a slogan. "Five different
  // answers" would be a claim the first column disproves the moment a reader counts the names in
  // it, and a page whose argument is "publish the number, not the story" cannot open with a story.
  const distinctAnswers = new Set(platforms.map((record) => record.shares[0]!.brand.id)).size;
  const NUMBER_WORD = ["no", "One", "Two", "Three", "Four", "Five", "Six", "Seven"] as const;
  const word = (value: number) => NUMBER_WORD[value] ?? String(value);

  // Grouped by the brand each assistant puts first, so how many agree — and how many do not — is
  // the shape of the column rather than something the reader has to count.
  const byAnswer = [...platforms].sort(
    (a, b) =>
      a.shares[0]!.brand.name.localeCompare(b.shares[0]!.brand.name) ||
      b.shares[0]!.share - a.shares[0]!.share,
  );

  // Ordered by how readily each surface commits, which is the most legible single axis of
  // difference and puts the bars in an order a reader can hold in their head.
  const byDecisiveness = [...platforms].sort((a, b) => a.noDecisionRate - b.noDecisionRate);
  const byInvalid = [...platforms].sort((a, b) => a.invalidRate - b.invalidRate);
  const byStability = [...platforms].sort((a, b) => b.stability - a.stability);

  // The brand whose fate depends most on which surface is asked. This is the argument for
  // measuring platforms separately at all, stated as one number.
  const spread = brands
    .map((record) => {
      const entries = platforms.map((platformRecord) => ({
        platform: platformRecord.platform,
        entry: platformRecord.shares.find((share) => share.brand.id === record.brand.id)!,
      }));
      const top = entries.reduce((best, item) => (item.entry.index > best.entry.index ? item : best));
      const bottom = entries.reduce((worst, item) => (item.entry.index < worst.entry.index ? item : worst));
      return { record, top, bottom, gap: top.entry.share - bottom.entry.share };
    })
    .sort((a, b) => b.gap - a.gap)[0]!;

  const peakWeight = Math.max(
    ...platforms.flatMap((record) => WEIGHTS.map(([key]) => record.platform.weights[key])),
  );

  const heaviest = (record: (typeof platforms)[number]): readonly [WeightKey, string, string] =>
    WEIGHTS.reduce((best, entry) =>
      record.platform.weights[entry[0]] > record.platform.weights[best[0]] ? entry : best,
    );

  return (
    <PageShell current="platforms">
      {/* --- Headline -------------------------------------------------------- */}
      <Band pad="flush" gap={6} style={{ paddingBlock: "var(--space-8) var(--space-7)" }}>
        <Split ratio="evidence">
          <TextReveal
            className="display-1"
            lines={[
              { text: `${word(meta.platformCount)} assistants.` },
              {
                text:
                  distinctAnswers === 1
                    ? "One answer, every time."
                    : `${word(distinctAnswers)} different answers.`,
                em: true,
              },
            ]}
          />

          <Stack gap={5}>
            <p className="lead">
              Every assistant gets the same shopping scenario, the same product facts and the same
              requirements, with no brand names in the question. {word(dissenting.length)} of the{" "}
              {word(meta.platformCount).toLowerCase()} still do not put {leader.brand.name} first.
            </p>
            <ProvenanceStamp />
          </Stack>
        </Split>
      </Band>

      {/* --- The disagreement, first ------------------------------------------
          This is the page's one question, so it is the first thing under the headline. Everything
          below it — the three failure rates, the weights — explains why the column of names is not
          all the same name. */}
      <Band surface="dark" width="bleed" pad="tight" gap={6}>
        <ChartFrame
          title="Who each assistant picks first"
          caption={{
            n: meta.effectiveN,
            interval: "margin of error on each share, printed beside it",
            method: meta.version,
            extra: [
              `${count(meta.evaluationCount)} tests · ${count(meta.scenarioCount)} questions`,
              `${meta.repeatCount} runs × ${meta.variantCount} wordings of every question`,
              "grouped by the brand each assistant puts first",
            ],
          }}
        >
          <table role="table" className="dt">
            <caption className="visually-hidden">
              The brand each AI assistant picks most often, how often it picks it, how that compares
              with the brand’s rate across all five assistants, and which brand came second
            </caption>
            <thead>
              <tr>
                <th scope="col">AI assistant</th>
                <th scope="col">Picks first</th>
                <th scope="col">Share of its decisions</th>
                <th scope="col">Runner-up</th>
              </tr>
            </thead>
            <tbody>
              {byAnswer.map((record) => {
                const top = record.shares[0]!;
                const second = record.shares[1];
                return (
                  <tr key={record.platform.id}>
                    <td>
                      <Link className="dt__link" href={`/platforms/${record.platform.slug}`}>
                        <strong>{record.platform.name}</strong>
                      </Link>
                      {/* The version label we saw lives on the assistant's own page. Carried here
                          too it doubled the width of the column that stays put when this table
                          scrolls sideways on a phone, which pushed the one column the page exists
                          for — the name each assistant picks — off the screen. */}
                      <span className="dt__sub">{record.platform.surface}</span>
                    </td>
                    <td>
                      <Link className="dt__link" href={`/brands/${top.brand.slug}`}>
                        {top.brand.name}
                      </Link>
                      <span className="dt__sub">{indexLabel(top.index)}</span>
                    </td>
                    <td className="tnum">
                      <span className="dt__share">{pct(top.share)}</span>
                      <span className="dt__sub">{intervalNote(top.interval.halfWidth)}</span>
                    </td>
                    <td>
                      {second ? (
                        <>
                          <Link className="link-quiet" href={`/brands/${second.brand.slug}`}>
                            {second.brand.name}
                          </Link>
                          <span className="dt__sub">
                            {pct(second.share)} · {signedPts(second.share - top.share)} behind
                          </span>
                        </>
                      ) : (
                        <span aria-hidden="true">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ChartFrame>

        <p className="body measure">
          {spread.record.brand.name} is picked in {pct(spread.top.entry.share)} of decisions on{" "}
          {spread.top.platform.name} and {pct(spread.bottom.entry.share)} on{" "}
          {spread.bottom.platform.name}. Which assistant a shopper happens to open matters more than
          most of the differences between the brands underneath — which is why the overall index,
          the average of these five, tells a brand how it is doing on an assistant nobody uses.
        </p>
      </Band>

      {/* --- Instrument readings --------------------------------------------- */}
      <section className="frame">
        <div className="metrics">
          <MetricCell
            label="No answer"
            value={pct(overall.noDecisionRate)}
            note="Answered without picking one"
            interval="out of every test that ran"
          />
          <MetricCell
            label="Bad picks"
            value={pct(overall.invalidRate)}
            note="Picked what the shopper ruled out"
            interval="out of every pick made"
          />
          <MetricCell
            label="Consistency"
            value={pct(overall.stability, 0)}
            note="Same winner comes back"
            interval={`${count(overall.stabilityCells)} repeated cells`}
          />
          <MetricCell
            label="Failed runs"
            value={pct(overall.providerFailureRate, 2)}
            note="Left out of every number"
            interval={`${count(meta.evaluationCount)} tests attempted`}
          />
        </div>
      </section>

      {/* --- Three failure modes --------------------------------------------- */}
      <Band surface="sunken" width="bleed" pad="tight">
        <SectionHead
          title={<>Not one score. <em>Three different questions.</em></>}
          deck="Giving no answer, breaking a requirement and changing its mind on a re-run are counted out of three different totals and go wrong for different reasons. Averaging them into one score would hide the only findings worth publishing."
          note="Lower is better in the first two; higher is better in the third. Each one says so rather than leaving it to colour."
        />

        <Stack gap={6}>
          <Grid cols={3} gap={7}>
            <ChartFrame
              title="Answers without picking one"
              aside={<span className="flag">lower is better</span>}
              caption={{
                n: meta.effectiveN,
                interval: "margin of error drawn on each bar",
                method: meta.version,
                extra: ["out of every test that ran"],
              }}
            >
              <ShareBar
                labelWidth="6.5rem"
                rows={byDecisiveness.map((record) => ({
                  key: record.platform.id,
                  label: record.platform.name,
                  href: `/platforms/${record.platform.slug}`,
                  value: record.noDecisionRate,
                  interval: record.noDecisionInterval,
                  note: `${signedPts(record.noDecisionRate - overall.noDecisionRate)} vs average`,
                }))}
              />
            </ChartFrame>

            <ChartFrame
              title="Picks what the shopper ruled out"
              aside={<span className="flag">lower is better</span>}
              caption={{
                n: meta.effectiveN,
                interval: "margin of error drawn on each bar",
                method: meta.version,
                extra: ["out of every pick that assistant made"],
              }}
            >
              <ShareBar
                labelWidth="6.5rem"
                rows={byInvalid.map((record) => ({
                  key: record.platform.id,
                  label: record.platform.name,
                  href: `/platforms/${record.platform.slug}`,
                  value: record.invalidRate,
                  interval: record.invalidInterval,
                  note: `${signedPts(record.invalidRate - overall.invalidRate)} vs average`,
                }))}
              />
            </ChartFrame>

            <ChartFrame
              title="Same question, same answer"
              aside={<span className="flag">higher is better</span>}
              caption={{
                n: overall.stabilityCells,
                interval: "no margin of error: this is an average across cells, not a rate",
                method: meta.version,
                extra: ["out of every repeated scenario × wording cell", "bars scaled to 100%"],
              }}
            >
              <ShareBar
                labelWidth="6.5rem"
                digits={0}
                max={1}
                rows={byStability.map((record) => ({
                  key: record.platform.id,
                  label: record.platform.name,
                  href: `/platforms/${record.platform.slug}`,
                  value: record.stability,
                  note: `${signedPts(record.stability - overall.stability)} vs average`,
                }))}
              />
            </ChartFrame>
          </Grid>

          <div style={{ maxWidth: "48rem" }}>
            <Callout label="Why there is no single score">
              {byStability[0]!.platform.name} repeats its own answer most reliably,{" "}
              {byInvalid[0]!.platform.name} respects what the shopper asked for most reliably, and
              neither is the quickest to pick. Which of the three matters is your call, not ours.
              None of these three rates carries a margin of error at this version: we have not
              settled how to work one out for a rate counted out of a different total, and a made-up
              margin of error is worse than none.
            </Callout>
          </div>
        </Stack>
      </Band>

      {/* --- What each one weighs -------------------------------------------- */}
      <Band pad="tight">
        <SectionHead
          title={<>Why they <em>don’t</em> agree</>}
          deck="Read from what carried each decision, not from asking an assistant to explain itself. Read down a column to see how much one lever moves depending on where the shopper asked."
          note="Each row adds up to 100%. Every cell prints its number, so the shading is a second cue and never the only one."
        />

        <Stack gap={6}>
          <ChartFrame
            title="What each assistant weighs"
            caption={{
              n: meta.effectiveN,
              interval: "no margin of error: these weights describe behaviour, not an estimated rate",
              method: meta.version,
              extra: [`${count(meta.validDecisionCount)} valid decisions behind them`],
            }}
          >
            <table role="table" className="matrix">
              <caption className="visually-hidden">
                How much each thing counted toward the decision, for every AI assistant
              </caption>
              <thead>
                <tr>
                  <th scope="col">AI assistant</th>
                  {WEIGHTS.map(([key, label]) => (
                    <th scope="col" key={key}>
                      {label}
                    </th>
                  ))}
                  <th scope="col">Weighs most</th>
                </tr>
              </thead>
              <tbody>
                {byDecisiveness.map((record) => {
                  const weight = heaviest(record);
                  return (
                    <tr key={record.platform.id}>
                      <th scope="row">
                        <Link className="link-quiet" href={`/platforms/${record.platform.slug}`}>
                          {record.platform.name}
                        </Link>
                      </th>
                      {WEIGHTS.map(([key]) => (
                        <td
                          key={key}
                          style={{ "--heat": record.platform.weights[key] / peakWeight } as React.CSSProperties}
                        >
                          {pct(record.platform.weights[key], 0)}
                        </td>
                      ))}
                      <td className="mono">{weight[1]}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </ChartFrame>

          <div style={{ maxWidth: "48rem" }}>
            <Callout label="We name the assistant, not the model" tone="limit">
              A version label records which assistant we asked and when. It does not say which model
              answered, which of several the question went to, or what changed behind the scenes
              between runs. We cannot see any of that, so we do not publish it. Each
              assistant&rsquo;s page carries the label we saw. Read every number here as a
              statement about{" "}
              <strong>the assistant as a shopper meets it</strong>, never as a score for a model.
            </Callout>
          </div>
        </Stack>
      </Band>

      {/* --- Provenance ------------------------------------------------------ */}
      <Band pad="flush" gap={4} style={{ paddingBlock: "var(--space-7)" }}>
        <ProvenanceStamp variant="block" />
        <p className="body body--note">
          {PRODUCT_NAMING_NOTE} The assistant names are the real products we measure. Every number
          on this page is example data, made up to show how this works. None of it reports how these
          assistants actually behave.
        </p>
      </Band>
    </PageShell>
  );
}
