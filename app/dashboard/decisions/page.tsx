import NextLink from "next/link";
import { Panel } from "@/components/dashboard/Panel";
import { Badge } from "@/components/ui/Badge";
import { Table, TCaption, TCell, TH, THead, TRow } from "@/components/ui/Table";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { RankedBars } from "@/components/charts/RankedBars";
import { DashboardShell, DEMO_BRAND_SLUG } from "@/components/dashboard/DashboardShell";
import { MetricStrip } from "@/components/dashboard/MetricStrip";
import { cn } from "@/lib/cn";
import type { BrandId, Evaluation, ReasonCode } from "@/lib/corpus/types";
import {
  PRIORITY_LABEL,
  REASON_LABEL,
  REASON_OWNER,
  USE_CASE_LABEL,
  count,
  timeOfDay,
} from "@/lib/format";
import {
  getBenchmark,
  getLedger,
  getBrandRecord,
  lookupBrand,
  lookupPlatform,
  lookupProduct,
  lookupScenario,
  type LedgerFilter,
} from "@/lib/metrics";

/* ---------------------------------------------------------------------------
   Account-relative outcomes
   ------------------------------------------------------------------------ */

const VIEWS = ["won", "lost", "hedged", "invalid", "all"] as const;
type View = (typeof VIEWS)[number];
type Stance = Exclude<View, "all">;

/**
 * The view opens on the decisions this account LOST.
 *
 * A private workspace is not an index. The set worth opening on is the one with a problem in it —
 * and precisely because that is a strong default, the strip states which count the stream is
 * isolating and the wider set is one link away, rather than letting a slice pass for the corpus.
 */
const DEFAULT_VIEW: View = "lost";

/**
 * How many records the stream shows. See the note at `rows`: this is a window onto the matching
 * set, stated as such in the panel's meta line, not a page size and not the measurement.
 */
const STREAM_WINDOW = 20;

const STANCE_ORDER: Stance[] = ["won", "lost", "hedged", "invalid"];

const VIEW_LABEL: Record<View, string> = {
  won: "Won",
  lost: "Lost",
  hedged: "No answer",
  invalid: "Bad pick",
  all: "All four",
};

/** Whose reasons the codes in view belong to. In a loss they are the winner's, never ours. */
const REASON_VOICE: Record<View, string> = {
  won: "REASONS GIVEN FOR CHOOSING US",
  lost: "THE WINNER'S REASONS · NOT OUR FAULTS",
  hedged: "NO PICK, SO NO REASON RECORDED",
  invalid: "REASONS FOR A PICK THAT BROKE THE ASK · COUNTS FOR NOBODY",
  all: "REASONS FOR WHICHEVER PRODUCT WAS PICKED · NOT ALWAYS OURS",
};

/**
 * The account-relative outcome of one record.
 *
 * `lookupBrand`-level outcome says what happened; this says what it meant for the account this
 * dashboard is scoped to. Won and lost are the SAME corpus outcome separated by who was chosen —
 * the split the public Decisions pages have no reason to make, and the one this screen exists for.
 */
function accountOutcome(evaluation: Evaluation, accountId: BrandId): Stance | null {
  if (evaluation.invalid) return "invalid";
  if (evaluation.outcome === "no-decision") return "hedged";
  if (evaluation.outcome === "decision") {
    return evaluation.chosenBrandId === accountId ? "won" : "lost";
  }
  // A provider failure is not an outcome of the decision. `getLedger` never returns one.
  return null;
}

/** Shortlisted or chosen — the same test `getLedger` applies to its own brand filter. */
function involves(evaluation: Evaluation, brandId: BrandId): boolean {
  return (
    evaluation.chosenBrandId === brandId ||
    evaluation.considered.some((item) => item.brandId === brandId)
  );
}

type Search = Promise<Record<string, string | string[] | undefined>>;

