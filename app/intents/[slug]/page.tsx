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
  ProvenanceStamp,
  SectionHead,
  ShareBar,
} from "@/components";
import { Band, Grid, Split, Stack } from "@/components/layout";
import { TextReveal } from "@/components/motion/TextReveal";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { BUDGET_LABEL } from "@/lib/corpus/scenarios";
import type {
  Constraint,
  Experience,
  Priority,
  Scenario,
  Surface,
  Urgency,
  UseCase,
  Width,
} from "@/lib/corpus/types";
import { count, intervalNote, pct } from "@/lib/format";
import { getBenchmark, getClusterRecord, overlaps } from "@/lib/metrics";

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

  const representative = representativeScenarios(scenarios, 3);

  return (
    <PageShell inSection="index">
      {/* --- Headline -------------------------------------------------------- */}
      <Band pad="tight" gap={6}>
        <Breadcrumb
          trail={[
            { label: "Index", href: "/index" },
            { label: "Shopping scenarios", href: "/intents" },
            { label: record.cluster.name },
          ]}
        />

        <Split ratio="evidence">
          <Stack gap={5}>
            <TextReveal className="display-1" lines={[{ text: record.cluster.name }]} delay={0.08} />
            <p className="lead measure">{record.cluster.summary}</p>
          </Stack>

          <Stack gap={3}>
            <span className="metric__label">Leads this situation</span>
            <span className="figure figure--display">
              {pct(leader.share)}
            </span>
            <span className="body">
              <Link className="link" href={`/brands/${leader.brand.slug}`}>
                {leader.brand.name}
              </Link>{" "}
              · rank {leaderOverall.rank} overall with {pct(leaderOverall.choice.share)}
            </span>
            <span className="mono mono--quiet">
              {intervalNote(leader.interval.halfWidth)} ·{" "}
              {count(leader.count)} decisions won
            </span>
            <ProvenanceStamp />
          </Stack>
        </Split>
      </Band>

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

      {/* --- What this situation is -------------------------------------------

        The definition table and the sample prompts used to be two sections, and between them they
        spent 700 words re-explaining how the corpus is built — which is `/methodology`'s job and is
        one link away. What is left is the two things only this page has: what the situation asks
        for, and the questions it actually asked.
      */}
      <Band gap={6}>
        <SectionHead
          title={<>The situation, stated in full</>}
          deck={`A question belongs here because of what it asks for, not the words it uses. All ${record.scenarioCount} are built from the choices in this table, then written out so they never name a brand. A pick that breaks one of these requirements is a bad pick and never counts as a win.`}
          note={`Weight ${record.weight.toFixed(1)} of ${totalWeight.toFixed(1)} across all ${clusters.length} situations — our own assumption about how common it is, not measured demand, fixed with the version · ${meta.version}`}
        />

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

        {/* The prompts themselves, verbatim. Side by side rather than stacked, and without the
            flag row each one used to carry — that row restated the table directly above it, facet
            for facet. */}
        <Grid cols={3} gap={5}>
          {representative.map((scenario) => (
            <Stack gap={3} key={scenario.id}>
              <p className="record__prompt">{scenario.prompt}</p>
              <span className="mono mono--quiet">
                {scenario.id} · weight {scenario.weight.toFixed(2)}
              </span>
            </Stack>
          ))}
        </Grid>

        <div className="row row--between row--wrap">
          <p className="body measure">
            {representative.length} of the {record.scenarioCount} questions, taken at even steps
            through the list rather than chosen for how they read. Each runs in{" "}
            {meta.variantCount} wordings × {meta.repeatCount} repeats on every assistant, so{" "}
            {record.scenarioCount} questions produce {count(record.evaluationCount)} tests and a
            sample size of {count(record.effectiveN)} — because{" "}
            {meta.variantCount * meta.repeatCount} runs of one question are not{" "}
            {meta.variantCount * meta.repeatCount} separate observations.
          </p>
          <Link className="link" href="/methodology">
            How we run each test ↗
          </Link>
        </div>
      </Band>

      {/* --- The ranking here ------------------------------------------------ */}
      <Band surface="dark" width="bleed">
        <SectionHead
          title={<>Not the index. <em>This contest.</em></>}
          deck={`${leader.brand.name} takes ${pct(leader.share)} of the decisions here, against ${pct(runnerUp.share)} for ${runnerUp.brand.name}. Every bar carries its margin of error, so where two brands are too close to call the chart says so instead of implying an order.`}
          note={`Sample size ${count(record.effectiveN)} after grouping repeats of the same question · ${intervalNote(leader.interval.halfWidth)} on the leader`}
        />

        <Stack gap={7}>
          <Split ratio="evidence">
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

            {/* One callout, not two sections. It carries both things a reader needs to not
                misread the table: what the difference column is compared against, and that a
                refusal and a bad pick are results rather than missing data. */}
            <Callout label="How to read this">
              The difference column compares each brand with its own pick rate across every
              situation, so it is about that brand, not about how two brands compare. Overlap is a
              cautious test here: this situation is part of the overall sample rather than separate
              from it, so a real difference can still show margins of error that overlap. Across
              all {meta.platformCount} assistants this situation gets no answer in{" "}
              <strong>{pct(record.noDecisionRate)}</strong> of tests and a bad pick in{" "}
              <strong>{pct(record.invalidRate)}</strong>. Neither is missing data: a refusal is
              recorded as no answer, and a bad pick is recorded against the brand that got picked,
              never as a win.
            </Callout>
          </Split>

          <table role="table" className="dt">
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
        </Stack>

        <div className="row row--between row--wrap">
          <p className="body measure">
            {over.length} of {comparison.length} brands do better here than they do usually, and{" "}
            {under.length} do worse. A brand team reads the difference column, not the ranking.
          </p>
          <Link className="link" href="/intents">
            All {clusters.length} situations →
          </Link>
        </div>
      </Band>

      {/* --- Where to go next -------------------------------------------------

        Three sections used to sit here: which assistant refuses least often (that is
        `/platforms`' question), the prompts as full record cards (they are above now, without the
        flag rows that restated the definition table), and three decision records in full
        (`/decisions` owns what a record is, and they cost 3.5 screens). The caveats they carried —
        a refusal is a result, a bad pick never counts as a win — are in the metric strip and in
        the callout beside the ranking, where they are read with the numbers they qualify.
      */}
      <Band pad="tight" gap={4}>
        <div className="row row--between row--wrap">
          <p className="body measure">
            Every number here opens into the {count(record.evaluationCount)} tests behind it, one
            by one — the no answers and the bad picks as well as the picks.
          </p>
          <div className="row row--wrap" style={{ "--row-gap": "var(--space-5)" } as React.CSSProperties}>
            <Link className="link" href={`/decisions?cluster=${record.cluster.id}`}>
              Every record in {record.cluster.name} →
            </Link>
            <Link className="link" href={`/decisions?cluster=${record.cluster.id}&outcome=no-decision`}>
              The no answers →
            </Link>
            <Link className="link" href="/platforms">
              How the assistants differ ↗
            </Link>
          </div>
        </div>
      </Band>

      {/* --- Provenance ------------------------------------------------------ */}
      <Band pad="tight" gap={4}>
        <ProvenanceStamp variant="block" />
        <p className="body body--note">
          {PRODUCT_NAMING_NOTE} This page shows what we publish for one shopping scenario. Its{" "}
          {pct(record.weight / totalWeight, 1)} weight, its {record.scenarioCount} questions and the
          questions themselves are part of the published method. The numbers are example data, made
          up to show how this works, not real brand performance.
        </p>
      </Band>
    </PageShell>
  );
}
