import Link from "next/link";
import { ShareBar } from "@/components";
import {
  OUTCOME_LABEL,
  OUTCOME_NOTE,
  OutcomeBadge,
  RecordRow,
  ledgerOutcome,
  type LedgerOutcome,
} from "@/components/ledger/RecordRow";
import { PanelHead } from "@/components/dashboard/PanelHead";
import { Counter } from "@/components/motion/Counter";
import { Reveal, RevealGroup, RevealItem } from "@/components/motion/Reveal";
import { DEMO_BRAND_SLUG, DashboardShell } from "@/components/dashboard/DashboardShell";
import type { BrandId, Evaluation, ReasonCode } from "@/lib/corpus/types";
import { REASON_LABEL, REASON_OWNER, count, pct } from "@/lib/format";
import {
  getBenchmark,
  getBrandRecord,
  getLedger,
  lookupBrand,
  type LedgerFilter,
} from "@/lib/metrics";

/* ---------------------------------------------------------------------------
   Account-relative outcomes
   ------------------------------------------------------------------------ */

/** The four outcome buckets, plus `all` — which widens the view rather than narrowing it. */
const VIEWS = ["won", "lost", "hedged", "invalid", "all"] as const;
type View = (typeof VIEWS)[number];
type Stance = Exclude<View, "all">;

/**
 * The view opens on the decisions this account lost.
 *
 * A private workspace is not an index. The set worth opening on is the one with a problem in it,
 * so the default is narrow — and precisely because it is a strong default, the page states it in
 * words and offers the wider set one click away, rather than letting a slice pass for the corpus.
 */
const DEFAULT_VIEW: View = "lost";

const VIEW_LABEL: Record<View, string> = {
  won: "Decisions we won",
  lost: "Decisions we lost",
  hedged: "Questions where it wouldn’t pick one",
  invalid: "Bad picks",
  all: "Every decision we appear in",
};

/** The strip reads won, lost, hedged, invalid — the order a brand team argues about them in. */
const STANCE_ORDER: Stance[] = ["won", "lost", "hedged", "invalid"];

const STANCE_LABEL: Record<Stance, string> = {
  won: "Won",
  lost: "Lost",
  hedged: "No answer",
  invalid: "Bad pick",
};

/** Which corpus outcome each account-relative bucket is drawn from. Won and lost share one. */
const STANCE_OUTCOME: Record<Stance, LedgerOutcome> = {
  won: "decision",
  lost: "decision",
  hedged: "no-decision",
  invalid: "invalid",
};

/** Whose reasons the codes in view belong to. In a loss they are the winner's, never ours. */
const REASON_VOICE: Record<View, string> = {
  won: "These are the reasons given for choosing us.",
  lost: "These are the reasons given for the brand that won. They say why that brand was picked, not what we did wrong.",
  hedged: "When it wouldn’t pick one, there is no reason to record.",
  invalid: "These are the reasons given for a pick that broke something the shopper asked for, so they explain a result that counts for nobody.",
  all: "We record the reasons for whichever product was picked, which in this view is not always ours.",
};

/** Said plainly when nothing in view was taken by a rival, so an empty figure still answers. */
const NO_TAKER_NOTE: Record<View, string> = {
  won: "We won every decision in this selection, so no other brand appears here.",
  lost: "Nothing in this selection was won by another brand.",
  hedged: "Nothing was picked in any of these, so no brand took them.",
  invalid: "A bad pick never counts as a win, so no brand is credited with these.",
  all: "Nothing in this selection was won by another brand.",
};

/**
 * The account-relative outcome of one record.
 *
 * `ledgerOutcome` says what happened; this says what it meant for the account the dashboard is
 * scoped to. Won and lost are the same corpus outcome separated by who was chosen — the split the
 * public Decisions pages have no reason to make and this screen exists for.
 */
function accountOutcome(evaluation: Evaluation, accountId: BrandId): Stance | null {
  switch (ledgerOutcome(evaluation)) {
    case "invalid":
      return "invalid";
    case "no-decision":
      return "hedged";
    case "decision":
      return evaluation.chosenBrandId === accountId ? "won" : "lost";
    default:
      // A provider failure is not an outcome of the decision. `getLedger` never returns one.
      return null;
  }
}

