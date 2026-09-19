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
import { TextReveal } from "@/components/motion/TextReveal";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { PLATFORM_VAR, count, indexLabel, pct, signedPts } from "@/lib/format";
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

  // Ordered by how readily each surface commits, which is the most legible single axis of
  // difference and puts the table in an order a reader can hold in their head.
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
    <PageShell current="platforms" context="AI ASSISTANTS">
      {/* --- Headline -------------------------------------------------------- */}
      <section className="band band--tight frame">
        <div
          className="split"
          style={{ "--split-a": "1.05fr", "--split-b": "0.95fr", marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <TextReveal
            className="display-1"
            lines={[{ text: "The same question." }, { text: "Five different answers.", em: true }]}
            delay={0.08}
          />

          <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
            <p className="lead">
              Every assistant gets the same shopping scenario, the same product facts and the same
              requirements, with no brand names in the question. {dissenting.length} of the{" "}
              {meta.platformCount} still do not put {leader.brand.name} first.
            </p>
            <p className="body">
              {spread.record.brand.name} is picked in {pct(spread.top.entry.share)} of decisions on{" "}
              {spread.top.platform.name} and {pct(spread.bottom.entry.share)} on{" "}
              {spread.bottom.platform.name}: {spread.top.entry.index.toFixed(2)}× its usual pick
              rate on one assistant, {spread.bottom.entry.index.toFixed(2)}× on another. Which
              assistant a shopper happens to open matters more than most of the differences between
              the brands underneath.
            </p>
            <ProvenanceStamp />
          </div>
        </div>
      </section>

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

      {/* --- Side by side ---------------------------------------------------- */}
      <section className="band" data-surface="dark">
        <SectionHead
          title={<>Every assistant, side by side</>}
          deck="Sorted by how readily each one picks. An assistant that often gives no answer, one that often breaks a requirement, and one that changes its mind on a re-run are three different problems for a shopper. They do not travel together."
          note="We name the AI assistant, not the model version behind it. These are the products as a shopper meets them."
        />

        <ChartFrame
          title="How each assistant behaves"
          caption={{
            n: meta.effectiveN,
            interval: "margin of error on the pick rates; no answer, bad picks and consistency have none published yet",
            method: meta.version,
            extra: [
              `${count(meta.evaluationCount)} tests · ${count(meta.scenarioCount)} questions`,
              `${meta.repeatCount} runs × ${meta.variantCount} wordings of every question`,
            ],
          }}
        >
          <table role="table" className="dt">
            <caption className="visually-hidden">
              How often each AI assistant gives no answer, makes a bad pick and repeats itself, plus
              the brand it picks most and what it weighs most
            </caption>
            <thead>
              <tr>
                <th scope="col">AI assistant</th>
                <th scope="col">No answer</th>
                <th scope="col">Bad picks</th>
                <th scope="col">Consistency</th>
                <th scope="col">Picks most</th>
                <th scope="col">Weighs most</th>
              </tr>
            </thead>
            <tbody>
              {byDecisiveness.map((record) => {
                const top = record.shares[0]!;
                const weight = heaviest(record);
                return (
                  <tr key={record.platform.id}>
                    <td>
                      <Link className="dt__link" href={`/platforms/${record.platform.slug}`}>
                        <strong>{record.platform.name}</strong>
                      </Link>
                      <span className="dt__sub">{record.platform.surface}</span>
                    </td>
                    <td className="tnum">
                      <span className="dt__share">{pct(record.noDecisionRate)}</span>
                      <span className="dt__sub">
                        {signedPts(record.noDecisionRate - overall.noDecisionRate)} vs average
                      </span>
                    </td>
                    <td className="tnum">
                      <span className="dt__share">{pct(record.invalidRate)}</span>
                      <span className="dt__sub">
                        {signedPts(record.invalidRate - overall.invalidRate)} vs average
                      </span>
                    </td>
                    <td className="tnum">
                      <span className="dt__share">{pct(record.stability, 0)}</span>
                      <span className="dt__sub">
                        {signedPts(record.stability - overall.stability)} vs average
                      </span>
                    </td>
                    <td>
                      <Link className="link-quiet" href={`/brands/${top.brand.slug}`}>
                        {top.brand.name}
                      </Link>
                      <span className="dt__sub">
                        {pct(top.share)} · {indexLabel(top.index)}
                      </span>
                    </td>
                    <td>
                      {weight[1]}
                      <span className="dt__sub">
                        {pct(record.platform.weights[weight[0]], 0)} of the decision
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </ChartFrame>

        <p className="body measure" style={{ marginBlockStart: "var(--space-6)" }}>
          The overall index is the average of these five assistants. On its own, it tells a brand
          how it is doing on an assistant nobody actually uses.
        </p>
      </section>

      {/* --- Three failure modes --------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>Not one score. <em>Three different questions.</em></>}
          deck="Giving no answer, breaking a requirement and changing its mind on a re-run are counted out of three different totals. They go wrong for different reasons. Averaging them into one score would hide the only findings worth publishing."
          note="Lower is better in the first two numbers; higher is better in the third. Each one says so rather than leaving it to colour."
        />

        <div className="grid" style={{ "--cols": "3", "--grid-gap": "var(--space-7)" } as React.CSSProperties}>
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
        </div>

        <div style={{ marginBlockStart: "var(--space-7)", maxWidth: "48rem" }}>
          <Callout label="Why there is no single score">
            {byStability[0]!.platform.name} repeats its own answer most reliably, and{" "}
            {byInvalid[0]!.platform.name} respects what the shopper asked for most reliably. They
            are not the same assistant, and neither is the quickest to pick. A single score would
            have to decide which of those three you should care about, and that is your call, not
            ours. These three rates also carry no margin of error at this version: we have not
            settled how to work one out for a rate counted out of a different total, and a made-up
            margin of error is worse than none.
          </Callout>
        </div>
      </section>

      {/* --- What each one weighs -------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>What each assistant actually weighs</>}
          deck="Read from what carried each decision, not from asking an assistant to explain itself. Read down a column to see how much one lever changes depending on where the shopper asked."
          note="Each row adds up to 100%. Every cell prints its number, so the shading is a second cue and never the only one."
        />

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

        <div
          className="cards"
          style={{ "--cols": "5", marginBlockStart: "var(--space-7)" } as React.CSSProperties}
        >
          {byDecisiveness.map((record) => (
            <div key={record.platform.id}>
              <Link
                className="card"
                href={`/platforms/${record.platform.slug}`}
                style={{ blockSize: "100%" }}
              >
                <span
                  className="small__name"
                  style={{ "--chip-color": PLATFORM_VAR[record.platform.id] } as React.CSSProperties}
                >
                  {record.platform.name}
                </span>
                <span className="card__body">{record.platform.temperament}</span>
                <span className="card__foot">
                  {record.platform.surface}
                  <br />
                  version we saw {record.platform.modelSnapshot}
                </span>
              </Link>
            </div>
          ))}
        </div>

        <div style={{ marginBlockStart: "var(--space-6)", maxWidth: "48rem" }}>
          <Callout label="We name the assistant, not the model" tone="limit">
            A version label records which assistant we asked and when. It does not say which model
            answered, which of several models the question went to, or what changed behind the
            scenes between runs. We cannot see any of that, so we do not publish it. Read every
            number here as a statement about{" "}
            <strong>the assistant as a shopper meets it</strong>, never as a score for a model.
          </Callout>
        </div>
      </section>

      {/* --- Provenance ------------------------------------------------------ */}
      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p className="body" style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--step--1)" }}>
          {PRODUCT_NAMING_NOTE} The assistant names are the real products we measure. Every number
          on this page is example data, made up to show how this works. None of it reports how these
          assistants actually behave.
        </p>
      </section>
    </PageShell>
  );
}
