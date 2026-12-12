# Independent evaluation protocol

## 1. Pre-register the question

Name the buyer's decision, eligible population, existing stack, relevant costs and the primary metric before inspecting evaluation results. Complete the success card with buyer-approved thresholds, an observation window and a named evaluator. State whether the pilot tests a measurement improvement, an operational decision or an economic outcome; these are different claims.

Keep presence, authorization, genuine experience and commercial result as separate labels. A non-chargeback purchase is not evidence of contemporaneous human presence. A published review is not evidence that a reviewer had a genuine experience.

## 2. Construct independent labels

Create a label rubric with evidence required for each category and an explicit unknown option. Use reviewers who can inspect permitted evidence independently of the Eyeball output. Where practical, have a second reviewer assess disputed or sampled cases without the first reviewer's answer. Record agreement and unresolved cases; do not force consensus by deleting difficult examples.

Avoid circular labels: another bot score is a baseline or signal, not automatically truth. A policy outcome such as “not removed” may be incomplete moderation rather than authenticity. Report the coverage and quality of each label source.

## 3. Split before tuning

Assign development and held-out validation cohorts before policy or feature selection. Group related sessions, automation campaigns and repeated sources so the same entity or attack pattern cannot leak across splits. Include a later time period when evaluating drift. A random row split is insufficient when rows share an actor or campaign.

Only the development cohort may influence thresholds, prompts, feature selection or case handling. Freeze policy version, code revision, feature list and label rubric before evaluation. The held-out cohort is not a source of examples for debugging. If a material change is made after seeing its results, declare that cohort spent and obtain a new independent validation cohort; do not relabel a development exercise as validation.

## 4. Preserve the real workload

Retain class prevalence or report weighting explicitly. A balanced human/bot test set does not predict real false-acceptance volume. Keep accessibility-relevant conditions, low-interaction sessions, privacy tools and authorized automation represented where collection and analysis are permitted. Minimize sensitive data and agree any subgroup analysis in advance; do not infer sensitive traits from behavior.

Do not drop missing outcomes, appeals, blocked telemetry or unknown labels without reporting how many were excluded and why. Track whether missingness differs between classes. Outcomes must mature for the same defined window; records still pending are censored or pending, not automatic failures.

## 5. Run the baseline comparison

Evaluate the incumbent process and Eyeball on the same eligible held-out cohort. Preserve thresholds at their agreed operating point. Compare error costs, review load, coverage/abstention, latency, inference/processing cost and the incremental decision change. Give the evaluator both disagreements and cases where the systems agree.

For a presence claim, report false human-support decisions among independently confirmed automation, false automation decisions among independently supported humans, and unknown coverage. For authorization, report invalid mandates accepted and valid mandates rejected separately. State denominators with each rate. Report uncertainty intervals and sample sizes; if the cohort cannot resolve the agreed threshold, return “inconclusive.”

Do not report generic “accuracy” over a mixed set with unknown labels as though it establishes certification reliability.

## 6. Keep commercial association distinct from causation

Class-level conversion rates describe observed associations. They can reflect source mix, buyer selection, existing filtering, label delay or customer value. A higher conversion rate does not validate the class label and does not establish incremental causal lift.

If the buyer wants a causal result, design a separately approved controlled comparison with randomized assignment where appropriate, consistent exposure/eligibility, pre-specified analysis and guardrails. Do not compute a performance fee from an uncontrolled comparison and call it causal lift.

## 7. Publish a reproducible readout

Include: decision and rubric; cohort dates and counts; split method; allowed data; policy/code version; baseline; primary/secondary results; error denominators; abstention; missingness; matured outcomes; appeal results; latency/cost; uncertainty; exclusions; limitations; pass/revise/stop decision.

Never publish a partner's name or case study without the agreed permission. Synthetic examples may explain a workflow but cannot enter a performance benchmark. Preserve the original evidence and audit trail; corrections should be versioned rather than silently overwriting the test record.
