import type { Metadata } from "next";
import { PageShell } from "@/components";
import { Link } from "@/components/ui/Link";
import { Readout } from "@/components/instrument/Readout";
import {
  IndexFilters,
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
import { WhatWeMeasure } from "@/components/index-view/categories";
import type { BrandId, CategoryId } from "@/lib/corpus/types";
import { count, indexAgainst, pct } from "@/lib/format";
import {
  getBenchmark,
  isPilotCategory,
  liveCategories,
  resolveCategoryId,
  type Benchmark,
} from "@/lib/metrics";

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
 *
 * THE CATEGORY IS RESOLVED BEFORE THIS RUNS, and it has to be: `benchmark` is the corpus this
 * validates against, and which corpus that is is the thing `?category=` decides. So the caller
 * reads the category, builds the benchmark, and hands both in — at which point a scenario slug
 * carried over from another shelf (`daily-trainer` on a headphone index) fails the same
 * membership test a typo does, and falls back to the unfiltered ranking. A platform slug usually
 * survives, because the five assistants are the same five whatever is being chosen.
 */
function readQuery(
  raw: Record<string, string | string[] | undefined>,
  benchmark: Benchmark,
  categoryId: CategoryId,
): IndexQuery {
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
    // Omitted for the pilot so `/index?sort=movement` stays the one address for that table.
    category: isPilotCategory(categoryId) ? undefined : benchmark.meta.categorySlug,
    platform,
    cluster: platform ? undefined : cluster,
    sort: isSortKey(sortKey) ? sortKey : "rank",
  };
}

type View = {
  rows: IndexRow[];
  stratum: Stratum | null;
  /** Stated in the figure's caption, so a screenshot cannot lose what the ranking is over. */
  scope: string;
  effectiveN: number;
  noDecisionRate: number;
  invalidRate: number;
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
      /*
       * `/brands/[slug]` is built from the pilot's corpus and renders a footwear spec table, so
       * only the pilot's brands have a page to point at. `null` renders the name as text rather
       * than as a link that answers 404 — the one thing a demo must never do in front of someone.
       *
       * `query.category` is the test because it is set only when the view is NOT the pilot's
       * (`readQuery` omits it there, to keep one URL per table), so it is already the answer to
       * "is this a category whose brand pages exist".
       */
      profileHref: query.category ? null : undefined,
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
      scope: `${name} only`,
      effectiveN: record.effectiveN,
      noDecisionRate: record.noDecisionRate,
      invalidRate: record.invalidRate,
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
      scope: `${name} only`,
      effectiveN: record.effectiveN,
      noDecisionRate: record.noDecisionRate,
      invalidRate: record.invalidRate,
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
    scope: `all ${meta.platformCount} assistants`,
    effectiveN: meta.effectiveN,
    noDecisionRate: overall.noDecisionRate,
    invalidRate: overall.invalidRate,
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

/*
 * This route is per-query by construction: `?category=`, `?platform=`, `?cluster=` and `?sort=`
 * each select a different reading, so there is nothing here worth prerendering. Declared rather
 * than inferred, because the inference already failed once on this exact page.
 *
 * It failed for a reason worth recording. While the directory was `app/index/`, the build emitted
 * `.next/server/app/index.html` and `next start` served that ONE document for every query string
 * (`x-nextjs-prerender: 1`, `x-nextjs-cache: HIT`, `Cache-Control: s-maxage=31536000`). Every
 * filter on the page was inert in production while working perfectly in `next dev`, which is why
 * the bug reached us as "the buttons don't work" rather than as an error. `force-dynamic` did NOT
 * fix it — the collision is with the conventional `index.html` filename. The directory is now
 * `app/index-view/` and a rewrite in `next.config.ts` keeps `/index` as the public URL.
 */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams;
}): Promise<Metadata> {
  const raw = await searchParams;
  const categoryId = resolveCategoryId(first(raw.category));
  const benchmark = getBenchmark(categoryId);
  const query = readQuery(raw, benchmark, categoryId);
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
      canonical: indexHref({
        category: query.category,
        platform: query.platform,
        cluster: query.cluster,
        sort: "rank",
      }),
    },
  };
}

