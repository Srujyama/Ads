# Page specifications

Each page states its job, its modules in order, and the reason it earns its place. Every page
carries the `ILLUSTRATIVE` provenance stamp and a method-version footer.

The sequence the whole product serves:
**Are we chosen? → Where do we win/lose? → Why? → What changed? → What do we test?**

---

## `/` — Home

**Job:** in five seconds, communicate that this is an instrument and that it measures the decision,
not the mention. A CMO should be able to use it before talking to anyone.

1. `SignalBar` — live run provenance ticker: run date, valid decisions, platforms, method version.
2. Hero — "What is AI *actually choosing?*" + brand search. Search is the product-led funnel entry.
3. **The Index, live** — top of the running ranking with share, delta, CI, sparkline, stability.
   Not a screenshot: the real table, linked through to records.
4. `FunnelRail` — Mentioned 73% → Considered 52% → **Chosen 27%** → Purchased (partner-calibrated).
   This single module carries the entire category argument against visibility tools.
5. **Movers** — this week's significant changes, with at least one explicitly marked
   *not significant*. Showing restraint is the credibility move.
6. **Platform temperament** — small multiples: how differently each platform decides, plus
   no-decision and invalid-recommendation rates. The press magnet.
7. **A decision, in full** — one real ledger record inline: prompt, constraints, shortlist, choice,
   evidence. Nobody else shows this.
8. Choice Lab — specimen image + brand-blind / price-normalized / evidence-equalized deltas.
9. Research — three latest pieces with bylines and dates.
10. Founding study CTA + the four-level data ladder, stated plainly.

## `/index` — The CHOSEN Index

**Job:** the bookmarkable surface. Full ranking, filterable.

- Filters: platform · buyer segment · use case · window · comparable-series-only. URL-driven
  (`searchParams`), server-rendered, so every view is linkable and crawlable.
- Full `DataTable`: rank, brand, choice share + CI, 30d delta with significance flag,
  consideration, conversion, stability, constraint accuracy, sparkline.
- Interval overlap shown explicitly — adjacent ranks whose intervals overlap are visually joined
  and annotated "not separable at 95%". This is the anti-leaderboard gesture that makes the
  leaderboard trustworthy.
- Category switcher (running shoes live; others explicitly "not yet measured", never faked).

## `/brands/[slug]` — Public brand record

**Job:** the page a brand gets sent. Must create productive discomfort, then offer the claim path.

1. Headline: rank, choice share, CI, 30d delta, `view-transition-name` from the index.
2. Four-metric strip: consideration, conversion, stability, constraint accuracy.
3. `IntervalSeries` — 12-week history with CI band and method-version markers.
4. `PlatformSplit` — where this brand over- and under-indexes.
5. **Wins for / loses for** — intent clusters ranked by choice share, linked to `/intents/[slug]`.
6. `ReasonProfile` — the reason codes behind wins and losses.
7. **Substitution** — "when this brand loses, who wins" → links to `/compare/[pair]`.
8. Sample ledger entries for this brand, including at least one loss.
9. Claim CTA → private intelligence.

## `/compare/[pair]` — Head-to-head

**Job:** the highest-FOMO, highest-SEO page shape. `/compare/hoka-vs-nike`.

- Side-by-side headline shares with the gap and whether it is statistically separable.
- `SubstitutionMatrix` restricted to the pair: the decisions where they met.
- Intent-by-intent table: who wins each cluster and by how much.
- Platform-by-platform table.
- Sample decisions where each won, with the reason codes that decided it.
- Generate all ordered pairs statically; canonicalize to one URL per unordered pair.

## `/intents/[slug]` — Intent cluster record

**Job:** prove we measure buying situations, not prompts.

- The cluster definition, the constraint profile, scenario count, weight.
- Ranking within this cluster; how it differs from the overall ranking.
- Which platform is most decisive here; no-decision rate for the cluster.
- Representative scenarios with full prompts (this is the transparency move).
- Sample decisions.

## `/platforms/[slug]` — Platform decision profile

**Job:** "How ChatGPT decides." The most citable page on the site.

- Temperament: what this platform weighs, its decisiveness, its constraint care.
- Its ranking vs the cross-platform ranking — the over/under-index table.
- No-decision rate, invalid-recommendation rate, and stability, with honest framing.
- Model snapshot and the caveat that **platform ≠ model version**
  ([01-strategy](01-strategy.md) trust rules).
- Sample decisions from this platform, including a no-decision and an invalid recommendation.

## `/ledger` and `/ledger/[id]` — The decision ledger

**Job:** the signature trust surface. No competitor shows this.

- `/ledger`: filterable stream of evaluation records — platform, outcome, brand, cluster. Each row
  shows scenario, platform, outcome badge, chosen product, validity.
- Must surface no-decisions and invalid recommendations as first-class, not hidden.
- `/ledger/[id]`: the full record — rendered prompt, constraint checklist with pass/fail, ranked
  consideration set with reason codes, the explicit choice, evidence table with verification state
  and freshness, run provenance (platform, snapshot, variant, repeat, latency, timestamp), and the
  content hashes. Reads like a lab notebook page.

## `/movers` — Significant change

**Job:** the recurring-visit engine and the alert product's shop window.

- Risers and fallers with delta, interval, affected strata, and significance state.
- A "watched, not significant" section — changes we are explicitly declining to call.
- Hypotheses labeled as hypotheses, never as causes.

## `/methodology` — The standard

Deepen what exists: the two-stage protocol, the canonical record, the five metrics with formulas,
the uncertainty method (cluster bootstrap, stated plainly), the publication gates, the versioning
policy, and **a limitations section that is genuinely unflattering**. The limitations section is
the most persuasive thing on the site.

## `/research` and `/research/[slug]` — Research hub

Three to four real written pieces with bylines, dates, and figures drawn from the corpus. Not
placeholder cards. Suggested: the mention–choice gap; how differently platforms decide; what
invalid recommendations reveal; why a single run is not a measurement.

## `/terminal/*` — CHOSEN Intelligence (product demonstration)

Dark surface. Labeled as a demonstration on every screen.

- **Overview** — executive scorecard, material changes, issue ownership
  (product · price · evidence · availability · representation).
- **Why we lose** — the killer screen. Pick a competitor, get the intents, the reason codes, the
  platform split of the gap, and the evidence trail.
- **Intents** — cluster explorer with drill-through to records.
- **Competitors** — substitution matrix and head-to-head.
- **Models** — platform behavior and drift detection.
- **Choice Lab** — preregistered intervention, paired design, effect + interval, experiment
  history, decision memo. Preregistration is visible in the UI.
- **Calibration** — the three privacy modes and the choice→traffic→orders→revenue panel, with
  association framing and lag assumptions stated, never a fabricated ROI number.
- **Alerts** — rows carrying delta, interval, strata, hypotheses, and links to records.

## System routes

`sitemap.ts` · `robots.ts` · dynamic `opengraph-image` (brand, compare, platform, intent) ·
`not-found` · `error` · `loading`.
