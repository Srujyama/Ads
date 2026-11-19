# Decision log

This is the living thinkpad. Product decisions belong here before they disappear into code.

## 2026-09-17 — Category boundary

**Decision:** CHOSEN is AI Decision Intelligence, not another AEO/visibility monitor.

**Why:** Profound and Semrush already have strong prompt, mention, citation, shopping, traffic, conversion, and optimization stories. “Who appears?” and “who gets cited?” are not defensible wedges.

**Non-goals for V1:** content generation, site audits, citation outreach, generic sentiment, an all-industry prompt database, or an enterprise workflow suite.

## 2026-09-17 — The unit of analysis

**Decision:** The atomic unit is a constrained purchase decision, not a prompt or answer.

Every published win requires:

1. a brand-neutral buyer situation;
2. a product that satisfies hard constraints;
3. an explicit final selection by the evaluated AI product;
4. provenance and a replayable raw record.

If the system ties, hedges, or refuses, the result is `No Decision`. CHOSEN never manufactures certainty.

## 2026-09-17 — Stack

**Decision:** Next.js 16.3.3 for public/product web; Rust for the canonical evaluation and scoring engine (MSRV 1.92 locally, current stable in CI); PostgreSQL for transactional metadata; object storage for immutable raw artifacts; ClickHouse only when query volume justifies it.

**Why:** SEO and public pages benefit from React Server Components and static generation. The engine benefits from bounded asynchronous concurrency, strict types, cheap parallel aggregation, and deterministic replay. Adding ClickHouse, Kafka, Kubernetes, or a feature store before measured need would slow validation.

## 2026-09-17 — Data policy

**Decision:** Merchant outcome data is an upgrade path, not a launch dependency.

Partner ladder:

- Level 0: brand shares nothing; CHOSEN external benchmark only.
- Level 1: brand validates CHOSEN time series inside its own environment.
- Level 2: weekly aggregate channel × category metrics; no PII.
- Level 3: approved read-only warehouse view.

## 2026-09-17 — Public trust

**Decision:** No public score launches until predefined reliability gates pass. Public benchmark inputs remain brand-neutral and cannot be bought. Method versions are immutable, and material changes create a new series.

## Open questions

- Does “Choice Share” resonate with buyers more than “AI Preference Share” in blinded interviews?
- Are real consumer interfaces measurable with sufficient consistency and terms-compliant automation?
- Which running-shoe attributes can be verified with authoritative sources at acceptable maintenance cost?
- What minimum effect size is commercially meaningful to an ecommerce or insights leader?
- Will a brand accept an internally run calibration study without raw data leaving its environment?

## 2026-09-18 — One corpus, not per-page fixtures

**Decision:** Every figure on every surface derives from a single deterministic seeded corpus
(`lib/corpus`), projected by `lib/metrics`. No page holds a hand-written number.

**Why:** Hand-written fixtures diverge, and the pages we care most about — ledger, compare, platform
split — are exactly where a reader would notice that the numbers do not reconcile. Generating one
corpus also means the scoring code is the real scoring code: when live provider adapters land, the
generator is deleted and the projections keep working.

**Enforced by:** `scripts/verify-corpus.ts`, run as `npm run verify:corpus`. Twelve invariants,
including that shares sum to one, that no invalid recommendation is ever scored as a win, and that
every history series terminates at the value printed beside it.

## 2026-09-18 — Uncertainty is computed, never typed

**Decision:** Intervals come from a bootstrap resampling **scenario clusters**. Counterfactual
effects use a paired bootstrap over the same resampled scenarios in both arms. Week-over-week
comparisons use a paired test, because each cycle re-runs the same scenario panel.

**Why:** Six runs of one buyer situation are not six consumers. Resampling individual evaluations
would shrink every interval and produce confident numbers that do not survive a second capture
window. Conversely, treating consecutive weeks as *independent* inflates the standard error of a
change by roughly 1.6x and makes the panel unable to detect any real movement.

**Consequence we accept:** some adjacent ranks in our own index publish as "not separable at 95%",
and most weekly movement publishes as "watched, not called". Both are shown rather than hidden.

## 2026-09-18 — Counterfactuals are run, not illustrated

**Decision:** The Choice Lab re-runs the whole corpus with one preregistered factor changed
(`buildCorpus(overrides)`) — brand prior flattened, prices normalised, documentation equalised,
availability equalised.

