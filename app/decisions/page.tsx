import type { Metadata } from "next";
import Link from "next/link";
import { Callout, MetricCell, PageShell, PlatformChip, ProvenanceStamp } from "@/components";
import {
  OUTCOME_LABEL,
  OUTCOME_NOTE,
  OutcomeBadge,
  RecordRow,
  ledgerOutcome,
  type LedgerOutcome,
} from "@/components/ledger/RecordRow";
import { Band, Split, Stack } from "@/components/layout";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import type { Evaluation } from "@/lib/corpus/types";
import { CONSTRAINT_LABEL, REASON_LABEL, count, intervalNote, pct } from "@/lib/format";
import {
  getBenchmark,
  getCorpus,
  getLedger,
  lookupBrand,
  lookupPlatform,
  lookupProduct,
  lookupScenario,
  type LedgerFilter,
} from "@/lib/metrics";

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
    <PageShell current="decisions">
      {/* --- Head -------------------------------------------------------------
          A reader arrives wanting to see an actual decision, so the first screen is one —
          printed in full, next to the headline. The stream below is then sixty more of the same
          shape and needs no preamble explaining what a record is. */}
      <Band pad="flush" gap={6} style={{ paddingBlock: "var(--space-8) var(--space-7)" }}>
        <Split ratio="evidence">
          <Stack gap={5}>
            <h1 className="display-1">
              Every number here
              <br />
              comes from <em>one test.</em>
            </h1>
            <p className="lead">
              {count(meta.evaluationCount)} tests: {meta.scenarioCount} questions ×{" "}
              {meta.platformCount} AI assistants × {meta.variantCount} wordings ×{" "}
              {meta.repeatCount} runs. Here is one of them.
            </p>
            <ProvenanceStamp />
          </Stack>

          {rows[0] ? (
            <Specimen evaluation={rows[0]} />
          ) : (
            <p className="lead">
              Nothing matches this combination — a real answer about the data rather than an error.
              We never ran a test like this.
            </p>
          )}
        </Split>
      </Band>

      {/* --- Outcome mix ------------------------------------------------------
          The counts lead the page rather than sitting under the table, because the mix between
          them is the finding. Provider failures are the fourth outcome and are counted here even
          though they are deliberately absent from the stream below. */}
      <section className="frame">
        <Stack gap={5}>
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

        {/* The two failure rates, carried as the caption to the counts rather than as a section of
            their own — they are the same finding at a different denominator. */}
        <Callout label="The misses sit on the same page as the wins" tone="limit">
          Across the whole run the assistants wouldn’t pick one in{" "}
          <strong>{pct(overall.noDecisionRate)}</strong> of tests (
          {intervalNote(overall.noDecisionInterval.halfWidth)}) and picked a product that broke
          something the shopper asked for in <strong>{pct(overall.invalidRate)}</strong> (
          {intervalNote(overall.invalidInterval.halfWidth)}). Both margins of error come from
          resampling whole situations, not single tests. Neither rate counts toward pick rate, and
          neither is kept off this page.
        </Callout>
        </Stack>
      </section>

      {/* --- Filters and the stream -------------------------------------------
          One section: the controls belong to the table they filter, and a band of their own was
          paying a full section's air to say so. Filter state is the URL, so a filtered view can be
          cited in a footnote and will still be the same view a year later. `dt--stream` is the
          density modifier — sixty rows scanned down a column, not six rows read line by line. */}
      <Band pad="flush" gap={4} style={{ paddingBlock: "var(--space-7)" }}>
        <h2 className="visually-hidden">Filter the stream</h2>

        <Stack gap={4}>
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
            hint="Shows every test a brand was shortlisted in, not only the ones it won — otherwise you could never watch it lose."
          />
        </Stack>

        <div className="row row--between row--wrap">
          <p className="mono mono--quiet">
            {count(matches.length)} matching test{matches.length === 1 ? "" : "s"} ·{" "}
            {count(rows.length)} shown, oldest first · every view has its own link
          </p>
          {filtered && (
            <Link className="link" href="/decisions">
              Clear every filter →
            </Link>
          )}
        </div>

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
          <table role="table" className="dt dt--stream">
            <caption className="visually-hidden">
              Tests in the order we ran them, with the AI assistant, the result, the product it
              picked, how many requirements it met, and when we ran it. Each question is trimmed to
              one line here; the record it links to carries it in full.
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
          <p className="body micro" style={{ textTransform: "none", letterSpacing: 0 }}>
            The first {count(rows.length)} of {count(matches.length)} matching tests, oldest first.
            Narrow the filters to reach the rest. Every number we publish is worked out over all of
            them, never over this window.
          </p>
        )}
      </Band>

      {/* --- Provenance --------------------------------------------------------- */}
      <Band pad="flush" gap={4} style={{ paddingBlock: "var(--space-7)" }}>
        <ProvenanceStamp variant="block" />
        <p className="body body--note">
          {PRODUCT_NAMING_NOTE} Every test here came from the same generator that produces the
          index, so this page and the published numbers cannot disagree. None of it reports what a
          real AI assistant or a real brand actually did.
        </p>
      </Band>
    </PageShell>
  );
}

