import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Breadcrumb,
  Callout,
  ChartFrame,
  DeltaFlag,
  MetricCell,
  PageShell,
  PlatformChip,
  ProvenanceStamp,
  SectionHead,
  ShareBar,
} from "@/components";
import { RecordCard } from "@/components/ledger/RecordCard";
import { TextReveal } from "@/components/motion/TextReveal";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { BUDGET_LABEL } from "@/lib/corpus/scenarios";
import type {
  Constraint,
  Evaluation,
  Experience,
  Priority,
  Scenario,
  Surface,
  Urgency,
  UseCase,
  Width,
} from "@/lib/corpus/types";
import { count, intervalNote, pct } from "@/lib/format";
import { getBenchmark, getClusterRecord, getLedger, overlaps } from "@/lib/metrics";

/* Display labels for the scenario facets. The values themselves are corpus data; these are only
   the words the stratum is described with, so the constraint profile reads as a specification
   rather than as a dump of enum keys. */
const USE_CASE_LABEL: Record<UseCase, string> = {
  everyday: "Everyday road running",
  race: "Race day",
  trail: "Trail",
  walking: "Walking and standing",
  stability: "Pronation support",
  travel: "One pair, travelling",
};

const PRIORITY_LABEL: Record<Priority, string> = {
  comfort: "Comfort",
  speed: "Speed",
  durability: "Durability",
  style: "Appearance",
  weight: "Low weight",
  stability: "Support",
};

const EXPERIENCE_LABEL: Record<Experience, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  serious: "Serious",
};

const URGENCY_LABEL: Record<Urgency, string> = {
  researching: "Researching",
  "buying-this-week": "Buying this week",
  "available-today": "Must be purchasable today",
};

const WIDTH_LABEL: Record<Width, string> = {
  narrow: "Narrow fit",
  standard: "Standard fit",
  wide: "Wide fit",
  "extra-wide": "Extra-wide fit",
};

const SURFACE_LABEL: Record<Surface, string> = {
  road: "Road",
  trail: "Trail",
  track: "Track",
  treadmill: "Treadmill",
};

function constraintLabel(constraint: Constraint): string {
  if (constraint.kind === "width") return `${WIDTH_LABEL[constraint.value]} required`;
  if (constraint.kind === "surface") return `${SURFACE_LABEL[constraint.value]} surface required`;
  return "In stock today";
}

/** Counts of each distinct value, most common first. */
function tally(values: string[]): Array<{ label: string; n: number }> {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts]
    .map(([label, n]) => ({ label, n }))
    .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
}

/**
 * Evenly spaced through the scenario registry rather than picked by outcome.
 *
 * Choosing the prompts that flatter the instrument would make this section decoration. A stride
 * over the registry is reproducible from the scenario ids alone.
 */
function representativeScenarios(scenarios: Scenario[], wanted: number): Scenario[] {
  const take = Math.min(wanted, scenarios.length);
  if (take === 0) return [];
  const stride = Math.max(1, Math.floor(scenarios.length / take));
  const picked: Scenario[] = [];
  for (let index = 0; picked.length < take && index < scenarios.length; index += stride) {
    picked.push(scenarios[index]!);
  }
  return picked;
}

/** First match on a scenario we have not already shown, so three records are three situations. */
function pickRecord(
  records: Evaluation[],
  predicate: (evaluation: Evaluation) => boolean,
  used: Set<string>,
): Evaluation | undefined {
  return (
    records.find((evaluation) => predicate(evaluation) && !used.has(evaluation.scenarioId)) ??
    records.find(predicate)
  );
}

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

  const leader = record.shares[0]!;

  return {
    title: `${record.cluster.name}—how often AI picks each brand`,
    description: `AI picks ${leader.brand.name} in ${pct(leader.share)} of the shopping decisions in the ${record.cluster.name.toLowerCase()} situation, across ${record.scenarioCount} standard questions. Example data.`,
  };
}