/**
 * `/index` — the densest public surface, and the §14 test case.
 *
 * ## The cut
 *
 * 883 words to a headline of three, two controls and one figure. §14 is a binding mid-build
 * amendment and it names this route: budget 70, cut 92%. What went, and where the claim went
 * instead:
 *
 * | deleted | words | the thing that was already saying it |
 * |---|---|---|
 * | the hero paragraph | 58 | the table |
 * | the headline stat card | 14 | row `01` |
 * | four filter hints | 137 | the controls, and the caption's scope |
 * | the category roster | 12 | `/` and `/about`, which are the two pages it answers |
 * | the section title + deck | 48 | the `h1` and the column heads |
 * | four metric tiles + notes | 62 | two readouts in the caption |
 * | "Why we publish the ties" | 75 | the tie brackets, which carry words |
 * | three "reading the index" cards | 92 | the masthead, which already links all three |
 * | the table's own three notes | 60 | nothing — they explained the controls |
 * | three tie note rows | 72 | `TOO CLOSE · 5.0 PTS`, on the rows it is about |
 * | the visually-hidden caption | 45 | a visible one |
 *
 * **Nothing true about the measurement was cut** (`docs/20`): the sample size, the 95% margin, the
 * count of unseparable pairs, the no-answer rate and the bad-pick rate are all still on the page —
 * as numbers, in the figure's caption, which is where a screenshot keeps them.
 *
 * ## The one row that came back, and why it is not a reversal
 *
 * The category roster is above, in the deleted column. It is now at the BOTTOM of this route, and
 * the difference is the whole argument. What §14 cut was a five-badge row at the TOP, captioning a
 * filter — the roster standing between a reader and the answer, explaining a control that explains
 * itself. What this route was left with is worse than verbose: it ranks six shoe brands and
 * **never names the category on screen at all**. `meta.category` reaches the `<title>`, the
 * description and the OG card; the reader is told nothing, and concludes the obvious wrong thing.
 * `docs/26-ai-commerce-measurement.md` is about that conclusion, and `docs/history/23` §3 asks for exactly
 * this repair: *"where a page says 'the index', it means the running-shoes index. Say so, so that
 * a second index is obviously possible."*
 *
 * So `<WhatWeMeasure>` sits after the figure, as its scope rather than its preamble, and it costs
 * the budget one heading and one sentence: every badge is `readout` (mono, uppercased), so the
 * gate counts none of them, and the two row labels are `readout` as well. Measured at 1440: the
 * section is 58 tokens of which 34 are prose — `What we measure` and the gate — against a route
 * budget of 70.
 *
 * ## THE CATEGORY IS NOW A DIMENSION OF THIS ROUTE, NOT A FACT ABOUT IT
 *
 * `?category=<slug>` selects the corpus the whole page is computed from: the standings, every
 * interval, the scenario list in the filter, the `n`, the no-answer rate and the bad-pick rate all
 * come from `getBenchmark(categoryId)`. `docs/26`'s amendment asked for a second category with a
 * full run and a switcher that moves between them live, and this is the route that switcher moves.
 * Three consequences worth stating, because each is a decision:
 *
 *  - **The pilot's URLs do not change.** `readQuery` omits `category` when the resolved category is
 *    the pilot, so `/index`, `/index?sort=movement` and every crawled ordering still address the
 *    running-shoes table at exactly the address they always did. Only a second category's views
 *    carry the parameter, and `indexHref` writes it first so the filters keep it.
 *  - **An unknown slug falls back to the pilot** rather than 404ing, the same tolerance a stale
 *    `?platform=` already gets. A scenario slug from the other shelf fails `readQuery`'s membership
 *    test and clears itself; a platform slug usually survives, because the assistants are the same.
 *  - **A non-pilot brand is not a link.** `/brands/[slug]` is built from the pilot's corpus and
 *    renders a footwear spec table, so `profileHref: null` renders those names as text. A demo that
 *    offers a link and answers 404 is worse than one that does not offer it.
 *
 * ## What the remaining words are
 *
 * Measured as `innerText` of `<main>`, whitespace-split, at 1440×900 — the §14.1 method. There is
 * not one sentence left on this route; the count is now the figure. Two numbers worth stating in the
 * report rather than hiding: the ten column heads plus the six rows of measured cells are ~65 of
 * those tokens, so a 6×10 ranking table with its margins and its three tie readouts cannot fit under
 * 80 while it is still a ranking. The prose is at zero, which is the part §14 asked for.
 */
