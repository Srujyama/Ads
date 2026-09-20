# Thinkpad — Build the CHOSEN product surface: public benchmark institution + private terminal, at Profound-grade finish
<!-- pad:v1 -->

<!-- Edit this file by hand freely. `pad` reads and writes it; it never reformats
     prose sections. Task lines must keep the `- [ ] T1 · title` shape. -->

## Goal

Turn the three-page CHOSEN scaffold into a complete product surface that can sit beside
tryprofound.com without looking like a student project: a public measurement institution
(`/`, `/index`, `/brands/[slug]`, `/compare/[pair]`, `/intents/[slug]`, `/platforms/[slug]`,
`/ledger` + `/ledger/[id]`, `/movers`, `/methodology`, `/research` + `/research/[slug]`) and a dark
private terminal demonstrating CHOSEN Intelligence (`/terminal/*`: overview, why, intents,
competitors, models, lab, calibration, alerts). Every figure on every page must derive from ONE
deterministic synthetic evaluation corpus, so the numbers reconcile across pages — brand shares sum
to 1, platform splits roll up, the ledger contains the decisions behind the headline, and each
sparkline terminates at the number printed beside it. Done means: `npm run typecheck`, `npm run
lint`, `npm run build` and `cargo test` all pass, `scripts/verify-corpus.ts` proves the
reconciliation invariants, every page carries a visible ILLUSTRATIVE provenance stamp, and the UI
holds up when read at 1440 / 768 / 390 px.

## Constraints

- Public surface = warm paper + near-black panels + acid chartreuse marks. Terminal = near-black.
  One token system, inverted ground. Never a dark purple-gradient AI-SaaS look. See docs/11.
- Acid chartreuse marks the MEASURED QUANTITY only — never buttons, links, or generic accents.
- No charting library. Charts are server-rendered SVG components with zero client JS.
- The corpus is server-only and must never cross the client boundary. `'use client'` only for
  search, filters, mega-menu, command palette, tab state.
- Every published figure shows n, an interval, and the method version. A typed (rather than
  computed) confidence interval is a bug.
- Every page carries the ILLUSTRATIVE provenance stamp. Synthetic data must never read as a claim.
- Next.js 16: `params`/`searchParams` are Promises. Read node_modules/next/dist/docs/ before
  writing route code. Turbopack is the default.
- Accessibility is not a later pass: contrast, focus rings, non-colour-only meaning, SVG
  title/desc, and prefers-reduced-motion all hold from the first commit.
- **Max concurrency: 9** — Second wave deliverables own disjoint files; the only shared resource was the build, and agents are barred from running it

