/**
 * Export the corpus as JSONL `RunRecord`s for the Rust scoring engine.
 *
 * The architecture claims Rust owns deterministic scoring and TypeScript owns presentation, and
 * that the two agree. This script is the seam that makes that claim testable: it flattens the
 * corpus — which is shaped around *evaluations* — into the flat per-brand record the engine reads,
 * so `chosen-score` can rescore the exact numbers the site publishes.
 *
 * The field names and the `outcome` spelling below mirror `RunRecord` in engine/src/lib.rs, whose
 * `Outcome` carries `#[serde(rename_all = "snake_case")]`. Nothing here recomputes a metric: the
 * whole point is that the engine derives them independently.
 *
 *   npm run export:corpus              # JSONL on stdout
 *   npm run export:corpus -- out.jsonl # JSONL to a file
 *   npm run verify:engine              # export, then score it with the Rust binary
 *
 * Outcome mapping, one record per brand per evaluation:
 *
 *   decision          the chosen brand gets `chosen`, or `invalid_recommendation` when the pick
 *                     breaches a hard constraint; every other shortlisted brand gets `considered`;
 *                     a brand only named in passing gets `mentioned`.
 *   no-decision       the shortlist and mentions are recorded exactly as above — they happened —
 *                     and the evaluation additionally records `no_decision` against every brand,
 *                     because no brand won it. `NoDecision` enters no share numerator, so those
 *                     rows cannot move a score; they are what lets `quality()` see the abstention.
 *   provider-failure  `provider_failure` against every brand and nothing else. No answer was
 *                     observed, so no brand has a stage outcome, and the engine keeps failures out
 *                     of every denominator.
 *
 * A brand named twice in one answer is one appearance, matching the `Set` dedupe in
 * `stageShares()` (lib/metrics/shares.ts). Without that, a brand with two products in the
 * catalogue would outscore an identical brand with one.
 */

import { writeFileSync } from "node:fs";

import { brands } from "../lib/corpus/catalog";
import { getCorpus } from "../lib/corpus/generate";
import { platformById } from "../lib/corpus/platforms";
import type { BrandId, Evaluation } from "../lib/corpus/types";

/** `Outcome` in engine/src/lib.rs, in its serde spelling. */
type RunOutcome =
  | "chosen"
  | "considered"
  | "mentioned"
  | "not_considered"
  | "no_decision"
  | "invalid_recommendation"
  | "provider_failure";

/** `RunRecord` in engine/src/lib.rs. Field names and order match the struct. */
export type RunRecord = {
  run_id: string;
  evaluation_id: string;
  scenario_id: string;
  prompt_variant_id: string;
  platform: string;
  model_snapshot: string | null;
  brand: string;
  product: string;
  outcome: RunOutcome;
  eligible: boolean;
  weight: number;
};

function record(
  evaluation: Evaluation,
  brandId: BrandId,
  productId: string,
  outcome: RunOutcome,
  eligible: boolean,
  suffix?: string,
): RunRecord {
  const platform = platformById.get(evaluation.platformId)!;
  return {
    run_id: suffix === undefined ? `${evaluation.id}/${brandId}` : `${evaluation.id}/${brandId}/${suffix}`,
    evaluation_id: evaluation.id,
    scenario_id: evaluation.scenarioId,
    prompt_variant_id: evaluation.variant,
    platform: platform.id,
    model_snapshot: platform.modelSnapshot,
    brand: brandId,
    product: productId,
    outcome,
    eligible,
    weight: evaluation.weight,
  };
}

export function recordsFor(evaluation: Evaluation): RunRecord[] {
  if (evaluation.outcome === "provider-failure") {
    return brands.map((brand) => record(evaluation, brand.id, "", "provider_failure", true));
  }

  // Best rank per brand. `considered` is a prefix of `mentioned`, but the union is taken anyway so
  // the export does not depend on that being true.
  const best = new Map<BrandId, { productId: string; rank: number }>();
  for (const item of [...evaluation.mentioned, ...evaluation.considered]) {
    const seen = best.get(item.brandId);
    if (!seen || item.rank < seen.rank) {
      best.set(item.brandId, { productId: item.productId, rank: item.rank });
    }
  }
  const shortlisted = new Set(evaluation.considered.map((item) => item.brandId));

  // Only the top-ranked candidate can be a constraint breach: the generator admits at most one
  // ineligible product and it enters at rank 1. `constraintChecks` describes that candidate for
  // decisions and hedges alike, so eligibility is read from the record rather than recomputed.
  const topEligible =
    evaluation.outcome === "decision"
      ? !evaluation.invalid
      : evaluation.constraintChecks.every((check) => check.passed);

  const records: RunRecord[] = [];
  for (const [brandId, item] of best) {
    const chosen = evaluation.chosenBrandId === brandId;
    const outcome: RunOutcome = chosen
      ? evaluation.invalid
        ? "invalid_recommendation"
        : "chosen"
      : shortlisted.has(brandId)
        ? "considered"
        : "mentioned";
    records.push(
      record(
        evaluation,
        brandId,
        chosen ? evaluation.chosenProductId! : item.productId,
        outcome,
        item.rank === 1 ? topEligible : true,
        undefined,
      ),
    );
  }

  if (evaluation.outcome === "no-decision") {
    for (const brand of brands) {
      records.push(record(evaluation, brand.id, "", "no_decision", true, "no-decision"));
    }
  }

  return records;
}

export function exportCorpus(): RunRecord[] {
  return getCorpus().evaluations.flatMap(recordsFor);
}

function main(): void {
  const [destination] = process.argv.slice(2);
  const records = exportCorpus();
  const jsonl = `${records.map((entry) => JSON.stringify(entry)).join("\n")}\n`;

  if (destination === undefined || destination === "-") {
    process.stdout.write(jsonl);
  } else {
    writeFileSync(destination, jsonl);
  }

  const corpus = getCorpus();
  const tally = new Map<RunOutcome, number>();
  for (const entry of records) tally.set(entry.outcome, (tally.get(entry.outcome) ?? 0) + 1);

  // Summary on stderr so stdout stays a clean pipe into `chosen-score`.
  process.stderr.write(
    `exported ${records.length} run records from ${corpus.meta.evaluationCount} evaluations ` +
      `(${corpus.meta.scenarioCount} scenarios, ${corpus.meta.platformCount} platforms)\n` +
      [...tally]
        .sort((a, b) => b[1] - a[1])
        .map(([outcome, count]) => `  ${outcome.padEnd(22)} ${count}`)
        .join("\n") +
      `\n${destination === undefined || destination === "-" ? "" : `written to ${destination}\n`}`,
  );
}

main();
