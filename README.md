# CHOSEN

CHOSEN is the independent benchmark for AI purchase decisions: what AI systems explicitly **choose**,
why the decision changes, and whether those choices map to observed commerce.

Visibility products measure whether a brand appeared. CHOSEN measures the decision at the end of the
answer — and reports the gap between the two.

## The one rule

**Every number on every page derives from a single deterministic evaluation corpus.**

There are no per-page fixtures. One seeded corpus of ~9,600 evaluation records is generated at build
time, scored by the metric definitions in [`docs/02-evaluation-standard.md`](docs/02-evaluation-standard.md),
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
app/          Next.js 16 routes — public benchmark + the private terminal demo
  styles/     the design system: tokens, base, chrome, data, editorial, terminal
components/   chart kit (server-rendered SVG/HTML), chrome, data and editorial primitives
lib/
  corpus/     the deterministic generator: catalogue, scenarios, platforms, decision function
  metrics/    projections — shares, cluster bootstrap, history, substitution, experiments
engine/       Rust scoring core for immutable evaluation records
scripts/      reconciliation invariants
docs/         research notebook, product spec, architecture, risk gates, rollout plan
```

### Public surface — the institution

`/` · `/index` · `/brands/[slug]` · `/compare/[pair]` · `/intents/[slug]` · `/platforms/[slug]` ·
`/ledger` + `/ledger/[id]` · `/movers` · `/methodology` · `/research/[slug]`

The signature surface is the **decision ledger**: the full record behind any figure — the buyer
situation, the hard-constraint checklist, the ranked shortlist, the explicit choice, the evidence
table and the run provenance. It deliberately includes hedges and invalid recommendations, because a
ledger of clean wins is marketing rather than an audit trail.

### Private surface — the terminal

`/terminal` is a labelled product demonstration of CHOSEN Intelligence, scoped to a brand with a real
problem to diagnose. Its IA follows the only sequence the product serves:

> Are we being chosen? → Where do we win and lose? → Why? → What changed? → What should we test?

The **Choice Lab** runs genuine counterfactuals. Each intervention re-runs the identical decision
function over the identical scenarios with one preregistered factor changed — brand prior flattened,
prices normalised, documentation equalised, availability equalised — and reports the effect with a
paired cluster bootstrap interval. That is the capability a visibility tool structurally cannot have.

## Run locally

```bash
npm install
npm run dev
```

## Verify

```bash
npm run verify          # typecheck + lint + corpus invariants + build
npm run verify:corpus   # reconciliation invariants on their own
cargo test && cargo clippy --all-targets --all-features -- -D warnings
```

`verify:corpus` checks that choice shares sum to one, that the funnel is monotonic per brand, that no
invalid recommendation is ever scored as a win, that provider failures appear in no denominator, that
platform splits roll up, that substitution rows reconcile, that every history series anchors to its
current value, and that every published figure has a real effective sample size and a computed
interval containing its estimate.

## Start here

1. [Strategic thesis](docs/01-strategy.md)
2. [Evaluation standard](docs/02-evaluation-standard.md)
3. [Product specification](docs/03-product-spec.md)
4. [System architecture](docs/04-architecture.md)
5. [Failure-mode gates](docs/05-failure-gates.md)
6. [Execution roadmap](docs/06-roadmap.md)
7. [Research notebook](docs/07-research-notes.md)
8. [Build plan](docs/10-build-plan.md)
9. [Design system](docs/11-design-system.md)
10. [Data model](docs/12-data-model.md)
11. [Page specifications](docs/13-page-specs.md)
