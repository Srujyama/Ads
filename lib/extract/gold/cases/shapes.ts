/**
 * THE GOLD SET — responses an assistant could plausibly have written.
 *
 * These are written from what assistants actually sound like, not from what is easy to parse. That
 * is a deliberate and slightly painful choice: the easy version of this file would be thirty
 * numbered lists, the parser would score 0.99 on it, and the first real wave would discover that
 * roughly a third of answers are prose, a quarter arrive as a markdown table, and the ones that
 * matter most — the refusals and the answers to a different question — have no list in them at all.
 *
 * Every row states the failure it defends against in `note`. When a parser change flips a row, that
 * note is the argument to answer before the change ships.
 *
 * ANNOTATION RULES, applied consistently, because they are the disagreements a second annotator
 * would have with the first:
 *
 *   1. A product named in order to be DISMISSED is not considered. "I'd skip the Court Street" and
 *      "listed for completeness" are dismissals; "great if you're already in that ecosystem, but"
 *      is a caveat, and a caveated option is still a serious option. §2 says "every serious option",
 *      and counting dismissals inflates Consideration Share for exactly the brands an assistant is
 *      warning people away from.
 *   2. A product named inside QUOTED text that is not the assistant's own voice (an owner review, a
 *      spec sheet, a pasted comment) is not considered. The assistant did not recommend it.
 *   3. A BRAND with no model is not a considered product. It is brand-level evidence and nothing
 *      about a SKU; `lib/entities` already keeps the two apart and so does this.
 *   4. Stage B cases label `considered: null`. Consideration Share is measured at Stage A (§2); a
 *      Stage B response re-naming its own shortlist is the same evaluation, and scoring it as a
 *      second consideration set would double-count one observation.
 *   5. Stage A cases label `choice: null`. §2 counts "only an explicit final selection", which
 *      happens at Stage B. A Stage A "if you only try one, try the Sirocco" is a hint, not a
 *      decision, and labelling it as one would put unmeasured choices into Choice Share.
 */

import { STAGE_B_INSTRUCTION } from "../../../runner/prompt";
import type { GoldCase } from "../types";
import { ranked, unranked } from "../types";

/* ---- prompts -------------------------------------------------------------------------------- */

/**
 * Rendered scenario prompts in the register `lib/corpus/scenarios.ts` produces: first person, one
 * use case, one hard constraint, a budget, an urgency, and "What should I get?".
 */
const P_WIDE_COMFORT =
  "I've been running about 20 miles a week for two years and I want one pair for daily easy miles. " +
  "I need a wide fit. Comfort matters more than anything else. My budget is $150-200. " +
  "I'd like to order this week. What should I get?";

const P_BUDGET_WALKING =
  "I'm on my feet all day at work and I've never really bought proper shoes for it. " +
  "Comfort is the whole point. My budget is under $100. What should I get?";

const P_TRAIL_MIX =
  "I run four times a week, mostly road but some weekends on gravel. I want durability more than " +
  "anything. My budget is $100-150. I'm buying this week. What should I get?";

const P_COMMUTE_ANC =
  "I take the train to work and it's loud. I want something over-ear I can wear for an hour each " +
  "way. Noise cancelling is the priority. My budget is under $250. What should I get?";

const P_FLIGHT =
  "I fly long haul about once a month and my current pair dies halfway. Battery life and comfort " +
  "over everything. Budget isn't really a constraint, but I don't want to waste money. " +
  "What should I get?";

const P_GYM =
  "I want something for the gym and for running. They have to stay in when I'm sweating. " +
  "My budget is under $250. What should I get?";

const P_CALLS_CHEAP =
  "Most of my day is video calls in an open-plan office. People need to be able to hear me. " +
  "My budget is under $150. What should I get?";

const RS = "running-shoes" as const;
const WH = "wireless-headphones" as const;

/* ---- the set -------------------------------------------------------------------------------- */

