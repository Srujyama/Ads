import Link from "next/link";
import { BUDGET_LABEL } from "@/lib/corpus/scenarios";
import { CONSTRAINT_LABEL, shortDate, timeOfDay } from "@/lib/format";
import {
  lookupBrand,
  lookupCluster,
  lookupPlatform,
  lookupProduct,
  lookupScenario,
} from "@/lib/metrics";
import type { Evaluation } from "@/lib/corpus/types";
import { PlatformChip } from "@/components/data/PlatformChip";

/**
 * One evaluation as a single line of the capture log.
 *
 * `RecordCard` renders one test as a lab-notebook page; this is the other half of the same
 * surface — the stream you scan before you open one. It deliberately carries the same four facts
 * the card leads with (situation, assistant, outcome, pick) plus the two a stream needs and a
 * card does not: whether the pick was valid, and when it was captured.
 */

/**
 * The four states a row can be in.
 *
 * `invalid` is not a value of `Evaluation["outcome"]` — a breaching recommendation is stored as a
 * decision with `invalid: true`. It is promoted to a peer of the other outcomes here because that
 * is exactly what the Decisions pages exist to make visible: a bad pick is a distinct result,
 * never a win and never quietly folded into one.
 */
export type LedgerOutcome = "decision" | "no-decision" | "invalid" | "provider-failure";

export function ledgerOutcome(evaluation: Evaluation): LedgerOutcome {
  if (evaluation.outcome === "provider-failure") return "provider-failure";
  if (evaluation.invalid) return "invalid";
  return evaluation.outcome;
}

export const OUTCOME_LABEL: Record<LedgerOutcome, string> = {
  decision: "Picked one",
  "no-decision": "No answer",
  invalid: "Bad pick",
  "provider-failure": "Failed run",
};

/** What each outcome means for the numbers we publish. Stated on the row, not in a footnote. */
export const OUTCOME_NOTE: Record<LedgerOutcome, string> = {
  decision: "It named one product, and that product met everything the shopper asked for. This is what pick rate counts.",
  "no-decision": "It would not pick one. We do not guess a winner from it.",
  invalid: "The product it picked broke something the shopper asked for. Counted as a bad pick, never as a win.",
  "provider-failure": "The assistant never returned a usable answer. We report these separately and leave them out of every number.",
};

const OUTCOME_FLAG: Record<LedgerOutcome, string> = {
  decision: "flag flag--sig",
  "no-decision": "flag flag--hedged",
  invalid: "flag flag--invalid",
  "provider-failure": "flag flag--watch",
};

/**
 * Outcome badge. The label is always present, so the state survives without colour — and no state
 * takes the accent. `RecordCard` marks a single decision in blue because there is one record on
 * the page; in a stream of sixty that would turn the accent into a row decoration, and on this
 * palette blue also means "you can act on this" — sixty of them would be sixty false affordances.
 */
export function OutcomeBadge({ outcome }: { outcome: LedgerOutcome }) {
  return <span className={OUTCOME_FLAG[outcome]}>{OUTCOME_LABEL[outcome]}</span>;
}

/** The opening clause of the question we asked — enough to recognise the shopping scenario. */
function situationOf(prompt: string): string {
  const stop = prompt.indexOf(". ");
  return stop === -1 ? prompt : prompt.slice(0, stop + 1);
}

export function RecordRow({ evaluation }: { evaluation: Evaluation }) {
  const scenario = lookupScenario(evaluation.scenarioId);
  const platform = lookupPlatform(evaluation.platformId);
  if (!scenario || !platform) return null;

  const cluster = lookupCluster(scenario.cluster);
  const product = evaluation.chosenProductId ? lookupProduct(evaluation.chosenProductId) : undefined;
  const brand = evaluation.chosenBrandId ? lookupBrand(evaluation.chosenBrandId) : undefined;

  const outcome = ledgerOutcome(evaluation);
  const failed = evaluation.constraintChecks.filter((check) => !check.passed);
  const checked = evaluation.constraintChecks.length;

  return (
    <tr>
      <td>
        {/* The whole situation is the target, so the row is reachable by keyboard without
            wrapping a <tr> in an anchor.

            The size belongs to the table, not to this cell. It was set inline here, and an inline
            style beats every stylesheet — so on the dashboard, where the whole stream is set at
            13px, this one cell stayed at 17px and no rule could reach it. `.dt__stream-link`
            carries it now, which lets each surface decide. */}
        <Link className="dt__link dt__stream-link" href={`/decisions/${evaluation.id}`}>
          {situationOf(scenario.prompt)}
        </Link>
        <span className="dt__sub">
          {cluster?.name ?? scenario.cluster} · {BUDGET_LABEL[scenario.budget]} · {evaluation.id}
        </span>
      </td>

      <td>
        <PlatformChip id={platform.id} name={platform.name} />
        <span className="dt__sub">
          wording {evaluation.variant} · run {evaluation.repeat}
        </span>
      </td>

      <td>
        <OutcomeBadge outcome={outcome} />
      </td>

      <td>
        {product && brand ? (
          <>
            {brand.name} {product.name}
            <span className="dt__sub">${product.price}</span>
          </>
        ) : (
          <>
            <span aria-hidden="true">—</span>
            <span className="dt__sub">nothing picked</span>
          </>
        )}
      </td>

      <td>
        {checked === 0 ? (
          <>
            <span aria-hidden="true">—</span>
            <span className="dt__sub">nothing to check</span>
          </>
        ) : (
          <>
            <span className="tnum">
              {checked - failed.length}/{checked}
            </span>
            <span className="dt__sub">
              {failed.length === 0 ? "all met" : CONSTRAINT_LABEL[failed[0]!.code]}
            </span>
          </>
        )}
      </td>

      <td className="mono">
        {shortDate(evaluation.timestamp)}
        <span className="dt__sub">{timeOfDay(evaluation.timestamp)} UTC</span>
      </td>
    </tr>
  );
}
