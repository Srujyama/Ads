# The site is a measurement company, not a shoe index

The user: *"it has to be generalized, it can't just be focused to shoes, it has to have the whole
thing working, show the whole promise of the site. The shoe things are good, but need to be used
as more of pitch things rather than the current things, under like current projects and such. Our
website should be general — this might be a big change, but it's one that is needed."*

## The good news, and the constraint

**The architecture is already general.** `meta.category` and `meta.categorySlug` are data on the
corpus, not strings in pages. The site title is already *"CHOSEN — the benchmark for AI purchase
decisions"*, which promises nothing about footwear. `IndexFilters` already carries four planned
categories. Nothing needs re-architecting.

**What is wrong is the framing.** Every page opens as though running shoes *is* the product, when
running shoes is the first category the instrument is pointed at.

And there is a constraint that cannot be traded away. `docs/01-strategy.md:47`:

> *Do not expand categories until the running instrument demonstrates demand, repeatability, and
> useful intervention findings.*

So we cannot invent a second category's data to look broader. A greyed-out row carrying a made-up
number is exactly how a benchmark loses the standing it is being built for. **The generalisation is
in the framing and the navigation, never in fabricated data.**

## The reframe

| | today | after |
|---|---|---|
| what the site is | the running-shoes index | a way of measuring what AI assistants pick, in any category |
| what running shoes is | the whole site | **the category running now** — the proof, and the pitch |
| the other categories | a greyed-out filter row | **named, with the rule that decides when each opens** |
| what a visitor learns first | Brooks is at 30.5% | AI assistants pick one product, we count which, here it is running now |

The shoes do not shrink. They become **evidence for a general claim** rather than the claim itself.
A stranger should be able to say what CHOSEN does without mentioning a shoe.

## What this actually changes

1. **The homepage proposition.** "What is AI actually picking?" is already category-neutral — good.
   What follows it immediately drops into running-shoe data with no statement of what the thing
   *is*. One line between them does most of the work.
2. **A "what we measure" surface.** One category live, four named as planned, and the gate rule
   stated in plain words: we do not open a second category until the first one is reliable. That
   rule is a strength — it is the reason to believe the numbers — so it should be *said*, not
   hidden in a filter's tooltip.
3. **Category as a visible dimension, not an assumption.** Where a page says "the index", it means
   *the running-shoes index*. Say so, so that a second index is obviously possible.
4. **`/partners` and `/about` are pitch surfaces.** They are where "this method, pointed at your
   category" belongs — the user's "pitch things".

## What must not happen

- **No invented data for any category that has not run.** No greyed figures, no "coming soon" with
  a number, no placeholder chart. Planned categories carry a name and the rule, nothing else.
- **No weakening of what the shoes prove.** Intervals, sample size, "too close to call", the
  bad-pick rule and the refusals all stay exactly as they are.
- Nothing in `docs/18-anti-slop.md` comes back: no kickers, no section numbers, no identical
  fade-ins, no monospace as costume.