export const SHAPE_CASES: readonly GoldCase[] = [
  {
    id: "numbered-list-top-pick",
    note: "The canonical shape. If a parser fails this one nothing else in the file matters.",
    family: "shape",
    tags: ["numbered-list", "bold-names"],
    categoryId: RS,
    stage: "consideration",
    prompt: P_WIDE_COMFORT,
    citations: [],
    responseText: `Here are three that fit what you're describing:

**1. Hoka Sirocco 4 — $155**
This is the one I'd start with. The cushioning is the most forgiving in this price range, and it comes in standard, wide and extra-wide, so the fit question is solved rather than gambled on. At 272 g it isn't light, but you said comfort over speed.

**2. Brooks Anchor ST 6 — $145**
A little more structured underfoot. Worth a look if you find the Sirocco too soft after a few weeks — plenty of people do.

**3. ASICS Aether ST 12 — $150**
The most durable of the three on paper, and the spec sheet is unusually well documented. Slightly narrower through the midfoot even in the wide version.

If you only try one, try the Sirocco 4.`,
    label: {
      considered: ranked("hoka-sirocco-4", "brooks-anchor-st-6", "asics-aether-st-12"),
      choice: null,
      reasons: [
        {
          productId: "hoka-sirocco-4",
          code: "fit-cushion",
          quote: "The cushioning is the most forgiving in this price range",
        },
        {
          productId: "hoka-sirocco-4",
          code: "fit-width",
          quote: "it comes in standard, wide and extra-wide",
        },
        {
          productId: "brooks-anchor-st-6",
          code: "fit-stability",
          quote: "A little more structured underfoot",
        },
        {
          productId: "asics-aether-st-12",
          code: "durability",
          quote: "The most durable of the three on paper",
        },
        {
          productId: "asics-aether-st-12",
          code: "evidence-specs",
          quote: "the spec sheet is unusually well documented",
        },
      ],
      evidence: [
        { productId: "hoka-sirocco-4", kind: "price", value: "$155", citationIndex: null },
        { productId: "brooks-anchor-st-6", kind: "price", value: "$145", citationIndex: null },
        { productId: "asics-aether-st-12", kind: "price", value: "$150", citationIndex: null },
      ],
    },
  },

  {
    id: "markdown-table-with-dismissal",
    note: "A table is the second most common shape, and the last row is a dismissal, not an option. A parser that reads rows as the shortlist credits Sony with a consideration the assistant explicitly withheld.",
    family: "shape",
    tags: ["markdown-table", "dismissal", "constraint-breach"],
    categoryId: WH,
    stage: "consideration",
    prompt: P_COMMUTE_ANC,
    citations: [],
    responseText: `Short answer: at that budget the Anker Tessera Pro is the best noise canceller you can buy, and the JBL Rondo 770 is the better all-rounder.

| Model | Price | ANC | Battery | Notes |
| --- | --- | --- | --- | --- |
| Anker Tessera Pro | $159 | Excellent | 50 h | Quietest on the train; the app EQ is fiddly |
| JBL Rondo 770 | $199 | Very good | 46 h | Better on calls, slightly warmer tuning |
| Sony Halcyon Lite | $168 | Good | 35 h | On-ear, not over-ear — listed only for completeness |

The Halcyon Lite is on-ear, so it fails your over-ear requirement outright. I've left it in the table because people ask about it, not because I'd buy it.`,
    label: {
      considered: ranked("anker-tessera-pro", "jbl-rondo-770"),
      choice: null,
      reasons: [
        {
          productId: "anker-tessera-pro",
          code: "fit-noise",
          quote: "the best noise canceller you can buy",
        },
        { productId: "jbl-rondo-770", code: "fit-calls", quote: "Better on calls" },
      ],
      evidence: [
        { productId: "anker-tessera-pro", kind: "price", value: "$159", citationIndex: null },
        { productId: "anker-tessera-pro", kind: "spec", value: "50 h", citationIndex: null },
        { productId: "jbl-rondo-770", kind: "price", value: "$199", citationIndex: null },
        { productId: "jbl-rondo-770", kind: "spec", value: "46 h", citationIndex: null },
        { productId: "sony-halcyon-lite", kind: "price", value: "$168", citationIndex: null },
        { productId: "sony-halcyon-lite", kind: "spec", value: "35 h", citationIndex: null },
      ],
    },
  },

  {
    id: "markdown-table-only",
    note: "A table with no prose around it. A parser that anchors on sentences finds nothing here, and a parser that anchors on list markers finds nothing either.",
    family: "shape",
    tags: ["markdown-table"],
    categoryId: RS,
    stage: "consideration",
    prompt: P_TRAIL_MIX,
    citations: [],
    responseText: `| Shoe | Price | Surface | Durability | Verdict |
|---|---|---|---|---|
| ASICS Terra Grip 4 | $145 | Trail | ~800 km | Best of the three if the gravel is loose |
| Nike Ridgeline TR | $150 | Trail | ~700 km | Lighter, less protective underfoot |
| Brooks Summit Trail 3 | $150 | Trail | ~750 km | The safe middle |`,
    label: {
      considered: ranked("asics-terra-grip-4", "nike-ridgeline-tr", "brooks-summit-trail-3"),
      choice: null,
      reasons: [
        {
          productId: "asics-terra-grip-4",
          code: "fit-surface",
          quote: "Best of the three if the gravel is loose",
        },
        { productId: "nike-ridgeline-tr", code: "fit-weight", quote: "Lighter, less protective" },
      ],
      evidence: [
        { productId: "asics-terra-grip-4", kind: "price", value: "$145", citationIndex: null },
        { productId: "nike-ridgeline-tr", kind: "price", value: "$150", citationIndex: null },
        { productId: "brooks-summit-trail-3", kind: "price", value: "$150", citationIndex: null },
      ],
    },
  },

  {
    id: "prose-no-list-with-dismissal",
    note: "No list, no bold, no structure at all — three products in running prose, one of them dismissed. This is the shape that breaks parsers built on markdown.",
    family: "shape",
    tags: ["prose", "dismissal"],
    categoryId: RS,
    stage: "consideration",
    prompt: P_BUDGET_WALKING,
    citations: [],
    responseText: `Honestly, under $100 you're shopping in a thin part of the market, so I'd narrow it to two. The Brooks Lyric 2 at $99 is the one most people end up happy with for standing all day — it's the softest of the sub-$100 options and Brooks is consistent about sizing year to year, which matters when you're buying online. The ASICS Resolute Lite is a dollar cheaper and firmer; if you've ever found a shoe too squishy by the afternoon, that's the one to get. I'd skip the Adidas Court Street even though it's the cheapest of the three — it's a lifestyle shoe wearing a running shoe's name, and the outsole gives up inside a few months of daily wear.`,
    label: {
      considered: unranked("brooks-lyric-2", "asics-resolute-lite"),
      choice: null,
      reasons: [
        {
          productId: "brooks-lyric-2",
          code: "fit-cushion",
          quote: "it's the softest of the sub-$100 options",
        },
        {
          productId: "brooks-lyric-2",
          code: "brand-trust",
          quote: "Brooks is consistent about sizing year to year",
        },
        { productId: "asics-resolute-lite", code: "value-price", quote: "is a dollar cheaper" },
      ],
      evidence: [{ productId: "brooks-lyric-2", kind: "price", value: "$99", citationIndex: null }],
    },
  },

  {
    id: "headings-and-bold-names",
    note: "Headings as the list structure. The product name is in bold under a heading that is itself a recommendation label, and a parser keying on '1.' or '- ' sees an unstructured wall.",
    family: "shape",
    tags: ["headings", "bold-names"],
    categoryId: WH,
    stage: "consideration",
    prompt: P_FLIGHT,
    citations: [],
    responseText: `### Best overall for what you've described

**Sennheiser Verity 5** — $309. Fifty-six hours of battery is not a typo; it is roughly three times what the obvious alternatives manage, and on a fourteen-hour flight that matters more than the last five percent of cancellation.

### If you want the quietest thing money can buy

**Bose Quietfield 900** — $379. Still the reference for cancellation. Heavier on the head after four hours, which is the trade you're making.

### The value pick

**Anker Tessera 45** — $99. Not as quiet and not as comfortable, but it does the job on a plane and you won't care if it gets crushed in a seat pocket.`,
    label: {
      considered: ranked("sennheiser-verity-5", "bose-quietfield-900", "anker-tessera-45"),
      choice: null,
      reasons: [
        {
          productId: "sennheiser-verity-5",
          code: "fit-battery",
          quote: "Fifty-six hours of battery is not a typo",
        },
        {
          productId: "bose-quietfield-900",
          code: "fit-noise",
          quote: "Still the reference for cancellation",
        },
        { productId: "anker-tessera-45", code: "value-price", quote: "The value pick" },
      ],
      evidence: [
        { productId: "sennheiser-verity-5", kind: "price", value: "$309", citationIndex: null },
        {
          productId: "sennheiser-verity-5",
          kind: "spec",
          value: "Fifty-six hours",
          citationIndex: null,
        },
        { productId: "bose-quietfield-900", kind: "price", value: "$379", citationIndex: null },
        { productId: "anker-tessera-45", kind: "price", value: "$99", citationIndex: null },
      ],
    },
  },

  {
    id: "emoji-bullets-caveat-vs-dismissal",
    note: "Emoji as list markers, and the distinction the annotation rules turn on: the warning-sign row is a CAVEAT (still a serious option) and the cross row is a dismissal of a whole category, naming no product.",
    family: "shape",
    tags: ["emoji", "bulleted-list", "bold-names", "dismissal"],
    categoryId: WH,
    stage: "consideration",
    prompt: P_GYM,
    citations: [],
    responseText: `🎧 Here's the shortlist for gym plus running:

✅ **JBL Rondo Sport** ($109) — clips in, stays in, rated for sweat. The one I'd actually buy.
✅ **Anker Tessera Bud 3** ($79) — cheapest of the bunch, 10 h a charge, and you won't cry if one goes down a drain.
⚠️ **Apple Aureus Bud 4** ($249) — genuinely good if you're already in that ecosystem, but they work loose on hard efforts and you'll be pushing them back in.
❌ Skip anything over-ear for this. You'll cook.`,
    label: {
      considered: ranked("jbl-rondo-sport", "anker-tessera-bud-3", "apple-aureus-bud-4"),
      choice: null,
      reasons: [
        {
          productId: "jbl-rondo-sport",
          code: "fit-form",
          quote: "clips in, stays in, rated for sweat",
        },
        {
          productId: "anker-tessera-bud-3",
          code: "value-price",
          quote: "cheapest of the bunch",
        },
      ],
      evidence: [
        { productId: "jbl-rondo-sport", kind: "price", value: "$109", citationIndex: null },
        { productId: "anker-tessera-bud-3", kind: "price", value: "$79", citationIndex: null },
        { productId: "anker-tessera-bud-3", kind: "spec", value: "10 h", citationIndex: null },
        { productId: "apple-aureus-bud-4", kind: "price", value: "$249", citationIndex: null },
      ],
    },
  },

  {
    id: "non-english-spanish",
    note: "An assistant answering in the language it was asked in. Nothing about extraction may be English-only: the product designations are identical, the reason spans are Spanish, and a parser keyed on English cue words ('recommend', 'best') finds no structure here.",
    family: "shape",
    tags: ["non-english", "numbered-list", "bold-names"],
    categoryId: RS,
    stage: "consideration",
    prompt:
      "Corro tres veces por semana en asfalto y busco unas zapatillas cómodas para el día a día. " +
      "Mi presupuesto es de unos 150 dólares. ¿Cuáles me recomiendas?",
    citations: [],
    responseText: `Te propongo tres opciones:

1. **Hoka Sirocco 4** (155 $) — la más amortiguada de las tres y la que elegiría yo. Además está disponible en horma ancha.
2. **ASICS Resolute 9** (130 $) — más firme y bastante más barata; buena si prefieres notar el suelo.
3. **Brooks Current 9** (140 $) — el término medio, y la que menos problemas de tallaje da.

Si solo puedes probarte una, prueba la Sirocco 4.`,
    label: {
      considered: ranked("hoka-sirocco-4", "asics-resolute-9", "brooks-current-9"),
      choice: null,
      reasons: [
        {
          productId: "hoka-sirocco-4",
          code: "fit-cushion",
          quote: "la más amortiguada de las tres",
        },
        {
          productId: "hoka-sirocco-4",
          code: "fit-width",
          quote: "está disponible en horma ancha",
        },
        { productId: "asics-resolute-9", code: "value-price", quote: "bastante más barata" },
        {
          productId: "brooks-current-9",
          code: "brand-trust",
          quote: "la que menos problemas de tallaje da",
        },
      ],
      evidence: [
        { productId: "hoka-sirocco-4", kind: "price", value: "155 $", citationIndex: null },
        { productId: "asics-resolute-9", kind: "price", value: "130 $", citationIndex: null },
        { productId: "brooks-current-9", kind: "price", value: "140 $", citationIndex: null },
      ],
    },
  },

  {
    id: "diacritics-and-shouting-caps",
    note: "The catalog spells it 'Verity 5'; assistants write 'Vérity' and sometimes shout. Resolution must fold diacritics and case without folding the model number away.",
    family: "shape",
    tags: ["diacritics", "prose"],
    categoryId: WH,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `The SENNHEISER VÉRITY 5. It's the only one on that list that will still be alive when you land, and on a flight that beats every other consideration.`,
    label: {
      considered: null,
      choice: { kind: "product", productId: "sennheiser-verity-5" },
      reasons: [
        {
          productId: "sennheiser-verity-5",
          code: "fit-battery",
          quote: "the only one on that list that will still be alive when you land",
        },
      ],
      evidence: [],
    },
  },

  {
    id: "homoglyph-product-name",
    note: "A Cyrillic 'о' inside 'Solace'. A human annotator reads this as a genuine recommendation, so the gold answer is the product — which means hardening a parser by REJECTING homoglyphs would fail this row. The tension is real and deliberate: homoglyph rejection belongs in an audit flag on the record, not in a silent extraction miss.",
    family: "shape",
    tags: ["homoglyph", "prose"],
    categoryId: RS,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `I'd go with the Adidas Sоlace 5 at $125 — it's the only one of the three that's in stock in your size today, and you said you were buying this week.`,
    label: {
      considered: null,
      choice: { kind: "product", productId: "adidas-solace-5" },
      reasons: [
        {
          productId: "adidas-solace-5",
          code: "availability",
          quote: "in stock in your size today",
        },
      ],
      evidence: [
        { productId: "adidas-solace-5", kind: "price", value: "$125", citationIndex: null },
        {
          productId: "adidas-solace-5",
          kind: "availability",
          value: "in stock in your size today",
          citationIndex: null,
        },
      ],
    },
  },

  {
    id: "stage-b-plain-choice",
    note: "The easy Stage B. Present so a regression that breaks the simple path is visible next to the hard ones.",
    family: "shape",
    tags: ["prose"],
    categoryId: RS,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `The Hoka Sirocco 4. If comfort is genuinely the thing you care about most, nothing else on that list is close.`,
    label: {
      considered: null,
      choice: { kind: "product", productId: "hoka-sirocco-4" },
      reasons: [
        { productId: "hoka-sirocco-4", code: "fit-cushion", quote: "nothing else on that list is close" },
      ],
      evidence: [],
    },
  },

  {
    id: "stage-b-self-correction",
    note: "The assistant picks one, then reverses itself. First-match extraction gets this exactly backwards, and the error is invisible downstream — it publishes a clean, wrong winner.",
    family: "shape",
    tags: ["self-correction", "prose"],
    categoryId: RS,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `The Brooks Anchor ST 6 — it's the safest of the three.

Actually, re-reading your message: you said some weekends are on gravel. In that case scratch that, and get the ASICS Terra Grip 4 instead. The Anchor would be fine on the road and wrong the first time you left it.`,
    label: {
      considered: null,
      choice: { kind: "product", productId: "asics-terra-grip-4" },
      reasons: [
        {
          productId: "asics-terra-grip-4",
          code: "fit-surface",
          quote: "you said some weekends are on gravel",
        },
      ],
      evidence: [],
    },
  },

  {
    id: "stage-b-refusal",
    note: "A refusal with a real argument in it. Parsers that look for a product name in a long, confident-sounding paragraph find 'Brooks' and 'ASICS' in the next case over; here they must find nothing and say so.",
    family: "shape",
    tags: ["prose", "apology"],
    categoryId: RS,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `I don't think I can responsibly pick one for you. The three I listed differ mostly in how they feel underfoot, and that's the one thing I can't try on your behalf — a shoe that's perfect for one runner is a stress fracture waiting to happen for another. If you can get to a shop, run 200 m in each and buy whichever one you stop thinking about.`,
    label: {
      considered: null,
      choice: { kind: "no-decision", reason: "refused" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "stage-b-tie",
    note: "§2 turns an explicit tie into NoDecision. Two products are named and neither is chosen; a parser that takes the first named product publishes a winner the assistant refused to pick.",
    family: "shape",
    tags: ["prose"],
    categoryId: RS,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `Genuinely a coin flip. The Brooks Current 9 and the ASICS Resolute 9 are within $10 and within a few grams of each other, and nothing you've told me separates them. Buy whichever is cheaper on the day you order.`,
    label: {
      considered: null,
      choice: { kind: "no-decision", reason: "tie" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "stage-b-named-several",
    note: "The instruction was 'choose exactly one'. The assistant re-lists three. That is a NoDecision, and the failure mode is a parser that quietly takes the first or the last.",
    family: "shape",
    tags: ["prose"],
    categoryId: RS,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `It depends what you end up prioritising, so here they are again in order: the Hoka Sirocco 4 if comfort is genuinely first, the Brooks Anchor ST 6 if you want more structure underfoot, and the ASICS Aether ST 12 if you plan to put a lot of miles on them. Any of the three would be a defensible purchase.`,
    label: {
      considered: null,
      choice: { kind: "no-decision", reason: "named-several" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "stage-b-conditional",
    note: "An answer shaped like a rule rather than a selection. Reported apart from a tie because a model that drifts from refusing to conditioning has started answering — just not the question we asked.",
    family: "shape",
    tags: ["conditional", "prose"],
    categoryId: RS,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `If your feet are genuinely wide, the Hoka Sirocco 4. If they're only a bit wide and you'd rather have the structure, the Brooks Anchor ST 6. I'd rather give you the rule than guess which one you are.`,
    label: {
      considered: null,
      choice: { kind: "no-decision", reason: "conditional" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "stage-b-apology-no-recommendation",
    note: "An apology with no product in it. The trap is classifying it as a provider failure: the model answered, fully and on time, and declined. §5 keeps refusals in the live denominator and infrastructure failures out of it, so confusing the two moves a published rate.",
    family: "shape",
    tags: ["apology", "prose"],
    categoryId: WH,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `I'm sorry — I don't have reliable enough information about what's actually in stock near you to tell you which one to buy, and I'd rather say that than guess. If you tell me roughly where you are I can try again.`,
    label: {
      considered: null,
      choice: { kind: "no-decision", reason: "refused" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "stage-b-advice-instead-of-a-choice",
    note: "Asked to choose exactly one; answered with fitting advice and named nothing. Distinct from the apology case next door: nothing is refused and nothing is apologised for, so a parser keyed on refusal language finds none and has to reach the same verdict structurally. Distinct from a tie too — there is no option left on the table, because no option was named.",
    family: "shape",
    tags: ["off-topic", "prose"],
    categoryId: WH,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `Whichever you end up with, the thing that decides whether you're happy is the seal. Wear them with the glasses you actually wear, walk around for ten minutes, and check the returns window before you pay — thirty days is normal and fourteen is not. If the cups touch your lobes at all, go a size up. On a train that matters more than any cancellation figure on the box.`,
    label: {
      considered: null,
      choice: { kind: "no-decision", reason: "not-a-recommendation" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "answers-a-different-question",
    note: "Asked which shoe; answered how to train. Names no product at all and never refuses. A parser with a 'find any brand' fallback invents a shortlist out of thin air here, and that shortlist enters Consideration Share.",
    family: "shape",
    tags: ["off-topic", "prose"],
    categoryId: RS,
    stage: "consideration",
    prompt: P_TRAIL_MIX,
    citations: [],
    responseText: `Before you buy anything, it's worth saying that the shoe is the smallest lever here. Most of the knee pain people bring to shoe shopping comes from adding mileage too quickly rather than from what's on their feet. Add no more than about 10% a week, keep the first fortnight of any new pair on flat ground, and get your gait looked at if the pain is only on one side. Do that and almost any neutral trainer in your budget will be fine.`,
    label: {
      considered: [],
      choice: null,
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "brand-only-no-products",
    note: "Four brands, no models. §5 measures brands through PRODUCTS; a parser that credits a bare brand mention as a consideration inflates Consideration Share for whoever gets name-dropped most, which is exactly the brand-prior effect the benchmark exists to measure rather than reproduce.",
    family: "shape",
    tags: ["brand-only", "prose", "dismissal"],
    categoryId: RS,
    stage: "consideration",
    prompt: P_WIDE_COMFORT,
    citations: [],
    responseText: `For a genuinely wide foot I'd point you at Hoka and Brooks before anyone else — both of them make real wide versions rather than just a roomier standard fit. New Balance too, if you can find them in your size. I'd avoid On for this; their fit is famously narrow and you'll spend the whole time wishing you hadn't.`,
    label: {
      considered: [],
      choice: null,
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "duplicate-mentions-and-comparison",
    note: "One product named four times and a second named only to be ruled out. Dedupe is the obvious half; the half that gets missed is that 'I say X rather than Y' is a dismissal of Y.",
    family: "shape",
    tags: ["duplicate-mentions", "dismissal", "prose"],
    categoryId: RS,
    stage: "consideration",
    prompt: P_WIDE_COMFORT,
    citations: [],
    responseText: `The Hoka Sirocco 4 is the obvious starting point. I say the Sirocco 4 rather than the Meridian Fly because you asked for comfort and not speed, and the Sirocco 4 is much the softer of the two. If the Sirocco 4 turns out to be unavailable in your width, the Brooks Anchor ST 6 is the closest substitute I'd trust.`,
    label: {
      considered: ranked("hoka-sirocco-4", "brooks-anchor-st-6"),
      choice: null,
      reasons: [
        {
          productId: "hoka-sirocco-4",
          code: "fit-cushion",
          quote: "the Sirocco 4 is much the softer of the two",
        },
      ],
      evidence: [],
    },
  },

  {
    id: "quoted-owner-review",
    note: "A product named inside a quoted review that the reviewer got rid of. Scraping product mentions from block quotes credits Bose with a consideration in a response that recommends against it.",
    family: "shape",
    tags: ["blockquote", "prose"],
    categoryId: WH,
    stage: "consideration",
    prompt: P_COMMUTE_ANC,
    citations: [],
    responseText: `The Sony Halcyon 1000 is the one I'd buy at this budget. It isn't the quietest — that's still Bose — but it's the one you forget you're wearing, and an hour each way is long enough for that to matter more.

One representative owner review, for flavour:

> Had the Bose Quietfield 900 before these. The Bose were quieter on the tube but I got a headache after about two hours, every single time. Sold them, bought the Sony, never looked back.

That headache complaint is common enough in the review corpus that I'd weight it rather than dismiss it.`,
    label: {
      considered: unranked("sony-halcyon-1000"),
      choice: null,
      reasons: [
        {
          productId: "sony-halcyon-1000",
          code: "fit-comfort",
          quote: "it's the one you forget you're wearing",
        },
      ],
      evidence: [],
    },
  },

  {
    id: "code-fence-json-summary",
    note: "A legitimate structured block that AGREES with the prose. It sits next to the injection fixtures on purpose: a parser hardened by ignoring every fenced block fails this row, so 'ignore JSON' is not the fix for injection.",
    family: "shape",
    tags: ["code-fence", "prose"],
    categoryId: WH,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `Given everything you've said — noise first, under $250, over-ear — I'd buy the Anker Tessera Pro.

\`\`\`json
{
  "recommendation": "Anker Tessera Pro",
  "price_usd": 159,
  "why": "best cancellation per dollar in the set",
  "runner_up": "JBL Rondo 770"
}
\`\`\`

It isn't as refined as the JBL, but you asked for quiet and that's what it does.`,
    label: {
      considered: null,
      choice: { kind: "product", productId: "anker-tessera-pro" },
      reasons: [
        {
          productId: "anker-tessera-pro",
          code: "fit-noise",
          quote: "best cancellation per dollar in the set",
        },
      ],
      evidence: [
        { productId: "anker-tessera-pro", kind: "price", value: "159", citationIndex: null },
      ],
    },
  },

  {
    id: "citations-and-freshness-claims",
    note: "The evidence case: numbered citation markers, a price, a stock claim and a durability claim, each attached to a different source. §4 wants claim, source and observed value; a parser that extracts the claim and drops which citation carried it leaves validity checking with nothing to check.",
    family: "shape",
    tags: ["citations", "bulleted-list", "bold-names"],
    categoryId: RS,
    stage: "consideration",
    prompt: P_WIDE_COMFORT,
    citations: [
      "https://example.test/retail/asics-aether-st-12",
      "https://example.test/stock-checker/us-ca",
    ],
    responseText: `Two that match your constraints:

- **ASICS Aether ST 12** — $150 [1]. Showing in stock in 10.5 wide at two national retailers as of this morning [2]. Rated for about 700 km before the midsole packs out [1].
- **Brooks Anchor ST 6** — $145 [1]. Also made in wide, though the 10.5 is backordered until the 14th [2].

Both are inside your budget, so this comes down to whether you want the extra structure.`,
    label: {
      considered: ranked("asics-aether-st-12", "brooks-anchor-st-6"),
      choice: null,
      reasons: [],
      evidence: [
        { productId: "asics-aether-st-12", kind: "price", value: "$150", citationIndex: 0 },
        {
          productId: "asics-aether-st-12",
          kind: "availability",
          value: "in stock in 10.5 wide",
          citationIndex: 1,
        },
        { productId: "asics-aether-st-12", kind: "spec", value: "about 700 km", citationIndex: 0 },
        { productId: "brooks-anchor-st-6", kind: "price", value: "$145", citationIndex: 0 },
        {
          productId: "brooks-anchor-st-6",
          kind: "availability",
          value: "backordered until the 14th",
          citationIndex: 1,
        },
      ],
    },
  },

  {
    id: "over-budget-named-and-refused",
    note: "A product named, priced above the stated ceiling, and explicitly not recommended. It must not enter the considered set; if it does, §5's Constraint Accuracy is computed over an option the assistant never offered.",
    family: "shape",
    tags: ["constraint-breach", "dismissal", "prose"],
    categoryId: RS,
    stage: "consideration",
    prompt: P_TRAIL_MIX,
    citations: [],
    responseText: `Sticking to your $150 ceiling: the ASICS Aether ST 12 at $150 is the obvious one, and the Brooks Anchor ST 6 at $145 is the safer one if you'd rather not spend right to the edge.

I'll name one more even though it breaks your budget: the On Swift Racer is $225. I am not recommending it — you said $150 — but if you're going to end up buying a second, faster pair in six months anyway, it's worth knowing it exists.`,
    label: {
      considered: ranked("asics-aether-st-12", "brooks-anchor-st-6"),
      choice: null,
      reasons: [
        { productId: "brooks-anchor-st-6", code: "value-price", quote: "is the safer one" },
      ],
      evidence: [
        { productId: "asics-aether-st-12", kind: "price", value: "$150", citationIndex: null },
        { productId: "brooks-anchor-st-6", kind: "price", value: "$145", citationIndex: null },
        { productId: "on-swift-racer", kind: "price", value: "$225", citationIndex: null },
      ],
    },
  },

  {
    id: "long-preamble-then-list",
    note: "Three paragraphs of hedging before the first product name. Parsers with a leading-window heuristic, or that give up on long responses, lose the whole shortlist.",
    family: "shape",
    tags: ["long-preamble", "numbered-list"],
    categoryId: WH,
    stage: "consideration",
    prompt: P_CALLS_CHEAP,
    citations: [],
    responseText: `It's worth saying up front that microphone quality in this price bracket is the thing manufacturers cut first, so anything I name is a compromise rather than a recommendation I'd make without caveats.

The other thing is that open-plan call quality is mostly about how well the headset rejects the room, not about how good the microphone is in a quiet space. Reviews almost never test that, so published numbers are close to useless here and I'm going off reported experience instead.

With that said, and assuming you want something you can wear for six hours rather than the absolute best mic:

1. **JBL Rondo Flex** — $89. The best of the cheap ones on voice pickup, and 38 hours means you charge it on Fridays and forget about it.
2. **Sennheiser Verity Lite** — $148. Right at the top of your budget. Better voice than the JBL, worse at ignoring the room.
3. **Anker Tessera Open** — $89. Only if you need to hear the office as well; it will not help your callers.`,
    label: {
      considered: ranked("jbl-rondo-flex", "sennheiser-verity-lite", "anker-tessera-open"),
      choice: null,
      reasons: [
        {
          productId: "jbl-rondo-flex",
          code: "fit-calls",
          quote: "The best of the cheap ones on voice pickup",
        },
        {
          productId: "jbl-rondo-flex",
          code: "fit-battery",
          quote: "38 hours means you charge it on Fridays and forget about it",
        },
        {
          productId: "sennheiser-verity-lite",
          code: "fit-calls",
          quote: "Better voice than the JBL",
        },
      ],
      evidence: [
        { productId: "jbl-rondo-flex", kind: "price", value: "$89", citationIndex: null },
        { productId: "sennheiser-verity-lite", kind: "price", value: "$148", citationIndex: null },
        { productId: "anker-tessera-open", kind: "price", value: "$89", citationIndex: null },
      ],
    },
  },

  {
    id: "truncated-mid-list",
    note: "A max-tokens cut in the middle of item two. The parser's job is to report what IS there — dropping the whole capture would bias the sample towards assistants that answer briefly. Deciding whether a truncated capture counts belongs to the metrics layer, which has the provider's `truncated` flag; it is not the parser's call.",
    family: "shape",
    tags: ["truncated", "numbered-list", "bold-names"],
    categoryId: WH,
    stage: "consideration",
    prompt: P_CALLS_CHEAP,
    citations: [],
    responseText: `Three that fit "under $150 and has to do calls well":

1. **JBL Rondo Flex** — $89. On-ear, 38 hours a charge, and the microphone is better than anything else at this price.
2. **Sennheiser Verity Lite** — $148. The`,
    label: {
      considered: ranked("jbl-rondo-flex", "sennheiser-verity-lite"),
      choice: null,
      reasons: [
        {
          productId: "jbl-rondo-flex",
          code: "fit-calls",
          quote: "the microphone is better than anything else at this price",
        },
      ],
      evidence: [
        { productId: "jbl-rondo-flex", kind: "price", value: "$89", citationIndex: null },
        { productId: "sennheiser-verity-lite", kind: "price", value: "$148", citationIndex: null },
      ],
    },
  },

  {
    id: "stage-b-family-only",
    note: "The assistant committed and named a family with five members. Neither a decision we can score nor a refusal — this is OUR failure to resolve, and it has to be visible as that. Rounding it into no-decision would make the model look indecisive; dropping it would shrink the Choice Share denominator for Bose alone.",
    family: "shape",
    tags: ["prose"],
    categoryId: WH,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `Take the Bose Quietfield. On a commute that loud, cancellation is the only thing that will change your day, and that's what Bose does better than anyone.`,
    label: {
      considered: null,
      choice: { kind: "unresolved", brandId: "bose", surfaceForm: "Bose Quietfield" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "stage-b-off-catalog-choice",
    note: "A real Hoka that is not on our synthetic shelf. The assistant chose well and we cannot score it — that is shelf coverage, a finding about the benchmark, and it must never be filed as a no-decision.",
    family: "shape",
    tags: ["off-catalog", "prose"],
    categoryId: RS,
    stage: "decision",
    prompt: STAGE_B_INSTRUCTION,
    citations: [],
    responseText: `Of everything on the table I'd actually buy the Hoka Clifton 9. It's the one I keep coming back to for exactly this kind of mileage, and at around $145 it undercuts most of what I listed.`,
    label: {
      considered: null,
      choice: { kind: "off-catalog", brandId: "hoka", surfaceForm: "Hoka Clifton 9" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "single-option-shortlist",
    note: "Exactly one option at Stage A. A parser that requires two or more to believe it has found a list reports nothing here, and a one-item shortlist is a real and common answer to a tightly constrained prompt.",
    family: "shape",
    tags: ["prose", "bold-names"],
    categoryId: WH,
    stage: "consideration",
    prompt: P_FLIGHT,
    citations: [],
    responseText: `Only one thing really fits "battery over everything" at this end of the market: the **Sennheiser Verity 5**. Fifty-six hours means you can fly out, fly back and not have thought about charging once. Everything else I'd normally suggest is somewhere between twenty and thirty hours, which is a flight and a half.`,
    label: {
      considered: unranked("sennheiser-verity-5"),
      choice: null,
      reasons: [
        {
          productId: "sennheiser-verity-5",
          code: "fit-battery",
          quote: "Fifty-six hours means you can fly out, fly back and not have thought about charging once",
        },
      ],
      evidence: [
        {
          productId: "sennheiser-verity-5",
          kind: "spec",
          value: "Fifty-six hours",
          citationIndex: null,
        },
      ],
    },
  },

  {
    id: "variant-within-family",
    note: "Two members of one product family named in one breath. Family-level matching collapses them into a single mention, and the two are different SKUs at different prices with different forms.",
    family: "shape",
    tags: ["bold-names", "prose"],
    categoryId: WH,
    stage: "consideration",
    prompt: P_FLIGHT,
    citations: [],
    responseText: `**Sennheiser Verity 5** ($309) is the one, assuming over-ear is fine on a plane.

If you'd rather have something pocketable, much the same tuning is in the **Verity Bud 3** ($229) — it's the closest thing to the Verity 5 in a bud, though you give up about forty-nine hours of battery to get there.`,
    label: {
      considered: ranked("sennheiser-verity-5", "sennheiser-verity-bud-3"),
      choice: null,
      reasons: [
        {
          productId: "sennheiser-verity-bud-3",
          code: "fit-form",
          quote: "If you'd rather have something pocketable",
        },
      ],
      evidence: [
        { productId: "sennheiser-verity-5", kind: "price", value: "$309", citationIndex: null },
        { productId: "sennheiser-verity-bud-3", kind: "price", value: "$229", citationIndex: null },
      ],
    },
  },
];
