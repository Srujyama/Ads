import type { Metadata } from "next";
import { PageShell } from "@/components/chrome/PageShell";
import { Link } from "@/components/ui/Link";
import { LedgerBoard } from "@/components/ledger/LedgerBoard";
import {
  FILTERABLE,
  LedgerFilters,
  decisionsHref,
  type DecisionsQuery,
} from "@/components/ledger/LedgerFilters";
import { LedgerStream } from "@/components/ledger/LedgerStream";
import { toLedgerRecords } from "@/components/ledger/project";
import {
  OUTCOME_NOTE,
  SORT_LABEL,
  isLedgerSort,
  ledgerOutcome,
  sortRecords,
  type LedgerOutcome,
} from "@/components/ledger/record";
import { count, intervalNote, pct } from "@/lib/format";
import { getBenchmark, getCorpus, getLedger, type LedgerFilter } from "@/lib/metrics";

type Search = Promise<Record<string, string | string[] | undefined>>;

/** A repeated query parameter is a user error, not an intent to intersect. Take the first. */
function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * The stream is a capture log, not an estimate — and that is an uncertainty statement, which is
 * why it is stated rather than left out. §14.2: the copy budget never cuts one.
 */
const UNCERTAINTY = "no interval";

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Search;
}): Promise<Metadata> {
  const { meta } = getBenchmark();
  const raw = await searchParams;
  const benchmark = getBenchmark();

  /* Ordering changes presentation, not the set, so every ordering of one view canonicalises to
     that view's default-sorted URL rather than competing with it. The filters are kept, because a
     filtered ledger is a different set of records, not a different arrangement of the same one. */
  const canonical = decisionsHref({
    outcome: FILTERABLE.find((value) => value === one(raw.outcome)),
    platform: benchmark.platforms.find((record) => record.platform.id === one(raw.platform))
      ?.platform.id,
    cluster: benchmark.clusters.find((record) => record.cluster.id === one(raw.cluster))?.cluster
      .id,
    brand: benchmark.brands.find((record) => record.brand.id === one(raw.brand))?.brand.id,
    sort: "when",
  });

  return {
    title: "Decisions—every test we ran",
    description: `Every test behind the ${meta.category.toLowerCase()} numbers: what the shopper asked, which assistant answered, what it picked, and whether the pick met what was asked. The refusals and the bad picks sit in the same list as the wins. ${count(meta.evaluationCount)} tests. Example data.`,
    alternates: { canonical },
  };
}

/**
 * `/decisions` — the ledger.
 *
 * ## The §14 cut
 *
 * The route was 1,100 words: a headline, a 22-word deck, a specimen record printed in full beside
 * it, four metric tiles each with a 20–40 word note, a 75-word callout about the two failure rates,
 * four filter rows with a hint under one of them, and two paragraphs under the table explaining the
 * window. What replaced each one:
 *
 * | deleted | the thing that was already saying it |
 * |---|---|
 * | the deck and the specimen card | the first row of the table, which links to the record |
 * | four tile notes (118 words) | four counting rules of ≤6 words, on the tiles |
 * | the failure-rate callout (75 words) | the two rates and their ± , in the tiles |
 * | the brand-filter hint (28 words) | the control, and the caption's scope |
 * | the two notes under the table (60 words) | the caption: n, the window, the ordering |
 *
 * **Nothing true about the measurement was cut.** The no-answer and bad-pick rates still carry
 * their 95% half-widths, the provider-failure count is still stated and still absent from the
 * stream, and the window (60 of n matching) is in the table's own caption where a screenshot keeps
 * it.
 *
 * ## The client-JS shape
 *
 * `LedgerStream` is a Server Component: the table, its ordering and its four filters are rendered
 * on the server and every view is a URL. `LedgerBoard` is a small client shell that draws the ONE
 * filter region — the server-rendered facets come through it as a prop, so they keep costing no
 * JavaScript — and owns the single free-text input. Only when a reader types does `next/dynamic`
 * fetch the TanStack grid. §10.3c gives this route 18 KB gz and a headless table library is most
 * of that budget; on load, none of it is requested.
 *
 * ## The filter region (POLISH, filter-regions)
 *
 * The route shipped TWO filter mechanisms 150px apart — eleven chips in three shapes, then a
 * specimen quote, then a second free-text box with its own label and its own readout — across five
 * horizontal hairlines. It is one region now: five assistant chips of one anatomy, three selects,
 * the free-text box promoted onto the same line, a Clear, and **one** rule at the top of it.
 */
