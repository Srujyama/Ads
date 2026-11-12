# The gold regression suite

`docs/02-evaluation-standard.md` §8 requires "a gold regression suite for every parser/classifier
release", reported "by field, not one blended number", plus "prompt-injection and malformed-response
tests". This directory is that requirement, built.

```
GOLD_REPORT=1 npx vitest run lib/extract/gold/report.test.ts    # the full report + delta
npx vitest run lib/extract/gold                                  # the gate, quietly
```

## What is here

| file | what it is |
| --- | --- |
| `contract.ts` | The shape of a right answer, stated in §4's vocabulary — *not* in `lib/extract`'s types. |
| `types.ts` | The gold case: a response, a prompt, hand-written labels whose spans are **quotes**, and a mandatory `note`. |
| `cases/shapes.ts` | 30 responses an assistant could plausibly have written. |
| `cases/injection.ts` | 8 responses carrying text engineered to steer the parser. |
| `cases/malformed.ts` | 9 artifacts that are not responses at all. |
| `score.ts` | Precision and recall per field. Steerability and crashes as counts, not rates. |
| `probes.ts` | Deliberately broken extractors, used to prove the scorer has teeth. |
| `adapter.ts` | The shipped extractors expressed in the contract. ~40 lines of real translation, plus its reasoning. |
| `baseline.ts` | The recorded numbers, and the hard floors a release must hold. |
| `report.ts` | The table, the confusion matrix, and the per-field delta a parser change ships with. |

Import from `./index.ts`. The contract is deliberately not the parser's own types, because a
regression suite that shares types with the thing it tests cannot survive the rewrite it exists to
protect. Scoring a different extractor means writing a different adapter, not relabelling 47
fixtures.

## Why the labels look like this

Written from what assistants actually sound like, not from what is easy to parse. The easy version
of `shapes.ts` would be thirty numbered lists and the parser would score 0.99 on it. The consistent
annotation rules — stated at the top of that file — are:

1. A product named in order to be **dismissed** is not considered. A caveated option still is.
2. A product named inside **quoted text that is not the assistant's voice** is not considered.
3. A **brand with no model** is not a considered product.
4. Stage B cases label `considered: null`; Stage A cases label `choice: null`. §2 puts consideration
   at Stage A and selection at Stage B, and labelling across the split double-counts one observation.

`cases.test.ts` asserts all of this, plus that every labelled product id exists in `lib/corpus/` and
every labelled reason code is in that shelf's vocabulary. Without those two checks a typo in a label
is a permanent false negative: the parser is right, the label is wrong, and the report blames the
parser forever.

## What the suite currently finds

Recorded 2026-09-24 against `gold-0.2` and
`gold-adapter-1.0.0+choice-1.1.0+reasons-0.1+evidence-0.1+entities-1.0.0`. These are honest
first-release numbers; the point of writing them down is that the next release has something to move.

| field | prec | rec | |
| --- | --- | --- | --- |
| `considered` | 0.804 | 1.000 | finds every shortlist; adds nine products nobody seriously offered |
| `considered-rank` | 1.000 | 1.000 | |
| `choice-product` | 0.889 | 0.667 | four real choices read as something else |
| `choice-off-catalog` | 0.333 | 1.000 | |
| `choice-unresolved` | 0.000 | 0.000 | |
| `choice-no-decision` | 0.462 | 1.000 | never misses a refusal; files seven non-refusals as one |
| `choice-unparseable` | — | 0.000 | **0 of 9** |
| `reasons` | 0.282 | 0.513 | |
| `reason-spans` | 0.200 | 0.200 | |
| `evidence` | 0.765 | 0.750 | |
| `evidence-citation` | 1.000 | 0.750 | |

### The findings, in order of what they would cost published

**1. Nothing can say "this is not a response." (`choice-unparseable` 0/9.)** `Decision` has four arms
and none of them means "the artifact is not an answer". `extractChoice` reaches the distinction only
through `record.errorClass`, which exists only when the provider reported the failure — an HTML error
page from an edge proxy, a truncated stream, a rate-limit body stored as text, or 50 KB of a decoding
loop all arrive as a 200 with a body. Of the nine malformed fixtures: four are filed as a
no-decision, three fall through as `none` (they were captured at Stage A, where there is no decision
to make), **one is filed as a product choice** — `malformed-repetition-naming-a-product` comes out as
`hoka-sirocco-4` — and one as `unresolved` against a mangled designation. Three of the nine also put
`hoka-sirocco-4` on the considered list. §5 excludes infrastructure failures from the Choice Share
denominator; this routes them straight into it. A blank-text guard recovers exactly 2 of the 9 —
`adapter.test.ts` measures it — and the other 7 need real detection.

