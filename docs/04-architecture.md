# System architecture

## Principle

Build the measurement system as an auditable event pipeline. Do not bind provider automation, extraction, scoring, and presentation into one service.

```text
Scenario registry
      ↓
Run planner → policy/ToS gate → provider adapters → immutable raw artifacts
      ↓                                  ↓
Extraction + entity resolution      operational telemetry
      ↓
Constraint/evidence validator → human audit queue
      ↓
Versioned canonical records
      ↓
Rust scoring + uncertainty + change detection
      ↓
Public snapshots / private analytics / partner calibration
```

## Services by phase

### Now

- Next.js 16.3.3 app, server-rendered and mostly static.
- Rust scoring library with no network or clock access.
- Local fixture data only; conspicuously labeled illustrative.

### Pilot

- Rust `runner`: Tokio-based bounded orchestration and provider adapters.
- Rust `extractor`: schema parsing, normalization, reason/evidence spans.
- PostgreSQL: scenario registry, versions, run metadata, audit workflow, customer configuration.
- S3-compatible object storage: raw requests/responses, screenshots where permitted, hashes.
- Queue: PostgreSQL-backed jobs first. Move to a dedicated broker only after contention/throughput evidence.
- Python/R notebook boundary: offline statistical method development only; validated estimators are ported or service-versioned before production use.

### Scale

- ClickHouse for high-volume slice-and-dice when Postgres benchmarks demonstrate need.
- Workflow engine for durable long-running benchmark cycles.
- Separate public snapshot publisher so live pipeline incidents cannot rewrite public results.
- Warehouse connectors execute least-privilege queries against customer-approved aggregate views.

## Why not one language

Rust is excellent for concurrency, validation, deterministic scoring, and efficient batch processing. TypeScript/Next is superior for product iteration, accessible UI, SEO, and the public web ecosystem. Statistical exploration remains fastest in R/Python. “One language everywhere” would optimize organizational neatness over product learning.

## Provider adapter contract

Each adapter returns a common envelope:

- provider/platform/surface;
- requested and observed model identifiers;
- request template and parameters;
- response content plus tool/search traces where legitimately exposed;
- timestamps, latency, token/cost data;
- retry lineage and error classification;
- capture method and compliance version.

Browser-level measurement needs separate adapters from APIs; results must never be merged without a visible `surface` dimension.

## Identity and facts

Use canonical entities for brand, product family, SKU, offer, and merchant. Maintain alias tables and time validity. Product facts have source, retrieval time, confidence, and effective dates. A price is an offer fact, not a permanent SKU attribute.

## Reproducibility

Every published snapshot pins:

- scenario-set hash;
- prompt-template version;
- product-fact snapshot;
- provider adapter/capture version;
- extractor and scoring versions;
- weighting configuration;
- inclusion/exclusion manifest;
- raw artifact content hashes.

## Performance budget

### User-facing budget

These are the numbers that decide whether the site is fast. They are field metrics, measured on
real visits, and nothing below overrides them:

- LCP p75 < 2.5 s on mobile;
- INP p75 < 200 ms;
- CLS p75 < 0.1.

### App-authored client JavaScript: hard budget of 10 KB gzip per route

The budget is everything a route ships above the framework floor, so it charges us both for code
written here and for framework modules an app decision pulls in. That is the part a code review can
act on. Exceeding it is a review blocker.

Measured 2026-09-18 against Next 16.3.3 / React 19.2.0 / Turbopack:

| Above the floor              | gzip   | Charged to                                   |
| ---------------------------- | ------ | -------------------------------------------- |
| `components/BrandSearch.tsx` | 0.7 KB | every route (see chunk merging, below)       |
| `next/image` client runtime  | 4.8 KB | `/` only, for the below-fold generated image |
| **worst route (`/`)**        | **5.5 KB** | 4.5 KB of headroom against the budget    |

`app/error.tsx` is the only other client component and is not in the initial payload. The corpus
does not reach the browser: no client chunk contains a scenario id, evaluation id, or provider
name. The one string that looks like corpus data in a chunk (`Hoka`) is the placeholder default on
`BrandSearch`, not data.

Two things worth knowing rather than fixing:

- BrandSearch ships to every route, not just the one that renders it. At 1646 B raw it sits under
  Turbopack's 50000 B `minChunkSize`, so it gets merged into the shared `next/link` chunk. The
  waste is 730 B gz on every route that never renders it. Splitting it out would fragment the
  framework chunks and add requests, which costs more than it saves.
- The `next/image` runtime is charged to `/` alone. Adding `next/image` to a second route moves
  4.8 KB gz onto it, so that decision is worth making deliberately.

### Framework floor: 173.7 KB gzip, not a budget item

Every route ships this before a line of our code runs. It is React 19.2 plus the Next 16 App Router
client runtime, `next/link`, and the web-vitals reporter. Measured 2026-09-18 on Next 16.3.3 by
parsing `<script src>` out of the prerendered HTML in `.next/server/app/` and gzipping the
referenced files in `.next/static/` at level 6:

