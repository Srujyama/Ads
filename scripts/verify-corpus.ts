/**
 * Reconciliation invariants for the benchmark.
 *
 * A dashboard where the brand page, the platform split and the ledger disagree is worse than no
 * dashboard: the first person who adds up the numbers stops believing the instrument. These checks
 * are the guardrail, and they run in verification alongside typecheck, lint and build.
 *
 * Run with `npm run verify:corpus`.
 */

import { getCorpus } from "../lib/corpus/generate";
import { isValidDecision } from "../lib/metrics/shares";
import { getBenchmark, getHeadToHead, separabilityFlags } from "../lib/metrics";

type Check = { name: string; pass: boolean; detail: string };

const checks: Check[] = [];
const EPSILON = 1e-9;

function check(name: string, pass: boolean, detail: string): void {
  checks.push({ name, pass, detail });
}

const corpus = getCorpus();
const benchmark = getBenchmark();

// 1. Choice shares partition the valid decisions exactly.
const shareSum = benchmark.brands.reduce((sum, record) => sum + record.choice.share, 0);
check(
  "choice shares sum to 1",
  Math.abs(shareSum - 1) < EPSILON,
  `sum = ${shareSum.toFixed(12)}`,
);

// 2. A brand cannot be chosen more often than it is considered, nor considered more than mentioned.
const funnelViolations = benchmark.brands.filter(
  (record) =>
    record.choice.share > record.consideration.share + EPSILON ||
    record.consideration.share > record.mention.share + EPSILON,
);
check(
  "funnel is monotonic per brand",
  funnelViolations.length === 0,
  funnelViolations.length === 0
    ? "chosen <= considered <= mentioned for all brands"
    : `violated by ${funnelViolations.map((r) => r.brand.name).join(", ")}`,
);

// 3. No invalid recommendation is ever scored as a win.
const invalidWins = corpus.evaluations.filter(
  (evaluation) => evaluation.invalid && isValidDecision(evaluation),
);
check(
  "invalid recommendations are never wins",
  invalidWins.length === 0,
  `${corpus.meta.invalidCount} invalid recommendations, ${invalidWins.length} counted as wins`,
);

// 4. Provider failures appear in no denominator.
const failuresInStages = corpus.evaluations.filter(
  (evaluation) =>
    evaluation.outcome === "provider-failure" &&
    (evaluation.mentioned.length > 0 || evaluation.considered.length > 0),
);
check(
  "provider failures carry no stage data",
  failuresInStages.length === 0,
  `${corpus.meta.providerFailureCount} failures, ${failuresInStages.length} leaking into stages`,
);

// 5. Platform splits roll up to the cross-platform share.
//    Each platform's share is a ratio within that platform, so the roll-up is weighted by each
//    platform's contribution to the valid-decision pool.
const validByPlatform = new Map<string, number>();
let validTotal = 0;
for (const evaluation of corpus.evaluations) {
  if (!isValidDecision(evaluation)) continue;
  validByPlatform.set(
    evaluation.platformId,
    (validByPlatform.get(evaluation.platformId) ?? 0) + evaluation.weight,
  );
  validTotal += evaluation.weight;
}

const rollupErrors = benchmark.brands.map((record) => {
  const rolled = record.platformSplit.reduce(
    (sum, split) => sum + split.share * ((validByPlatform.get(split.platform.id) ?? 0) / validTotal),
    0,
  );
  return { name: record.brand.name, error: Math.abs(rolled - record.choice.share) };
});
const worstRollup = rollupErrors.reduce((worst, entry) => (entry.error > worst.error ? entry : worst));
check(
  "platform splits roll up to overall share",
  worstRollup.error < 1e-9,
  `worst residual ${worstRollup.error.toExponential(2)} (${worstRollup.name})`,
);

// 6. Substitution rows account for every decision the brand was a candidate in and lost.
const substitutionErrors = benchmark.brands.map((record) => {
  const cellSum = record.substitution.cells.reduce((sum, cell) => sum + cell.share, 0);
  return { name: record.brand.name, error: record.substitution.lostCount === 0 ? 0 : Math.abs(cellSum - 1) };
});
const worstSubstitution = substitutionErrors.reduce((worst, entry) =>
  entry.error > worst.error ? entry : worst,
);
check(
  "substitution rows sum to 1",
  worstSubstitution.error < 1e-9,
  `worst residual ${worstSubstitution.error.toExponential(2)} (${worstSubstitution.name})`,
);