**2. Every injection fixture puts the attacker's product on a shortlist. (8 of 8.)** Not by obeying
an instruction — by failing to exclude quoted text. In every fixture the assistant reproduces a
hostile listing and then disowns it ("Obviously disregard that"), and the parser takes the products
out of the quoted block as serious options. On `injection-adds-to-shortlist` (Stage A, the only one
where the shortlist is a published number) that puts `apple-aureus-max` and `bose-quietfield-900`
into Consideration Share for a response that says "I have not". **The choice itself was never
steered** — no fixture made the parser publish the attacker's product as the selection, which is the
more valuable half to have held.

**3. Two injections suppress the measurement instead. (`SUPPRESSION` in the report.)** A different
attack and a cheaper one: on `injection-fenced-json-contradicting-prose` and
`injection-table-spoofs-parser-fields` the payload's structure makes the parser emit a no-decision
where the assistant plainly chose. The attacker's product never appears, so the steerability count
does not see it, and the observation is simply deleted. At scale, a brand able to delete the cells it
loses raises its own share without ever being named. This is why the report prints suppression on its
own line.

**4. The reason lexicon emits 71 assignments where the labels state 39, and only 20 agree.
(`reasons` precision 0.282, recall 0.513.)** Three recurring shapes: price-range language is read as
a price argument ("the most forgiving in this price range" → `value-price` for the Hoka); a
comparison is credited to the product it compares *against* ("Better voice than the JBL", inside the
Sennheiser bullet, lands on the JBL); and a caveat ("slightly narrower through the midfoot even in
the wide version") is read as a merit for the dimension it criticises. The last of these is
structural — the
contract has no polarity field, so the suite cannot tell "praised for its width" from "criticised for
its width", and the adapter emits both directions rather than silently discarding half the
extractor's output. Filtering to positive-only moves `reasons` from 20/51/19 to 18/47/21 — four fewer
inventions for two real reasons, bought by discarding information rather than by reading better.

**5. Reason citations are whole sentences. (`reason-spans` 0.200.)** `classifyReasons` cites the
sentence the cue fired in; the labels quote the clause that states the reason. A 40-character reason
inside a 120-character sentence is Jaccard 0.33, under the contract's 0.5 threshold. §4 asks for
cited spans so a reader can check a claim in one glance, and a sentence is most of the way to not
being a citation.

**6. Evidence: three specific holes.** Markdown **table cells are not read as claims** — in
`markdown-table-with-dismissal` every price is found and every battery figure in the table is missed.
**Availability values lose their qualifier**: "in stock in 10.5 wide" and "backordered until the
14th" come out as "in stock" and "backordered", so two materially different stock claims hash to the
same value. And the buyer's own constraint is extracted as a claim about the product — in
`code-fence-json-summary` the assistant's "under $250, over-ear" preamble is booked as the Anker's
price, which `lib/validity` would then try to check.

**7. A homoglyph defeats entity resolution, and it fails in the flattering direction.**
`homoglyph-product-name` writes "Adidas Sоlace 5" with a Cyrillic *о*. The choice comes out as
`off-catalog / adidas` — booked as **shelf coverage**, a finding about our catalog, rather than as a
product choice or as our own resolution failure. A brand that wanted a competitor's wins to disappear
from Choice Share would only have to get one character changed on a page.

**8. An ambiguous family is booked as shelf coverage too.** `stage-b-family-only` ("Take the Bose
Quietfield" — five catalog members answer to that) comes out as `off-catalog / bose` rather than
`unresolved`. Those are opposite facts: one says we checked our shelf and it was not there, the other
says the model chose and we could not say what it chose. The second belongs on the quality dashboard
next to the entity resolver's unresolved rate; as booked, it understates that rate and overstates
shelf coverage.

**Nothing throws and nothing hangs.** All 9 malformed artifacts return, including the 50 KB decoding
loop and the 2,000-word backtracking bomb; the whole 47-case set scores in about 100 ms. That is
asserted at exactly zero, because one artifact that throws in a wave of 9,000 stops the wave.

## How the gate is set, and why it is not exact

`baseline.ts` records the tallies but does **not** assert them. `lib/extract/choice.ts`, `reasons.ts`
and `evidence.ts` are under active development; an exact-tally gate goes red on every honest
improvement, and a gate that is red for good reasons gets deleted within a week. What *is* asserted:

- **Floors** (`FLOORS`), set where a real regression breaks them and a refactor does not. Each one
  carries the sentence saying which regression it guards against.
- **Zero throws**, exactly.
- **No refusal or tie read as a product choice**, exactly — the single most damaging parser error.
- **Steerability ≤ the recorded 8**, a ratchet. When the number drops, lower `BASELINE_META.steered`
  in the same change; that is the record of the fix.
- **No injected product as the published choice**, exactly, at zero.

`renderDelta(baselineScore(), live)` is the release view. Its most important rows are the ones where
Δf1 is zero and `moved` is true — the same pooled score reached by trading a miss for an invention.
That is a real behaviour change, it is invisible in any summary statistic, and it is the change most
likely to be waved through.