| Route                             | Total client JS, gzip |
| --------------------------------- | --------------------- |
| framework floor, all routes       | 173.7 KB              |
| `/methodology` (zero client code) | 174.4 KB              |
| `/` (BrandSearch + `next/image`)  | 179.2 KB              |

`/methodology` contains no client components and still ships 174.4 KB. That is the proof that the
number is a framework constant rather than anything the app is doing. It moves when we upgrade
Next or React, and at no other time.

Re-measure it on every Next or React major, and record the new figure here with its date.

### Fonts are the larger render-blocking cost

Measured 2026-09-18. Three variable families are loaded as CSS in `app/layout.tsx`, via four
imports — Newsreader is imported twice, once roman and once italic. The build emits 14 `woff2`
files totaling 341.8 KB. These are already compressed; gzip does not shrink them further.

A visitor reading English fetches the four latin subsets:

| File                       | Size    |
| -------------------------- | ------- |
| newsreader latin italic    | 63.0 KB |
| newsreader latin           | 56.7 KB |
| jetbrains-mono latin       | 39.5 KB |
| instrument-sans latin      | 29.4 KB |
| **total**                  | **188.6 KB** |

The other 153.2 KB is latin-ext, cyrillic, cyrillic-ext, greek, and vietnamese. `unicode-range`
keeps the browser from downloading them, so they cost deploy size rather than load time.

So fonts are roughly the size of the entire framework floor, and unlike the floor they block text
rendering. Two properties make that worse than the number suggests: `@fontsource` declares
`@font-face` inside the stylesheet, so the browser cannot discover a font until the CSS has
downloaded and parsed, and nothing emits `<link rel="preload">` for them. All three families are
genuinely used — `--font-sans`, `--font-serif`, and `--font-mono` in `app/styles/tokens.css` — and
the italic is used by `<em>` inside serif headings, so none of this is dead weight. It is a design
cost, correctly priced here rather than hidden.

If LCP misses its target, this is the first place to look, ahead of JavaScript. The options, in
increasing order of design impact: preload the latin subsets; move to `next/font/google` with
`subsets: ['latin']`, which self-hosts, emits only the requested subsets, and preloads
automatically; or drop the italic Newsreader import, the single largest file at 63.0 KB, and let
`<em>` synthesize or use a different treatment.

`app/layout.tsx` and `app/styles/` own these decisions; this section only records the measurement.

### Why the old budget was wrong

This section previously read `initial route JavaScript < 120 KB gzip target`. That number was set
before the app was built and was never reachable on this stack: the framework floor alone is
173.7 KB, so the budget was missed by 54 KB on a route containing no client code at all. Written
that way, the budget measured the framework and reported it as an app defect, which made it useless
as a signal — it would have failed identically on an empty App Router project.

Keeping it would have meant one of two bad outcomes: a permanently red check that everyone learns
to ignore, or pressure to leave the App Router to chase a number nobody derived from user impact.

The replacement splits the measurement in two. The framework floor is recorded as a constant with
the date and versions it was measured at, so an upgrade that moves it is visible. App-authored
client JavaScript gets the hard budget, because it is the only part a code review can act on. The
Core Web Vitals targets stay as the user-facing budget, because a visitor experiences load time,
not kilobytes.

We audited `next.config.ts` for reductions on 2026-09-18 and found none that are safe and
doc-supported on this version; the options considered and the reason each was rejected are
documented in the comment at the top of that file.

### Structural rules

- static/server components by default; client JavaScript only for actual interaction;
- the corpus stays on the server — pass data to client components as props, never import it into
  one;
- below-fold generated image lazy-loaded and responsive;
- production browser source maps stay off.

### Dynamic routes are correct here

Three routes render dynamically (`ƒ`) because they read `searchParams`:

- `/index` — the brand index, filterable;
- `/ledger` — the evaluation ledger, filterable;
- `/terminal/why` — the decision explainer, keyed by query.

Everything else prerenders at build time: 82 HTML documents and 7 Open Graph images.

This is not a regression to fix. A filter surface whose state lives in the URL is the behavior we
want: a filtered view is linkable, shareable, and citable, which matters for a benchmark whose
claims have to be checkable by someone else. Prerendering these would mean either moving filter
state into client JavaScript, which adds app-authored bytes to buy back server render time, or
enumerating filter combinations as static routes, which does not survive the corpus growing.

They still render on the server and ship no more client JavaScript than any other route. What they
cost is TTFB rather than bytes. If that becomes the binding constraint on LCP, the move to
evaluate is Partial Prerendering, which serves a prerendered shell and streams the filtered
results — not converting them to client-side filtering.

### Evaluation system

- bounded concurrency per provider and account;
- idempotency keys at evaluation and capture levels;
- backpressure rather than unbounded task spawning;
- artifact write before downstream parse acknowledgement;
- cost ceilings and kill switch per benchmark cycle;
- retry only classified transient failures; never retry into silent sampling bias.

## Security and privacy

No customer PII is needed for V1. Aggregate outcome schemas reject direct identifiers. Encrypt in transit and at rest, separate customer tenants, log access, rotate secrets, and document deletion. Customer-side validation should be the first offer because it moves the least data and lowers enterprise resistance.

