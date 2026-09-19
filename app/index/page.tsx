import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import {
  Breadcrumb,
  Callout,
  ChartFrame,
  MetricCell,
  PageShell,
  ProvenanceStamp,
  SectionHead,
} from "@/components";
import {
  IndexFilters,
  SORT_LABEL,
  indexHref,
  isSortKey,
  type IndexQuery,
  type SortKey,
} from "@/components/index-view/IndexFilters";
import {
  IndexTable,
  separability,
  type IndexRow,
  type Stratum,
} from "@/components/index-view/IndexTable";
import { HoverLift } from "@/components/motion/HoverLift";
import { TextReveal } from "@/components/motion/TextReveal";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import type { BrandId } from "@/lib/corpus/types";
import { count, indexAgainst, pct } from "@/lib/format";
import { getBenchmark, type Benchmark } from "@/lib/metrics";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * The filter state, read from the URL and validated against the corpus.
 *
 * An unknown slug resolves to no filter rather than to an empty table: a stale bookmark or a
 * hand-edited query string should still render the benchmark, not a dead end. Platform and
 * situation are mutually exclusive because the platform × situation cell holds too few
 * independent scenarios to carry a 95% interval, and an interval we cannot compute is a figure we
 * do not publish.
 */
function readQuery(raw: Record<string, string | string[] | undefined>, benchmark: Benchmark): IndexQuery {
  const platformSlug = first(raw.platform);
  const clusterSlug = first(raw.cluster);
  const sortKey = first(raw.sort);

  const platform = benchmark.platforms.some((record) => record.platform.slug === platformSlug)
    ? platformSlug
    : undefined;
  const cluster = benchmark.clusters.some((record) => record.cluster.slug === clusterSlug)
    ? clusterSlug
    : undefined;

  return {
    platform,
    cluster: platform ? undefined : cluster,
    sort: isSortKey(sortKey) ? sortKey : "rank",
  };
}

type View = {
  rows: IndexRow[];
  stratum: Stratum | null;
  /** Stated in the figure caption, so a screenshot cannot lose what the ranking is over. */
  scope: string;
  effectiveN: number;
  evaluationCount: number;
  noDecisionRate: number;
  invalidRate: number;
  title: ReactNode;
  deck: string;
};

/**
 * Builds the ranking for the requested view.
 *
 * A platform or situation filter does not hide rows — it re-estimates the whole ranking from that
 * stratum's decisions, with that stratum's own bootstrap intervals. Filtering a cross-platform
 * figure and calling the result platform-specific would be the exact mistake this instrument
 * exists to argue against.
 */