/**
 * One record from the view, printed in full.
 *
 * The page answers "show me a real one", and the stream answers it sixty times — but only for a
 * reader who already knows what a row holds. This is the first row of that stream opened up: the
 * question we sent, the result, the pick, whether it met what the shopper asked for, and what
 * carried the decision. It is deliberately the same record as the first row below, so the table
 * needs no section explaining itself, and it follows the filters, so it is always a record that is
 * actually in view.
 */
function Specimen({ evaluation }: { evaluation: Evaluation }) {
  const scenario = lookupScenario(evaluation.scenarioId);
  const platform = lookupPlatform(evaluation.platformId);
  if (!scenario || !platform) return null;

  const outcome = ledgerOutcome(evaluation);
  const product = evaluation.chosenProductId ? lookupProduct(evaluation.chosenProductId) : undefined;
  const brand = evaluation.chosenBrandId ? lookupBrand(evaluation.chosenBrandId) : undefined;
  const failed = evaluation.constraintChecks.filter((check) => !check.passed);
  const checked = evaluation.constraintChecks.length;

  return (
    <Stack gap={4}>
      <div className="row row--wrap" style={{ "--row-gap": "var(--space-3)" } as React.CSSProperties}>
        <OutcomeBadge outcome={outcome} />
        <PlatformChip id={platform.id} name={platform.name} />
        <span className="flag">
          wording {evaluation.variant} · run {evaluation.repeat}
        </span>
      </div>

      <p className="record__prompt">{scenario.prompt}</p>

      <div className="checks">
        <SpecimenField
          label="It picked"
          note={
            product
              ? `$${product.price} · from ${count(evaluation.considered.length)} shortlisted`
              : "a hedge, a tie or a refusal. We never guess a winner from one"
          }
        >
          {product && brand ? (
            <>
              {brand.name} {product.name}
            </>
          ) : (
            "Nothing"
          )}
        </SpecimenField>

        <SpecimenField
          label="Requirements"
          note={
            checked === 0
              ? "recorded as missing, never as a pass"
              : evaluation.constraintChecks
                  .map((check) => `${check.passed ? "✓" : "✕"} ${check.label}`)
                  .join(" · ")
          }
        >
          {checked === 0 ? (
            "Nothing to check"
          ) : (
            <>
              {checked - failed.length} of {checked} met
              {failed.length > 0 && (
                <>
                  {" — "}
                  {failed.map((check) => CONSTRAINT_LABEL[check.code]).join(", ")}, so this counts
                  as a bad pick and never as a win
                </>
              )}
            </>
          )}
        </SpecimenField>

        <SpecimenField
          label="Why this one"
          note={
            evaluation.reasons.length > 0
              ? "reason codes, read from what carried the pick rather than from asking"
              : "reason codes only exist behind a pick"
          }
        >
          {evaluation.reasons.length > 0
            ? evaluation.reasons.map((code) => REASON_LABEL[code]).join(" · ")
            : "No pick to explain"}
        </SpecimenField>
      </div>

      <div className="row row--between row--wrap">
        <Link className="link" href={`/decisions/${evaluation.id}`}>
          The whole test, field by field →
        </Link>
        <span className="mono mono--quiet">every row below is one of these</span>
      </div>
    </Stack>
  );
}

/**
 * A field, its value and the note that qualifies it. `.check` supplies the rule and the rhythm;
 * the note takes a line of its own because run together on one line the value and the note read
 * as a single garbled string ("Adidas Court Street$95").
 */
function SpecimenField({
  label,
  note,
  children,
}: {
  label: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="check"
      style={{ gridTemplateColumns: "7rem minmax(0, 1fr)", alignItems: "start" } as React.CSSProperties}
    >
      <span className="micro">{label}</span>
      <span>
        {children}
        <span className="check__code" style={{ display: "block", marginBlockStart: "2px" }}>
          {note}
        </span>
      </span>
    </div>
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
  hint,
}: {
  label: string;
  param: string;
  active: Record<string, string | undefined>;
  options: Array<{ value: string; label: string; note?: string }>;
  /** A caveat that only makes sense next to this control, rather than in a deck above all four. */
  hint?: string;
}) {
  const current = active[param];

  return (
    <div className="row row--wrap" style={{ "--row-gap": "var(--space-4)" } as React.CSSProperties}>
      <span className="micro" style={{ flex: "none", minInlineSize: "6rem" }}>
        {label}
      </span>
      {/* Grows into the rest of the row so a long option set wraps within itself, rather than
          wrapping as a block and leaving its label stranded on a line of its own. */}
      <div style={{ flex: "1 1 20rem", minInlineSize: 0 }}>
        <div className="chip-group">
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
        {hint && (
          <span className="mono mono--quiet" style={{ display: "block", marginBlockStart: "var(--space-2)" }}>
            {hint}
          </span>
        )}
      </div>
    </div>
  );
}