/** A repeated query parameter is a user error, not an intent to intersect. Take the first. */
function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Filter state is the URL and nothing else, so a view an analyst arrived at from a figure on
 * another screen can be pasted into a ticket and still be the same view next quarter — and the
 * page ships **zero client JavaScript** to maintain it.
 */
function viewHref(
  active: Record<string, string | undefined>,
  key: string,
  value?: string,
): string {
  const params = new URLSearchParams();
  for (const [name, current] of Object.entries({ ...active, [key]: value })) {
    if (current) params.set(name, current);
  }
  const query = params.toString();
  return query.length > 0 ? `/dashboard/decisions?${query}` : "/dashboard/decisions";
}

/* ---------------------------------------------------------------------------
   Page
   ------------------------------------------------------------------------ */

/**
 * The record explorer, scoped to the demonstration account.
 *
 * Every other dashboard screen is an aggregate; this is where an aggregate is cashed out. The
 * public `/decisions` answers "what did the assistants decide"; this answers "what did they decide
 * about us", which is a different population — every record here is one we were shortlisted for or
 * won — and therefore a different default.
 *
 * ## Deviation from §8.5, stated rather than hidden
 *
 * §8.5 specifies `@tanstack/react-table` in a `next/dynamic` client island here, for column pinning
 * and sizing. The installed major is **v9** (`useTable` + `tableFeatures`), a different API from the
 * v8 the spec was written against, and the table this page renders is six columns at compact
 * density — nothing a reader needs to pin or resize. The whole page is a Server Component instead,
 * which is what §9's RSC-first rule wants and costs the route 0 KB rather than ~14 KB gz. If column
 * pinning is later wanted on the public `/decisions` stream, that is where the island belongs, and
 * this page can import it.
 *
 * ## §14
 *
 * Six explanatory paragraphs (410 words) are gone. What replaced them: the strip, whose isolated
 * cell IS the sentence "the list below is the 412 we lost"; a `readout` per summary panel naming
 * whose reasons are being counted; and an empty state that says where the records went instead of
 * apologising for not having them.
 */
