# CHOSEN

CHOSEN is the independent benchmark for AI purchase decisions: what AI systems explicitly **choose**,
why the decision changes, and whether those choices map to observed commerce.

Visibility products measure whether a brand appeared. CHOSEN measures the decision at the end of the
answer — and reports the gap between the two.

## The one rule

**Every number on every page derives from a single deterministic evaluation corpus.**

There are no per-page fixtures. One seeded corpus of ~9,600 evaluation records is generated at build time,
scored by the metric definitions in [`docs/02-evaluation-standard.md`](docs/02-evaluation-standard.md),
and every page reads a projection of it. Brand shares sum to 1, platform splits roll up, the
substitution matrix reconciles with each brand's losses, and each sparkline terminates at the number
printed beside it. `npm run verify:corpus` proves it.

That is also the honest version: the instrument is real even while the inputs are synthetic.

> **All published figures are illustrative.** They are generated pilot data built to demonstrate the
> instrument and report no observed brand performance. Product designations are synthetic specimens
> that do not correspond to commercial products. Publishing fabricated benchmark results as fact
> would destroy the institution before it exists.

## Layout

```
app/            Next.js 16 routes; the whole design system is app/globals.css (+ print.css)
components/     charts (server-rendered SVG), chrome, dashboard, editorial, hero, index-view,
                instrument, layout, ledger, motion, research, ui (Radix wrappers)
lib/
  corpus/       the deterministic generator: catalogue, scenarios, platforms, decision model
                (footwear + headphones categories, registered in registry.ts)
  metrics/      projections: shares, cluster bootstrap, history, substitution, experiments
  calibration/  change-point and event-study maths for the calibration study (docs/28)
  commerce/     the traffic and purchase stages, generated the same way as the corpus
  runner/       live capture: the brand-neutral prompt and the Perplexity runner
  providers/ extract/ entities/ validity/ schema/ store/ canary/
                the live-capture pipeline (assistant adapters → choice/evidence extraction →
                brand resolution → constraint checks → canonical record → append-only store)
  *.ts          API envelope, publication, reports, research articles, formatting, OG images
engine/         Rust scoring core for immutable evaluation records (Cargo workspace member)
scripts/        corpus export + reconciliation invariants, run-wave.mts (capture a live wave)
tools/          Playwright audits of the running site: audit, contrast, depth, ux, semantics,
                type-rungs (shared route list in tools/_routes.mjs)
docs/           research notebook, product spec, architecture, risk gates, design notes;
                DESIGN-SYSTEM.md is the binding design contract (tools/contrast.mjs reads its §2.2)
docs/history/   finished passes kept for reference (the 2026-09-20 owner review POLISH.md; docs 11, 14, 16, 17, 19, 23, 24)
```

### Public surface — the institution

`/` · `/index` (served from `app/index-view`) · `/brands/[slug]` · `/compare` + `/compare/[pair]` ·
`/intents` + `/intents/[slug]` · `/platforms` + `/platforms/[slug]` · `/decisions` + `/decisions/[id]` ·
`/movers` · `/reports` + `/reports/[period]` · `/research` + `/research/[slug]` · `/methodology` ·
`/independence` · `/badges` · `/developers` · `/partners` · `/about`

JSON API: `/api/v1/index`, `/api/v1/brands/[slug]`, `/api/v1/intents`, `/api/v1/platforms`,
`/api/v1/openapi.json`; embeddable badges at `/badge/[slug]`.

The signature surface is the **decision ledger** (`/decisions`): the full record behind any figure —
the buyer situation, the hard-constraint checklist, the ranked shortlist, the explicit choice, the
evidence table and the run provenance. It deliberately includes hedges and invalid recommendations,
because a ledger of clean wins is marketing rather than an audit trail.

### Private surface — the dashboard

`/dashboard` is a labelled product demonstration of CHOSEN Intelligence, scoped to a brand with a
real problem to diagnose (`competitors`, `intents`, `decisions`, `why`, `models`, `lab`,
`calibration`, `alerts`). Its IA follows the only sequence the product serves:

> Are we being chosen? → Where do we win and lose? → Why? → What changed? → What should we test?

