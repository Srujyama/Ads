import type { Metadata } from "next";
import Link from "next/link";
import { Callout, MetricCell, PageShell, ProvenanceStamp, SectionHead } from "@/components";
import {
  OUTCOME_LABEL,
  OUTCOME_NOTE,
  RecordRow,
  ledgerOutcome,
  type LedgerOutcome,
} from "@/components/ledger/RecordRow";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { count, intervalNote, pct } from "@/lib/format";
import { getBenchmark, getCorpus, getLedger, type LedgerFilter } from "@/lib/metrics";

/** The outcomes `getLedger` can filter on. Provider failures are never in the stream at all. */
const FILTERABLE: ReadonlyArray<Exclude<LedgerOutcome, "provider-failure">> = [
  "decision",
  "no-decision",
  "invalid",
];

type Search = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata(): Promise<Metadata> {
  const { meta } = getBenchmark();
  return {
    title: "Decisions—every test we ran",
    description: `Every test behind the ${meta.category.toLowerCase()} numbers. Filter by AI assistant, shopping situation, brand and result. The times it wouldn’t pick one, and the times it picked badly, sit next to the wins. ${count(meta.evaluationCount)} tests, version ${meta.version}. Example data.`,
  };
}

/** A repeated query parameter is a user error, not an intent to intersect. Take the first. */
function one(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Filter state lives entirely in the URL, so every view is linkable, crawlable and reproducible —
 * and the page ships no client JavaScript to maintain it.
 */
function decisionsHref(
  active: Record<string, string | undefined>,
  key: string,
  value?: string,
): string {
  const params = new URLSearchParams();
  for (const [name, current] of Object.entries({ ...active, [key]: value })) {
    if (current) params.set(name, current);
  }
  const query = params.toString();
  return query.length > 0 ? `/decisions?${query}` : "/decisions";
}

export default async function DecisionsPage({ searchParams }: { searchParams: Search }) {
  const query = await searchParams;
  const benchmark = getBenchmark();
  const { meta, overall } = benchmark;

  // Every filter value is matched against the corpus rather than trusted, so an unknown or
  // hand-edited parameter degrades to "unfiltered" instead of producing an empty, unexplained page.
  const platformOptions = benchmark.platforms.map((record) => record.platform);
  const clusterOptions = benchmark.clusters.map((record) => record.cluster);
  const brandOptions = benchmark.brands.map((record) => record.brand);

  const platform = platformOptions.find((item) => item.id === one(query.platform))?.id;
  const cluster = clusterOptions.find((item) => item.id === one(query.cluster))?.id;
  const brand = brandOptions.find((item) => item.id === one(query.brand))?.id;
  const outcome = FILTERABLE.find((value) => value === one(query.outcome));

  const active = { outcome, platform, cluster, brand };
  const filtered = Boolean(outcome ?? platform ?? cluster ?? brand);

  // The outcome mix is computed over everything the other filters admit, so switching outcome
  // never changes the denominator underneath the counts.
  const scope: LedgerFilter = { platform, cluster, brand };
  const inScope = getLedger(scope, meta.evaluationCount);
  const byOutcome = {
    decision: inScope.filter((record) => ledgerOutcome(record) === "decision"),
    "no-decision": inScope.filter((record) => ledgerOutcome(record) === "no-decision"),
    invalid: inScope.filter((record) => ledgerOutcome(record) === "invalid"),
  } as const;

  const filter: LedgerFilter = { platform, cluster, brand, outcome };
  const matches = getLedger(filter, meta.evaluationCount);
  const rows = getLedger(filter); // the library's own capture window, earliest first

  const share = (value: number) => (inScope.length === 0 ? "—" : pct(value / inScope.length, 1));
  const providerFailures = getCorpus().meta.providerFailureCount;

  return (
    <PageShell current="decisions" context="DECISIONS">
      {/* --- Head ------------------------------------------------------------ */}
      <section className="band band--tight frame">
        <div
          className="split"
          style={{ "--split-a": "1.1fr", "--split-b": "0.9fr", marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <h1 className="display-1">
            Every number here
            <br />
            comes from <em>one test.</em>
          </h1>

          <div className="stack" style={{ "--stack-gap": "var(--space-4)" } as React.CSSProperties}>
            <p className="lead">
              This is the log itself: {count(meta.evaluationCount)} tests across{" "}
              {meta.scenarioCount} questions and {meta.platformCount} AI assistants. We
              asked each question {meta.variantCount} ways and repeated it {meta.repeatCount} times.
              Open any row and you get the question we asked, what the shopper needed, the
              shortlist, the pick, and the run behind it.
            </p>
            <p className="body">
              Nobody else publishes this. Other tools tell you a brand got mentioned. This is the
              pick itself, including the times nothing was picked and the times the pick broke
              something the shopper asked for.
            </p>
            <ProvenanceStamp />
          </div>
        </div>
      </section>

      {/* --- Outcome mix ------------------------------------------------------
          The counts lead the page rather than sitting under the table, because the mix between
          them is the finding. Provider failures are the fourth outcome and are counted here even
          though they are deliberately absent from the stream below. */}
      <section className="frame">
        <div className="metrics">
          <MetricCell
            label="Picked one"
            value={count(byOutcome.decision.length)}
            note={OUTCOME_NOTE.decision}
            interval={`${share(byOutcome.decision.length)} of the tests in view`}
          />
          <MetricCell
            label="No answer"
            value={count(byOutcome["no-decision"].length)}
            note={OUTCOME_NOTE["no-decision"]}
            interval={`${share(byOutcome["no-decision"].length)} of the tests in view`}
          />
          <MetricCell
            label="Bad pick"
            value={count(byOutcome.invalid.length)}
            note={OUTCOME_NOTE.invalid}
            interval={`${share(byOutcome.invalid.length)} of the tests in view`}
          />
          <MetricCell
            label="Failed run"
            value={count(providerFailures)}
            note={OUTCOME_NOTE["provider-failure"]}
            interval="across the whole run, never in the list below"
          />
        </div>
      </section>

      {/* --- The argument for publishing the failures -------------------------- */}
      <section className="band band--tight frame">
        <Callout label="Why the misses sit on the same page as the wins" tone="limit">
          A page of clean wins is marketing, not a record. The two results a benchmark most wants
          to bury are the ones it cannot make look good, so they get the same space as everything
          else. Across the whole run the assistants wouldn’t pick one in{" "}
          <strong>{pct(overall.noDecisionRate)}</strong> of tests (
          {intervalNote(overall.noDecisionInterval.halfWidth)}) and picked a product that broke
          something the shopper asked for in <strong>{pct(overall.invalidRate)}</strong> (
          {intervalNote(overall.invalidInterval.halfWidth)}). Both margins of error come from
          resampling whole situations, not single tests. Neither rate is counted into pick rate,
          and neither is hidden from you. If this page ever shows nothing but wins, stop trusting
          the index.
        </Callout>
      </section>

      {/* --- Filters ----------------------------------------------------------
          Plain links, resolved on the server. The filter state is the URL, so a filtered view
          can be cited in a footnote and will still be the same view a year later. */}
      <section className="band band--tight frame">
        <SectionHead
          title={<>Slice it however you want to check it</>}
          deck="AI assistant, shopping situation, brand and result. Every combination has its own link, so you can send anyone the exact view you are looking at."
          note={`Filtering by brand shows every test where it made the shortlist, not only the ones it won. Otherwise you could never watch it lose.`}
        />

        <div className="stack" style={{ "--stack-gap": "var(--space-4)" } as React.CSSProperties}>
          <FilterRow
            label="Result"
            param="outcome"
            active={active}
            options={FILTERABLE.map((value) => ({
              value,
              label: OUTCOME_LABEL[value],
              note: count(byOutcome[value].length),
            }))}
          />
          <FilterRow
            label="AI assistant"
            param="platform"
            active={active}
            options={platformOptions.map((item) => ({ value: item.id, label: item.name }))}
          />
          <FilterRow
            label="Situation"
            param="cluster"
            active={active}
            options={clusterOptions.map((item) => ({ value: item.id, label: item.name }))}
          />
          <FilterRow
            label="Brand"
            param="brand"
            active={active}
            options={brandOptions.map((item) => ({ value: item.id, label: item.name }))}
          />
        </div>

        <div
          className="row row--between row--wrap"
          style={{ marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <p className="mono" style={{ color: "var(--fg-subtle)" }}>
            {count(matches.length)} matching test{matches.length === 1 ? "" : "s"} ·{" "}
            {count(rows.length)} shown, oldest first
          </p>
          {filtered && (
            <Link className="link" href="/decisions">
              Clear every filter →
            </Link>
          )}
        </div>
      </section>

      {/* --- The stream -------------------------------------------------------- */}
      <section className="band band--flush frame" style={{ paddingBlockEnd: "var(--space-9)" }}>
        {rows.length === 0 ? (
          <p className="lead measure">
            Nothing matches this combination. That is a real answer about the data rather than an
            error: we never ran a test like this.{" "}
            <Link className="link" href="/decisions">
              Clear the filters
            </Link>{" "}
            to see everything.
          </p>
        ) : (
          <table role="table" className="dt">
            <caption className="visually-hidden">
              Tests in the order we ran them, with the AI assistant, the result, the product it
              picked, how many requirements it met, and when we ran it
            </caption>
            <thead>
              <tr>
                <th scope="col">What the shopper asked</th>
                <th scope="col">AI assistant</th>
                <th scope="col">Result</th>
                <th scope="col">The pick</th>
                <th scope="col">Requirements met</th>
                <th scope="col">When</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((record) => (
                <RecordRow key={record.id} evaluation={record} />
              ))}
            </tbody>
          </table>
        )}

        {matches.length > rows.length && (
          <p className="body micro" style={{ marginBlockStart: "var(--space-5)", textTransform: "none", letterSpacing: 0 }}>
            This shows the first {count(rows.length)} of {count(matches.length)} matching tests,
            oldest first. Narrow the filters to reach the rest. Every number we publish is worked
            out over all of them, never over this window.
          </p>
        )}
      </section>

      {/* --- Provenance --------------------------------------------------------- */}
      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p
          className="body"
          style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--step--1)" }}
        >
          {PRODUCT_NAMING_NOTE} Every test on this page came from the same generator that produces
          the index, so this page and the published numbers cannot disagree. None of it reports what
          a real AI assistant or a real brand actually did.
        </p>
      </section>
    </PageShell>
  );
}

/**
 * A chip is a link, so it needs a real control's footprint: the design system's accessibility
 * contract puts interactive targets at 44px on touch, and `.flag` on its own is a label.
 */
const CHIP_CONTROL: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.45em",
  minBlockSize: "2.75rem",
  paddingInline: "var(--space-3)",
};

function FilterChip({
  href,
  label,
  note,
  selected,
}: {
  href: string;
  label: string;
  note?: string;
  selected: boolean;
}) {
  return (
    <Link
      className={`flag${selected ? " flag--sig" : ""}`}
      href={href}
      aria-current={selected ? "true" : undefined}
      style={CHIP_CONTROL}
    >
      {label}
      {note && <span style={{ color: "var(--fg-subtle)" }}>{note}</span>}
    </Link>
  );
}

function FilterRow({
  label,
  param,
  active,
  options,
}: {
  label: string;
  param: string;
  active: Record<string, string | undefined>;
  options: Array<{ value: string; label: string; note?: string }>;
}) {
  const current = active[param];

  return (
    <div className="row row--wrap" style={{ "--row-gap": "var(--space-4)" } as React.CSSProperties}>
      <span className="micro" style={{ flex: "none", minInlineSize: "6rem" }}>
        {label}
      </span>
      {/* Grows into the rest of the row so a long option set wraps within itself, rather than
          wrapping as a block and leaving its label stranded on a line of its own. */}
      <div className="chip-group" style={{ flex: "1 1 20rem", minInlineSize: 0 }}>
        <FilterChip href={decisionsHref(active, param)} label="All" selected={!current} />
        {options.map((option) => (
          <FilterChip
            key={option.value}
            href={decisionsHref(active, param, option.value)}
            label={option.label}
            note={option.note}
            selected={current === option.value}
          />
        ))}
      </div>
    </div>
  );
}
