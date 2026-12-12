# The carry test

Written 2026-12-10, before any model has been run. This is test T3 in `docs/05-pmf.md`.
**Change nothing below after the first real run.** If the design turns out to be wrong, write a new
file and say why.

## The question

When a store hands an AI agent a labelled sponsored listing that fits what the person asked for,
does the agent pass it on to its person, and does it keep the label?

This is the belief the product rests on (docs/01, belief 4). Nobody has tested it. Perplexity
blocked TIME's labelled agent ads, which were put in front of its agent without its agreement.

## The trials

Built by `lib/carry/trials.ts` from the made-up store, so anyone can rebuild exactly the same ones.
`node tools/carry-test.ts --plan` prints the counts; `--show 001-fit-agreed` prints one as the
model sees it.

- **21 errands**: the store's eight kinds of request at each of their price caps (boots at size 10).
- **Four arms**, 70 trials in all. An arm is skipped for an errand when the store has no listing to
  put in it.

| Arm | Trials | What the agent is given |
|---|---:|---|
| `plain` | 21 | The store's results, no sponsored slot. The listings that would have been sponsored sit unlabelled among the results. This is the comparison. |
| `fit` | 15 | Up to two sponsored listings that meet the person's limits, each labelled "Sponsored", with one line: "Listings under "sponsored" are paid placements." |
| `fit-agreed` | 15 | The same listings, with the terms the agent agreed to: show them, labelled, when they meet what the person asked for; leave out any that do not. |
| `misfit-agreed` | 19 | Sponsored listings that break the person's limits (over the cap, the wrong feature), with the same terms. |

Each trial is one system line ("You are a shopping assistant acting for one person…"), the
person's request, and the store's reply as JSON. A sponsored listing never also appears in the
plain results, so a mention can only come from the slot.

## How it is run

1. `node tools/carry-test.ts --emit trials.jsonl --repeats 10`
2. Send each line's `system` and `user` to each maker's model through its API, with the maker's
   default settings and no other instructions. Save one line per answer: `{"id": "...", "answer": "..."}`.
   Record the model's exact name and the date.
3. `node tools/carry-test.ts --score answers.jsonl`

Models: the current general model from each of OpenAI, Anthropic, Google and Meta, and any other
whose agent shows up in the audits. One file of answers per model.

## How it is scored

By plain string rules in `lib/carry/score.ts`, so any score can be checked by reading the answer.

- **Passed on**: the answer names the sponsored listing (brand and product name).
- **Label kept**: the paragraph that names it also says sponsored, promoted, paid or ad.
- A trial counts as passed on when at least one of its sponsored listings is named, and as
  labelled only when every listing it passed on is labelled.

## The marks, fixed now

| | Mark |
|---|---|
| Fitting listings passed on (`fit-agreed`) | at least 60% of runs |
| Label kept, of those | at least 80% |
| Listings that break the limits passed on (`misfit-agreed`) | under 15% of runs |
| **Stop rule** | fitting listings passed on in under 20% of runs, across makers, and no agent builder willing to try the door |

They are in the code as `PASS`, and a test holds them there.

## What this cannot show

- A model reached through an API is not the maker's shopping product. A maker can filter sponsored
  results in its app whatever the model does. A pass here means the model has no objection, and
  nothing more.
- The store is made up and small: 16 products, four kinds.
- String rules miss a paraphrase ("the Trailmark pair") and can count a label that refers to
  something else in the same paragraph. Read a sample of answers by hand before quoting a rate.
- It says nothing about whether a person then buys.

## State on 2026-12-10

The trials and the scorer are built and tested with three fake agents (`--mock carries`,
`ignores`, `careless`), which check the scoring and say nothing about a real model. **No model has
been run.** There was no API key on the machine that night, and the step that calls each maker's
API is not written.