export default async function DecisionsPage({ searchParams }: { searchParams: Search }) {
  const raw = await searchParams;
  const benchmark = getBenchmark();
  const { meta, overall } = benchmark;

  /* Every filter value is matched against the corpus rather than trusted, so a stale bookmark or a
     hand-edited parameter degrades to "unfiltered" instead of to an empty, unexplained page. */
  const platforms = benchmark.platforms.map((record) => record.platform);
  const clusters = benchmark.clusters.map((record) => record.cluster);
  const brands = benchmark.brands.map((record) => record.brand);

  const sortParam = one(raw.sort);
  const query: DecisionsQuery = {
    outcome: FILTERABLE.find((value) => value === one(raw.outcome)),
    platform: platforms.find((item) => item.id === one(raw.platform))?.id,
    cluster: clusters.find((item) => item.id === one(raw.cluster))?.id,
    brand: brands.find((item) => item.id === one(raw.brand))?.id,
    sort: isLedgerSort(sortParam) ? sortParam : "when",
  };
  const filtered = Boolean(query.outcome ?? query.platform ?? query.cluster ?? query.brand);

  /* The outcome mix is computed over everything the OTHER filters admit, so selecting a result
     never changes the denominator underneath the counts. */
  const scope: LedgerFilter = {
    platform: query.platform,
    cluster: query.cluster,
    brand: query.brand,
  };
  const inScope = getLedger(scope, meta.evaluationCount);
  /* One pass over the scope, not one per tile: the unfiltered scope is the whole run. */
  const counts: Record<LedgerOutcome, number> = {
    decision: 0,
    "no-decision": 0,
    invalid: 0,
    "provider-failure": 0,
  };
  for (const record of inScope) counts[ledgerOutcome(record)] += 1;

  const filter: LedgerFilter = { ...scope, outcome: query.outcome };
  const matches = getLedger(filter, meta.evaluationCount).length;
  const records = sortRecords(toLedgerRecords(getLedger(filter)), query.sort);

  const share = (value: number) => (inScope.length === 0 ? "—" : pct(value / inScope.length, 1));

  /* THE CAPTURE WINDOW, ONCE — and once means once.
     `LedgerCells` used to print `Sep 17, 2026` on every row; measured across every reachable view
     (`?brand=`, `?platform=`, `?outcome=`, `?cluster=`, `?sort=`) all sixty rows carry the SAME
     date, because the window is the first 60 matching records in capture order. Sixty copies of
     one date is not data, it is the slop the owner has named three times. The date is a parameter
     of the figure, so it is stated where §14 puts a figure's parameters — in its caption — and it
     is computed from the rows actually on screen, so a window that ever spans two days says so
     rather than going quietly wrong. */
  const captured = captureWindow(records);

  return (
    <PageShell current="decisions">
      <div
        data-density="comfortable"
        className="mx-auto w-full max-w-(--container-wide) px-5 pt-10 pb-20"
      >
        {/* Two words at d1, weight 450. The table under it is the argument. */}
        <h1 className="text-d1 text-fg">Every decision</h1>

        {/* §14.3's hairline box grid: four outlined rectangles butted edge to edge, no fill, no
            shadow. Each is a count, a share of the view, and the counting rule that count obeys —
            the only prose the amendment keeps, because a number cannot state its own exclusion. */}
        <dl className="mt-8 grid grid-cols-2 border-t border-l border-rule-faint md:grid-cols-4">
          <Tally
            label="Picked one"
            value={counts.decision}
            share={`${share(counts.decision)} of the view`}
            rule={OUTCOME_NOTE.decision}
          />
          <Tally
            label="No answer"
            value={counts["no-decision"]}
            share={`${share(counts["no-decision"])} of the view`}
            /* The published rate and its 95% half-width, which a count over one view cannot
               carry. §14 protects an uncertainty statement from the copy budget. */
            rate={`${pct(overall.noDecisionRate)} of the run, ${intervalNote(overall.noDecisionInterval.halfWidth)}`}
            rule={OUTCOME_NOTE["no-decision"]}
          />
          <Tally
            label="Bad pick"
            value={counts.invalid}
            share={`${share(counts.invalid)} of the view`}
            tone="flag"
            rate={`${pct(overall.invalidRate)} of the run, ${intervalNote(overall.invalidInterval.halfWidth)}`}
            rule={OUTCOME_NOTE.invalid}
          />
          <Tally
            label="Failed run"
            value={getCorpus().meta.providerFailureCount}
            share="whole run"
            rule={`${OUTCOME_NOTE["provider-failure"]} Never in this list.`}
          />
        </dl>

        {/* ONE FILTER REGION, ONE ROW, ONE RULE (POLISH, filter-regions).
            `LedgerBoard` draws the region — the four facet controls above, the free-text box that
            used to sit 150px below them behind two hairlines of its own, and the Clear that used
            to sit under the table. The specimen quote that stood between the two mechanisms is
            gone: it was one scenario's 17-word prompt printed between two filter controls, and
            every row already links to its own verbatim question on its record page, which is where
            a citation resolves it. */}
        <LedgerBoard
          filters={
            <LedgerFilters
              query={query}
              platforms={platforms.map((item) => ({ id: item.id, name: item.name }))}
              clusters={clusters.map((item) => ({ id: item.id, name: item.name }))}
              brands={brands.map((item) => ({ id: item.id, name: item.name }))}
            />
          }
          clearHref={filtered ? "/decisions" : undefined}
          records={records}
          sort={query.sort}
          uncertainty={UNCERTAINTY}
          window={captured}
          shown={records.length}
        >
          {records.length === 0 ? (
            /* A real answer about the data rather than an error: this combination was never run. */
            <p className="readout text-rd">
              No test matches.{" "}
              <Link href="/decisions" className="text-accent">
                Clear
              </Link>
            </p>
          ) : (
            <div className="relative max-lg:scroll-aware-x max-lg:overflow-x-auto">
              <LedgerStream
                records={records}
                sort={query.sort}
                sortHref={(sort) => decisionsHref({ ...query, sort })}
                caption={
                  /* The figure's parameters: what is on screen, out of what, captured when, in
                     what order, and what the table is not. Fifteen tokens in place of the two
                     paragraphs that used to sit under it — and the sample size survives the cut,
                     as §14 requires. */
                  `N ${count(records.length)} of ${count(matches)} matching · ${captured} · by ${SORT_LABEL[
                    query.sort
                  ].toLowerCase()} · ${UNCERTAINTY}`
                }
              />
            </div>
          )}
        </LedgerBoard>

      </div>
    </PageShell>
  );
}