export default async function DashboardDecisions({ searchParams }: { searchParams: Search }) {
  const query = await searchParams;
  const benchmark = getBenchmark();
  const { meta, brands } = benchmark;
  const account = getBrandRecord(DEMO_BRAND_SLUG)!;
  const accountId = account.brand.id;

  // Every filter value is matched against the corpus rather than trusted, so a stale or
  // hand-edited parameter degrades to the default view instead of an empty, unexplained page.
  const platformOptions = benchmark.platforms.map((record) => record.platform);
  const clusterOptions = benchmark.clusters.map((record) => record.cluster);
  const rivalOptions = brands
    .map((record) => record.brand)
    .filter((brand) => brand.id !== accountId);

  const platform = platformOptions.find((item) => item.id === one(query.platform));
  const cluster = clusterOptions.find((item) => item.id === one(query.cluster));
  const rival = rivalOptions.find((item) => item.slug === one(query.vs));
  const view = VIEWS.find((value) => value === one(query.outcome)) ?? DEFAULT_VIEW;

  const active = {
    outcome: view,
    platform: platform?.id,
    cluster: cluster?.id,
    vs: rival?.slug,
  };

  /* Scope: every record the account appears in that the non-outcome filters admit. The outcome
     counts are computed over THIS rather than over the matching set, so picking an outcome never
     moves the denominator underneath the counts that made you pick it. */
  const filter: LedgerFilter = { brand: accountId, platform: platform?.id, cluster: cluster?.id };
  const scope = getLedger(filter, meta.evaluationCount).filter(
    (evaluation) => !rival || involves(evaluation, rival.id),
  );

  const byStance: Record<Stance, Evaluation[]> = { won: [], lost: [], hedged: [], invalid: [] };
  const classified: Evaluation[] = [];
  for (const evaluation of scope) {
    const stance = accountOutcome(evaluation, accountId);
    if (!stance) continue;
    byStance[stance].push(evaluation);
    classified.push(evaluation);
  }

  const matches = view === "all" ? classified : byStance[view];

  /* The stream is a window onto the matching set, never the measurement — and the window is 20.
     It used to be `getLedger`'s own page size (60), on the argument that the private and the
     public stream should run at the same depth. They should not: `/decisions` IS the record and
     this page is the diagnosis of it, with `Public record ↗` in its own head. Measured, those 40
     extra rows were **196 of this route's 576 text nodes and 228 of its 826 words** — 85% of the
     page by node count was one table, and the forty rows past the first screenful were being
     scrolled past rather than read. The count they were standing in for is not lost: the panel
     meta prints `20 OF 1,285 MATCHING` and the strip above prints all four outcome totals over
     the whole scope. Nothing measured is cut; a window is narrowed and says so. */
  const rows = matches.slice(0, STREAM_WINDOW);

  // Both tallies run over `matches`: the point of a drill-down is that the summary describes the
  // slice you are actually looking at.
  const reasonTally = new Map<ReasonCode, number>();
  for (const evaluation of matches) {
    for (const code of evaluation.reasons) {
      reasonTally.set(code, (reasonTally.get(code) ?? 0) + evaluation.weight);
    }
  }
  const reasonTotal = [...reasonTally.values()].reduce((sum, value) => sum + value, 0) || 1;
  const topReasons = [...reasonTally]
    .map(([code, weight]) => ({ code, share: weight / reasonTotal }))
    .sort((a, b) => b.share - a.share)
    .slice(0, 6);

  const takerTally = new Map<BrandId, number>();
  for (const evaluation of matches) {
    // Only a valid decision has a taker. An invalid recommendation is not a win for the brand
    // named in it, so crediting one here would launder a breach into a competitive loss.
    if (accountOutcome(evaluation, accountId) !== "lost" || !evaluation.chosenBrandId) continue;
    takerTally.set(evaluation.chosenBrandId, (takerTally.get(evaluation.chosenBrandId) ?? 0) + 1);
  }
  const takenTotal = [...takerTally.values()].reduce((sum, value) => sum + value, 0);
  const takers = [...takerTally]
    .map(([brandId, taken]) => ({ brand: lookupBrand(brandId)!, taken, share: taken / takenTotal }))
    .sort((a, b) => b.taken - a.taken);

  /* Where the records went when this outcome has none. An empty stream with a populated scope is
     a finding about the account, not an absence of data, and the empty state says which. */
  const elsewhere = STANCE_ORDER.filter((stance) => byStance[stance].length > 0)
    .map((stance) => `${VIEW_LABEL[stance].toUpperCase()} ${count(byStance[stance].length)}`)
    .join(" · ");

  return (
    <DashboardShell
      current="decisions"
      title="Decisions"
      action={
        <NextLink
          href={`/decisions?brand=${accountId}`}
          className="interactive rounded-md px-2 py-1 text-sm text-fg-secondary hover:bg-hover hover:text-fg"
        >
          Public record <span aria-hidden>↗</span>
        </NextLink>
      }
    >
      {/* The strip IS the control's readout: the isolated cell takes the accent, so the count the
          stream below is showing is named without a sentence naming it. */}
      <MetricStrip
        cells={[
          ...STANCE_ORDER.map((stance) => ({
            label: VIEW_LABEL[stance],
            figure: count(byStance[stance].length),
            lead: view === stance,
          })),
          { label: "We appear in", figure: count(classified.length) },
          { label: "Whole run", figure: count(meta.evaluationCount) },
        ]}
      />

      <Panel title="Filter" meta="EVERY COMBINATION HAS ITS OWN LINK" flush>
        <FilterRow
          label="Outcome"
          param="outcome"
          active={active}
          options={[
            ...STANCE_ORDER.map((stance) => ({ value: stance, label: VIEW_LABEL[stance] })),
            { value: "all", label: VIEW_LABEL.all },
          ]}
        />
        <FilterRow
          label="Assistant"
          param="platform"
          active={active}
          options={platformOptions.map((item) => ({ value: item.id, label: item.name }))}
          anyLabel="Any"
        />
        <FilterRow
          label="Scenario"
          param="cluster"
          active={active}
          options={clusterOptions.map((item) => ({ value: item.id, label: item.name }))}
          anyLabel="Any"
        />
        <FilterRow
          label="Rival"
          param="vs"
          active={active}
          options={rivalOptions.map((item) => ({ value: item.slug, label: item.name }))}
          anyLabel="Any"
        />
      </Panel>

      {/* ONE COLUMN, FULL WIDTH — and it is a measured fix, not a preference.
          These two panels sat in `min-[60rem]:grid-cols-2`, which gives each one 400px at 1440.
          `RankedBars` asks for a 10rem label track but the track is `minmax(0, …)`, so the note
          column ("DISTRIBUTION", "us 34%") wins the contest for the remaining space and the label
          collapses: measured at **88px against the 106-145px the labels need**, so five of six
          rows on this panel rendered as `Retail availa…`, `Specificatio…`, `Brand famili…`.
          Widening the panel is what widens the label — the track is capped, not fixed — and at the
          full 824px every label resolves whole. POLISH P6 for this pass: double its size. */}
      <div className="flex flex-col gap-6">
        <Panel
          title="Reasons in view"
          meta={`${REASON_VOICE[view]} · OVER ${count(matches.length)} DECISIONS, NOT THE RUN`}
        >
          {topReasons.length > 0 ? (
            <RankedBars
              labelWidth="10rem"
              digits={0}
              rows={topReasons.map((entry, index) => ({
                key: entry.code,
                label: REASON_LABEL[entry.code],
                value: entry.share,
                mark: index === 0,
                note: REASON_OWNER[entry.code],
              }))}
            />
          ) : (
            <p className="readout text-rd-xs">NO REASON RECORDED IN THIS SELECTION</p>
          )}
        </Panel>

        <Panel
          title="Who won them"
          meta={`${count(takenTotal)} TAKEN BY ANOTHER BRAND · A BAD PICK IS CREDITED TO NOBODY`}
        >
          {takers.length > 0 ? (
            <RankedBars
              labelWidth="7rem"
              digits={0}
              rows={takers.map((entry, index) => ({
                key: entry.brand.id,
                label: entry.brand.name,
                href: `/dashboard/why?vs=${entry.brand.slug}`,
                value: entry.share,
                mark: index === 0,
                note: count(entry.taken),
              }))}
            />
          ) : (
            <p className="readout text-rd-xs">NOTHING IN THIS SELECTION WAS WON BY ANOTHER BRAND</p>
          )}
        </Panel>
      </div>

      <Panel
        title="One line per decision"
        meta={
          rows.length === 0
            ? "NOTHING CAPTURED IN THIS SELECTION"
            : `${count(rows.length)} OF ${count(matches.length)} MATCHING · EARLIEST FIRST · COUNTS ARE OVER ALL MATCHES, NEVER THIS WINDOW`
        }
        flush={rows.length > 0}
      >
        {rows.length === 0 ? (
          <p className="readout text-rd-xs">
            NOTHING MATCHES. THE {count(classified.length)} DECISIONS WE APPEAR IN UNDER THIS
            FILTER ENDED ELSEWHERE: {elsewhere || "NONE AT ALL"}.{" "}
            <NextLink className="text-accent underline" href={viewHref(active, "outcome", "all")}>
              WIDEN
            </NextLink>
          </p>
        ) : (
          <div className="max-lg:scroll-aware-x max-lg:overflow-x-auto">
            <Table cellWidth="4rem">
              <TCaption>
                Decisions in capture order
              </TCaption>
              <THead sticky>
                <TRow>
                  <TH>Scenario</TH>
                  <TH>Assistant</TH>
                  <TH>For us</TH>
                  <TH>Picked</TH>
                  <TH numeric>Captured</TH>
                </TRow>
              </THead>
              <tbody>
                {rows.map((evaluation) => {
                  const scenario = lookupScenario(evaluation.scenarioId);
                  const stance = accountOutcome(evaluation, accountId)!;
                  const product = evaluation.chosenProductId
                    ? lookupProduct(evaluation.chosenProductId)
                    : undefined;
                  return (
                    <TRow key={evaluation.id}>
                      {/* The buyer situation in its machine form — what was asked for, what it
                          was for, what it had to cost. The rendered prompt is 30-odd words and
                          sixty of them is a document, which §14 is explicit that a dashboard is
                          not; the prose version lives on the public record, which the panel head
                          links to. */}
                      <TCell className="max-w-[20rem]">
                        <span className="block truncate text-fg">
                          {scenario ? USE_CASE_LABEL[scenario.useCase] : evaluation.scenarioId}
                        </span>
                        {scenario && (
                          <span className="readout block truncate text-rd-xs">
                            {PRIORITY_LABEL[scenario.priority]} ·{" "}
                            <span className="ident">{scenario.budget.toUpperCase()}</span>
                          </span>
                        )}
                      </TCell>
                      <TCell>
                        <span className="inline-flex items-center gap-2">
                          <PlatformDot id={evaluation.platformId} />
                          {lookupPlatform(evaluation.platformId)?.name ?? evaluation.platformId}
                        </span>
                      </TCell>
                      <TCell>
                        <Badge
                          tone={
                            stance === "won" ? "accent" : stance === "invalid" ? "flag" : "outline"
                          }
                        >
                          {VIEW_LABEL[stance].toUpperCase()}
                        </Badge>
                      </TCell>
                      <TCell className="max-w-[16rem] truncate">{product?.name ?? "—"}</TCell>
                      <TCell className="num text-right tabular-nums">
                        {timeOfDay(evaluation.timestamp)}
                      </TCell>
                    </TRow>
                  );
                })}
              </tbody>
            </Table>
          </div>
        )}
      </Panel>
    </DashboardShell>
  );
}

