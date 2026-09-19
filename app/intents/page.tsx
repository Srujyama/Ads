import type { Metadata } from "next";
import Link from "next/link";
import {
  Breadcrumb,
  ChartFrame,
  DeltaFlag,
  IntentGrid,
  MetricCell,
  PageShell,
  ProvenanceStamp,
  SectionHead,
} from "@/components";
import { Band, Split, Stack } from "@/components/layout";
import { TextReveal } from "@/components/motion/TextReveal";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { count, pct, pts } from "@/lib/format";
import { getBenchmark, overlaps } from "@/lib/metrics";

export function generateMetadata(): Metadata {
  const { meta, clusters } = getBenchmark();

  return {
    title: `Shopping scenarios—${clusters.length} of them`,
    description: `The ${meta.category.toLowerCase()} index split into ${clusters.length} shopping scenarios, across ${count(meta.scenarioCount)} standard questions. Different requirements, different shortlists, different winners. Example data.`,
  };
}

export default function IntentsPage() {
  const benchmark = getBenchmark();
  const { meta, brands, clusters } = benchmark;

  const leader = brands[0]!;
  const ledByLeader = clusters.filter(
    (record) => record.shares[0]?.brand.id === leader.brand.id,
  ).length;
  const distinctLeaders = new Set(clusters.map((record) => record.shares[0]!.brand.id)).size;

  // A brand's best and worst situation. The distance between them is the thing the headline
  // average destroys, so it is the figure this page leads with.
  const swings = brands.map((record) => {
    const ordered = clusters
      .map((entry) => ({
        cluster: entry.cluster,
        share: entry.shares.find((share) => share.brand.id === record.brand.id)!.share,
      }))
      .sort((a, b) => b.share - a.share);
    return { brand: record.brand, best: ordered[0]!, worst: ordered[ordered.length - 1]! };
  });
  const widest = swings.reduce((worst, entry) =>
    entry.best.share - entry.worst.share > worst.best.share - worst.worst.share ? entry : worst,
  );

  const cells = clusters.length * brands.length;
  const shutOut = clusters.flatMap((record) => record.shares).filter((share) => share.share === 0)
    .length;
  const notSeparable = clusters.filter((record) =>
    overlaps(record.shares[0]!.interval, record.shares[1]!.interval),
  ).length;

  const totalWeight = clusters.reduce((sum, record) => sum + record.weight, 0);

  return (
    <PageShell inSection="index">
      {/* --- Headline -------------------------------------------------------- */}
      <Band pad="tight" gap={6}>
        <Breadcrumb
          trail={[
            { label: "Index", href: "/index" },
            { label: meta.category, href: "/index" },
            { label: "Shopping scenarios" },
          ]}
        />

        <Split ratio="evidence">
          <Stack gap={5}>
            <TextReveal
              className="display-1"
              lines={[{ text: "One ranking," }, { text: "twelve contests.", em: true }]}
              delay={0.08}
            />
            <p className="lead measure">
              The index averages every shopping scenario together. Underneath it, the category
              splits into {clusters.length} situations, each with its own requirements and its own
              shortlist. In {clusters.length - ledByLeader} of them the pick goes to someone other
              than {leader.brand.name}.
            </p>
          </Stack>

          <Stack gap={3}>
            <span className="metric__label">Biggest gap for one brand</span>
            <span className="figure figure--display">
              {pts(widest.best.share - widest.worst.share)}
            </span>
            <span className="mono mono--quiet">
              points · AI picks {widest.brand.name} {pct(widest.best.share)} of the time in{" "}
              {widest.best.cluster.name} and {pct(widest.worst.share)} of the time in{" "}
              {widest.worst.cluster.name}
            </span>
            <ProvenanceStamp />
          </Stack>
        </Split>
      </Band>

      {/* --- Scale ----------------------------------------------------------- */}
      <section className="frame">
        <div className="metrics">
          <MetricCell
            label="Shopping scenarios"
            value={String(clusters.length)}
            note="The situations we spread the questions across"
            interval="a sample of the category, not every possible situation"
          />
          <MetricCell
            label="Questions"
            value={count(meta.scenarioCount)}
            note="Questions a shopper could ask. None of them names a brand"
            interval={`${meta.variantCount} ways of wording each one`}
          />
          <MetricCell
            label="Tests"
            value={count(meta.evaluationCount)}
            note="Every question × assistant × wording × repeat"
            interval={`${count(meta.validDecisionCount)} decisions counted`}
          />
          <MetricCell
            label="Sample size"
            value={count(meta.effectiveN)}
            note="After grouping repeats of the same question"
            interval={`version ${meta.version}`}
          />
        </div>
      </section>

      {/* --- The grid -------------------------------------------------------- */}
      <Band>
        <SectionHead
          title={<>Where each brand actually wins</>}
          deck={`Columns run in overall rank order. If the headline ranking held everywhere, the left-hand column would be the darkest cell in every row. It is not, in ${clusters.length - ledByLeader} of the ${clusters.length} rows. Each cell is its own contest, measured on its own sample.`}
          note={`${count(meta.validDecisionCount)} decisions counted · sample size ${count(meta.effectiveN)} after grouping repeats of the same question · every cell carries its own margin of error`}
        />

        <Stack gap={5}>
          <ChartFrame
            title="Pick rate by shopping scenario and brand"
            aside={<span className="flag">darker cell = picked more often</span>}
            caption={{
              n: meta.effectiveN,
              interval: "margin of error worked out for each cell on its own",
              method: meta.version,
              extra: [
                `${clusters.length} shopping scenarios × ${brands.length} brands`,
                "columns in overall rank order",
                "every cell prints its number; the shading only repeats it",
              ],
            }}
          >
            <IntentGrid clusters={clusters} brands={brands.map((record) => record.brand)} />
          </ChartFrame>

          <div className="row row--between row--wrap">
            <p className="body measure">
              {shutOut} of the {cells} cells are zero: a brand that never wins that situation once,
              usually because something the shopper asked for ruled it out before the pick was
              made. {distinctLeaders} of the {brands.length} brands come first somewhere. An
              average across the row hides both.
            </p>
            <Link className="link" href="/methodology">
              How we sort a question into a situation ↗
            </Link>
          </div>
        </Stack>
      </Band>

      {/* --- Situation by situation ------------------------------------------ */}
      <Band surface="sunken" width="bleed">
        <SectionHead
          title={<>Who leads each contest</>}
          deck={`Weight is how much of the headline number a situation carries, so a small situation cannot quietly move it. It is our own model of how common each situation is — not a count of what shoppers ask — and it is fixed with the version rather than tuned to produce a nicer ranking. A situation weighted low here can still be your whole business.`}
          note={`A lead only counts where the two margins of error do not overlap; in ${notSeparable} of the ${clusters.length} we mark it too close to call instead of reporting a lead. Version ${meta.version}.`}
        />

        <Stack gap={6}>
          <table role="table" className="dt dt--roomy">
            <caption className="visually-hidden">
              Shopping scenarios with how many questions each one holds, its weight, the leading
              brand, its lead over the runner-up and how often there was no answer
            </caption>
            <thead>
              <tr>
                <th scope="col">Shopping scenario</th>
                <th scope="col">Questions</th>
                <th scope="col">Weight</th>
                <th scope="col">Leads here</th>
                <th scope="col">Pick rate</th>
                <th scope="col">Lead</th>
                <th scope="col">No answer</th>
              </tr>
            </thead>
            <tbody>
              {clusters.map((record, index) => {
                const first = record.shares[0]!;
                const second = record.shares[1]!;
                const overall = brands.find((entry) => entry.brand.id === first.brand.id)!;

                return (
                  <tr key={record.cluster.id}>
                    <td>
                      <Link className="dt__link" href={`/intents/${record.cluster.slug}`}>
                        <span className="dt__rank">{String(index + 1).padStart(2, "0")}</span>
                        <strong>{record.cluster.name}</strong>
                      </Link>
                      <span className="dt__sub">{record.cluster.summary}</span>
                    </td>
                    <td className="tnum">{record.scenarioCount}</td>
                    <td className="tnum">{pct(record.weight / totalWeight, 1)}</td>
                    <td>
                      <Link className="link-quiet" href={`/brands/${first.brand.slug}`}>
                        {first.brand.name}
                      </Link>
                      <span className="dt__sub">rank {overall.rank} overall</span>
                    </td>
                    <td>
                      <span className="dt__share">{pct(first.share)}</span>
                      <span className="dt__sub">
                        ±{pts((first.interval.hi - first.interval.lo) / 2)} points
                      </span>
                    </td>
                    <td>
                      <DeltaFlag
                        value={first.share - second.share}
                        significant={!overlaps(first.interval, second.interval)}
                        window={`over ${second.brand.name}`}
                      />
                    </td>
                    <td>
                      <span className="tnum">{pct(record.noDecisionRate)}</span>
                      <span className="dt__sub">{pct(record.invalidRate)} bad picks</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="row row--between row--wrap">
            <p className="body measure">
              No answer is how often the assistant would not pick one. We report it per situation
              because it depends on the question as much as on the assistant.
            </p>
            <Link className="link" href="/index">
              Back to the overall ranking →
            </Link>
          </div>
        </Stack>
      </Band>

      {/* --- Provenance ------------------------------------------------------

        A section called "One number is not something you can act on" used to sit here: a second
        metric strip restating four counts the two figures above already print, and a callout on
        what a weight is. The counts moved into the paragraph under the grid and into the table's
        own note; the weight caveat moved into the table's deck, where it is read beside the weight
        column it qualifies rather than two screens below it.
      */}
      <Band pad="tight" gap={4}>
        <ProvenanceStamp variant="block" />
        <p className="body body--note">
          {PRODUCT_NAMING_NOTE} How we define each situation, how many questions it holds and what
          it weighs are all part of the published method. The numbers on this page are example data,
          made up to show how this works, not real brand performance.
        </p>
      </Band>
    </PageShell>
  );
}
