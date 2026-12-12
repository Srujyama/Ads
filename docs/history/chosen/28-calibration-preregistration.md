# Calibration study — pre-registration v1.0

**Registered 2026-09-23, before any real evaluation data or any partner outcome data exists.**

That sentence is the entire value of this document. A calibration analysis written after the
results are seen is not evidence, and the temptation to write one is strongest in exactly the
situation CHOSEN is in: a small number of partners, a lot riding on the answer, and enough
researcher degrees of freedom to find a relationship in almost any pair of series. This fixes the
analysis while we still do not know what it will say.

**Amendments:** any change creates v1.1 and preserves v1.0 unaltered, with the date and the reason.
The same rule the evaluation standard applies to raw artifacts (§4, append-only) applies here.

---

## 1. The question

> When an AI assistant changes materially, and one brand's controlled Share of Choice moves while
> comparable brands' do not, does that brand subsequently show abnormal movement in its own demand,
> relative to those comparable brands?

Not "does Share of Choice correlate with revenue". That question is unanswerable with the data any
startup can get in a year: both series trend, both respond to season and promotion, and a
correlation between two trending series is the easiest artefact in applied statistics to produce by
accident.

## 2. Why model transitions, and not a rolling correlation

**The identification strategy is that a provider's model update is plausibly exogenous to any
individual brand's marketing.** Nobody at Nike schedules a campaign around an OpenAI checkpoint.
When a transition moves one brand's recommendation share and not another's, the difference between
those brands is close to a natural experiment — which a rolling correlation between two trending
series never is.

This is also the only design where our instrument has a plausible claim to lead rather than lag.
If Share of Choice merely tracked demand, it would be a slow proxy for something the brand already
measures. If it moves *first*, at a moment the brand did not cause, it is information.

**Honest limit:** exogenous to the brand is not exogenous to everything. A model update can coincide
with a shopping season, a competitor's launch, or a provider's own merchandising change. §7 lists
what we exclude and §8 says what we will not claim.

## 3. Data

**Exposure (ours, Layer 1).** Weekly controlled Share of Choice per brand per assistant, from the
runner, with scenario-cluster bootstrap intervals. Raw captures append-only per the evaluation
standard §4. Daily canary scenarios detect provider behaviour changes.

**Event (ours).** A model-version transition, established by at least one of: a change in the
provider's reported model string; a canary changepoint (§5.2); a provider announcement. The
transition date is recorded **before** looking at any partner outcome series.

**Outcome (partner, Layer 3).** Daily or weekly, aggregate, no PII:
sessions · AI-referred sessions where distinguishable · branded search impressions or clicks ·
orders · revenue. L1 partners run the comparison internally and return only the test statistic and
direction; L2 partners send the aggregate feed.

## 4. Primary hypothesis

**H1.** For a brand whose controlled Share of Choice changes by more than the pre-specified
detection floor at a model transition, the post-transition demand series departs from its
counterfactual by more than comparable brands over the same window.

**H0.** No such departure beyond what the control brands show.

## 5. Design

### 5.1 Unit and window

Unit: brand × transition. Pre-window 8 weeks, post-window 4 weeks, both fixed here and not tuned
later. A transition with fewer than 6 usable pre-weeks is excluded (§7).

### 5.2 Defining an event

A canary changepoint is a change in the daily canary series exceeding the detection floor, persisting
at least 3 consecutive days. A transition inside 14 days of a previous one is merged; the earlier
date is used. The level before and after is the **median** over a 14-day baseline and the 3-day
persistence window respectively — not the mean, because one outlying day in a mean baseline fires a
second, spurious transition when it rolls out of the window roughly two weeks later, and a detector
that manufactures events would have handed this study phantom shocks to explain
(`lib/calibration/changepoint.ts`, and the test that found it).

### 5.3 Treated and control

**Treated:** controlled Share of Choice moves beyond its 95% interval half-width at the transition.
**Control:** same category, same window, movement inside its interval.
Assignment is computed from OUR data only and is **frozen and written down before any outcome series
is examined**.

### 5.4 Estimator

Difference-in-differences on log outcomes, treated versus control, pre versus post. Reported with a
brand-clustered bootstrap over weeks, 10,000 resamples.

**With 2–3 partners this is a case study, not an estimate, and it is registered as one.** Two treated
brands cannot support a population effect size, and any point estimate from this design is
descriptive. What the design CAN do is state in advance what a positive result would look like, so
that recognising one afterwards is not pattern-matching.

### 5.5 Secondary

Lag profile at 0–3 weeks (the direction test: exposure should lead, not follow); by assistant;
by outcome (branded search expected to respond before revenue); placebo transitions (§6).

## 6. Pre-specified falsification

Run regardless of the primary result, and report all of them:

1. **Placebo dates.** 20 randomly drawn non-transition dates in the same period. If placebo effects
   match the real ones, the design is measuring noise and we say so.
2. **Placebo outcome.** A series with no plausible mechanism (e.g. returns rate).
3. **Pre-trend test.** Treated and control must not diverge in the pre-window. A failed pre-trend
   invalidates that event, before the post-window is examined.
4. **Reversal.** Where a transition is rolled back, the effect should reverse.

## 7. Exclusions, fixed now

Windows overlapping a partner's major launch, a site migration, an analytics change, a pricing
change, Black Friday–Cyber Monday, or a competitor acquisition. Partners declare these on a standing
calendar **in advance**, not after seeing which weeks would be inconvenient.

## 8. Decision rules

| outcome | what we will say |
|---|---|
| Effect in the pre-specified direction, survives all four falsification tests, ≥2 independent events | *"An independently measured change in AI choice was followed by an abnormal change in demand."* One interpretable event with clean placebos is a publishable case study, and the 90-day milestone. |
| Effect present, one or more falsification tests fail | Reported as **not established**, with the failing test named. |
| No effect | Published. **A credible null is the second-most valuable outcome available to us**, and far cheaper to learn now than after two years of panel-building. |
| Too few events | Reported as underpowered. **Not** rescued by switching to a rolling correlation. |

**What we will not claim, in any branch:** that Share of Choice causes sales; a per-point ROI;
anything about a brand that is not a partner; or that a controlled-instrument result describes the
consumer's screen (`docs/27`).

## 9. What would make us abandon the thesis

Ten or more clean events across three or more partners with no detectable relationship, and placebo
tests confirming the design could have detected one. That is a real answer, and the plan is to be
able to reach it inside 90 days rather than year three.

## 10. Governance

Assignment frozen before outcomes are seen (§5.3). Analysis code committed before partner data is
loaded, and its commit hash cited in any publication. Partner data is never merged into the public
corpus. Any deviation is reported in the result, not silently absorbed.
