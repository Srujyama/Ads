import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hatch } from "@/components/charts/HatchDefs";
import { Breadcrumb } from "@/components/chrome/Breadcrumb";
import { PageShell } from "@/components/chrome/PageShell";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { CheckRows } from "@/components/ledger/CheckRows";
import { CopyPrompt } from "@/components/ledger/CopyPrompt";
import { MentionSplit, reasonCode } from "@/components/ledger/MentionSplit";
import { OutcomeBadge } from "@/components/ledger/OutcomeBadge";
import { toMentionSplit } from "@/components/ledger/project";
import { OUTCOME_LABEL, OUTCOME_NOTE, ledgerOutcome } from "@/components/ledger/record";
import { Chip } from "@/components/ui/Chip";
import { DL } from "@/components/ui/DL";
import { Link } from "@/components/ui/Link";
import { BUDGET_LABEL } from "@/lib/corpus/scenarios";
import type { Constraint } from "@/lib/corpus/types";
import {
  CONSTRAINT_LABEL,
  EXPERIENCE_LABEL,
  PRIORITY_LABEL,
  REASON_LABEL,
  SURFACE_LABEL,
  URGENCY_LABEL,
  USE_CASE_LABEL,
  WIDTH_LABEL,
  count,
  shortDate,
  timeOfDay,
} from "@/lib/format";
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
 * A stratified prerender set: every assistant × every outcome, so the shapes that are hardest to
 * render — the hedge, the breach, the failed run — are the ones that get built and checked, not
 * only the flattering ones. These are also the records the editorial surfaces link to.
 */
export function generateStaticParams() {
  return featuredLedgerIds(24).map((id) => ({ id }));
}