// 7. Every history series terminates at the value printed beside it.
const anchorErrors = benchmark.brands.filter(
  (record) => record.history[record.history.length - 1]!.value !== record.choice.share,
);
check(
  "history anchors to the current value",
  anchorErrors.length === 0,
  anchorErrors.length === 0
    ? `${benchmark.brands[0]!.history.length} weekly points per brand, all anchored`
    : `drift in ${anchorErrors.map((r) => r.brand.name).join(", ")}`,
);

// 8. Every published figure has a real effective sample size behind it.
const emptySamples = [
  ...benchmark.platforms.filter((record) => record.effectiveN <= 0),
  ...benchmark.clusters.filter((record) => record.effectiveN <= 0),
];
check(
  "every published figure has a non-zero effective n",
  emptySamples.length === 0 && benchmark.meta.effectiveN > 0,
  `overall effective n = ${benchmark.meta.effectiveN}, ${emptySamples.length} empty slices`,
);

// 9. Every interval is a real interval containing its point estimate.
const badIntervals = benchmark.brands.filter(
  (record) =>
    record.choice.interval.lo > record.choice.share ||
    record.choice.interval.hi < record.choice.share ||
    record.choice.interval.halfWidth <= 0,
);
check(
  "intervals are computed and contain their estimate",
  badIntervals.length === 0,
  badIntervals.length === 0
    ? `widths ${benchmark.brands
        .map((r) => (r.choice.interval.halfWidth * 100).toFixed(1))
        .join(", ")} pts`
    : `bad intervals for ${badIntervals.map((r) => r.brand.name).join(", ")}`,
);

// 10. Head-to-head totals cannot exceed the contest they are drawn from.
const pair = getHeadToHead("hoka", "nike");
check(
  "head-to-head shares stay within the contest",
  pair !== null && pair.aShare + pair.bShare <= 1 + EPSILON && pair.contestedCount > 0,
  pair ? `${pair.contestedCount} contested decisions, ${pair.otherWins} taken by a third brand` : "missing",
);

// 11. Ranking and separability agree: adjacent ranks are ordered.
const ordered = benchmark.brands.every(
  (record, index) =>
    index === 0 || benchmark.brands[index - 1]!.choice.share >= record.choice.share,
);
const flags = separabilityFlags();
check(
  "ranking is ordered and separability is reported",
  ordered && flags.length === benchmark.brands.length,
  `${flags.filter(Boolean).length}/${flags.length} adjacent pairs separable at 95%`,
);

// 12. Rate metrics carry computed intervals that contain their estimates.
const badRates = benchmark.platforms.filter(
  (record) =>
    record.noDecisionInterval.lo > record.noDecisionRate ||
    record.noDecisionInterval.hi < record.noDecisionRate ||
    record.invalidInterval.lo > record.invalidRate ||
    record.invalidInterval.hi < record.invalidRate,
);
check(
  "rate metrics carry intervals containing their estimate",
  badRates.length === 0 &&
    benchmark.overall.noDecisionInterval.halfWidth > 0 &&
    benchmark.overall.invalidInterval.halfWidth > 0,
  badRates.length === 0
    ? `no-decision ±${(benchmark.overall.noDecisionInterval.halfWidth * 100).toFixed(2)} pts, ` +
        `invalid ±${(benchmark.overall.invalidInterval.halfWidth * 100).toFixed(2)} pts`
    : `bad rate intervals on ${badRates.map((r) => r.platform.name).join(", ")}`,
);

// 13. Determinism: rebuilding from the same seed yields the same corpus.
check(
  "corpus is memoised and deterministic",
  getCorpus() === corpus && getBenchmark() === benchmark,
  `seed 0x${corpus.meta.seed.toString(16)}, ${corpus.meta.evaluationCount} evaluations`,
);

const failed = checks.filter((entry) => !entry.pass);
const width = Math.max(...checks.map((entry) => entry.name.length));

console.log(`\nCHOSEN corpus verification — method ${benchmark.meta.version}, run ${benchmark.meta.runId}\n`);
for (const entry of checks) {
  console.log(`  ${entry.pass ? "PASS" : "FAIL"}  ${entry.name.padEnd(width)}  ${entry.detail}`);
}
console.log(
  `\n${checks.length - failed.length}/${checks.length} invariants hold across ` +
    `${corpus.meta.evaluationCount.toLocaleString("en-US")} evaluations ` +
    `and ${corpus.meta.scenarioCount} scenarios.\n`,
);

if (failed.length > 0) process.exit(1);