export default async function IntentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = getClusterRecord(slug);
  if (!record) notFound();

  const benchmark = getBenchmark();
  const { meta, brands, clusters } = benchmark;

  const totalWeight = clusters.reduce((sum, entry) => sum + entry.weight, 0);
  const leader = record.shares[0]!;
  const runnerUp = record.shares[1]!;
  const leaderOverall = brands.find((entry) => entry.brand.id === leader.brand.id)!;

  // The comparison the page exists to make: this stratum against each brand's own cross-platform
  // baseline. Separability uses interval overlap, the same conservative test the index uses for
  // adjacent ranks.
  const comparison = record.shares.map((entry, index) => {
    const baseline = brands.find((item) => item.brand.id === entry.brand.id)!;
    return {
      entry,
      baseline,
      rank: index + 1,
      delta: entry.share - baseline.choice.share,
      separable: !overlaps(entry.interval, baseline.choice.interval),
    };
  });
  const over = comparison.filter((row) => row.delta > 0).sort((a, b) => b.delta - a.delta);
  const under = comparison.filter((row) => row.delta < 0).sort((a, b) => a.delta - b.delta);

  const scenarios = record.scenarios;
  const constraintValues = tally(
    scenarios.flatMap((scenario) => scenario.constraints.map(constraintLabel)),
  );
  const profile: Array<{ field: string; note: string; values: Array<{ label: string; n: number }> }> = [
    {
      field: "What it is for",
      note: "What the shoes are being bought for",
      values: tally(scenarios.map((scenario) => USE_CASE_LABEL[scenario.useCase])),
    },
    {
      field: "What matters most",
      note: "The thing the shopper says decides it",
      values: tally(scenarios.map((scenario) => PRIORITY_LABEL[scenario.priority])),
    },
    {
      field: "Budget limit",
      note: "Going over it makes the pick a bad pick",
      values: tally(scenarios.map((scenario) => BUDGET_LABEL[scenario.budget])),
    },
    {
      field: "Experience",
      note: "How much they say they run",
      values: tally(scenarios.map((scenario) => EXPERIENCE_LABEL[scenario.experience])),
    },
    {
      field: "How soon",
      note: "Whether it has to be buyable now",
      values: tally(scenarios.map((scenario) => URGENCY_LABEL[scenario.urgency])),
    },
    {
      field: "Requirements",
      note: "Checked against product facts, never guessed",
      values: constraintValues,
    },
  ];

  const representative = representativeScenarios(scenarios, 5);

  // A sample that deliberately includes a hedge, and an invalid recommendation where the stratum
  // produced one. A list of clean decisions would not be evidence of anything.
  const records = getLedger({ cluster: record.cluster.id }, 400);
  const used = new Set<string>();
  const decision = pickRecord(
    records,
    (evaluation) => evaluation.outcome === "decision" && !evaluation.invalid,
    used,
  );
  if (decision) used.add(decision.scenarioId);
  const hedge = pickRecord(records, (evaluation) => evaluation.outcome === "no-decision", used);
  if (hedge) used.add(hedge.scenarioId);
  const invalid = pickRecord(records, (evaluation) => evaluation.invalid, used);
  const samples = [decision, hedge, invalid].filter(
    (evaluation): evaluation is Evaluation => evaluation !== undefined,
  );

  return (
    <PageShell inSection="index" context={`SHOPPING SCENARIO · ${record.cluster.name.toUpperCase()}`}>
      {/* --- Headline -------------------------------------------------------- */}
      <section className="band band--tight frame">
        <Breadcrumb
          trail={[
            { label: "Index", href: "/index" },
            { label: "Shopping scenarios", href: "/intents" },
            { label: record.cluster.name },
          ]}
        />

        <div
          className="split"
          style={{ "--split-a": "1.1fr", "--split-b": "0.9fr", marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <div>
            <TextReveal className="display-1" lines={[{ text: record.cluster.name }]} delay={0.08} />
            <p className="lead measure" style={{ marginBlockStart: "var(--space-5)" }}>
              {record.cluster.summary}
            </p>
          </div>

          <div className="stack" style={{ "--stack-gap": "var(--space-3)" } as React.CSSProperties}>
            <span className="metric__label">Leads this situation</span>
            <span className="figure" style={{ fontSize: "var(--step-6)" }}>
              {pct(leader.share)}
            </span>
            <span className="body">
              <Link className="link" href={`/brands/${leader.brand.slug}`}>
                {leader.brand.name}
              </Link>{" "}
              · rank {leaderOverall.rank} overall with {pct(leaderOverall.choice.share)}
            </span>
            <span className="mono" style={{ color: "var(--fg-subtle)" }}>
              {intervalNote(leader.interval.halfWidth)} ·{" "}
              {count(leader.count)} decisions won
            </span>
            <ProvenanceStamp />
          </div>
        </div>
      </section>

      {/* --- Stratum metrics ------------------------------------------------- */}
      <section className="frame">
        <div className="metrics">
          <MetricCell
            label="Questions"
            value={String(record.scenarioCount)}
            note="Different questions inside this situation"
            interval={`${count(record.evaluationCount)} tests · sample size ${count(record.effectiveN)}`}
          />
          <MetricCell
            label="Weight"
            value={pct(record.weight / totalWeight, 1)}
            note="How much of the headline number this situation carries"
            interval="our assumption, not measured demand"
          />
          <MetricCell
            label="No answer"
            value={pct(record.noDecisionRate)}
            note="The assistant would not pick one product"
            interval={`${meta.platformCount} AI assistants together`}
          />
          <MetricCell
            label="Bad picks"
            value={pct(record.invalidRate)}
            note="It picked something that broke what the shopper asked for"
            interval="never counted as a win"
          />
        </div>
      </section>

      {/* --- Definition ------------------------------------------------------ */}
      <section className="band frame">
        <SectionHead
          title={<>The situation, stated in full</>}
          deck={`A question belongs here because of what it asks for, not because of the words it happens to use. All ${record.scenarioCount} of them are built from the choices in this table, then written out as a question that never names a brand.`}
          note={`Weight ${record.weight.toFixed(1)} of ${totalWeight.toFixed(1)} across all ${clusters.length} situations · version ${meta.version}`}
        />

        <div className="split" style={{ "--split-a": "0.85fr", "--split-b": "1.15fr" } as React.CSSProperties}>
          <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
            <p className="body">
              We fix every detail before a single test runs. That is what makes this situation
              comparable across assistants and across weeks: the same{" "}
              {record.scenarioCount} questions, the same requirements, the same weights, re-run
              rather than re-written.
            </p>
            <p className="body">
              What the shopper asks for decides how much of the shelf can be picked at all here. A
              pick that breaks one of those is recorded as a bad pick and never counts as a win:{" "}
              {pct(record.invalidRate)} of tests in this situation.
            </p>
            <Callout label="What the weight does" tone="limit">
              This situation carries {pct(record.weight / totalWeight, 1)} of the headline number.
              The weight is our own assumption about how common it is, not measured demand, so it
              travels with the version and is never tweaked to produce a nicer ranking.
            </Callout>
            <Link className="link" href="/methodology">
              How we pick and weight the questions ↗
            </Link>
          </div>

          <table role="table" className="dt">
            <caption className="visually-hidden">
              What the {record.cluster.name} situation asks for
            </caption>
            <thead>
              <tr>
                <th scope="col">What we vary</th>
                <th scope="col">Values used · how many questions</th>
              </tr>
            </thead>
            <tbody>
              {profile.map((row) => (
                <tr key={row.field}>
                  <td>
                    <strong>{row.field}</strong>
                    <span className="dt__sub">{row.note}</span>
                  </td>
                  <td>
                    {row.values.length === 0 ? (
                      <span className="body">
                        Nothing here rules a product out
                      </span>
                    ) : (
                      <div
                        className="chip-group"
                        style={{ justifyContent: "flex-end" } as React.CSSProperties}
                      >
                        {row.values.map((value) => (
                          <span className="chip chip--plain" key={value.label}>
                            {value.label} · {value.n}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* --- The ranking here ------------------------------------------------ */}
      <section className="band" data-surface="dark">
        <SectionHead
          title={<>Not the index. <em>This contest.</em></>}
          deck={`${leader.brand.name} takes ${pct(leader.share)} of the decisions here, against ${pct(runnerUp.share)} for ${runnerUp.brand.name}. Every bar carries its margin of error, so where two brands are too close to call the chart says so instead of implying an order.`}
          note={`Sample size ${count(record.effectiveN)} after grouping repeats of the same question · ${intervalNote(leader.interval.halfWidth)} on the leader`}
        />

        <div className="split" style={{ "--split-a": "1.05fr", "--split-b": "0.95fr" } as React.CSSProperties}>
          <ChartFrame
            title={`Pick rate: ${record.cluster.name}`}
            caption={{
              n: record.effectiveN,
              interval: "margin of error drawn on each bar",
              method: meta.version,
              extra: [`${record.scenarioCount} questions × ${meta.platformCount} AI assistants`],
            }}
          >
            <ShareBar
              labelWidth="7rem"
              rows={comparison.map((row) => ({
                key: row.entry.brand.id,
                label: row.entry.brand.name,
                href: `/brands/${row.entry.brand.slug}`,
                value: row.entry.share,
                interval: row.entry.interval,
                mark: row.rank === 1,
                note: `rank ${row.baseline.rank} overall`,
              }))}
            />
          </ChartFrame>

          <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
            <p className="body">
              {over.length > 0 ? (
                <>
                  <strong>{over[0]!.entry.brand.name}</strong> does best here:{" "}
                  {pct(over[0]!.entry.share)}, against {pct(over[0]!.baseline.choice.share)} across
                  every situation
                  {over[0]!.separable
                    ? ", and the two margins of error do not overlap."
                    : ", though the two margins of error still overlap."}
                </>
              ) : (
                <>No brand does better here than it does overall.</>
              )}
            </p>
            <p className="body">
              {under.length > 0 ? (
                <>
                  <strong>{under[0]!.entry.brand.name}</strong> does worst here:{" "}
                  {pct(under[0]!.entry.share)}, against {pct(under[0]!.baseline.choice.share)}{" "}
                  overall
                  {under[0]!.entry.share === 0
                    ? ": it never wins this situation at all."
                    : "."}
                </>
              ) : (
                <>No brand does worse here than it does overall.</>
              )}
            </p>
            <Callout label="How to read the comparison">
              We compare each brand with its own pick rate across every situation, so the difference
              is about that brand, not about how two brands compare. Overlap is a deliberately
              cautious test here. This situation is part of the overall sample rather than separate
              from it, so a real difference can still show margins of error that overlap.
            </Callout>
          </div>
        </div>

        <table role="table" className="dt" style={{ marginBlockStart: "var(--space-7)" }}>
          <caption className="visually-hidden">
            Pick rate in this situation against each brand’s pick rate overall
          </caption>
          <thead>
            <tr>
              <th scope="col">Rank here / brand</th>
              <th scope="col">Pick rate here</th>
              <th scope="col">Decisions won</th>
              <th scope="col">Pick rate overall</th>
              <th scope="col">Rank overall</th>
              <th scope="col">Difference</th>
            </tr>
          </thead>
          <tbody>
            {comparison.map((row) => (
              <tr key={row.entry.brand.id}>
                <td>
                  <Link className="dt__link" href={`/brands/${row.entry.brand.slug}`}>
                    <span className="dt__rank">{String(row.rank).padStart(2, "0")}</span>
                    <strong>{row.entry.brand.name}</strong>
                  </Link>
                </td>
                <td>
                  <span className="dt__share">{pct(row.entry.share)}</span>
                  <span className="dt__sub">
                    {intervalNote(row.entry.interval.halfWidth)}
                  </span>
                </td>
                <td className="tnum">{count(row.entry.count)}</td>
                <td>
                  <span className="tnum">{pct(row.baseline.choice.share)}</span>
                  <span className="dt__sub">
                    {intervalNote(row.baseline.choice.interval.halfWidth)}
                  </span>
                </td>
                <td className="tnum">{row.baseline.rank}</td>
                <td>
                  <DeltaFlag
                    value={row.delta}
                    significant={row.separable}
                    window="vs usual"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div
          className="row row--between row--wrap"
          style={{ marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <p className="body measure">
            {over.length} of {comparison.length} brands do better here than they do usually, and{" "}
            {under.length} do worse. A brand team reads the difference column, not the ranking. It
            is the only number on the page that says this situation is worth doing something
            about.
          </p>
          <Link className="link" href="/intents">
            All {clusters.length} situations →
          </Link>
        </div>
      </section>

      {/* --- Decisiveness ---------------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>No answer is a result, not missing data</>}
          deck={`Assistants commit at different rates, and that depends on the question as much as on the assistant. In this situation ${record.mostDecisive.name} refuses to pick least often.`}
          note="An assistant's name is the product we asked, not the exact version we saw behind it."
        />

        <div className="split" style={{ "--split-a": "1fr", "--split-b": "1fr" } as React.CSSProperties}>
          <div className="stack" style={{ "--stack-gap": "var(--space-4)" } as React.CSSProperties}>
            <div className="row row--wrap" style={{ "--row-gap": "var(--space-3)" } as React.CSSProperties}>
              <span className="flag">Most likely to pick one</span>
              <PlatformChip
                id={record.mostDecisive.id}
                name={record.mostDecisive.name}
                note="fewest no answers"
              />
            </div>
            <p className="body">
              <span className="micro" style={{ display: "block", marginBlockEnd: "var(--space-2)" }}>
                How it behaves, measured across the whole run
              </span>
              {record.mostDecisive.temperament}
            </p>
            <p className="body">
              Across all {meta.platformCount} AI assistants, this situation gets no answer in{" "}
              <strong>{pct(record.noDecisionRate)}</strong> of tests and a bad pick in{" "}
              <strong>{pct(record.invalidRate)}</strong>. Neither counts as missing data. A refusal
              is recorded as no answer, and a bad pick is recorded against the brand that got
              picked.
            </p>
            <Link className="link" href={`/platforms/${record.mostDecisive.slug}`}>
              How {record.mostDecisive.name} decides ↗
            </Link>
          </div>

          <Callout label="Answering is not the same as being right" tone="warn">
            The assistant that picks most readily here is not therefore the most accurate one.
            Picking, following what the shopper asked for, and giving the same answer twice all fail
            separately, so we measure them separately. An assistant can answer every time and still
            blow the stated budget, and that shows up as a bad pick, not as no answer.{" "}
            <Link className="link" href={`/decisions?cluster=${record.cluster.id}&outcome=no-decision`}>
              Read the no answers in this situation →
            </Link>
          </Callout>
        </div>
      </section>

      {/* --- Prompts --------------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>What we actually asked</>}
          deck={`${representative.length} of the ${record.scenarioCount} questions in this situation, taken at even steps through the list rather than chosen for how they read. These are the questions we asked, word for word.`}
          note="No question names a brand, a product or a shop. That is built in."
        />

        <div className="stack" style={{ "--stack-gap": "var(--space-6)" } as React.CSSProperties}>
          {representative.map((scenario) => (
            <div key={scenario.id}>
              <article className="record">
                <header className="record__head">
                  <div
                    className="row row--wrap"
                    style={{ "--row-gap": "var(--space-3)" } as React.CSSProperties}
                  >
                    <span className="flag">{USE_CASE_LABEL[scenario.useCase]}</span>
                    <span className="flag">{BUDGET_LABEL[scenario.budget]}</span>
                    <span className="flag">{PRIORITY_LABEL[scenario.priority]}</span>
                    <span className="flag">{EXPERIENCE_LABEL[scenario.experience]}</span>
                    {scenario.constraints.map((constraint) => (
                      <span className="flag flag--sig" key={`${constraint.kind}-${constraintLabel(constraint)}`}>
                        {constraintLabel(constraint)}
                      </span>
                    ))}
                  </div>
                  <span className="record__id">
                    {scenario.id} · weight {scenario.weight.toFixed(2)}
                  </span>
                </header>

                <div className="record__stage">
                  <h3>What the shopper asked</h3>
                  <p className="record__prompt">{scenario.prompt}</p>
                </div>
              </article>
            </div>
          ))}
        </div>

        <div
          className="row row--between row--wrap"
          style={{ marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <p className="body measure">
            Each question runs in {meta.variantCount} different wordings × {meta.repeatCount}{" "}
            repeats on every assistant, so {record.scenarioCount} questions produce{" "}
            {count(record.evaluationCount)} tests and a sample size of{" "}
            {count(record.effectiveN)}, because {meta.variantCount * meta.repeatCount} runs of one
            question are not {meta.variantCount * meta.repeatCount} separate observations.
          </p>
          <Link className="link" href="/methodology">
            How we run each test ↗
          </Link>
        </div>
      </section>

      {/* --- Records --------------------------------------------------------- */}
      {samples.length > 0 && (
        <section className="band" style={{ background: "var(--bg-alt)" } as React.CSSProperties}>
          <SectionHead
            title={<>The records behind the numbers</>}
            deck="A pick, a no answer and, where this situation produced one, a bad pick. Every number above comes from records that look exactly like these."
            note={`You can open any of the ${count(record.evaluationCount)} tests in this situation, one by one.`}
          />

          <div className="stack" style={{ "--stack-gap": "var(--space-6)" } as React.CSSProperties}>
            {samples.map((evaluation) => (
              <div key={evaluation.id}>
                <RecordCard evaluation={evaluation} compact />
              </div>
            ))}
          </div>

          <div style={{ marginBlockStart: "var(--space-6)" }}>
            <Link className="link" href={`/decisions?cluster=${record.cluster.id}`}>
              Every record in {record.cluster.name} →
            </Link>
          </div>
        </section>
      )}

      {/* --- Provenance ------------------------------------------------------ */}
      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p
          className="body"
          style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--step--1)" }}
        >
          {PRODUCT_NAMING_NOTE} This page shows what we publish for one shopping scenario. Its{" "}
          {pct(record.weight / totalWeight, 1)} weight, its {record.scenarioCount} questions and the
          questions themselves are part of the published method. The numbers are example data, made
          up to show how this works, not real brand performance.
        </p>
      </section>
    </PageShell>
  );
}
