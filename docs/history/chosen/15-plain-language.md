# Plain language — the words the site uses

The interface was written in the vocabulary of the methodology, and it reads like a methods paper.
"Decision ledger", "choice share", "constraint accuracy", "effective n", "cluster bootstrap",
"stratum", "no-decision", "invalid recommendation", "provenance". A marketing lead opening this for
the first time should not have to learn six terms before the first number means anything.

**Rule: the interface uses the plain word. The methodology page is where the precise term is
introduced, once, and defined.** Rigour lives in what we measure, not in how we name it.

## The replacements

Use the right-hand column everywhere in the UI. The left-hand column may appear once, in the
methodology, with its definition beside it.

| Don't say | Say |
|---|---|
| Choice share, benchmark choice share | **Pick rate** — "how often AI picks them" |
| Consideration share | **Shortlisted** — "how often it makes the shortlist" |
| Choice conversion | **Wins when shortlisted** |
| Choice stability | **Consistency** — "gives the same answer again" |
| Constraint accuracy | **Valid picks** — "the pick actually met what was asked for" |
| No decision, abstention, hedged | **No answer** — "wouldn't pick one" |
| Invalid recommendation | **Bad pick** — "broke something the shopper asked for" |
| Provider failure | **Failed run** |
| Decision ledger | **Decisions** — "see the actual decisions" |
| Evaluation, run record | **Test** / **question** |
| Corpus | **the data** / **this run** |
| Buyer situation, intent cluster, stratum | **Shopping scenario**, or just **situation** |
| Platform, surface | **AI assistant** — or just its name |
| Model snapshot | **version we saw** |
| Effective n, effective sample size | **Sample size** |
| 95% confidence interval, cluster bootstrap | **Margin of error** |
| Not separable at 95% | **Too close to call** |
| Detection floor, smallest detectable change | **Smallest change we can spot** |
| Counterfactual, intervention, treatment arm | **Test** — "we re-ran it with X changed" |
| Preregistered | **Decided before we looked** |
| Paired design | (drop it — say what changed and what stayed the same) |
| Reason code | **Reason** |
| Constraint, hard constraint | **Requirement** |
| Substitution matrix | **Who wins instead** |
| Terminal | **Dashboard** |
| Method version | **Version** |
| Illustrative pilot data | **Example data** — "made up to show how this works" |
| Canonical record | **What we save for every test** |
| Weighted, weight-aware | (drop from the UI; keep in the methodology) |
| Over-index / under-index | **does better / worse here than usual** |

## Sentence rules

- **Say the number, then what it means.** "Brooks 30.5% — picked in about 3 of every 10 decisions."
- **Second person.** "what you asked for", not "the stated requirements".
- **Verbs over nouns.** "how often AI picks them", not "brand selection frequency".
- **No sentence longer than ~25 words** in a headline deck. Split it.
- **No stacked qualifiers.** One caveat per sentence.
- A number still travels with its margin of error and its sample size. Simplifying the words never
  means dropping the uncertainty — write "±2.7 points" instead of "95% CI [27.8, 33.2]".

## What stays technical, on purpose

The **methodology** page, the **developers** page, and the **API** field names. Those have an
audience that wants the precise term, and the API is a contract where renaming a field is a breaking
change. Everything a shopper-facing or marketing-facing reader touches uses the plain word.

## This is now enforced, because it had already drifted

`tools/semantics.mjs --only words` checks the rendered text of every route against the table above
and fails on a banned term. It exists because the rule was holding in the components and had come
apart in the prose, where nothing was looking:

- The four research pieces were written in the methodology's vocabulary throughout — **"surface"
  for an assistant twelve times**, plus "invalid recommendation", "hedging", "buyer situation",
  "cell", "consideration set", "preregistered", "operationalisation".
- `/reports/[period]` carried "the surface declined to commit", "Provider failure rate",
  "counterfactual", "intra-cluster correlation".
- All five platform temperaments — the copy on `/platforms` and every assistant page — described
  "the most constraint-respecting surface" and "the highest invalid-recommendation rate".
- The funnel's own bars said **Mentioned / Considered / Chosen** inside a figure titled
  "named, shortlisted, picked". One ladder, two vocabularies, in one figure.

Two exemptions are arguments rather than conveniences, and both are in the tool:

- **`/methodology` is exempt entirely.** It is the page that introduces the terms, and it ends by
  telling the reader to cite them.
- **`/developers` is exempt per term, not wholesale** — `effective_n`, `surface` and `platforms`
  are real field names in `lib/api.ts`, and documenting renamed fields would document an API that
  does not exist. The prose around them is still checked, and that is where three of the findings
  were.

One entry cannot be matched as a bare word. **This site measures running shoes, so a surface is
also a road, a trail, a track or a treadmill** — "a budget, width, surface or availability
requirement" is correct English, and `Surfaces road, treadmill` is a spec field. Matched bare, three
of the first five routes it flagged were the terrain sense. It matches the assistant sense only: an
article in front of it, or a verb of deciding behind it.
