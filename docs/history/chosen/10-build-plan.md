# Build plan — the CHOSEN surface

This is the engineering plan for the product surface. It assumes [01-strategy](01-strategy.md),
[02-evaluation-standard](02-evaluation-standard.md), and [03-product-spec](03-product-spec.md) are
settled and does not relitigate them.

## The standard we are building to

Profound is the finish benchmark. Its homepage works because of restrained navigation, large
editorial sections, embedded product proof rather than feature bullets, real customer evidence,
and enormous surface area — a platform nav of seven products, a resources nav of fourteen, research
carousels with bylines and dates, and an enterprise section with a real command-center screenshot.
A three-page site with one table cannot sit next to that.

**We match its density and finish. We do not copy its identity.** Profound is a dark modern SaaS
marketing platform. CHOSEN is an institution: warm paper, near-black data panels, acid-chartreuse
measurement marks, editorial serif for figures. The public surface should read like S&P or Nielsen
publishing a benchmark. The private surface should read like a terminal.

## The one rule that makes this credible

**Every number on every page derives from a single deterministic evaluation corpus.**

Not per-page literals. One seeded corpus of evaluation records, scored by the same metric
definitions as [02-evaluation-standard](02-evaluation-standard.md), with every page reading a
projection of it. When a brand page says 26.4%, the ledger must contain the decisions that add to
26.4%, the platform pages must sum to it, the head-to-head matrix must reconcile with it, and the
time series must terminate at it.

This is the difference between a demo that survives a CMO clicking through it and one that does
not. It is also the honest version: the instrument is real even while the inputs are synthetic.

See [12-data-model](12-data-model.md) for the corpus specification.

**The labeling rule is absolute.** Every surface carries a visible `ILLUSTRATIVE` provenance mark.
Synthetic pilot data that escapes into a public claim destroys the institution before it exists
(see [05-failure-gates](05-failure-gates.md), cross-cutting kill rules). The UI must make this
impossible to miss and impossible to screenshot away — the mark lives in the signal bar, in every
figure caption, and in the OG images.

## Site map

### Public — the institution (distribution)

| Route | Purpose | Why it exists |
|---|---|---|
| `/` | Institutional entry, live index, movers, method proof | First impression; must beat Profound's homepage on density |
| `/index` | Full ranking with platform/segment/window filters | The Bloomberg surface; the thing people bookmark |
| `/brands/[slug]` | Public brand record | The page a CMO is sent; the claim funnel |
| `/compare/[pair]` | Head-to-head substitution | Highest-FOMO page and strongest SEO shape |
| `/intents/[slug]` | Intent cluster record | Proves we measure situations, not prompts |
| `/platforms/[slug]` | Per-platform decision profile | "How ChatGPT decides" — the press magnet |
| `/ledger` | Public decision ledger | **Signature trust surface.** Nobody else shows the raw decision |
| `/ledger/[id]` | One evaluation record, fully inspectable | The artifact that wins the methodology review |
| `/movers` | Weekly significant changes | Recurring-visit engine; drives alerts |
| `/methodology` | The standard, versioned | Credibility; already exists, needs deepening |
| `/research` + `/research/[slug]` | Editorial reports with bylines | Profound's research hub is a real moat component |

### Private — the terminal (revenue demo)

`/terminal` is a dark, dense product shell demonstrating CHOSEN Intelligence. It is a **labeled
product demonstration**, not a claim of a shipped SaaS.

Sub-surfaces: Overview · Why we lose · Intents · Competitors · Models · Choice Lab ·
Calibration · Alerts.

The IA follows the sequence the strategy demands, and nothing else:

> Are we being chosen? → Where are we winning/losing? → Why? → What changed? → What should we test?

### System

`sitemap.ts`, `robots.ts`, dynamic `opengraph-image`, `not-found`, `error`, `loading`.

## Navigation

Restrained, like Profound's, and never more than five primary items:

- **Index** (mega-menu: categories, brands, platforms, movers)
- **Ledger**
- **Method**
- **Research**
- **Terminal** (product demo) + `Join the founding study` CTA

## Waves

Foundation is built by hand and frozen before anything fans out, because parallel agents writing
against an unfrozen design system produce inconsistent UI. That is the single biggest quality risk
in this build.

| Wave | Contents | Gate |
|---|---|---|
| 0 | Data corpus, scoring projections, design tokens, primitives, chart kit | `npm run typecheck` + corpus invariant tests pass |
| 1 | Home, Index, Brand record | build passes, numbers reconcile |
| 2 | Compare, Intents, Platforms | build passes |
| 3 | Ledger, Movers, Method, Research | build passes |
| 4 | Terminal shell + all terminal surfaces | build passes |
| 5 | Metadata, OG images, sitemap, a11y, perf, polish pass | full verify |

## Verification — what "done" means

Nothing is done because an agent says so.

```bash
npm run typecheck      # zero errors
npm run lint           # zero errors
npm run build          # succeeds, all routes prerendered
cargo test             # engine invariants hold
node --experimental-strip-types scripts/verify-corpus.ts   # cross-page reconciliation
```

Plus the judgment checks a command cannot make:

- every page read at 1440px, 768px and 390px;
- every figure has a caption, a sample size, and an uncertainty statement;
- no route ships the corpus to the client (check bundle sizes in build output);
- provenance mark present on every page.

## Performance budget

Inherited from [04-architecture](04-architecture.md) and non-negotiable:
LCP p75 < 2.5s mobile · INP p75 < 200ms · CLS p75 < 0.1 · initial route JS < 120KB gzip.

Practically: server components by default, `'use client'` only for genuine interaction
(search, filters, command palette, tab state). Charts are **server-rendered SVG** — no charting
library ships to the browser. The corpus is a server-only module and must never be imported across
the client boundary.
