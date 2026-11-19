# CHOSEN is an AI commerce measurement company

Owner, 2026-09-20, with the full startup design: *"generalize this, because right now it is too
specific on just shoes."*

`docs/history/23-general-not-shoes.md` answered an earlier version of this and its rule still holds:
**the generalisation is in the framing and the navigation, never in fabricated data.** We do not
invent a second category's numbers to look broader. What follows adds the thing 23 did not have.

## The correction

The site today measures ONE THIRD of the product and presents that third as the whole thing.

```
        AI CHOICE            →        TRAFFIC          →       PURCHASE
   what assistants pick          AI-referred sessions      AI-attributed orders
   ─────────────────────         ────────────────────      ────────────────────
   CHOSEN measures this          partner supplies          partner supplies
   independently, today          this                      this
   ✓ 9,630 evaluations           ○ 0 sources connected     ○ 0 sources connected
```

**The product is the arrow, not the first box.** A shoe index is what you build if the first box
is the product. An AI commerce measurement company is what you build if the arrow is.

## Who says what, and why the independent layer is the business

| who | what they can tell a brand |
|---|---|
| Profound and ~20 AI-visibility vendors | "here is your AI visibility" — one third, and IAB notes they disagree with each other |
| Shopify Agentic Storefronts | "here are your AI-originated orders" — one third, and only for its own merchants |
| OpenAI / Google / Microsoft | "here is what happened on our platform" — one platform, self-reported |
| **CHOSEN** | **"across every AI platform: how much consumer choice you win, how much traffic it creates, how much commerce it creates, and how those three relate"** |

Nobody else is positioned to say the fourth thing, because it requires being independent of both
the platforms and the merchant.

## The measurement that is the moat

The question the product exists to answer:

> **When CHOSEN sees a brand gain Share of Choice on ChatGPT, does that brand subsequently gain
> actual ChatGPT-originated sales?**

Answering it once is a study. Answering it across brands and categories for years is a proprietary
calibration model — *the historical mapping between AI decisions and economic outcomes*. The eval
runner is copyable in a week; the mapping is not.

## A precision rule the site must state, not blur

Two different resolutions, and conflating them would be the kind of error that costs a benchmark
its standing:

- **Observed commerce data is PLATFORM-level.** A merchant's order record says `ChatGPT`. It does
  not say `GPT-5.6` vs `GPT-5.5`.
- **CHOSEN's controlled evaluations are MODEL-VERSION-level**, because we control the call.

So: choice is reported per model version; traffic and purchase are reported per platform. They are
joined at the platform, and the site says so wherever both appear.

## The partnership ladder (already built at `/partners` — keep it, surface it)

| | what the brand sends | who approves |
|---|---|---|
| **L1** | nothing — the brand runs the comparison internally against our published series | nobody |
| **L2** | one aggregated CSV a week: source, sessions, orders, revenue. No PII, no customer records | analytics + privacy |
| **L3** | read-only view of an approved aggregate table | legal + security + procurement |

L1 is the default because it has no vendor data flow to review. This ladder is the answer to the
hardest objection in the business ("we're not sending a startup our sales data") and it should be
legible from the homepage, not buried.

## What the category actually is

Running shoes is **the category running now** — the proof and the pitch, not the product. The
gate rule stays (`docs/01-strategy.md:47`, `docs/05-failure-gates.md`): no second category until
the first demonstrates demand, repeatability and useful findings. Named-and-planned carries a name
and its opening rule, and **never a number**.

Categories in the design: footwear, beauty, electronics, hotels, and anything else a person asks an
assistant to choose for them. The instrument does not care which.

## What this changes on the site

1. **The homepage must state what CHOSEN is before it shows a shoe.** Today it opens "Which one
   does AI pick?" and drops straight into running-shoe standings. A stranger cannot tell this is a
   measurement company rather than a footwear site.
