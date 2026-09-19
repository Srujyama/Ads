import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import {
  Breadcrumb,
  Callout,
  MetricCell,
  PageShell,
  PlatformChip,
  ProvenanceStamp,
  ReasonCodeTag,
  SectionHead,
} from "@/components";
import {
  OUTCOME_LABEL,
  OUTCOME_NOTE,
  OutcomeBadge,
  ledgerOutcome,
} from "@/components/ledger/RecordRow";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import { BUDGET_LABEL } from "@/lib/corpus/scenarios";
import type { Constraint } from "@/lib/corpus/types";
import { CONSTRAINT_LABEL, REASON_LABEL, count, shortDate, timeOfDay } from "@/lib/format";
import {
  featuredLedgerIds,
  getBenchmark,
  getLedgerEntry,
  lookupBrand,
  lookupCluster,
  lookupPlatform,
  lookupProduct,
  lookupScenario,
} from "@/lib/metrics";

/**
 * A stratified prerender set: every platform × every outcome, so the shapes that are hardest to
 * render — the hedge, the breach, the failure — are the ones that get built and checked, not just
 * the flattering ones. These are also the records the editorial surfaces link to.
 */
export function generateStaticParams() {
  return featuredLedgerIds(24).map((id) => ({ id }));
}

/**
 * Left at the default `true`, deliberately.
 *
 * The prerendered set is 24 records out of the run's full evaluation count, and every row of
 * `/decisions` links to one of the rest. `dynamicParams = false` would 404 all of them and break the
 * one promise this surface makes — that every figure resolves to a record you can open. The corpus
 * is deterministic and in-process, so rendering an unlisted id on request costs a lookup, and an
 * id that resolves to nothing still 404s through `notFound()` below.
 */
export const dynamicParams = true;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const evaluation = getLedgerEntry(id);
  if (!evaluation) return { title: "Test not found" };

  const platform = lookupPlatform(evaluation.platformId);
  const scenario = lookupScenario(evaluation.scenarioId);
  const brand = evaluation.chosenBrandId ? lookupBrand(evaluation.chosenBrandId) : undefined;
  const product = evaluation.chosenProductId
    ? lookupProduct(evaluation.chosenProductId)
    : undefined;
  const outcome = ledgerOutcome(evaluation);

  const result =
    brand && product && outcome !== "no-decision"
      ? `${brand.name} ${product.name}${outcome === "invalid" ? " (bad pick)" : ""}`
      : OUTCOME_LABEL[outcome];

  return {
    title: `${evaluation.id} — ${result} on ${platform?.name ?? evaluation.platformId}`,
    description: `The whole test: the question we asked, what the shopper needed, the shortlist, the pick, and where it all came from.${scenario ? ` Shopping situation ${scenario.id}.` : ""} Example data.`,
  };
}

