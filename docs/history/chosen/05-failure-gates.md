# Failure-mode gates

“We do not want to fail” cannot mean pretending failure is avoidable. It means exposing the four fatal assumptions early, cheaply, and with explicit stop/change criteria.

## F1 — Demand: “Interesting, but who cares?”

### Test

Conduct 20 problem interviews before selling a dashboard: 8 consumer insights/ecommerce leaders, 6 brand/marketing leaders, 3 agencies, 3 investors/analysts. Show three artifacts in random order: visibility report, choice benchmark, and counterfactual decision memo.

Then run five concierge studies with real target accounts. Ask each to commit one scarce resource: a methodology review with analytics, an internal data comparison, or a paid pilot.

### Pass gate

- at least 8/20 rank a recent AI decision question in their top three unsolved measurement problems;
- at least 5/20 volunteer a concrete decision they would change from the report;
- at least 3/10 qualified follow-ups accept a methodology/data-validation session;
- at least 2 design partners commit time or money.

### If it fails

Do not add features. Narrow to the function with budget and urgency, change category, or stop. Page views and compliments do not pass this gate.

## F2 — Differentiation: “Profound is close enough.”

### Test

Blindly compare one CHOSEN decision report against an equivalent Profound/Semrush-style visibility report. Ask buyers which answers a decision their current stack cannot. Track objections verbatim.

Build no generic mention/citation dashboard in the first private release. Demonstrate three results competitors cannot reduce to visibility: consideration-to-choice conversion, invalid recommendation rate, and paired counterfactual effect.

### Pass gate

- ≥ 70% of target buyers correctly explain the distinction after a five-minute artifact review;
- ≥ 50% identify one non-content action from CHOSEN;
- no more than 30% categorize it primarily as an SEO/AEO tool;
- two buyers with an incumbent still request a pilot.

### If it fails

Strengthen the experimental product or abandon the wedge. Rewording the homepage is not sufficient if the data product is equivalent.

## F3 — Product validity: unstable choice measurement

### Test

Run a preregistered pilot across 250 scenarios, four platforms, at least three repeats, and two semantic variants on a stratified subset. Audit extraction, entity matching, hard constraints, and explicit winner labels. Decompose variance by scenario, wording, platform, day, and repeat.

### Pass gate

- ≥ 95% human agreement on eligibility and explicit choice;
- < 2% unresolved product entity errors;
- at least 80% of aggregate top-three ordering preserved across paraphrase sets, or instability is itself segmentable and useful;
- confidence intervals small enough to detect a buyer-defined meaningful delta;
- no critical conclusion depends on one prompt wording or one run day.

### If it fails

Do not publish a leaderboard. Sell/ship record-level qualitative research if useful, redesign the instrument, increase sampling adaptively, or treat stability as the product. Never hide variance behind a point estimate.

## F4 — Moat: brands will not share outcomes

### Test

Offer the four-level data ladder. Begin with customer-side validation where raw values never leave the partner. Provide a ready-to-run SQL/notebook package and request only signed aggregate findings. Measure legal/security cycle and objections.

### Pass gate

- one partner completes internal validation by pilot 3;
- two partners choose Level 2 aggregate sharing by customer 10;
- data use terms permit pooled, anonymized calibration without revealing partner economics;
- resulting series has enough observations and variation for a defensible association analysis.

### If it fails

The external benchmark can still be a business, but stop claiming the calibrated commerce moat. Explore retailer, agency, commerce-platform, or panel data only after external benchmark willingness-to-pay is proven.

## Cross-cutting kill rules

- Never publish rankings to manufacture FOMO before the reliability gate.
- Never call AI referral attribution complete purchase influence.
- Never use a logo/badge without a verifiable live record and expiry.
- Never allow a paying company to influence public weights.
- Never claim causal sales lift from an uncontrolled correlation.
- Never expand to category two before one category passes F1–F3.