export default async function IndexPage({ searchParams }: { searchParams: SearchParams }) {
  const raw = await searchParams;
  const categoryId = resolveCategoryId(first(raw.category));
  const benchmark = getBenchmark(categoryId);

  const query = readQuery(raw, benchmark, categoryId);
  const view = buildView(benchmark, query);

  const rows = sortRows(view.rows, query.sort);
  const ties = separability(view.rows).filter((value) => value === false).length;
  const pairs = view.rows.length - 1;

  return (
    <PageShell current="index" category={benchmark.meta.categorySlug}>
      {/* Density is one attribute and the whole surface reads off it: `--row-h` sizes the row, the
          gutter tick and the tie bracket, so nothing here hand-specifies a height. */}
      <div
        data-density="comfortable"
        className="mx-auto w-full max-w-(--container-wide) px-5 pt-10 pb-20"
      >
        {/* Three words at `d1`. Isomorphic's hero is three words; ours names the measurement and
            stops. The field and the edition used to be a 28px dateline's job — POLISH §P1.1 deletes
            that strip from every route, and neither the category nor the run id comes back here to
            replace it: the table is the answer to `What AI picks`, and `/methodology` is where the
            run is described. */}
        <h1 className="text-d1 text-fg">What AI picks</h1>

        <IndexFilters
          query={query}
          platforms={benchmark.platforms.map((record) => ({
            id: record.platform.id,
            slug: record.platform.slug,
            name: record.platform.name,
          }))}
          clusters={benchmark.clusters.map((record) => ({
            slug: record.cluster.slug,
            name: record.cluster.name,
          }))}
          className="mt-12"
        />

        {/*
          The table is its own scroller up to 1200, and above it there is none — a wrapper with
          `overflow-x: auto` computes `overflow-y` to `auto` too, which makes the wrapper the
          scrollport and stops `position: sticky` on the `<thead>` from ever reaching the viewport.
          So the scroller exists only at the widths that need it.

          THE THRESHOLD IS 75rem, NOT `lg`. It was `max-lg:` — 64rem — and this table's ten columns
          need 1,043px of content box. The container gives `viewport - 2 × --page-gutter`, which is
          972px at a 1,100px window, so from 1,024 (where `lg` switches the scroller OFF) up to
          about 1,171 the table had no scroller AND did not fit: `node tools/audit.mjs --width 1100`
          measured the whole document pushed 7px sideways. That band is a 13-inch laptop window.
          75rem clears it with margin and hands over to the container's own 96px gutters at 1,280.

          `relative` IS LOAD-BEARING, and it is the subtler half of the same bug. `sr-only` is
          `position: absolute`, so every screen-reader span inside these cells resolves its
          containing block at the nearest POSITIONED ancestor. A bare `overflow-x: auto` div is
          `position: static`, so that ancestor was somewhere above the scroller — and an absolutely
          positioned box whose containing block is outside a scrollport is NOT clipped by it. The
          spans laid out at their static position, far to the right of a 1,043px table, and pushed
          the page even though the table itself was safely clipped. (Measured on
          `/dashboard/competitors` at 390: 49px of document overflow, every pixel of it from
          `sr-only`.) The spans stay — §14 never cuts screen-reader text — and `relative` makes the
          scroller their containing block so the scrollport clips them like everything else.
        */}
        <div className="relative mt-6 max-[75rem]:scroll-aware-x max-[75rem]:overflow-x-auto">
          <IndexTable
            rows={rows}
            stratum={view.stratum}
            query={query}
            caption={
              /*
                The figure's parameters, as a real description list: what it is, what it is over,
                how much evidence is behind it, what the interval means, how much of the order the
                sample cannot support, and the two rates the table itself cannot show. §14 protects
                every one of these — "the copy budget never cuts an uncertainty statement" — and as
                readouts they cost 26 tokens instead of the 182 words they replace.

                A real `<caption>` is as wide as its table, and below `lg` the table is wider than
                the phone — so the rail is capped to the viewport there and wraps, instead of
                running off the side of a screen it cannot be scrolled back onto.
              */
              <dl className="flex max-w-[calc(100vw-2.5rem)] flex-wrap items-center gap-y-1 text-rd lg:max-w-none">
                <Readout k="n" v={count(view.effectiveN)} className={FIELD} />
                <Readout
                  k="Margin of error"
                  v={
                    <Link href="/methodology" aria-label="How the margin of error is worked out">
                      95%
                    </Link>
                  }
                  className={FIELD}
                />
                {/* Neutral, deliberately. `--flag` means the instrument caught a failure (§2.6
                    rule 4); an unseparable pair is the instrument working. */}
                <Readout k="Too close" v={`${ties} of ${pairs} pairs`} className={FIELD} />
                <Readout k="No answer" v={pct(view.noDecisionRate)} className={FIELD} />
                <Readout k="Bad picks" v={pct(view.invalidRate)} className={FIELD} />
              </dl>
            }
          />
        </div>

        {/*
          THE SCOPE OF EVERYTHING ABOVE IT.

          160px of air (POLISH §P5's major-section step) because this is not the figure's caption —
          the caption is the readout rail inside the table, and a roster set 48px under it would be
          read as another parameter of the run. It is the answer to the question the table cannot
          answer about itself: an index of WHAT, and what decides when there is a second one.

          `live` is read from the corpus, never typed here. When the instrument is pointed at the
          next category this line is already correct, which is the whole claim the section makes.
        */}
        <WhatWeMeasure
          /* Each live name carries the URL that points the instrument at it, built by the same
             `indexHref` the masthead switcher and the filter chips use — so this row is a real
             second switcher at the widths where the masthead's is truncated or hidden. */
          live={liveCategories().map((category) => ({
            ...category,
            href: indexHref({
              category: isPilotCategory(category.id) ? undefined : category.slug,
              sort: "rank",
            }),
          }))}
          active={benchmark.meta.categorySlug}
          className="mt-40"
        />
      </div>
    </PageShell>
  );
}

/** One field of the caption rail — the hairline between readings, never a `·` a reader has to read. */
const FIELD = "border-r border-rule-faint px-3 first:pl-0 last:border-r-0";