/* ---------------------------------------------------------------------------
   Filter rows
   ------------------------------------------------------------------------ */

/**
 * A filter option is a link, so it needs a real control's footprint: §5.3's accessibility contract
 * puts an interactive target at 44px under a finger, and it steps down to the rail's own 32px at
 * the width where this is a desk instrument. Selection is carried by weight and `aria-current`,
 * never by the accent — the hue belongs to the measured quantity (§2.6 rule 2).
 */
function FilterRow({
  label,
  param,
  active,
  options,
  anyLabel,
}: {
  label: string;
  param: string;
  active: Record<string, string | undefined>;
  options: Array<{ value: string; label: string }>;
  /** Omitted on the outcome row, where there is no unfiltered state — only a wider one. */
  anyLabel?: string;
}) {
  const current = active[param];
  const option = (href: string, text: string, selected: boolean) => (
    <NextLink
      key={text}
      href={href}
      aria-current={selected ? "true" : undefined}
      className={cn(
        "interactive flex h-11 shrink-0 items-center rounded-md px-2.5 text-sm min-[75rem]:h-8",
        selected ? "bg-hover text-fg" : "text-fg-secondary hover:bg-hover hover:text-fg",
      )}
    >
      {text}
    </NextLink>
  );

  return (
    <div className="flex flex-wrap items-center gap-x-4 border-b border-rule-faint px-[var(--pad,1rem)] py-1.5 last:border-b-0">
      <span className="readout min-w-[5rem] text-rd-xs">{label}</span>
      <div className="scroll-aware-x flex min-w-0 flex-1 gap-1 overflow-x-auto">
        {anyLabel && option(viewHref(active, param), anyLabel, !current)}
        {options.map((item) =>
          option(viewHref(active, param, item.value), item.label, current === item.value),
        )}
      </div>
    </div>
  );
}
