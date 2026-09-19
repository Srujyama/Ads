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