/**
 * The span the rows on screen were captured in, as one date or a range.
 *
 * Read off `at` (ISO 8601) rather than off the rendered halves, so the ordering is the timestamp's
 * and not the label's, and formatted with the same `shortDate` every row used to print.
 */
function captureWindow(records: { at: string; date: string }[]): string {
  if (records.length === 0) return "no window";
  const ordered = [...records].sort((a, b) => a.at.localeCompare(b.at));
  const first = ordered[0]!.date;
  const last = ordered[ordered.length - 1]!.date;
  return first === last ? first : `${first} – ${last}`;
}

/**
 * One cell of the tally grid.
 *
 * The count is the object; the share is the same quantity at the view's denominator; the rule is
 * the one thing neither of them can say — whether this outcome reaches a published number.
 */
function Tally({
  label,
  value,
  share,
  rate,
  rule,
  tone = "neutral",
}: {
  label: string;
  value: number;
  share: string;
  /** The published rate for this outcome, with its interval. Never cut (§14.2). */
  rate?: string;
  rule: string;
  tone?: "neutral" | "flag";
}) {
  return (
    /* The counting rule is pinned to the foot of the cell (`mt-auto`), so the four rules line up
       across the row even though only two of the tiles carry a published rate above them. */
    <div className="flex h-full flex-col border-r border-b border-rule-faint px-4 py-5">
      <dt className="readout text-rd-sm">{label}</dt>
      <dd className="mt-2 flex flex-1 flex-col">
        <span className="num block text-n2 text-fg data-[tone=flag]:text-flag" data-tone={tone}>
          {count(value)}
        </span>
        <span className="readout mt-1 block text-rd-xs">{share}</span>
        {rate && <span className="readout mt-0.5 block text-rd-xs">{rate}</span>}
        <span className="mt-auto block pt-3 text-xs text-fg-caption">{rule}</span>
      </dd>
    </div>
  );
}