function buildView(benchmark: Benchmark, query: IndexQuery): View {
  const { meta, brands, overall } = benchmark;
  const byId = new Map(brands.map((record) => [record.brand.id, record]));

  /** The columns that stay benchmark-wide whichever stratum is selected. */
  const base = (brandId: BrandId) => {
    const record = byId.get(brandId)!;
    return {
      brandId: record.brand.id,
      name: record.brand.name,
      slug: record.brand.slug,
      benchmarkRank: record.rank,
      delta: record.delta,
      deltaSignificant: record.significant,
      deltaHalfWidth: record.choice.interval.halfWidth,
      consideration: record.consideration.share,
      conversion: record.conversion,
      stability: record.stability,
      constraintAccuracy: record.constraintAccuracy,
      history: record.history.map((point) => point.value),
    };
  };

  if (query.platform) {
    const record = benchmark.platforms.find((entry) => entry.platform.slug === query.platform)!;
    const name = record.platform.name;

    return {
      // `shares` arrives ordered by share, so the index is the platform's own rank.
      rows: record.shares.map((entry, position) => ({
        ...base(entry.brand.id),
        rank: position + 1,
        share: entry.share,
        interval: entry.interval,
        index: entry.index,
      })),
      stratum: { kind: "platform", name },
      scope: `${name} decisions only`,
      effectiveN: record.effectiveN,
      evaluationCount: record.evaluationCount,
      noDecisionRate: record.noDecisionRate,
      invalidRate: record.invalidRate,
      title: (
        <>
          The ranking, <em>on {name}.</em>
        </>
      ),
      deck: `This ranking counts ${name} decisions and nothing else, with its own margin of error worked out from the questions we asked there. It is not the main ranking. The name is the assistant we asked, never a claim about which model version answered.`,
    };
  }

  if (query.cluster) {
    const record = benchmark.clusters.find((entry) => entry.cluster.slug === query.cluster)!;
    const name = record.cluster.name;

    return {
      rows: record.shares.map((entry, position) => ({
        ...base(entry.brand.id),
        rank: position + 1,
        share: entry.share,
        interval: entry.interval,
        index: indexAgainst(entry.share, byId.get(entry.brand.id)!.choice.share),
      })),
      stratum: { kind: "situation", name },
      scope: `${name} scenarios only`,
      effectiveN: record.effectiveN,
      evaluationCount: record.evaluationCount,
      noDecisionRate: record.noDecisionRate,
      invalidRate: record.invalidRate,
      title: (
        <>
          The ranking, <em>in one shopping scenario.</em>
        </>
      ),
      deck: `${record.cluster.summary} We worked it out again from the ${record.scenarioCount} questions in this situation, asked on all ${meta.platformCount} AI assistants, with its own margin of error. Brands do very different things here than they do overall.`,
    };
  }

  return {
    rows: brands.map((record) => ({
      ...base(record.brand.id),
      rank: record.rank,
      share: record.choice.share,
      interval: record.choice.interval,
    })),
    stratum: null,
    scope: `all ${meta.platformCount} AI assistants`,
    effectiveN: meta.effectiveN,
    evaluationCount: meta.evaluationCount,
    noDecisionRate: overall.noDecisionRate,
    invalidRate: overall.invalidRate,
    title: (
      <>
        The ranking, <em>and where it cannot call the order.</em>
      </>
    ),
    deck: `Pick rate is how often a brand is the one an AI assistant picks. We ask the same ${meta.scenarioCount} shopping questions on ${meta.platformCount} AI assistants, in ${meta.variantCount} wordings, ${meta.repeatCount} times each.`,
  };
}

/** Sorting is a link, not a click handler, so every ordering is its own crawlable URL. */
function sortRows(rows: IndexRow[], sort: SortKey): IndexRow[] {
  if (sort === "rank") return rows;

  const value = (row: IndexRow) => {
    switch (sort) {
      case "movement":
        return row.delta;
      case "consideration":
        return row.consideration;
      case "conversion":
        return row.conversion;
      case "stability":
        return row.stability;
      case "constraint":
        return row.constraintAccuracy;
      default:
        return -row.rank;
    }
  };

  return [...rows].sort((a, b) => value(b) - value(a) || a.rank - b.rank);
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const benchmark = getBenchmark();
  const query = readQuery(await searchParams, benchmark);
  const view = buildView(benchmark, query);
  const leader = view.rows[0]!;
  const ties = separability(view.rows).filter((value) => value === false).length;

  const title = view.stratum
    ? `${benchmark.meta.category} index—${view.stratum.name}`
    : `${benchmark.meta.category} index—what AI picks`;

  const description = `${leader.name} is picked most ${view.stratum ? `on ${view.stratum.name}` : "across every AI assistant we ask"}, in ${pct(leader.share)} of decisions, give or take ${(leader.interval.halfWidth * 100).toFixed(1)} points. ${ties === 0 ? "Every neighbouring pair in the ranking is far enough apart to call." : `${ties} of the ${view.rows.length - 1} neighbouring pairs are too close to call.`} Example data.`;

  return {
    title,
    description,
    openGraph: { title, description },
    // Sort order changes presentation, not the estimate, so every ordering of one view
    // canonicalises to that view's ranked URL rather than competing with it.
    alternates: {
      canonical: indexHref({ platform: query.platform, cluster: query.cluster, sort: "rank" }),
    },
  };
}