/** Owners read "an Assortment lever" as often as "a Price lever"; the sentence has to survive both. */
function article(word: string): string {
  return /^[aeiou]/i.test(word) ? "an" : "a";
}

/** Shortlisted or chosen — the same test `getLedger` applies to its own brand filter. */
function involves(evaluation: Evaluation, brandId: BrandId): boolean {
  return (
    evaluation.chosenBrandId === brandId ||
    evaluation.considered.some((item) => item.brandId === brandId)
  );
}

/* ---------------------------------------------------------------------------
   URL state
   ------------------------------------------------------------------------ */

type Search = Promise<Record<string, string | string[] | undefined>>;

/** A repeated query parameter is a user error, not an intent to intersect. Take the first. */
function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Filter state is the URL and nothing else, so a view an analyst arrived at from a figure on
 * another screen can be pasted into a ticket and still be the same view next quarter — and the
 * page ships no client JavaScript to maintain it.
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
 * public Decisions pages answer "what did the models decide"; this answers "what did they decide about
 * us", which is a different population — every record here is one we were shortlisted for or won —
 * and therefore a different default.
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

  // The resolved view always travels in the URL, so as soon as the analyst touches anything the
  // narrowing becomes explicit rather than implied by an absent parameter.
  const active = {
    outcome: view,
    platform: platform?.id,
    cluster: cluster?.id,
    vs: rival?.slug,
  };

  // Scope: every record the account appears in that the non-outcome filters admit. The outcome
  // counts are computed over this rather than over the matching set, so picking an outcome never
  // moves the denominator underneath the counts that made you pick it.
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

  // The stream is a window onto the matching set, never the measurement. Its depth is `getLedger`'s
  // own page size, read from the library rather than restated here, so the private and the public
  // public Decisions page at the same depth.
  const depth = getLedger({ brand: accountId }).length;
  const rows = matches.slice(0, depth);

  const shareOfScope = (value: number) =>
    classified.length === 0 ? "—" : pct(value / classified.length, 0);

  // --- What the selection implies. Both tallies run over `matches`, not over the corpus: the
  // point of a drill-down is that the summary describes the slice you are actually looking at.
  const reasonTally = new Map<ReasonCode, number>();
  let cited = 0;
  for (const evaluation of matches) {
    if (evaluation.reasons.length > 0) cited += 1;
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
    .map(([brandId, taken]) => ({
      brand: lookupBrand(brandId)!,
      taken,
      share: taken / takenTotal,
    }))
    .sort((a, b) => b.taken - a.taken);

  const constraints = [
    platform ? `assistant ${platform.name}` : null,
    cluster ? `scenario ${cluster.name}` : null,
    rival ? `${rival.name} on the shortlist` : null,
  ].filter((part): part is string => part !== null);
  const constraintText =
    constraints.length > 0 ? constraints.join(" · ") : "no filter on assistant, scenario or rival";

  // Where the records went when this outcome has none. An empty stream with a populated scope is a
  // finding about the account, not an absence of data, and the empty state should say which.
  const elsewhere = STANCE_ORDER.filter((stance) => byStance[stance].length > 0)
    .map((stance) => `${count(byStance[stance].length)} ${STANCE_LABEL[stance].toLowerCase()}`)
    .join(", ");

  return (
    <DashboardShell current="decisions" title="Decisions">
      {/* --- What is in view --------------------------------------------------
          Stated before anything is counted, because the population here is not the corpus and a
          reader who assumes it is will misread every number below it. */}
      <Reveal as="section" className="panel panel--wide">
        <PanelHead
          title={VIEW_LABEL[view]}
          meta={`${count(matches.length)} of ${count(classified.length)} we appear in · ${count(meta.evaluationCount)} in the whole run`}
        />
        <p className="lead">
          Every decision here is one where {account.brand.name} made the shortlist or won:{" "}
          {count(classified.length)} of the {count(meta.evaluationCount)} questions we asked in
          this run, not the whole run.{" "}
          {view === "all" ? (
            <>All four outcomes are in view.</>
          ) : (
            <>
              The list below narrows further to{" "}
              <strong>{VIEW_LABEL[view].toLowerCase()}</strong>: {count(matches.length)} decisions
              {view === DEFAULT_VIEW ? ", which is where this dashboard opens by default" : ""}.
            </>
          )}
        </p>

        <div className="row row--between row--wrap">
          <span className="mono" style={{ fontSize: "var(--step--2)", color: "var(--fg-subtle)" }}>
            {constraintText}
          </span>
          {view === "all" ? (
            <Link className="link" href={viewHref(active, "outcome", DEFAULT_VIEW)}>
              Back to the decisions we lost →
            </Link>
          ) : (
            <Link className="link" href={viewHref(active, "outcome", "all")}>
              Widen to all four outcomes →
            </Link>
          )}
        </div>

        {/* The strip is the figure; the chips below are the control. The blue marks the one count
            the stream is isolating — so in the widened view it marks nothing, because then no
            single count is the measured quantity. The words carry it either way. */}
        <RevealGroup className="score" stagger={0.05} amount={0.3}>
          {STANCE_ORDER.map((stance, index) => {
            const isolated = view === stance;
            const inStream = view === "all" || isolated;
            return (
              <RevealItem className="score__cell" key={stance}>
                <span className="score__label">{STANCE_LABEL[stance]}</span>
                <span
                  className="score__value"
                  style={isolated ? { color: "var(--mark)" } : undefined}
                >
                  <Counter value={byStance[stance].length} group delay={index * 0.05} />
                </span>
                <span className="score__note">
                  <OutcomeBadge outcome={STANCE_OUTCOME[stance]} />{" "}
                  {shareOfScope(byStance[stance].length)} of these
                  {inStream ? " · in the list below" : ""}
                </span>
              </RevealItem>
            );
          })}
        </RevealGroup>

        <p className="body" style={{ fontSize: "var(--step--1)" }}>
          Won and lost are the same result, one where the assistant{" "}
          {OUTCOME_LABEL.decision.toLowerCase()}. What splits them is which brand it chose from a
          shortlist we reached. {OUTCOME_NOTE["no-decision"]} {OUTCOME_NOTE.invalid} The four cover
          everything and never overlap, so the counts add up.
        </p>
      </Reveal>

      {/* --- Filters ----------------------------------------------------------
          Plain links resolved on the server. Selection is carried by weight and aria-current, not
          by the blue mark: the mark belongs to the measured quantity, not to a control. */}
      <Reveal as="section" className="panel panel--wide">
        <PanelHead title="Filter" meta="every combination has its own link you can paste" />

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
          label="AI assistant"
          param="platform"
          active={active}
          options={platformOptions.map((item) => ({ value: item.id, label: item.name }))}
          anyLabel="Any assistant"
        />
        <FilterRow
          label="Scenario"
          param="cluster"
          active={active}
          options={clusterOptions.map((item) => ({ value: item.id, label: item.name }))}
          anyLabel="Any scenario"
        />
        <FilterRow
          label="Rival brand"
          param="vs"
          active={active}
          options={rivalOptions.map((item) => ({ value: item.slug, label: item.name }))}
          anyLabel="Any brand"
          note="This matches every decision where that brand made the shortlist alongside us, not only the ones it won. Otherwise a filtered list could never show a loss."
        />
      </Reveal>

      {/* --- What the selection implies --------------------------------------- */}
      <Reveal as="section" className="panel panel--wide">
        <PanelHead
          title="What this selection says"
          meta={`worked out over the ${count(matches.length)} decisions in view, not the whole run`}
        />

        {matches.length === 0 ? (
          <p className="body">
            There is nothing to sum up: nothing matches this selection. The list below says what
            the run holds instead.
          </p>
        ) : (
          <div className="panel-grid" style={{ "--cols": "2" } as React.CSSProperties}>
            <div>
              <h3 className="micro">Reasons given</h3>
              {topReasons.length > 0 ? (
                <>
                  <ShareBar
                    labelWidth="10rem"
                    rows={topReasons.map((entry, index) => ({
                      key: entry.code,
                      label: REASON_LABEL[entry.code],
                      value: entry.share,
                      mark: index === 0,
                      note: REASON_OWNER[entry.code],
                    }))}
                    digits={0}
                  />
                  <p className="body" style={{ fontSize: "var(--step--1)" }}>
                    {REASON_VOICE[view]} The biggest share is{" "}
                    <strong>{REASON_LABEL[topReasons[0]!.code].toLowerCase()}</strong>,{" "}
                    {article(REASON_OWNER[topReasons[0]!.code])}{" "}
                    {REASON_OWNER[topReasons[0]!.code].toLowerCase()} lever. That names the team
                    who would own a fix; it does not name a cause. {count(cited)} of{" "}
                    {count(matches.length)} decisions in view give a reason at all.
                  </p>
                </>
              ) : (
                <p className="body" style={{ fontSize: "var(--step--1)" }}>
                  None of the {count(matches.length)} decisions in this selection gives a reason.{" "}
                  {REASON_VOICE[view]}
                </p>
              )}
            </div>

            <div>
              <h3 className="micro">Who won them</h3>
              {takers.length > 0 ? (
                <>
                  <ShareBar
                    labelWidth="7rem"
                    rows={takers.map((entry, index) => ({
                      key: entry.brand.id,
                      label: entry.brand.name,
                      href: `/dashboard/why?vs=${entry.brand.slug}`,
                      value: entry.share,
                      mark: index === 0,
                      note: `${count(entry.taken)} won`,
                    }))}
                    digits={0}
                  />
                  <p className="body" style={{ fontSize: "var(--step--1)" }}>
                    <strong>{takers[0]!.brand.name}</strong> takes {pct(takers[0]!.share, 0)} of the{" "}
                    {count(takenTotal)} decisions another brand won here. We count real picks only.
                    A bad pick is never credited to anyone.
                  </p>
                </>
              ) : (
                <p className="body" style={{ fontSize: "var(--step--1)" }}>
                  {NO_TAKER_NOTE[view]}
                </p>
              )}
            </div>
          </div>
        )}
      </Reveal>

      {/* --- The stream -------------------------------------------------------- */}
      <Reveal as="section" className="panel panel--wide">
        <PanelHead
          title="One line per decision"
          meta={
            rows.length === 0
              ? "nothing captured here"
              : `${count(rows.length)} of ${count(matches.length)} matching · earliest first`
          }
        />

        {rows.length === 0 ? (
          <p className="lead measure">
            Nothing in this run matches: {VIEW_LABEL[view].toLowerCase()}
            {constraints.length > 0 ? `, ${constraints.join(", ")}` : ""}. That is a fact about the
            run, not an error.{" "}
            {classified.length > 0 ? (
              <>
                All {count(classified.length)} decisions {account.brand.name} appears in under this
                filter ended somewhere else: {elsewhere}. So the ones you are looking for were
                never reached here; they were not dropped along the way.
              </>
            ) : (
              <>
                Across {count(meta.evaluationCount)} tests, {count(meta.scenarioCount)}{" "}
                questions and {count(meta.platformCount)} AI assistants,{" "}
                {account.brand.name} never appears in this slice at all.
              </>
            )}{" "}
            <Link className="link" href={viewHref(active, "outcome", "all")}>
              Widen the outcome
            </Link>{" "}
            or{" "}
            <Link className="link" href="/dashboard/decisions">
              reset to the default view
            </Link>{" "}
            to see what was captured.
          </p>
        ) : (
          /* The stream runs far past a viewport, so the group has to fire on first contact
             (`amount={0}`) rather than on a fraction of an element that can never be 20% visible.
             The group sits outside the table: it renders a div, which `<tbody>` cannot hold. */
          <RevealGroup amount={0} stagger={0.04}>
            <table role="table" className="dt">
              <caption className="visually-hidden">
                Decisions in the order we captured them, with the shopping scenario, the AI
                assistant, the outcome, the product picked, whether it met what the shopper asked
                for, and the time
              </caption>
              <thead>
                <tr>
                  <th scope="col">Shopping scenario</th>
                  <th scope="col">AI assistant</th>
                  <th scope="col">Outcome</th>
                  <th scope="col">Picked</th>
                  <th scope="col">What was asked for</th>
                  <th scope="col">Captured</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((evaluation) => (
                  <RecordRow key={evaluation.id} evaluation={evaluation} reveal />
                ))}
              </tbody>
            </table>
          </RevealGroup>
        )}

        {matches.length > rows.length && (
          <p className="body" style={{ fontSize: "var(--step--1)" }}>
            This list shows the first {count(rows.length)} of {count(matches.length)} matching
            decisions, in capture order. Narrow the filters to reach the rest. Every count on this
            screen is worked out over all the matches, never over this window.
          </p>
        )}
      </Reveal>

      {/* --- Where this connects ------------------------------------------------ */}
      <Reveal as="section" className="panel panel--wide">
        <PanelHead
          title="The same decisions, without the account"
          meta="the only difference is which ones we show"
        />
        <p className="body">
          Nothing here is private except the question. These are the run’s own decisions, narrowed
          to the {count(classified.length)} that {account.brand.name} appears in and sorted by what
          each one meant for this account. The public page carries all{" "}
          {count(meta.evaluationCount)} of them with no account frame at all. If the two ever
          disagree, the public one is the record.
        </p>
        <div className="row row--wrap">
          <Link className="link" href={`/decisions?brand=${accountId}`}>
            See the public decisions for {account.brand.name} →
          </Link>
          {takers[0] && (
            <Link className="link" href={`/dashboard/why?vs=${takers[0].brand.slug}`}>
              Diagnose the {takers[0].brand.name} gap →
            </Link>
          )}
        </div>
      </Reveal>
    </DashboardShell>
  );
}