**Why:** Asking a model why it chose something yields a post-hoc justification, not a cause. A
decorative "brand-blind" bar would have been indistinguishable from a real one to a reader and
worthless to us. Running it means the effect sizes are real properties of the instrument, and the
finding that documentation moves the ranking more than brand familiarity is a measurement rather
than a claim.

## 2026-09-18 — Product designations are synthetic specimens

**Decision:** Brand names are real, because the benchmark's job is to measure real brands. Product
model names are invented and labelled as such everywhere they appear.

**Why:** Attributing fabricated specifications, prices and availability to real named commercial
products would be a factual misrepresentation of those products, which is a different and worse
thing than illustrative aggregate data about a brand.

## 2026-09-18 — The calibration panel ships empty

**Decision:** `/terminal/calibration` renders the choice → traffic → orders → revenue panel with the
commerce columns unpopulated and an explicit "no partner connected" state.

**Why:** Filling it with plausible-looking commerce figures would make the product look finished and
make it worthless, and it is the exact fabrication the cross-cutting kill rules forbid. The empty
state is also the stronger product statement: this is the schema, and it populates when a partner
connects.

## 2026-09-18 — The build phase (folded in from docs/24-build-phase-pad.md)

The build-phase pad (T1–T32, all done) turned the three-page scaffold into the full public surface
and the private dashboard. The pad itself is kept as
[`docs/history/24-build-phase-pad.md`](history/24-build-phase-pad.md). Route names below are the
ones of the time: `/terminal` is now `/dashboard`, `/ledger` is now `/decisions`.

**Decisions:**

- Charts are server-rendered SVG in `components/charts`, with no charting library: it keeps route JS
  under budget, works in static HTML and OG images, and keeps a library's look from overriding ours.
- Keep the institutional identity rather than imitate Profound's dark SaaS look. Copying the
  closest competitor makes CHOSEN read as a competitor, not a referee.
- JetBrains Mono carries provenance, IDs, prompts and dashboard readouts.
- During parallel builds, agents may not edit the shared styles, `lib/**` or shared
  `components/**`; the foundation is frozen first so pages can be built at the same time without
  drift. `app/page.tsx` and `app/brands/[slug]/page.tsx` were the reference pages.
- Rate metrics are weight-aware in both the Rust and the TypeScript code (they had published 16.25%
  and 16.52% for the same metric). Weighted is canonical, pinned in docs/02 and a Rust fixture.
- With no browser available, visual QA rendered the prerendered HTML with `qlmanage`; it caught
  three defects static analysis missed.

**Outcome:** `npm run verify` green (104 tests, 13/13 corpus invariants, Rust–TS agreement, 160
static pages); `cargo test` 19 passing. Left open by choice: QA findings 14 (MetricCell's interval
prop is free text) and 15 (three inline copies of the separability test), recorded in
[`docs/history/14-qa-findings.md`](history/14-qa-findings.md).

## 2026-09-19 — The depth pass: surface material (folded in from the finished THINKPAD)

The depth-pass thinkpad (T1–T16, all done) is retired; its outcome and the defects still open are
in [`docs/25-depth-pass.md`](25-depth-pass.md), the measured material is in
[`docs/22-the-linear-look.md`](22-the-linear-look.md), and the full task notes are in git history
(`git log -- THINKPAD.md`). File names below are the pre-overhaul `app/styles/*.css` split, which
now lives in `app/globals.css`.

**Decisions:**

- Surfaces are translucent white overlays (`linear-gradient(rgb(255 255 255 / .03–.06))`), not
  opaque greys; the opaque ramp stays only as the fallback ground. An opaque surface paints over
  anything beneath it, which is why every earlier glow was invisible.
- No `filter: blur` anywhere. A glow is a `radial-gradient` on its own element; a lit edge is a
  masked pseudo-element, not a drawn border. (`backdrop-filter` is allowed.)
- The glow and gradient-border bans in `docs/history/17` and `docs/18` were overridden for this look,
  because the owner asked for the Linear article's look by name.
- Contrast is measured off the running DOM with `tools/contrast.mjs` (composited ground, hover
  states included), never computed from token values: a translucent surface has no colour of its
  own.
- One writer at a time on the design-system layer (tokens, `components/layout/*`); page adoption can
  fan out, the material cannot. Parallel writers on a design system produce drift.

**Standing rules carried forward:**

- No text under 4.5:1 on the ground it composites to.
- Nothing starts from opacity 0 and animates into visibility; that shipped twice and sliced the
  headline in half. An animation moves towards what the element already is.
- Every number, interval, sample size, tie flag and caveat survives a visual pass unchanged.
- Nothing is done until its screenshots have been read at 1440 and 390.