The **Choice Lab** (`/dashboard/lab`) runs genuine counterfactuals. Each intervention re-runs the
identical decision function over the identical scenarios with one preregistered factor changed —
brand prior flattened, prices normalised, documentation equalised, availability equalised — and
reports the effect with a paired cluster bootstrap interval. That is the capability a visibility
tool structurally cannot have. The calibration panel ships empty until a partner connects.

## Run locally

```bash
npm install
npm run dev            # http://localhost:3000
```

The agent skills in `.claude/skills/` are tracked symlinks into `.agents/skills/`, which is
gitignored and installed per machine. On a fresh clone they point at nothing until you restore the
17 skills pinned in `skills-lock.json` with `npx skills experimental_install`. The site builds and
runs without them.

## Verify

```bash
npm run verify         # typecheck, lint, unit tests, engine tests, corpus invariants,
                       # Rust cross-check, production build — in that order
npm run typecheck      # tsc --noEmit
npm run lint           # eslint .
npm test               # vitest run
npm run verify:corpus  # reconciliation invariants on their own
npm run test:engine    # cargo test for engine/ (needs the Rust toolchain in rust-toolchain.toml)
cargo clippy --all-targets --all-features -- -D warnings   # Rust lint; not part of npm run verify
```

The Rust engine has its own notes in [`engine/README.md`](engine/README.md): its commands, the rule
for keeping the Rust and TypeScript metrics in step, the toolchain pin, and why to run `cargo clean`
after moving the checkout.

`verify:corpus` checks that choice shares sum to one, that the funnel is monotonic per brand, that no
invalid recommendation is ever scored as a win, that provider failures appear in no denominator, that
platform splits roll up, that substitution rows reconcile, that every history series anchors to its
current value, and that every published figure has a real effective sample size and a computed
interval containing its estimate.

The browser audits run against a live server (`npm run dev` first; `AUDIT_BASE` overrides
`http://localhost:3000`). None of what they catch is visible to `tsc`, `eslint` or `next build`:

```bash
node tools/audit.mjs [--mobile | --width N] [--budget]   # every route; --budget = client-JS ceiling
node tools/contrast.mjs                                  # WCAG contrast on the composited ground
node tools/depth.mjs                                     # objects painted flat on their ground
node tools/ux.mjs && node tools/semantics.mjs && node tools/type-rungs.mjs
```

`contrast`, `depth`, `semantics` and `type-rungs` each take `--self-test`, which proves the tool
catches a planted defect. `audit.mjs --shot` writes screenshots to `audit/` (gitignored).

## Live capture

```bash
npx tsx scripts/run-wave.mts --dry-run                    # plan + rendered prompts, no calls, no key
PERPLEXITY_API_KEY=… npx tsx scripts/run-wave.mts --limit 5
```

Writes append-only JSONL under `data/raw/`; re-running the same run id resumes. The store format is
documented in [`lib/store/README.md`](lib/store/README.md).

## Start here

1. [Decision log](docs/00-decision-log.md) — where product and design decisions are recorded
2. [Strategic thesis](docs/01-strategy.md), [AI commerce measurement](docs/26-ai-commerce-measurement.md),
   [the three layers](docs/27-three-layer-thesis.md)
3. [Evaluation standard](docs/02-evaluation-standard.md) and
   [calibration pre-registration](docs/28-calibration-preregistration.md)
4. [Product specification](docs/03-product-spec.md), [page specifications](docs/13-page-specs.md),
   [one page, one question](docs/20-one-page-one-question.md)
5. [System architecture](docs/04-architecture.md), [data model](docs/12-data-model.md)
6. [Failure-mode gates](docs/05-failure-gates.md), [execution roadmap](docs/06-roadmap.md),
   [build plan](docs/10-build-plan.md)
7. [Research notebook](docs/07-research-notes.md)
8. Design: [`docs/DESIGN-SYSTEM.md`](docs/DESIGN-SYSTEM.md) (binding; the owner review in
   [`docs/history/POLISH.md`](docs/history/POLISH.md) still overrides its §8 and §14),
   [plain language](docs/15-plain-language.md), [hard avoids](docs/18-anti-slop.md),
   [the Linear look](docs/22-the-linear-look.md), [what is still wrong](docs/25-depth-pass.md).
   Earlier passes, kept in [`docs/history/`](docs/history/): docs 11, 14, 16, 17, 19, 23, 24.