/**
 * Left at the default `true`, deliberately: every row of `/decisions` links to a record outside the
 * prerendered 24, and `dynamicParams = false` would 404 all of them and break the one promise this
 * surface makes — that every figure resolves to a record you can open. The corpus is deterministic
 * and in process, so an unlisted id costs a lookup, and an id that resolves to nothing still 404s.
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
    description: `The whole test: the question we sent, what the shopper required, everything the assistant named, what it shortlisted, what it picked, and where the run came from. ${OUTCOME_NOTE[outcome]} Example data.`,
  };
}

/**
 * `/decisions/[id]` — one record, printed.
 *
 * ## The §14 cut
 *
 * This page was 1,400 words: six section decks, four outcome-specific paragraphs of 40–60 words
 * each explaining what the result meant for the numbers, a 65-word callout about the fields a
 * generated corpus cannot carry, and a sentence under every table. It is now the record itself —
 * the mono voice §8.7 asks for, and no sentence that a field is already stating.
 *
 * What survived the cut and why:
 *  - **The provenance list**, complete. It is the record; it is also 12 rows of machine strings.
 *  - **The prompt, exactly as sent**, with a copy button — the reproducibility claim.
 *  - **`PASS` / `FAIL` per requirement**, checked against dated product facts.
 *  - **Named vs shortlisted as two ruled columns** (§8.7), which is the argument this product
 *    exists to make and needs no paragraph beside it.
 *  - **One counting rule under the pick** (`OUTCOME_NOTE`, ≤6 words): whether this test reaches a
 *    published number is the one thing the record cannot show by itself.
 */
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
  const product = evaluation.chosenProductId ? lookupProduct(evaluation.chosenProductId) : undefined;
  const brand = evaluation.chosenBrandId ? lookupBrand(evaluation.chosenBrandId) : undefined;
  const { mentioned, considered } = toMentionSplit(evaluation);
  const failed = evaluation.constraintChecks.filter((check) => !check.passed);
  const breach = evaluation.invalidReason
    ? CONSTRAINT_LABEL[evaluation.invalidReason]
    : failed.map((check) => CONSTRAINT_LABEL[check.code]).join(", ");

  return (
    <PageShell inSection="decisions">
      <div
        data-density="comfortable"
        className="mx-auto w-full max-w-(--container-shell) px-5 pt-6 pb-20"
      >
        <Breadcrumb
          trail={[
            { label: "Decisions", href: "/decisions" },
            { label: platform.name, href: `/decisions?platform=${platform.id}` },
            { label: evaluation.id },
          ]}
        />

        {/* The outcome is the headline. A record that made you read to the bottom to find out
            whether anything was chosen would be doing the hiding these pages exist to stop. */}
        <header className="mt-6">
          <h1 className="text-d2 text-fg">
            {brand && product ? `${brand.name} ${product.name}` : OUTCOME_LABEL[outcome]}
          </h1>
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <OutcomeBadge outcome={outcome} />
            <span className="flex items-center gap-1.5 text-sm text-fg">
              <PlatformDot id={platform.id} />
              {platform.name}
            </span>
            <span className="ident text-rd-xs text-fg-caption">
              {evaluation.variant.toUpperCase()}/{evaluation.repeat}
            </span>
            <span className="ident text-rd-xs text-fg-caption">{evaluation.id}</span>
          </div>
        </header>

        {/* The question and what it required on one side, the run's provenance on the other. They
            are one object — the conditions this pick was made under — and splitting the checks into
            a band of their own left 700px of void beside a 13-row provenance list. */}
        <div className="mt-10 grid grid-cols-1 items-start gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
          <div className="space-y-10">
            <section>
              <div className="flex items-center justify-between gap-4 border-b border-rule pb-2">
                <h2 className="readout text-rd-sm">Asked</h2>
                <CopyPrompt text={scenario.prompt} />
              </div>
              {/* The question, exactly as it was sent. No brand is ever named in it. */}
              <blockquote className="bezel mt-3 p-4 text-md text-fg sm:p-5">
                <p className="relative z-[3]">“{scenario.prompt}”</p>
              </blockquote>
              <div className="mt-3 flex flex-wrap gap-1">
                <Chip kind="constraint" code="USE">
                  {USE_CASE_LABEL[scenario.useCase]}
                </Chip>
                <Chip kind="constraint" code="BUDGET">
                  {BUDGET_LABEL[scenario.budget]}
                </Chip>
                <Chip kind="constraint" code="PRIORITY">
                  {PRIORITY_LABEL[scenario.priority]}
                </Chip>
                <Chip kind="constraint" code="EXPERIENCE">
                  {EXPERIENCE_LABEL[scenario.experience]}
                </Chip>
                <Chip kind="constraint" code="URGENCY">
                  {URGENCY_LABEL[scenario.urgency]}
                </Chip>
                {scenario.constraints.map((constraint) => (
                  <Chip key={constraintKey(constraint)} kind="constraint" code="MUST">
                    {constraintLine(constraint)}
                  </Chip>
                ))}
              </div>
            </section>

            <section>
              <h2 className="readout border-b border-rule pb-2 text-rd-sm">
                Required · {evaluation.constraintChecks.length - failed.length} of{" "}
                {evaluation.constraintChecks.length} met
              </h2>
              <CheckRows checks={evaluation.constraintChecks} className="mt-3" />
            </section>
          </div>

          {/* Provenance: the canonical record of docs/02-evaluation-standard.md §4, hairline-ruled,
              ids in `ident` so a slashed zero is possible. Everything needed to find this run
              again.

              POLISH §P1.1: the model snapshot, the run id and the method version are NOT here.
              They are the same three strings on every record in the corpus — global constants
              dressed as per-record provenance — and they are the exact strings the owner has now
              asked three times to be rid of. The test id, the question id and the timestamp are
              what identify THIS capture; the run's version lives on `/methodology` and in the API
              envelope, which is where a citation resolves it. */}
          <section>
            <h2 className="readout border-b border-rule pb-2 text-rd-sm">Provenance</h2>
            {/* Two columns of hairline rows (§8.7). Thirteen fields stacked in one column stood
                500px taller than everything beside them; paired, the block is the height of the
                question it belongs to. */}
            <DL
              cols={2}
              className="mt-2 border-t-0"
              rows={[
                { k: "Test", v: <span className="ident">{evaluation.id}</span> },
                { k: "Situation", v: <span className="ident">{scenario.id}</span> },
                {
                  k: "Cluster",
                  v: cluster ? (
                    <Link href={`/intents/${cluster.slug}`}>{cluster.name}</Link>
                  ) : (
                    scenario.cluster
                  ),
                },
                {
                  k: "Assistant",
                  v: <Link href={`/platforms/${platform.slug}`}>{platform.name}</Link>,
                },
                { k: "Surface", v: platform.surface },
                {
                  k: "Wording",
                  v: (
                    <span className="ident">
                      {evaluation.variant} · {evaluation.variant === "a" ? "verbatim" : "reworded"}
                    </span>
                  ),
                },
                { k: "Repeat", v: `${evaluation.repeat} of ${meta.repeatCount}` },
                { k: "Question id", v: <span className="ident">{evaluation.promptHash}</span> },
                { k: "Stratum weight", v: evaluation.weight.toFixed(4) },
                { k: "Latency", v: `${count(evaluation.latencyMs)} ms` },
                {
                  k: "Run at",
                  v: (
                    <span className="ident">
                      {shortDate(evaluation.timestamp)} {timeOfDay(evaluation.timestamp)}Z
                    </span>
                  ),
                },
              ]}
            />
          </section>
        </div>

        {/* The thesis, as layout: what was named, and what was actually taken seriously. */}
        <section className="mt-12">
          <MentionSplit mentioned={mentioned} considered={considered} />
        </section>

        {/* THE PICK — the one accent object on the page, and hatched when the pick was invalid. */}
        <section
          data-state={outcome}
          className="relative mt-12 overflow-hidden border-t-2 border-rule pt-4 data-[state=decision]:border-accent data-[state=invalid]:border-flag"
        >
          {outcome === "invalid" && (
            <>
              <svg aria-hidden className="pointer-events-none absolute inset-0 size-full opacity-30">
                <rect width="100%" height="100%" fill={hatch("invalid")} />
              </svg>
            </>
          )}

          <div className="relative z-[1]">
            <h2 className="readout text-rd-sm">The pick</h2>
            <p
              className={
                outcome === "decision"
                  ? "mt-2 text-d3 font-[450] text-accent"
                  : outcome === "invalid"
                    ? "mt-2 text-d3 font-[450] text-flag"
                    : "mt-2 text-d3 font-[450] text-fg-secondary"
              }
            >
              {brand && product ? `${brand.name} ${product.name}` : OUTCOME_LABEL[outcome]}
              {product && <span className="num ml-3 text-n3 text-fg-caption">${product.price}</span>}
            </p>

            <p className="readout mt-2 text-rd-xs">
              {OUTCOME_NOTE[outcome]}
              {outcome === "invalid" && breach ? ` Breach: ${breach}.` : ""}
            </p>

            {evaluation.reasons.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1">
                {evaluation.reasons.map((reason) => (
                  <Chip key={reason} kind="reason" code={reasonCode(reason)}>
                    {REASON_LABEL[reason]}
                  </Chip>
                ))}
              </div>
            )}
          </div>
        </section>

        {evaluation.evidence.length > 0 && (
          <section className="mt-12">
            <h2 className="readout border-b border-rule pb-2 text-rd-sm">Claims</h2>
            <ul className="divide-y divide-rule-faint">
              {evaluation.evidence.map((claim) => (
                <li
                  key={claim.claim}
                  className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-2.5"
                >
                  <span className="min-w-0 flex-1 text-sm text-fg-secondary">{claim.claim}</span>
                  <span className="readout text-rd-xs">{claim.source}</span>
                  <span
                    data-state={claim.state}
                    className="readout w-28 text-right text-rd-xs data-[state=contradicted]:text-flag"
                  >
                    {claim.state}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </PageShell>
  );
}

function constraintKey(constraint: Constraint): string {
  return constraint.kind === "in-stock" ? "in-stock" : `${constraint.kind}-${constraint.value}`;
}

function constraintLine(constraint: Constraint): string {
  switch (constraint.kind) {
    case "width":
      return WIDTH_LABEL[constraint.value];
    case "surface":
      return SURFACE_LABEL[constraint.value];
    case "in-stock":
      return "In stock now";
  }
}