2. **Choice → Traffic → Purchase becomes the spine**, with traffic and purchase drawn in their
   honest unmeasured state (`0 sources connected`) rather than omitted. The gap IS the pitch.
3. **The competitive frame gets stated once**, plainly.
4. **The platform-vs-model-version rule gets stated** wherever both resolutions appear.
5. **The partnership ladder gets surfaced** from the homepage.
6. **Residual shoe-specificity comes out of the copy**; the live category is a variable the page
   reads, never a noun the page hardcodes.

---

## AMENDMENT — this is a co-founder demo, and the example data ships

Owner, same day: *"no, use the example data now, since we don't have a backend yet, I need
something I can show my co-founders."*

This **overrides** the "never in fabricated data" rule above **for the demo build**, and it does
not contradict the project's integrity discipline, because:

**Every number on this site is already synthetic.** `lib/corpus/generate.ts` builds all 9,630
evaluations from `CORPUS_SEED = 0x43484f53` with a deterministic PRNG. `PUBLICATION_GATES_PASSED`
is hard-coded `false`, every badge is stamped `EXAMPLE DATA — NOT FOR PUBLICATION`, `DISCLAIMER` is
a required field in every API envelope, and the footer carries the disclosure site-wide. Modelled
commerce data is the same kind of object as the choice data already shipping.

**So the rule is not repealed — it is restated:**

> Fabricated data is fine. Fabricated data **presented as real** is not.
> Every modelled figure keeps the EXAMPLE DATA stamp that the choice figures already carry.

### What that changes

| | empty-state build (superseded) | demo build (do this) |
|---|---|---|
| Traffic stage | `0 SOURCES CONNECTED`, hatched | **modelled sessions by AI channel** |
| Purchase stage | `0 SOURCES CONNECTED`, hatched | **modelled orders + revenue by AI channel** |
| Calibration | empty, awaiting a partner | **a real correlation computed from the modelled series** |
| Second category | named only, no numbers | **a second category with a full corpus** |
| `EXAMPLE DATA` stamp | — | **stays everywhere, non-negotiable** |

### How the commerce data must be built

1. **Deterministic and seeded**, exactly like the choice corpus: a derived seed, mulberry32, no
   `Math.random`, no clock. The demo must be byte-identical on every machine and every reload —
   a figure that flickers between refreshes in front of a co-founder is worse than no figure.
2. **Modelled FROM the choice corpus, not independent of it.** Traffic share should track choice
   share with realistic dispersion, conversion should differ by platform, and revenue should be
   orders x a per-product AOV. The point of the product is that these three things relate, so the
   demo data must actually relate — a reviewer who checks will find the correlation is real
   arithmetic on the series, not a hardcoded `+0.72`.
3. **The attribution gap is modelled too.** The strategy doc's own example: AI recommends, the
   consumer does not click, buys later or offline, and the merchant logs it as direct. So
   AI-attributed orders must be a *subset* of AI-influenced demand, and the site should show that
   gap rather than implying referral data is complete. That gap is the argument for the panel.
4. **Platform-level, per the precision rule.** Commerce figures are per platform (ChatGPT, Gemini,
   Copilot, Perplexity), never per model version.

### The second category

Add ONE more category with a full corpus so the site demonstrably is not a footwear site. It must
be clearly not-footwear — the roster in the strategy doc names beauty, electronics and hotels.
Requirements:

- The existing running-shoes corpus must stay **byte-identical**. `CORPUS_SEED` and
  `METHOD_VERSION` do not change; `npm run verify:corpus` (13 invariants) and `npm run test:engine`
  (the Rust engine re-scoring the export) must still pass unchanged.
- The second category gets its **own derived seed** and its own facet vocabulary. Footwear's
  `Surface` / `Width` / `UseCase` must not be inherited by a category that has no use for them.
- `getCorpus()` becomes category-addressed. Every existing call site keeps working.
- A category switcher in the UI, so the demo can move between them live.
