import { BUDGET_LABEL } from "@/lib/corpus/scenarios";
import type { Evaluation } from "@/lib/corpus/types";
import { CONSTRAINT_LABEL, shortDate, timeOfDay } from "@/lib/format";
import {
  lookupBrand,
  lookupCluster,
  lookupPlatform,
  lookupProduct,
  lookupScenario,
} from "@/lib/metrics";
import type { MentionEntry, ShortlistEntry } from "./MentionSplit";
import { ledgerOutcome, type LedgerRecord } from "./record";

/**
 * The one place an `Evaluation` becomes a row.
 *
 * It is a module of its own because it is the server/client seam: this file reaches into
 * `lib/metrics` — and therefore into the whole generated corpus — while `record.ts` beside it
 * stays pure and crosses into the island. A row built here is plain data by the time anything
 * renders it.
 *
 * Returns `null` for an evaluation whose scenario or platform is missing from the corpus, which
 * a caller drops rather than renders half of.
 */
export function toLedgerRecord(evaluation: Evaluation): LedgerRecord | null {
  const scenario = lookupScenario(evaluation.scenarioId);
  const platform = lookupPlatform(evaluation.platformId);
  if (!scenario || !platform) return null;

  const cluster = lookupCluster(scenario.cluster);
  const product = evaluation.chosenProductId ? lookupProduct(evaluation.chosenProductId) : undefined;
  const brand = evaluation.chosenBrandId ? lookupBrand(evaluation.chosenBrandId) : undefined;
  const failed = evaluation.constraintChecks.filter((check) => !check.passed);

  return {
    id: evaluation.id,
    asked: openingClause(scenario.prompt),
    situation: cluster?.name ?? scenario.cluster,
    budget: BUDGET_LABEL[scenario.budget],
    platformId: platform.id,
    platform: platform.name,
    variant: evaluation.variant,
    repeat: evaluation.repeat,
    outcome: ledgerOutcome(evaluation),
    pick: brand && product ? `${brand.name} ${product.name}` : null,
    price: product?.price ?? null,
    met: evaluation.constraintChecks.length - failed.length,
    checked: evaluation.constraintChecks.length,
    breach: failed[0] ? CONSTRAINT_LABEL[failed[0].code] : null,
    reasons: evaluation.reasons,
    at: evaluation.timestamp,
    date: shortDate(evaluation.timestamp),
    time: timeOfDay(evaluation.timestamp),
  };
}

/** Every row in one line: the first sentence of the question, which is the situation. */
function openingClause(prompt: string): string {
  const stop = prompt.indexOf(". ");
  return stop === -1 ? prompt : prompt.slice(0, stop + 1);
}

/** Project a window of the ledger, dropping anything the corpus cannot resolve. */
export function toLedgerRecords(evaluations: Evaluation[]): LedgerRecord[] {
  return evaluations
    .map(toLedgerRecord)
    .filter((record): record is LedgerRecord => record !== null);
}

/**
 * The two lists, resolved to names and prices.
 *
 * Built here rather than in `MentionSplit` for the same reason the row is: the split is drawn from
 * flat entries, so the component never reaches into the corpus and the same projection serves the
 * record page and the card.
 */
export function toMentionSplit(evaluation: Evaluation): {
  mentioned: MentionEntry[];
  considered: ShortlistEntry[];
} {
  const shortlisted = new Set(evaluation.considered.map((item) => item.productId));

  const name = (productId: string, brandId: Evaluation["chosenBrandId"]) => {
    const product = lookupProduct(productId);
    const brand = brandId ? lookupBrand(brandId) : undefined;
    return {
      name: [brand?.name, product?.name].filter(Boolean).join(" ") || productId,
      price: product?.price ?? null,
    };
  };

  return {
    mentioned: evaluation.mentioned.map((item) => ({
      productId: item.productId,
      rank: item.rank,
      ...name(item.productId, item.brandId),
      shortlisted: shortlisted.has(item.productId),
    })),
    considered: evaluation.considered.map((item) => ({
      productId: item.productId,
      rank: item.rank,
      ...name(item.productId, item.brandId),
      reasons: item.reasons,
      chosen: item.productId === evaluation.chosenProductId,
    })),
  };
}