/* ---------------------------------------------------------------------------
   Filter chips
   ------------------------------------------------------------------------ */

/**
 * A chip is a link, so it needs a real control's footprint: the design system's accessibility
 * contract puts interactive targets at 44px on touch, and `.flag` on its own is only a label.
 */
const CHIP_CONTROL: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.45em",
  minBlockSize: "2.75rem",
  paddingInline: "var(--space-3)",
};

function FilterRow({
  label,
  param,
  active,
  options,
  anyLabel,
  note,
}: {
  label: string;
  param: string;
  active: Record<string, string | undefined>;
  options: Array<{ value: string; label: string }>;
  /** Omitted on the outcome row, where there is no unfiltered state — only a wider one. */
  anyLabel?: string;
  note?: string;
}) {
  const current = active[param];

  return (
    <div className="stack" style={{ "--stack-gap": "var(--space-2)" } as React.CSSProperties}>
      <div className="row row--wrap" style={{ "--row-gap": "var(--space-4)" } as React.CSSProperties}>
        <span className="micro" style={{ flex: "none", minInlineSize: "7rem" }}>
          {label}
        </span>
        {/* Grows into the rest of the row so a long option set wraps within itself rather than
            wrapping as a block and leaving its label stranded on a line of its own. */}
        <div className="chip-group" style={{ flex: "1 1 20rem", minInlineSize: 0 }}>
          {anyLabel && (
            <Link
              className={`flag${current ? "" : " flag--sig"}`}
              href={viewHref(active, param)}
              aria-current={current ? undefined : "true"}
              style={CHIP_CONTROL}
            >
              {anyLabel}
            </Link>
          )}
          {options.map((option) => {
            const selected = current === option.value;
            return (
              <Link
                key={option.value}
                className={`flag${selected ? " flag--sig" : ""}`}
                href={viewHref(active, param, option.value)}
                aria-current={selected ? "true" : undefined}
                style={CHIP_CONTROL}
              >
                {option.label}
              </Link>
            );
          })}
        </div>
      </div>
      {note && (
        <p className="body" style={{ fontSize: "var(--step--2)", color: "var(--fg-subtle)" }}>
          {note}
        </p>
      )}
    </div>
  );
}