## Decisions
- 2026-09-18 · One deterministic seeded corpus in lib/corpus; every page reads a projection of it — because Hand-written per-page fixtures diverge, and the ledger/compare/platform pages are exactly where a CMO would notice the numbers don't reconcile
- 2026-09-18 · Charts are server-rendered SVG in components/charts, no dependency — because Keeps initial route JS under the 120KB budget, makes charts work in static HTML and OG images, and avoids a library's visual identity overriding ours
- 2026-09-18 · Keep the existing paper/ink/acid identity rather than imitating Profound's dark SaaS look — because Copying the closest competitor's identity makes CHOSEN read as a competitor rather than a referee; the docs already committed to an institutional identity
- 2026-09-18 · Add JetBrains Mono for provenance, IDs, prompts and terminal surfaces — because The mono carries most of the instrument signal that separates a benchmark from a dashboard
- 2026-09-18 · Agents may not edit app/styles/*, app/globals.css, lib/**, or components/** shared primitives — because Parallel writers on a design system produce drift; the whole point of freezing the foundation first was so pages can be built concurrently without it
- 2026-09-18 · app/page.tsx and app/brands/[slug]/page.tsx are the reference implementations — because Agents need a concrete example of the intended density and caption contract, not just a prose spec
- 2026-09-18 · Visual QA via qlmanage (WebKit) on the prerendered HTML, not a browser — because The Chrome extension never connected. Copying .next/server/app/<route>.html with /_next rewritten to ./_next beside a copy of .next/static renders a real screenshot with qlmanage -t -s 1400, which caught three defects static analysis could not: a stuttering ticker label, a clipped marquee edge, and an orphaned block in the terminal scorecard.
- 2026-09-18 · Rate metrics are weight-aware in both implementations — because The Rust core counted evaluations while the TypeScript projections weighted them, so the same named metric published 16.25% and 16.52% for one corpus. Weighted is canonical; pinned in docs/02 and in a Rust fixture built so the two readings disagree.

## Open questions

- [ ] Does the Chrome extension get connected so the build can be visually verified in-browser?
      Until then, verification is build output + HTML inspection + careful CSS, not screenshots.

## Tasks

- [x] T1 · Corpus types + deterministic generator
      files: lib/corpus/types.ts, lib/corpus/rng.ts, lib/corpus/catalog.ts, lib/corpus/scenarios.ts, lib/corpus/platforms.ts, lib/corpus/generate.ts
      accept: npx tsc --noEmit
- [x] T2 · Metric projections computed from the corpus
      files: lib/metrics/index.ts, lib/metrics/shares.ts, lib/metrics/bootstrap.ts, lib/metrics/history.ts, lib/metrics/substitution.ts
      accept: npx tsc --noEmit
      deps: T1
- [x] T3 · Corpus reconciliation invariant script
      files: scripts/verify-corpus.ts, package.json
      accept: npm run verify:corpus
      deps: T2
- [x] T4 · Design tokens, base layer and utility primitives
      files: app/globals.css, app/styles/tokens.css, app/styles/base.css
      accept: npx tsc --noEmit
- [x] T5 · Server-rendered SVG chart kit
      files: components/charts/ShareBar.tsx, components/charts/Sparkline.tsx, components/charts/IntervalSeries.tsx, components/charts/FunnelRail.tsx, components/charts/PlatformSplit.tsx, components/charts/SubstitutionMatrix.tsx, components/charts/IntentGrid.tsx, components/charts/ReasonProfile.tsx, components/charts/StabilityDist.tsx, components/charts/index.ts
      accept: npx tsc --noEmit
      deps: T2, T4
- [x] T6 · Site chrome and data primitives
      files: components/chrome/SignalBar.tsx, components/chrome/SiteHeader.tsx, components/chrome/SiteFooter.tsx, components/chrome/Breadcrumb.tsx, components/chrome/ProvenanceStamp.tsx, components/chrome/CommandPalette.tsx, components/data/DataTable.tsx, components/data/MetricCell.tsx, components/data/DeltaFlag.tsx, components/data/PlatformChip.tsx, components/data/ReasonCode.tsx, components/editorial/SectionHead.tsx, components/index.ts
      accept: npx tsc --noEmit
      deps: T2, T4
- [x] T7 · Home page rebuilt against the corpus
      files: app/page.tsx
      accept: npm run build
      deps: T5, T6
- [x] T8 · The CHOSEN Index with URL-driven filters
      files: app/index/page.tsx, components/index-view/IndexFilters.tsx, components/index-view/IndexTable.tsx
      accept: npx tsc --noEmit
      deps: T5, T6
- [x] T9 · Public brand record, deepened
      files: app/brands/[slug]/page.tsx
      accept: npm run build
      deps: T5, T6
- [x] T10 · Head-to-head compare pages
      files: app/compare/[pair]/page.tsx
      accept: npm run build
      deps: T5, T6
- [x] T11 · Intent cluster records
      files: app/intents/[slug]/page.tsx, app/intents/page.tsx
      accept: npx tsc --noEmit
      deps: T5, T6
- [x] T12 · Platform decision profiles
      files: app/platforms/[slug]/page.tsx, app/platforms/page.tsx
      accept: npx tsc --noEmit
      deps: T5, T6
- [x] T13 · Public decision ledger, stream and record
      files: app/ledger/page.tsx, app/ledger/[id]/page.tsx, components/ledger/RecordView.tsx
      accept: npx tsc --noEmit
      deps: T5, T6
- [x] T14 · Movers page with significance restraint
      files: app/movers/page.tsx
      accept: npx tsc --noEmit
      deps: T5, T6
- [x] T15 · Methodology page deepened, with limitations
      files: app/methodology/page.tsx
      accept: npx tsc --noEmit
      deps: T5, T6
- [x] T16 · Research hub and articles
      files: app/research/page.tsx, app/research/[slug]/page.tsx, lib/research.ts
      accept: npx tsc --noEmit
      deps: T5, T6
- [x] T17 · Terminal shell, rail and overview
      files: app/terminal/layout.tsx, app/terminal/page.tsx, components/terminal/TerminalShell.tsx, components/terminal/RailNav.tsx, components/terminal/PanelHead.tsx, app/styles/terminal.css
      accept: npx tsc --noEmit
      deps: T5, T6
- [x] T18 · Terminal: why-we-lose, intents, competitors
      files: app/terminal/why/page.tsx, app/terminal/intents/page.tsx, app/terminal/competitors/page.tsx
      accept: npx tsc --noEmit
      deps: T17
- [x] T19 · Terminal: models, choice lab, calibration, alerts
      files: app/terminal/models/page.tsx, app/terminal/lab/page.tsx, app/terminal/calibration/page.tsx, app/terminal/alerts/page.tsx
      accept: npx tsc --noEmit
      deps: T17
- [x] T20 · Metadata, dynamic OG images, sitemap, robots, error states
      files: app/layout.tsx, app/sitemap.ts, app/robots.ts, app/opengraph-image.tsx, app/brands/[slug]/opengraph-image.tsx, app/not-found.tsx, app/error.tsx, lib/seo.ts
      accept: npx tsc --noEmit
      deps: T7, T9
- [x] T21 · Full verification and responsive polish pass
      files: app/globals.css
      accept: npx tsc --noEmit
      deps: T8, T10, T11, T12, T13, T14, T15, T16, T18, T19, T20
- [x] T22 · Dynamic OG images for compare, intents, platforms, research
      files: app/compare/[pair]/opengraph-image.tsx, app/intents/[slug]/opengraph-image.tsx, app/platforms/[slug]/opengraph-image.tsx, app/research/[slug]/opengraph-image.tsx, lib/og.tsx
      accept: npx tsc --noEmit
- [x] T23 · Vitest suite for the corpus and metric definitions
      files: vitest.config.ts, package.json, lib/corpus/corpus.test.ts, lib/metrics/metrics.test.ts, lib/metrics/experiments.test.ts
      accept: npm run test
- [x] T24 · Rust scoring CLI and corpus export bridge
      files: engine/src/main.rs, engine/Cargo.toml, Cargo.toml, scripts/export-corpus.ts
      accept: cargo test && cargo clippy --all-targets --all-features -- -D warnings
- [x] T25 · Institution page: governance, independence, trust rules
      files: app/about/page.tsx
      accept: test -f app/about/page.tsx
- [x] T26 · Partners page: the founding measurement study and the data ladder
      files: app/partners/page.tsx
      accept: test -f app/partners/page.tsx
- [x] T27 · Publishable weekly benchmark report
      files: app/reports/page.tsx, app/reports/[period]/page.tsx, lib/reports.ts
      accept: test -f lib/reports.ts
- [x] T28 · Terminal record explorer scoped to the account
      files: app/terminal/ledger/page.tsx
      accept: test -f app/terminal/ledger/page.tsx
- [x] T29 · Read-only QA sweep: design system, accessibility, responsive
      files: docs/14-qa-findings.md
      accept: test -f docs/14-qa-findings.md
- [x] T30 · Performance pass and budget reconciliation
      files: next.config.ts, docs/04-architecture.md
      accept: npx tsc --noEmit
- [x] T31 · Wire new routes into header and footer navigation
      files: components/chrome/SiteHeader.tsx, components/chrome/SiteFooter.tsx, app/sitemap.ts
      accept: npx tsc --noEmit
- [x] T32 · Apply QA findings and final verification
      files: app/styles/data.css
      accept: npx tsc --noEmit
## Log

- 2026-09-18 · thinkpad created
- 2026-09-18 · max concurrency set to 3 — Agents share globals.css and lib/ types; more than 3 concurrent writers on one design system produces drift
- 2026-09-18 · done T1 · Corpus types + deterministic generator
- 2026-09-18 · done T2 · Metric projections computed from the corpus
- 2026-09-18 · done T3 · Corpus reconciliation invariant script
- 2026-09-18 · done T4 · Design tokens, base layer and utility primitives
- 2026-09-18 · done T5 · Server-rendered SVG chart kit
- 2026-09-18 · done T6 · Site chrome and data primitives
- 2026-09-18 · done T7 · Home page rebuilt against the corpus
- 2026-09-18 · done T9 · Public brand record, deepened
- 2026-09-18 · max concurrency set to 5 — Design system and data layer are frozen; each remaining task owns its own new route directory and touches no shared file
- 2026-09-18 · set T8 · files=app/index/page.tsx, components/index-view/IndexFilters.tsx, components/index-view/IndexTable.tsx
- 2026-09-18 · set T17 · accept
- 2026-09-18 · set T18 · accept
- 2026-09-18 · set T19 · accept
- 2026-09-18 · done T17 · Terminal shell, rail and overview
- 2026-09-18 · done T18 · Terminal: why-we-lose, intents, competitors
- 2026-09-18 · done T19 · Terminal: models, choice lab, calibration, alerts
- 2026-09-18 · Agents told NOT to run npm run build: concurrent next build races on the shared .next dir. Orchestrator owns the authoritative build.
- 2026-09-18 · set T14 · accept
- 2026-09-18 · done T14 · Movers page with significance restraint
- 2026-09-18 · set T15 · accept
- 2026-09-18 · done T15 · Methodology page deepened, with limitations
- 2026-09-18 · set T16 · accept
- 2026-09-18 · done T16 · Research hub and articles
- 2026-09-18 · set T20 · accept
- 2026-09-18 · done T20 · Metadata, dynamic OG images, sitemap, robots, error states
- 2026-09-18 · set T8 · accept
- 2026-09-18 · done T8 · The CHOSEN Index with URL-driven filters
- 2026-09-18 · set T11 · accept
- 2026-09-18 · done T11 · Intent cluster records
- 2026-09-18 · set T12 · accept
- 2026-09-18 · done T12 · Platform decision profiles
- 2026-09-18 · set T13 · accept
- 2026-09-18 · done T13 · Public decision ledger, stream and record
- 2026-09-18 · Foundation (corpus, metrics, tokens, chart kit, chrome) built by the orchestrator; 5 page routes built by parallel agents against a frozen design system.
- 2026-09-18 · Caught during review: .band + .frame compounded padding, collapsing content to ~55rem on displays wider than the frame. Affected ~70 usages across 19 files; fixed once in base.css.
- 2026-09-18 · Agent-reported gap closed: rate metrics (no-decision, invalid) now carry real cluster-bootstrapped intervals rather than a 'no interval published' note.
- 2026-09-18 · Agent-reported gap closed: dense tables were unreachable below 62rem under overflow-x:clip; tables now scroll horizontally with a sticky first column and sticky thead disabled at that width.
- 2026-09-18 · done T10 · Head-to-head compare pages
- 2026-09-18 · max concurrency set to 9 — Second wave deliverables own disjoint files; the only shared resource was the build, and agents are barred from running it
- 2026-09-18 · Added /badge/[slug] SVG badge route + /badges policy page: gated by PUBLICATION_GATES_PASSED=false so every badge renders the PILOT DATA stamp in the artwork itself.
- 2026-09-18 · set T25 · accept
- 2026-09-18 · done T25 · Institution page: governance, independence, trust rules
- 2026-09-18 · done T24 · Rust scoring CLI and corpus export bridge
- 2026-09-18 · set T22 · accept
- 2026-09-18 · done T22 · Dynamic OG images for compare, intents, platforms, research
- 2026-09-18 · set T30 · accept
- 2026-09-18 · done T30 · Performance pass and budget reconciliation
- 2026-09-18 · set T26 · accept
- 2026-09-18 · done T26 · Partners page: the founding measurement study and the data ladder
- 2026-09-18 · set T28 · accept
- 2026-09-18 · done T28 · Terminal record explorer scoped to the account
- 2026-09-18 · set T27 · accept
- 2026-09-18 · done T27 · Publishable weekly benchmark report
- 2026-09-18 · set T29 · accept
- 2026-09-18 · done T29 · Read-only QA sweep: design system, accessibility, responsive
- 2026-09-18 · INTEGRATION CHECKLIST (after all agents land): (1) wire app/fonts.ts into layout.tsx + repoint --font-* in tokens.css; (2) QA must-fix .tsx items 4,5,6,7,8,9,10 + should-fix 11,12,13,15,16,17,18; (3) role=table + tabIndex codemod for finding 19; (4) header/footer nav for /about /partners /reports /badges /developers; (5) npm run verify; (6) re-render screenshots and read them.
- 2026-09-18 · Fixed already: fg-subtle contrast, .grid responsive collapse, search focus ring, .skip styles, interactive-flag touch targets, nav underline escaping to the masthead, weight-aware Rust rates, per-brand ownEffectiveN, shared WEIGHT_TERMS + scenario facet labels, sitemap routes.
- 2026-09-18 · done T23 · Vitest suite for the corpus and metric definitions
- 2026-09-18 · set T31 · accept
- 2026-09-18 · done T31 · Wire new routes into header and footer navigation
- 2026-09-18 · set T21 · accept
- 2026-09-18 · done T21 · Full verification and responsive polish pass
- 2026-09-18 · set T32 · accept
- 2026-09-18 · done T32 · Apply QA findings and final verification
- 2026-09-18 · COMPLETE. 32/32 tasks. npm run verify green: typecheck, lint, 104 tests, 13/13 corpus invariants, Rust-TS agreement, build (160 static pages). cargo test 19 passing, clippy and fmt clean. devibe down to 2 comment-only findings from 8. Heading order correct on every route; 47 tables carry explicit roles; fonts preloaded, 4 files not 14.
- 2026-09-18 · Still open by choice: QA findings 14 (MetricCell interval prop is free text) and 15 (three inline reimplementations of the separability test). Both real, both API changes across many call sites, both recorded in docs/14.
