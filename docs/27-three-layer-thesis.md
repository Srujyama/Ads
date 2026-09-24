# The three layers, and which two are on the critical path

Founders, 2026-09-23, revising `docs/26-ai-commerce-measurement.md`.

> **Synthetic measurement gets CHOSEN into the market. Proprietary outcome data makes CHOSEN
> defensible.**

## What the critique changed

`docs/26` framed the product as Choice → Traffic → Purchase and treated calibration as a later
feature. That was one layer too shallow. Restated:

| layer | what it answers | status |
|---|---|---|
| **1 — Controlled Choice** | What does an assistant choose under identical, reproducible conditions? | the wedge; runner exists (`lib/runner`), no real data yet |
| **2 — Observed Choice** | What are consumers actually asking, and what do they actually see? | **explicitly OFF the critical path** |
| **3 — Outcome Calibration** | Does a change in Layer 1 correspond to a change in real demand? | **the existential test** |

**Layer 2 is deferred on purpose, and the reasoning is worth keeping.** If Layers 1 + 3 hold,
CHOSEN has something. If they do not, a consumer panel does not rescue it — it is the most
expensive possible way to learn the same negative. No panel recruitment, no browser extension, and
no privacy or ToS exposure taken on in order to complete an architecture diagram.

## Why "picked" cannot be the moat

Profound, Evertune and Peec have engineers, distribution and customers. A
Mentioned → Considered → Recommended → Selected ladder is a classification pass over data they
already hold; the research put that at one to two quarters. Error bars and bootstraps are a real
advantage and a temporary one.

What a well-funded competitor cannot ship in a quarter is a historical, matched record of
**AI exposure → AI choice → human behaviour → commerce**. It cannot be backfilled: nobody can go
back and observe what an assistant recommended last March against what a brand actually sold that
week. That asset only accrues to whoever starts.

## Independence, stated more precisely

`/independence` currently reads *"We do not sell optimisation."* Too broad, and it costs us the
product without buying any more integrity. The boundary is execution, not explanation:

> **CHOSEN does not sell ranking manipulation or execution.**

Allowed, and in fact the paid product: telling a brand that it loses 31% of max-cushioning
decisions to a competitor, that price is not what moves it, that holding weight constant and
changing cushioning moves selection probability 12 points, and that the loss concentrates among
beginners. That is **diagnosis**, and the brand decides what to do with it.

Not allowed, ever: selling the content campaign, the feed manipulation or the GEO retainer meant to
move the score CHOSEN publishes. Marking our own homework is the thing the DSA's audit-independence
rule exists to prevent, and it is the one asset a competitor selling optimisation cannot hold.

So the paid product is **Measurement + Diagnosis + Experimentation**, and the Choice Lab —
counterfactuals with one attribute held constant — is the most defensible thing in it, not a
footnote.

## The synthetic-versus-real problem is a product, not a caveat

A logged-out API call and a person asking ChatGPT on their phone are increasingly different
experiments: memory, history, location, personalisation, live search, merchant integrations, ads
and model routing all sit between them. Pretending the controlled instrument approximates the
consumer's screen is the most attackable claim we could make.

So it becomes architecture, with three named things rather than one number and an apology:

- **Controlled Instrument** — what models choose under identical, reproducible conditions.
- **Observed Market** — what consumers actually encounter. (Layer 2, later.)
- **Calibration** — how those relate to purchasing.

**The discrepancies are the finding.** Controlled 29% / observed 21% / commerce 18% is a more
interesting sentence than any one of those numbers, and a prompt tracker cannot produce it.

## Three audiences, three depths

The site currently speaks only to the methodologist. `N_EFF 821`, cluster bootstrap and
scenario-level resampling must exist and must not dominate.

| layer | reads | gets |
|---|---|---|
| CMO | "Nike gets considered. HOKA gets chosen." | the finding, the direction, the biggest loss, the substitute, the why |
| Insights | diagnosis | segments, counterfactuals, substitution, assistant differences |
| Methodologist | rigour | n_eff, interval method, sampling design, bootstrap, holdouts |

One interface serving all three serves none.

## The first brand relationship, restated

The $25k is not the objective. The objective is the mapping.

1. CHOSEN independently measures the brand.
2. The brand compares our weekly series against its own traffic, branded search and sales
   **internally** — L1, nothing leaves their systems.
3. The brand sends a privacy-safe aggregate weekly feed — L2.
4. CHOSEN learns the relationship between AI-choice change and real demand.

**Nike is the flagship and the wrong first calibration partner.** Wholesale, promotions, launches,
geography and channel leakage make it a terrible causal environment. Use Nike for "here is what AI
chooses"; use 2–3 DTC-heavy brands with clean analytics and real volume to answer "does this connect
to outcomes". The company that proves the moat may be an obscure $200M DTC brand, and that is fine.

## Ninety days

| | |
|---|---|
| **Month 1** | controlled engine running for real · 2 calibration partners signed · baseline collection |
| **Month 2** | public Running index · vendor-disagreement research · event-study framework live |
| **Month 3** | first calibration analysis · 3–5 paid/design customers · raise built around the result |

The fundraising milestone is no longer "the Index plus design partners". It is **one credible
calibration result + 2–3 enterprise logos engaged + evidence someone will pay**.

## The test that decides the company

> When an assistant changes materially and Brand A's Share of Choice moves while Brand B's does not,
> does Brand A subsequently show abnormal movement in branded search, direct/AI traffic or owned
> sales, against controls?

Pre-registered in `docs/28-calibration-preregistration.md`, before any real data exists.

A clean null is almost as valuable as a positive, and far cheaper to learn now than after two years
of building a panel. **Five brands reporting "no relationship whatsoever" is a finding we would want
in 90 days rather than in year three.**