export default async function IndexPage({ searchParams }: { searchParams: SearchParams }) {
  const benchmark = getBenchmark();
  const { meta, brands } = benchmark;

  const query = readQuery(await searchParams, benchmark);
  const view = buildView(benchmark, query);

  const ranked = query.sort === "rank";
  const rows = sortRows(view.rows, query.sort);
  const ties = separability(view.rows).filter((value) => value === false).length;
  const pairs = view.rows.length - 1;
  const leader = view.rows[0]!;
  const benchmarkLeader = brands[0]!;

  return (
    <PageShell current="index" context="THE CHOSEN INDEX">
      {/* --- Headline -------------------------------------------------------- */}
      <section className="band band--tight frame">
        <Breadcrumb trail={[{ label: "Index", href: "/index" }, { label: meta.category }]} />

        <div
          className="split"
          style={
            {
              "--split-a": "1.15fr",
              "--split-b": "0.85fr",
              marginBlockStart: "var(--space-6)",
            } as React.CSSProperties
          }
        >
          <div>
            <TextReveal
              className="display-1"
              lines={[{ text: "The CHOSEN" }, { text: "Index", em: true }]}
              delay={0.1}
            />
            <p className="lead measure" style={{ marginBlockStart: "var(--space-5)" }}>
              Every product an AI assistant actually picked this run, ranked by how often each brand
              gets picked. Filter it, sort it, send the link. Every view has its own URL, so the
              table you send is the table that opens.
            </p>
          </div>

          <div className="stack" style={{ "--stack-gap": "var(--space-3)" } as React.CSSProperties}>
            <span className="metric__label">Picked most</span>
            <span className="figure" style={{ fontSize: "var(--step-5)" }}>
              {pct(benchmarkLeader.choice.share)}
            </span>
            <span className="mono" style={{ color: "var(--fg-subtle)" }}>
              {benchmarkLeader.brand.name} · ±
              {(benchmarkLeader.choice.interval.halfWidth * 100).toFixed(1)} points ·{" "}
              {count(meta.validDecisionCount)} decisions counted · {count(meta.scenarioCount)}{" "}
              questions
            </span>
            <ProvenanceStamp />
          </div>
        </div>
      </section>

      {/* --- Filters --------------------------------------------------------- */}
      <section className="frame">
        <IndexFilters
          query={query}
          liveCategory={meta.category}
          platforms={benchmark.platforms.map((record) => ({
            id: record.platform.id,
            slug: record.platform.slug,
            name: record.platform.name,
          }))}
          clusters={benchmark.clusters.map((record) => ({
            slug: record.cluster.slug,
            name: record.cluster.name,
          }))}
        />
      </section>

      {/* --- The ranking ----------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={view.title}
          deck={view.deck}
          note={`Sample size ${count(view.effectiveN)} · margin of error from the spread across shopping scenarios · version ${meta.version}`}
        />

        <div className="metrics" style={{ marginBlockEnd: "var(--space-7)" }}>
          <MetricCell
            label="Sample size"
            value={count(view.effectiveN)}
            note="How much independent evidence sits behind this ranking"
            interval={`${count(view.evaluationCount)} questions asked in all; repeats of the same one count for less`}
          />
          <MetricCell
            label="Too close to call"
            value={`${ties} of ${pairs}`}
            note="Neighbouring pairs whose margins of error overlap"
            interval="we do not claim an order for these"
          />
          <MetricCell
            label="No answer"
            value={pct(view.noDecisionRate)}
            note="It would not pick one at all"
            interval="counted, never quietly dropped"
          />
          <MetricCell
            label="Bad picks"
            value={pct(view.invalidRate)}
            note="Broke something the shopper asked for: budget, width or in stock"
            interval="never counted as a win"
          />
        </div>

        <ChartFrame
          title={
            view.stratum
              ? `Pick rate by brand: ${view.stratum.name}`
              : `Pick rate by brand: ${meta.category}, ${meta.market}`
          }
          aside={
            <span className="flag">
              {ranked ? "rank order" : `sorted by ${SORT_LABEL[query.sort].toLowerCase()}`}
            </span>
          }
          caption={{
            n: view.effectiveN,
            interval: "margin of error from the spread across shopping scenarios",
            method: meta.version,
            extra: [
              view.scope,
              `asked ${meta.repeatCount} times in ${meta.variantCount} wordings`,
              `run ${meta.runId}`,
            ],
          }}
        >
          <IndexTable
            rows={rows}
            stratum={view.stratum}
            sort={query.sort}
            caption={`Pick rate by brand across ${view.scope}, with each brand’s margin of error, its 30-day change, how often it was shortlisted, how often it wins when shortlisted, how consistent it is, and how often the pick was valid.`}
          />
        </ChartFrame>

        <div style={{ marginBlockStart: "var(--space-7)", maxWidth: "48rem" }}>
          <Callout label="Why we publish the ties" tone="limit">
            A ranking is the easiest thing to publish and the easiest to over-read. Where two brands’
            margins of error overlap, this run cannot tell them apart. The table says so on the row
            itself, not in a footnote a screenshot would cut off.{" "}
            {ties === 0
              ? `Here, all ${pairs} neighbouring pairs are far enough apart to call.`
              : `Here, ${ties} of the ${pairs} neighbouring pairs are too close to call.`}{" "}
            <Link className="link" href="/methodology">
              How we work out the margin of error ↗
            </Link>
          </Callout>
        </div>
      </section>

      {/* --- Reading the index ----------------------------------------------- */}
      <section className="band" data-surface="dark">
        <SectionHead
          title={
            <>
              A rank is a claim. <em>The margin of error is the evidence.</em>
            </>
          }
          deck={`${leader.name} is top of this view. The number that matters next to it is the margin of error, not the position. A number quoted without one is the habit this site exists to argue against.`}
          note="Nothing here is a forecast. Every number is what we recorded this run, under the version stamped on it."
        />

        <div className="cards" style={{ "--cols": "3" } as React.CSSProperties}>
          <HoverLift style={{ blockSize: "100%" }}>
            <Link className="card" href="/movers" style={{ blockSize: "100%" }}>
              <span className="card__title">What actually moved</span>
              <span className="card__body">
                We only call a change a move when it is bigger than the margin of error and big
                enough to matter. Everything else is listed as one to watch, by name.
              </span>
              <span className="card__foot">Movers · weekly</span>
            </Link>
          </HoverLift>
          <HoverLift style={{ blockSize: "100%" }}>
            <Link className="card" href="/methodology" style={{ blockSize: "100%" }}>
              <span className="card__title">How we measure</span>
              <span className="card__body">
                How we ask, what we save for every test, the five numbers and how each one is worked
                out, and a plain list of what this cannot tell you.
              </span>
              <span className="card__foot">Version {meta.version}</span>
            </Link>
          </HoverLift>
          <HoverLift style={{ blockSize: "100%" }}>
            <Link className="card" href="/decisions" style={{ blockSize: "100%" }}>
              <span className="card__title">See the actual decisions</span>
              <span className="card__body">
                Every number in the table above opens into records: what the shopper asked for, what
                they needed, the shortlist, the pick, and where it came from.
              </span>
              <span className="card__foot">{count(meta.evaluationCount)} questions asked</span>
            </Link>
          </HoverLift>
        </div>
      </section>

      {/* --- Provenance ------------------------------------------------------ */}
      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p
          className="body"
          style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--step--1)" }}
        >
          {PRODUCT_NAMING_NOTE} The brand names are the real brands we measure. Every number on this
          page is example data, made up to show how this works. None of it says how these brands
          actually do.
        </p>
      </section>
    </PageShell>
  );
}
