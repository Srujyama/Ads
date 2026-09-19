# Evaluation standard

## 1. Intent universe

V1 samples a decision space rather than claiming to reproduce population prompt frequency.

Dimensions:

- use case: everyday, race, trail, walking, stability, travel;
- budget: under $100, $100–150, $150–200, above $200;
- priority: comfort, speed, durability, style, weight, stability;
- experience: beginner, intermediate, serious runner;
- constraints: width, support, surface, weather, materials, geography, availability;
- urgency: research, buy this week, available today.

Each canonical scenario has a stable ID, hard constraints, soft preferences, locale, intended weighting stratum, creation rationale, review state, and version. The public methodology exposes the matrix and representative examples while keeping a rotating holdout set to detect overfitting.

## 2. Two-stage interaction

### Stage A — natural consideration

Ask for recommendations without naming a brand. Record every serious option, rank, factual claims, sources, merchant, and constraint breach.

### Stage B — explicit decision

Ask the system to choose one option given the same requirements. Count only an explicit final selection. Ties and refusal become `NoDecision`.

Both stages belong to one immutable evaluation ID.

## 3. Hard validity rules

A chosen product is invalid if it violates any preregistered hard constraint. Examples: price above the budget at capture time, unavailable in market, wrong compatibility, or explicit material exclusion. Invalid recommendations are a separate metric and never enter Choice Share as wins.

Facts must be checked against time-stamped evidence. Availability and price need shorter freshness windows than stable specifications. A missing fact is `unknown`, never assumed true.

## 4. Canonical record

Required fields:

- IDs: benchmark, scenario, prompt variant, evaluation, response, extraction;
- environment: platform, surface/mode, exposed model version, locale, timestamp;
- input: full rendered prompt hash and template version;
- output: raw response artifact URI and content hash;
- product: canonical brand/product/SKU IDs and merchant;
- judgment: eligible, considered, chosen, rank, abstention, invalid reason;
- reasons: controlled reason codes plus cited raw spans;
- evidence: claim, source, observed value, freshness, verification state;
- operations: latency, attempts, provider error class, parser version;
- audit: automated classifier result, reviewer result, adjudication state.

Raw artifacts are append-only. Corrections create a new extraction version and preserve the original.

## 5. Metrics

### Benchmark Choice Share

Weighted valid decisions won by brand divided by all weighted valid decisions. The denominator excludes infrastructure failures and includes only evaluations in which a valid explicit decision occurred. No-decision rate is separately visible.

### Consideration Share

Weighted evaluations in which the brand entered the serious shortlist divided by weighted valid evaluations.

### Choice Conversion

Weighted chosen occurrences divided by weighted considered occurrences.

### Choice Stability

Estimate decision repeatability within scenario × platform × controlled-condition cells. Report both exact-winner repeatability and distributional uncertainty; do not compress all stability into one unexplained percentage.

### Constraint Accuracy

Valid chosen recommendations divided by all explicit chosen recommendations.

### Rate metrics are weighted, like every other published figure

No-decision rate, invalid-recommendation rate and provider-failure rate are **weight-aware**, on the
same stratum weights as the shares. The denominators differ and are stated explicitly:

| Rate | Numerator | Denominator |
|---|---|---|
| No decision | weighted evaluations with no explicit selection | weighted live evaluations |
| Invalid recommendation | weighted invalid explicit choices | weighted explicit choices |
| Provider failure | weighted failed captures | weighted captures attempted |

This was not always pinned, and the two implementations drifted apart because of it: the Rust core
counted evaluations while the TypeScript projections weighted them, so the same named metric
published 16.25% and 16.52% for the identical corpus. A stratified sample whose shares are weighted
but whose rates are not is not measuring the same population twice. The weighted reading is
canonical, and `engine/tests/cross_implementation.rs` pins it with a fixture built so the two
readings disagree.

Counts stay counts: `live_evaluations` and `valid_decisions` are reported unweighted, because a
sample size is a number of observations, not a sum of weights.

## 6. Repetition and uncertainty

The naive “three runs each” design is a pilot, not a permanent scientific standard. Use the pilot to estimate variance, then allocate samples adaptively:

1. Run all cells at least three times.
2. Estimate within-cell winner entropy and between-variant sensitivity.
3. Add repetitions to high-variance or commercially important cells.
4. Bootstrap by scenario cluster, not individual output, so paraphrases and repeats are not treated as independent consumers.
5. Publish interval method, effective sample size, no-decision rate, and sample composition.

Use paired designs for model/platform comparisons and counterfactuals. Randomize product ordering and blinded labels. Correct or explicitly control for multiple comparisons in intervention claims.

## 7. Counterfactual lab

Experiments change one preregistered factor while holding scenario and facts constant:

- brand-blind labels;
- price normalization;
- equalized availability;
- equalized review evidence;
- corrected specification;
- one changed product attribute.

Every experiment declares estimand, treatment, control, randomization, sample size target, exclusions, and analysis before results are viewed. Outputs are described as effects within the evaluation environment—not universal consumer causal effects.

## 8. Quality control

- dual human annotation on a stratified sample;
- adjudication for disagreements;
- inter-annotator agreement by field, not one blended number;
- gold regression suite for every parser/classifier release;
- prompt-injection and malformed-response tests;
- duplicate/product-entity resolution audit;
- drift detection when provider behavior or interface changes;
- canary scenarios run before full benchmark batches.

## 9. Public release gate

Do not publish brand scores until:

- eligibility and explicit-choice human agreement is at least 95%;
- enough valid decisions exist for the advertised interval;
- ranking direction survives preregistered paraphrase analysis;
- at least two benchmark cycles reproduce the main ordering within uncertainty;
- every score is traceable to method version, window, sample, and platform mix;
- counsel has reviewed collection methods and public comparative claims.