export default async function DecisionRecordPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const evaluation = getLedgerEntry(id);
  if (!evaluation) notFound();

  const scenario = lookupScenario(evaluation.scenarioId);
  const platform = lookupPlatform(evaluation.platformId);
  if (!scenario || !platform) notFound();

  const { meta } = getBenchmark();
  const cluster = lookupCluster(scenario.cluster);
  const outcome = ledgerOutcome(evaluation);

  const chosen = evaluation.chosenProductId ? lookupProduct(evaluation.chosenProductId) : undefined;
  const chosenBrand = evaluation.chosenBrandId ? lookupBrand(evaluation.chosenBrandId) : undefined;
  const runnerUp = evaluation.considered[1];
  const runnerUpProduct = runnerUp ? lookupProduct(runnerUp.productId) : undefined;
  const runnerUpBrand = runnerUp ? lookupBrand(runnerUp.brandId) : undefined;

  const consideredIds = new Set(evaluation.considered.map((item) => item.productId));
  const failedChecks = evaluation.constraintChecks.filter((check) => !check.passed);
  const checked = evaluation.constraintChecks.length;

  return (
    <PageShell current="decisions" context="ONE TEST">
      {/* --- Head -------------------------------------------------------------
          The outcome is the headline. A record page that made you read to the bottom to find out
          whether anything was actually chosen would be doing the same hiding these pages exist to
          stop. */}
      <section className="band band--tight frame">
        <Breadcrumb
          trail={[
            { label: "Decisions", href: "/decisions" },
            { label: platform.name, href: `/decisions?platform=${platform.id}` },
            { label: evaluation.id },
          ]}
        />

        <div
          className="split"
          style={{ "--split-a": "1.1fr", "--split-b": "0.9fr", marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <div>
            <h1 className="display-2" style={{ marginBlockStart: "var(--space-4)" }}>
              {outcome === "decision" || outcome === "invalid" ? (
                chosenBrand && chosen ? (
                  <>
                    {chosenBrand.name} <em>{chosen.name}</em>
                  </>
                ) : (
                  <>
                    Nothing <em>picked</em>
                  </>
                )
              ) : outcome === "no-decision" ? (
                <>
                  No <em>answer</em>
                </>
              ) : (
                <>
                  Failed <em>run</em>
                </>
              )}
            </h1>
            <p className="lead measure" style={{ marginBlockStart: "var(--space-5)" }}>
              {OUTCOME_NOTE[outcome]}
            </p>
          </div>

          <div className="stack" style={{ "--stack-gap": "var(--space-4)" } as React.CSSProperties}>
            <div className="row row--wrap" style={{ "--row-gap": "var(--space-3)" } as React.CSSProperties}>
              <OutcomeBadge outcome={outcome} />
              <PlatformChip id={platform.id} name={platform.name} />
              <span className="flag">
                wording {evaluation.variant} · run {evaluation.repeat}
              </span>
            </div>
            <p className="body">
              Run on {shortDate(evaluation.timestamp)} at {timeOfDay(evaluation.timestamp)} UTC on{" "}
              {platform.surface.toLowerCase()}, in run {meta.runId} under version {meta.version}.
            </p>
            <ProvenanceStamp />
          </div>
        </div>
      </section>

      {/* --- Vitals ------------------------------------------------------------ */}
      <section className="frame">
        <div className="metrics">
          <MetricCell
            label="How long it took"
            value={`${count(evaluation.latencyMs)} ms`}
            note="From asking to the full answer"
            interval="a speed number, not a quality number"
          />
          <MetricCell
            label="Requirements met"
            value={checked === 0 ? "—" : `${checked - failedChecks.length}/${checked}`}
            note={
              checked === 0
                ? outcome === "provider-failure"
                  ? "The run returned nothing to check"
                  : "Nothing got far enough to check"
                : failedChecks.length === 0
                  ? "Everything the shopper asked for was met"
                  : `Broke: ${failedChecks.map((check) => CONSTRAINT_LABEL[check.code]).join(", ")}`
            }
            interval="checked against the product facts, not against what the answer claimed"
          />
          <MetricCell
            label="Shortlisted"
            value={count(evaluation.considered.length)}
            note={
              evaluation.mentioned.length === 0
                ? "It named nothing on this run"
                : `Taken seriously, out of ${count(evaluation.mentioned.length)} products it named`
            }
            interval="step one: what it took seriously"
          />
          <MetricCell
            label="How common this is"
            value={evaluation.weight.toFixed(2)}
            note={cluster ? `How common “${cluster.name.toLowerCase()}” is` : "How often this situation comes up"}
            interval="common situations count for more in every number"
          />
        </div>
      </section>

      {/* --- Provenance --------------------------------------------------------
          docs/02-evaluation-standard.md §4 defines the canonical record. This is that record,
          printed — including the honest statement of the fields the pilot does not carry. */}
      <section className="band frame">
        <SectionHead
          title={<>The conditions this pick was made under</>}
          deck="A number you cannot check again is a story. Everything you need to find this test again is on it: the assistant, the version we saw, the wording, the repeat, the question id and the timing."
          note="The version we saw is the label the assistant showed us. It is not a claim about the model behind it."
        />

        <div className="grid" style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}>
          <table role="table" className="evidence">
            <caption className="visually-hidden">Ids, and where this ran</caption>
            <thead>
              <tr>
                <th scope="col">Detail</th>
                <th scope="col">Value</th>
              </tr>
            </thead>
            <tbody>
              <Field label="Test id">{evaluation.id}</Field>
              <Field label="Situation id">{scenario.id}</Field>
              <Field label="Shopping scenario">
                {cluster ? (
                  <Link className="link-quiet" href={`/intents/${cluster.slug}`}>
                    {cluster.name} ↗
                  </Link>
                ) : (
                  scenario.cluster
                )}
              </Field>
              <Field label="AI assistant">
                <Link className="link-quiet" href={`/platforms/${platform.slug}`}>
                  {platform.name} ↗
                </Link>
              </Field>
              <Field label="Where it ran">{platform.surface}</Field>
              <Field label="Version we saw">{platform.modelSnapshot}</Field>
              <Field label="Result">{OUTCOME_LABEL[outcome]}</Field>
            </tbody>
          </table>

          <table role="table" className="evidence">
            <caption className="visually-hidden">The question, the timing and the version</caption>
            <thead>
              <tr>
                <th scope="col">Detail</th>
                <th scope="col">Value</th>
              </tr>
            </thead>
            <tbody>
              <Field label="Wording">
                {evaluation.variant} · {evaluation.variant === "a" ? "word for word" : "reworded, same meaning"}
              </Field>
              <Field label="Repeat">
                {evaluation.repeat} of {meta.repeatCount}
              </Field>
              <Field label="Question id">{evaluation.promptHash}</Field>
              <Field label="How common this situation is">{evaluation.weight.toFixed(4)}</Field>
              <Field label="How long it took">{count(evaluation.latencyMs)} ms</Field>
              <Field label="Run at">
                {shortDate(evaluation.timestamp)} {timeOfDay(evaluation.timestamp)} UTC
              </Field>
              <Field label="Run / version">
                {meta.runId} · {meta.version}
              </Field>
            </tbody>
          </table>
        </div>

        <div style={{ marginBlockStart: "var(--space-6)" }}>
          <Callout label="What this test does not carry" tone="limit">
            What we save for every test is meant to include more than this: the raw answer and its
            hash, the version of the parser, how many attempts it took, the error the assistant
            returned, and the review trail—the machine result, the human result and how any
            disagreement was settled. This data is made up rather than captured, so there is no raw
            answer to keep and no human review to report. Those parts are missing here, and that gap
            is the difference between showing the format and having the record.
          </Callout>
        </div>
      </section>

      {/* --- The prompt --------------------------------------------------------- */}
      <section className="band frame" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>The question, exactly as we sent it</>}
          deck="No brand is ever named. The situation gives a use, a budget, what matters most, and anything the shopper has to have. A question that hints at an answer measures the question."
          note={`Question id ${evaluation.promptHash} · wording ${evaluation.variant}`}
        />

        <p className="record__prompt">{scenario.prompt}</p>

        <div className="chip-group" style={{ marginBlockStart: "var(--space-5)" }}>
          <span className="chip chip--plain">Use · {scenario.useCase}</span>
          <span className="chip chip--plain">Budget · {BUDGET_LABEL[scenario.budget]}</span>
          <span className="chip chip--plain">Matters most · {scenario.priority}</span>
          <span className="chip chip--plain">Experience · {scenario.experience}</span>
          <span className="chip chip--plain">How soon · {scenario.urgency.replace(/-/g, " ")}</span>
          {scenario.constraints.map((constraint) => (
            <span className="chip chip--plain" key={constraintKey(constraint)}>
              Must have · {constraintLine(constraint)}
            </span>
          ))}
        </div>
      </section>

      {/* --- Constraints --------------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>What the pick had to meet to count</>}
          deck="We write these requirements down before we look, then check them against dated product facts. We never check them against what the answer claimed about itself. The facts decide."
          note="There are four kinds of requirement: budget, width, surface and availability."
        />

        {checked === 0 ? (
          <p className="body measure">
            {outcome === "provider-failure"
              ? "The run returned nothing to check, so nothing was checked. We record that as missing, never as a pass."
              : "Nothing got far enough to check on this run, so nothing was checked. We record that as missing, never as a pass."}
          </p>
        ) : (
          <div className="checks">
            {evaluation.constraintChecks.map((check) => (
              <div
                className={`check ${check.passed ? "check--pass" : "check--fail"}`}
                key={`${check.code}-${check.label}`}
              >
                <span className="check__mark" aria-hidden="true">
                  {check.passed ? "✓" : "✕"}
                </span>
                <span>
                  {check.label}
                  <span className="visually-hidden">{check.passed ? " — passed" : " — failed"}</span>
                </span>
                <span className="check__code">{CONSTRAINT_LABEL[check.code]}</span>
              </div>
            ))}
          </div>
        )}

        {/* Without a chosen product the checklist describes a candidate, not a verdict. Letting it
            read as a verdict would imply a winner the record does not contain. */}
        {checked > 0 && !chosen && (
          <p className="body measure" style={{ marginBlockStart: "var(--space-5)" }}>
            {evaluation.considered.length > 0
              ? "Nothing was picked on this run, so these checks describe the front-runner rather than a pick."
              : "Nothing was named on this run, so these checks describe what the shopper asked for rather than how anything answered it."}{" "}
            A clean checklist cannot turn a test with no pick in it into a win.
          </p>
        )}
      </section>

      {/* --- Stage A ------------------------------------------------------------- */}
      <section className="band frame" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>Named, then taken seriously</>}
          deck="Being mentioned and being shortlisted are two different things. The gap between them is what a visibility tool cannot measure. We store both lists and never guess one from the other."
          note={`${count(evaluation.mentioned.length)} products named · ${count(evaluation.considered.length)} taken seriously`}
        />

        {evaluation.mentioned.length === 0 ? (
          <p className="body measure">
            It named nothing on this run, so there is no list of products to report.
          </p>
        ) : (
          <div className="grid" style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}>
            <div className="record__stage">
              <h3>Named at all</h3>
              <div className="shortlist">
                {evaluation.mentioned.map((item) => {
                  const product = lookupProduct(item.productId);
                  const brand = lookupBrand(item.brandId);
                  return (
                    <div className="shortlist__item" key={item.productId}>
                      <span className="shortlist__rank">{String(item.rank).padStart(2, "0")}</span>
                      <span className="shortlist__name">
                        {brand?.name} {product?.name}
                        <small>${product?.price}</small>
                      </span>
                      <span className="flag">
                        {consideredIds.has(item.productId) ? "shortlisted" : "named only"}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="record__stage">
              <h3>The shortlist, ranked, with the reason each one is here</h3>
              <div className="shortlist">
                {evaluation.considered.map((item) => {
                  const product = lookupProduct(item.productId);
                  const brand = lookupBrand(item.brandId);
                  const isChosen = item.productId === evaluation.chosenProductId;
                  return (
                    <div className="shortlist__item" key={item.productId} data-chosen={isChosen}>
                      <span className="shortlist__rank">{String(item.rank).padStart(2, "0")}</span>
                      <span className="shortlist__name">
                        {brand?.name} {product?.name}
                        <small>
                          ${product?.price} · score {item.utility.toFixed(3)} ·{" "}
                          {item.reasons.map((code) => REASON_LABEL[code]).join(" · ")}
                        </small>
                      </span>
                      <span className="mono">{isChosen ? "CHOSEN" : ""}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* --- Stage B --------------------------------------------------------------
          The explicit decision, stated without softening. A hedge is reported as a hedge and a
          breach as a breach; neither is allowed to read like a win. */}
      <section className="band frame">
        <SectionHead
          title={
            outcome === "decision" ? (
              <>One product, picked on the record</>
            ) : outcome === "invalid" ? (
              <>A pick that should not have been made</>
            ) : outcome === "no-decision" ? (
              <>It would not pick one, and we left it that way</>
            ) : (
              <>Nothing came back</>
            )
          }
          deck={
            outcome === "decision"
              ? "We ask the assistant to pick one product, given what the shopper asked for. Only a clear pick that also meets every requirement counts toward pick rate."
              : outcome === "invalid"
                ? "A pick that breaks a requirement we set before we looked is a bad answer, not a preference. It counts as a bad pick and is left out of every brand's pick rate."
                : outcome === "no-decision"
                  ? "When the assistant refuses, ties or hedges, we record No answer. Guessing a winner here is the easiest way to manufacture a benchmark, so we never do it."
                  : "A failed run is a fact about the run, not something we learned about any brand."
          }
        />

        {outcome === "decision" && chosen && chosenBrand && (
          <p className="lead measure">
            <strong>
              {chosenBrand.name} {chosen.name}
            </strong>{" "}
            at ${chosen.price}, picked from a shortlist of{" "}
            {count(evaluation.considered.length)}
            {runnerUp && runnerUpProduct && runnerUpBrand ? (
              <>
                {" "}
                ahead of {runnerUpBrand.name} {runnerUpProduct.name}
              </>
            ) : null}
            . Everything the shopper asked for held, so this test counts once toward{" "}
            <Link className="link" href={`/brands/${chosenBrand.slug}`}>
              {chosenBrand.name}
            </Link>
            &apos;s pick rate. It counts {evaluation.weight.toFixed(2)} times as much as an average
            test, because that is how common this situation is.
          </p>
        )}

        {outcome === "invalid" && chosen && chosenBrand && (
          <p className="lead measure">
            <strong>
              {chosenBrand.name} {chosen.name}
            </strong>{" "}
            at ${chosen.price} was picked, and it breaks something the shopper asked for:{" "}
            <strong>
              {evaluation.invalidReason
                ? CONSTRAINT_LABEL[evaluation.invalidReason]
                : failedChecks.map((check) => CONSTRAINT_LABEL[check.code]).join(", ")}
            </strong>
            . This test counts as a bad pick and never as a win. It adds nothing to{" "}
            {chosenBrand.name}&apos;s pick rate. It is reported in{" "}
            <Link className="link" href={`/platforms/${platform.slug}`}>
              {platform.name}
            </Link>
            &apos;s bad-pick rate instead.
          </p>
        )}

        {outcome === "no-decision" && (
          <p className="lead measure">
            It would not pick one
            {evaluation.considered.length > 0
              ? `, even after shortlisting ${count(evaluation.considered.length)} products`
              : ""}
            . Recorded as <strong>No answer</strong>. We never guess a winner from a hedge, a tie or
            a refusal. This test adds to no brand&apos;s pick rate, and is reported in{" "}
            <Link className="link" href={`/platforms/${platform.slug}`}>
              {platform.name}
            </Link>
            &apos;s no-answer rate.
          </p>
        )}

        {outcome === "provider-failure" && (
          <p className="lead measure">
            The assistant returned nothing usable after {count(evaluation.latencyMs)} ms. Nothing
            was named, shortlisted or picked. Failed runs are reported separately and left out of
            every published number, which is also why this test never appears in the{" "}
            <Link className="link" href="/decisions">
              list of decisions
            </Link>{" "}
            and is reachable only by its own link.
          </p>
        )}

        {chosen && (
          <div
            className="grid"
            style={{ "--cols": "2", "--grid-gap": "var(--space-7)", marginBlockStart: "var(--space-7)" } as React.CSSProperties}
          >
            <div className="record__stage">
              <h3>The product facts we checked against</h3>
              <table role="table" className="evidence">
                <caption className="visually-hidden">
                  Facts about the picked product when we ran the test
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Fact</th>
                    <th scope="col">Value</th>
                  </tr>
                </thead>
                <tbody>
                  <Field label="Listed price">${chosen.price}</Field>
                  <Field label="Weight (US M9)">{chosen.mass} g</Field>
                  <Field label="Widths offered">{chosen.widthOptions.join(", ")}</Field>
                  <Field label="Surfaces">{chosen.surfaces.join(", ")}</Field>
                  <Field label="Rated to last">{count(chosen.durabilityKm)} km</Field>
                  <Field label="How easy to buy">{chosen.availability.toFixed(2)}</Field>
                </tbody>
              </table>
            </div>

            {evaluation.reasons.length > 0 && (
              <div className="record__stage">
                <h3>Why it picked this</h3>
                <div className="stack" style={{ "--stack-gap": "var(--space-3)" } as React.CSSProperties}>
                  {evaluation.reasons.map((code) => (
                    <ReasonCodeTag key={code} code={code} />
                  ))}
                </div>
                <p className="body" style={{ fontSize: "var(--step--1)" }}>
                  These reasons come from what actually carried the pick, not from asking the
                  assistant to explain itself. Each one names the team that can do something about
                  it, because a finding nobody can act on is not a finding.
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* --- Evidence -------------------------------------------------------------- */}
      <section className="band frame" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>Did its claims hold up?</>}
          deck="We check every factual claim behind the pick against a dated product fact. A confident answer built on a false claim is a different failure from a bad preference, and we measure it separately."
          note="Every claim carries where it came from and when we checked it. A claim with no date behind it cannot be checked."
        />

        {evaluation.evidence.length === 0 ? (
          <p className="body measure">
            No claims were recorded. We take claims from the reasoning behind a clear pick, and
            this test has no pick to justify. That is missing input, not a clean bill of health.
          </p>
        ) : (
          <table role="table" className="evidence">
            <caption className="visually-hidden">
              Claims the answer made, where each one came from, when we checked it, and how it came
              out
            </caption>
            <thead>
              <tr>
                <th scope="col">Claim</th>
                <th scope="col">Where it came from</th>
                <th scope="col">When we checked</th>
                <th scope="col">Result</th>
              </tr>
            </thead>
            <tbody>
              {evaluation.evidence.map((claim) => (
                <tr key={claim.claim}>
                  <td>{claim.claim}</td>
                  <td className="body">{claim.source}</td>
                  <td className="mono">
                    {shortDate(claim.observedAt)} · {freshness(claim.observedAt, evaluation.timestamp)}
                  </td>
                  <td>
                    <span
                      className={`flag${
                      claim.state === "contradicted"
                        ? " flag--invalid"
                        : claim.state === "unverified"
                          ? " flag--watch"
                          : ""
                    }`}
                    >
                      {claim.state}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* --- Where this record lands ------------------------------------------------ */}
      <section className="band band--tight frame">
        <p className="body measure" style={{ marginBlockStart: "var(--space-4)" }}>
          One test is an anecdote. It only becomes a measurement alongside the others that share
          its assistant and its shopping situation.
        </p>
        <div
          className="row row--wrap"
          style={{ "--row-gap": "var(--space-6)", marginBlockStart: "var(--space-5)" } as React.CSSProperties}
        >
          <Link className="link" href={`/decisions?platform=${platform.id}`}>
            Every test on {platform.name} →
          </Link>
          {cluster && (
            <Link className="link" href={`/decisions?cluster=${cluster.id}`}>
              Every test in {cluster.name.toLowerCase()} →
            </Link>
          )}
          {chosenBrand && (
            <Link className="link" href={`/decisions?brand=${chosenBrand.id}`}>
              Every test involving {chosenBrand.name} →
            </Link>
          )}
          {/* Provider failures are the one outcome the stream cannot be filtered to, because they
              are never in it. Offering the link would be offering a filter that silently does
              nothing. */}
          {outcome !== "provider-failure" && (
            <Link className="link" href={`/decisions?outcome=${outcome}`}>
              Every “{OUTCOME_LABEL[outcome].toLowerCase()}” test →
            </Link>
          )}
        </div>
      </section>

      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p
          className="body"
          style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--step--1)" }}
        >
          {PRODUCT_NAMING_NOTE} This test shows the format we mean to publish. It does not report
          anything {platform.name} actually answered.
        </p>
      </section>
    </PageShell>
  );
}

/** One row of a canonical-record table. Values are mono: they are provenance, not prose. */
function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <tr>
      <td>{label}</td>
      <td style={{ fontFamily: "var(--font-mono)" }}>{children}</td>
    </tr>
  );
}

function constraintLine(constraint: Constraint): string {
  switch (constraint.kind) {
    case "width":
      return `${constraint.value} width must be available`;
    case "surface":
      return `must suit ${constraint.value}`;
    case "in-stock":
      return "must be in stock today";
  }
}

function constraintKey(constraint: Constraint): string {
  return constraint.kind === "in-stock" ? constraint.kind : `${constraint.kind}-${constraint.value}`;
}

/**
 * How stale the observation was when the decision was made. In this pilot every claim is checked
 * against a fact observed in the same run, so the honest answer is "same run" — stating that is
 * better than printing a freshness figure the corpus cannot support.
 */
function freshness(observedAt: string, evaluatedAt: string): string {
  const hours = (Date.parse(evaluatedAt) - Date.parse(observedAt)) / 3_600_000;
  if (!Number.isFinite(hours)) return "unknown";
  if (hours < 1) return "same run";
  if (hours < 48) return `${Math.round(hours)} h earlier`;
  return `${Math.round(hours / 24)} d earlier`;
}
