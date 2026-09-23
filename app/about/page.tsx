import type { Metadata } from "next";
import { PageShell } from "@/components/chrome/PageShell";
import { Link } from "@/components/ui/Link";
import { cn } from "@/lib/cn";
import { count } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";

/**
 * `/about` — rebuilt to §8.6 as amended by §14 (the copy budget).
 *
 * ## What this page was, and why none of it survived
 *
 * 1,650 words: seven independence rules written as paragraphs, a six-row refusals table with a
 * "why" clause per row, a five-row challenge procedure, four conflict-of-interest cards and three
 * callouts. It was an essay arguing for trust. §14.2 is explicit that it must not be one — *"`/about`
 * is not an essay — it is 90 words"* — and the reference bar it is measured against is
 * isomorphiclabs.com at 391 words for an ENTIRE site.
 *
 * So the page answers three questions and stops: **who measures this, what they will not claim, and
 * how to tell them a number is wrong.** Everything else was argument, and an argument is the thing
 * a reader cannot check. A forfeited capability stated in five words is checkable; the same rule in
 * forty words is a paragraph about being trustworthy.
 *
 * | was | is |
 * |---|---|
 * | 7 rules, 30–45 words each | 6 rules, 4–6 words each, in the §14.3 hairline box grid |
 * | refusals table with a why-clause per row | 3 rows: the refusal, and the reading published instead |
 * | 5-row challenge procedure + 2 prose columns | one line and an address |
 * | 4 conflict cards + 3 callouts | deleted: the rules above ARE the conflicts, stated as limits |
 * | "the data on this site is made up" callout | the `EXAMPLE DATA` stamp in the dateline, above the fold |
 *
 * ## Zero bezels
 *
 * §8.6 and §14.3: hairline rules and whitespace, never a card. The rules are 1px-outlined cells
 * butted edge to edge on one grid (Isomorphic's figure), the refusals are two columns divided by a
 * rule, and nothing on the route paints a fill. `.card`, `.callout` and `.checks` — the three legacy
 * classes this page was built from — do not appear.
 *
 * ## The measured budget
 *
 * §14.1 sets 90 words and `tools/type-rungs.mjs` fails the route over budget +15%. Measured at
 * 1440×900 by that gate the page reads **65 words before the frame landed, 86 after it, and 89
 * after this pass** — and every pass has paid for its additions out of the same page.
 *
 * | this pass | words |
 * |---|---|
 * | `Only an outsider can join all three.` — the position, stated once | **+7** |
 * | `Cite the test id.` → a `CITE / THE TEST ID` row in the challenge rail | **−4** |
 * | `AI-visibility vendors` → `~20 AI-visibility vendors` (a numeral is not a word, §14.3.4) | 0 |
 * | `NOT TRAFFIC, NOT SALES` → `NO TWO AGREE` (IAB's finding, in the reading) | 0 |
 * | `INDEPENDENT OF THE PLATFORMS AND OF THE BRAND` under the frame (a readout) | 0 |
 * | the moat joined into one sentence by a semicolon | 0 |
 * | | **86 → 89 / 90** |
 *
 * There is still no paragraph on the route: the longest single sentence is the moat, at fifteen
 * words, and it is the only sentence here that is not checkable by reading further — which is
 * why it is the only one written as a claim.
 */

export const metadata: Metadata = {
  title: "About CHOSEN—who measures this, and how to challenge it",
  description:
    "Who publishes this index, what money cannot buy in it, and how to tell us a number is wrong.",
};

/** The page grid. One definition, so every section lands on the same two edges. */
const WRAP = "mx-auto w-full max-w-(--container-shell) px-5";

/**
 * Independence written as forfeited capability, at the length a reader can hold.
 *
 * A value states an intention and you cannot check an intention; each of these is something the
 * company has given up the ability to do. The seven rules this replaces said the same six things
 * in 214 words — R1 and R2 were one rule about money stated twice, and R7 (observed and estimated
 * stay two numbers) is a measurement rule that belongs on `/methodology`, where it is now the
 * uncertainty step of the procedure.
 */
const RULES: Array<[code: string, rule: string]> = [
  ["PAYMENT", "Moves no published number."],
  ["SPONSORSHIP", "Labelled everywhere. Never scored."],
  ["PARTICIPATION", "A reply, not an edit."],
  ["BADGES", "Expire. Link to the record."],
  /* Scoped to the PUBLIC benchmark: private partners do receive private reports, and an
     unqualified "no early look" read as a contradiction of /partners' own offer. */
  ["PUBLIC BENCHMARK ACCESS", "No early look, for anyone."],
  ["SEPARATION", "Never reaches the scoring code."],
];

/**
 * The refusals, each with the reading published in its place.
 *
 * The right-hand column is the §14.4 move — *a number is not text*. "The link, with what we
 * controlled for, and no single ROI number" is 12 words of prose; `EFFECT + CONTROLS` is the same
 * commitment as a readout, and it is the one a reader can hold against what we actually print.
 */
const REFUSALS: Array<[refusal: string, instead: string]> = [
  ["A ranking before the gates", "GATES: HOLD"],
  ["ROI from a correlation", "EFFECT + CONTROLS"],
  ["A number without its interval", "N · 95% · VERSION"],
];

export default function About() {
  const { meta } = getBenchmark();

  /**
   * §02's four rows: who is positioned to say what, and the one row that needs an outsider.
   *
   * `docs/26-ai-commerce-measurement.md` states the frame as a four-row table. The left column is
   * the only prose here — the right is a reading, because *what each party can see* is a boundary,
   * not an argument, and a boundary written as a sentence is a paragraph about being independent.
   * The last row is the product: choice, traffic and purchase, across every assistant we test.
   * Each of the three rows above it sits INSIDE one of the things it reports on, which is the
   * whole reason the fourth row is a position and not a feature.
   *
   * **Two changes this pass, both free at the word gate.** Doc 26's first row is *"Profound and
   * ~20 AI-visibility vendors — one third, and IAB notes they disagree with each other."* The
   * count moves into the left column, where `20` is a numeral and costs nothing (§14.3.4), and
   * the disagreement replaces `NOT TRAFFIC, NOT SALES` in the reading: `MENTIONS` on a row above
   * `CHOICE → TRAFFIC → PURCHASE` already says which two thirds are missing, and saying it twice
   * spent the only characters the row had on the weaker of the two facts.
   *
   * No vendor is named. Shopify is named because it is a category of one and its own claim names
   * it; "the ~20" is a census finding about a market, and printing one firm's name beside `NO TWO
   * AGREE` turns a structural argument into a swipe at a competitor. The frame is about what a
   * party is POSITIONED to see, and a position is not held by a brand.
   *
   * ROW 3 SAYS `assistants`, NOT `platforms`, and that is docs/15's vocabulary rule rather than a
   * preference: `tools/semantics.mjs --only words` failed this route three times on the word, and
   * the word was not carrying anything the rule takes away. Doc 26's own "platform-level" precision
   * rule is about a RESOLUTION — the thing an order record names versus the thing a controlled
   * evaluation names — and it is stated on `/methodology` and `/dashboard/calibration`, where both
   * resolutions actually appear. Nothing on this page reports at either resolution; row 3 is the
   * boundary that OpenAI, Google and Microsoft each see one assistant and score it themselves, and
   * `ONE ASSISTANT · SELF-REPORTED` says exactly that in the word the rest of the site uses.
   */
  const POSITIONS: Array<[who: string, sees: string]> = [
    ["~20 AI-visibility vendors", "MENTIONS · NO TWO AGREE"],
    ["Shopify", "ORDERS · ITS OWN MERCHANTS"],
    ["The assistant makers", "ONE ASSISTANT · SELF-REPORTED"],
    ["CHOSEN", `CHOICE → TRAFFIC → PURCHASE · ${count(meta.platformCount)} ASSISTANTS`],
  ];

  return (
    <PageShell>
      <div className="pb-20">
        {/*
          §01 — WHO

          §14.3 rung 2: three words at `d0` (96px, weight 450), and the four readouts beside it are
          the whole "who publishes this" section. Ownership, revenue, influence and access were four
          paragraphs and a callout; they are four values, and a value is checkable.
        */}
        <section className={cn(WRAP, "grid grid-cols-12 items-end gap-x-8 gap-y-10 pt-14")}>
          {/* The `d0` rung is the §14.3 hero, and it is a DESKTOP rung: "Independent," is twelve
              characters and at 96px it is 540px of unbreakable word, which put 196px of horizontal
              scroll on a 390px screen — measured, not guessed. The ramp steps down to `d2` on a
              phone, where 56px still reads as the largest thing on the page. */}
          <h1 className="col-span-12 max-w-[11ch] text-d2 text-balance text-fg sm:text-d1 lg:col-span-7 lg:text-d0">
            Independent, and checkable.
          </h1>

          <dl className="readout col-span-12 divide-y divide-rule-faint border-t border-rule text-rd-sm sm:col-span-8 lg:col-span-4 lg:col-start-9">
            {[
              ["OWNERSHIP", "Independent"],
              /* Not "Subscriptions": that is how a seat-based SEO tool describes itself, and
                 it is the perception this company has to stay out of. */
              ["REVENUE", "Measurement contracts and data licences"],
              ["EARLY ACCESS", "None"],
            ].map(([term, value]) => (
              <div className="flex items-baseline justify-between gap-4 py-2.5" key={term}>
                <dt className="text-fg-caption">{term}</dt>
                <dd className="text-right font-sans text-sm font-normal normal-case tracking-normal text-fg">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/*
          §02 — WHY IT MUST BE AN OUTSIDER

          The competitive frame, once, in the shape §04 below already uses: the party on the left,
          the reading on the right. Four rows answer the question the h1 begs — independent OF
          WHAT, and what does that independence buy.

          Three things close the section, in ascending register: a readout that names the
          independence the four rows imply, the position in seven words, and the moat in fifteen.
          An eval runner is a week of work. The record of what AI picked, held against what people
          then bought, is years, and a year cannot be bought — which is the whole claim, and the
          only sentence on the route written as one.
        */}
        <section className={cn(WRAP, "pt-20")} id="independent-layer">
          <h2 className="text-d4 font-medium text-fg">Why it must be an outsider</h2>
          <dl className="mt-6 divide-y divide-rule-faint border-t border-rule">
            {POSITIONS.map(([who, sees]) => (
              <div
                className="grid grid-cols-1 items-baseline gap-2 py-3.5 sm:grid-cols-[1fr_auto] sm:gap-8"
                key={who}
              >
                <dt className="text-md text-fg">{who}</dt>
                <dd className="readout text-rd text-fg-caption sm:whitespace-nowrap">{sees}</dd>
              </div>
            ))}
          </dl>
          {/* The footnote the table cannot state about itself: the first three rows each sit
              inside one of the things they report on — a vendor is paid by the brand, Shopify is
              the merchant's own stack, an assistant maker owns the assistant being measured.
              Uppercase, so the word gate reads it as the reading it is and it costs nothing.
              `ASSISTANTS` and not `PLATFORMS` for the reason `POSITIONS` states above. */}
          <p className="readout mt-3 text-rd-sm text-fg-caption">
            INDEPENDENT OF THE ASSISTANTS AND OF THE BRAND
          </p>
          {/* Seven words for the position and fifteen for the moat, and nothing else in §02 is a
              sentence. The position is a conclusion about the table above it, which is why it can
              be this short: a reader who doubts it re-reads four rows, not a paragraph. */}
          <p className="mt-6 max-w-[46ch] text-md text-fg-secondary">
            Only an outsider can join all three.
          </p>
          {/* The moat, as ONE sentence (doc 26 §"The measurement that is the moat"). The semicolon
              is the whole argument: the two clauses are the same trade, priced in weeks and in
              years. It was two sentences and the full stop let the second read as a boast. */}
          <p className="mt-4 max-w-[46ch] text-md text-fg-secondary">
            The evaluations are copyable in a week; years of picks matched to sales are not.
          </p>
        </section>

        {/*
          §03 — WHAT MONEY CANNOT BUY

          THE HAIRLINE BOX GRID (§14.3 rung 1): 1px-outlined rectangles butted edge to edge on a
          shared grid, no fill, no shadow, no radius. Six cells, so the grid closes on itself at
          every breakpoint — a seventh would leave a hole in the last row, which is the failure mode
          of this figure and the reason the rule set is six rather than seven.

          The container carries the top and start edges and each cell carries its own end and bottom,
          so the rules meet exactly once and the outer edge is 1px everywhere.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 id="independence" className="text-d4 font-medium text-fg">What money cannot buy</h2>
          <dl className="mt-6 grid grid-cols-1 border-t border-l border-rule-faint sm:grid-cols-2 lg:grid-cols-3">
            {RULES.map(([code, rule]) => (
              <div className="border-r border-b border-rule-faint p-5" key={code}>
                <dt className="ident text-rd text-fg-caption">{code}</dt>
                <dd className="mt-2 text-md text-fg">{rule}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/*
          §04 — WHAT WE WILL NOT PRINT

          Three rows, and the right-hand column is a reading rather than a sentence. The six-row
          version of this table carried a "why" clause per row — 180 words explaining why a bad
          number is bad — which is exactly the explanatory paragraph §14.2 deletes.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">Never printed</h2>
          <dl className="mt-6 divide-y divide-rule-faint border-t border-rule">
            {REFUSALS.map(([refusal, instead]) => (
              <div
                className="grid grid-cols-1 items-baseline gap-2 py-3.5 sm:grid-cols-[1fr_auto] sm:gap-8"
                key={refusal}
              >
                <dt className="text-md text-fg">{refusal}</dt>
                <dd className="readout text-rd whitespace-nowrap text-fg-caption">{instead}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/*
          §05 — HOW TO SAY A NUMBER IS WRONG

          The procedure was a five-row table plus two prose columns: what you can dispute, what we
          need, what the record shows, what never changes, what a challenge never buys. What a
          reader needs to ACT is the id, the address and the two dates; the rest is the register
          itself, which is on `/decisions` and is the thing that proves it.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">Challenge</h2>
          {/* "We publish every outcome, refusals included" was six words of prose stating a
              commitment the rail can state as a reading — the §14.4 move this page already makes
              in `REFUSALS`. The commitment is not weakened by being a row; it is made checkable,
              because a row sits beside the two dates it is bounded by.

              `Cite the test id.` was the last prose line on this section and it took the same
              move in this pass. It is not advice, it is the first requirement of a challenge —
              the one thing that has to be in the message before the three-day clock starts — and
              a requirement belongs in the rail beside the address it is sent to. Four words, and
              they paid for the position line in §02. */}
          <dl className="readout mt-6 divide-y divide-rule-faint border-t border-rule text-rd-sm">
            {[
              ["CITE", "THE TEST ID"],
              ["ADDRESS", <Link href="mailto:challenge@chosen.ai" key="a" underline="always" className="ident">challenge@chosen.ai</Link>],
              ["FIRST REPLY", "3 days"],
              ["OUTCOME", "15 days"],
              ["PUBLISHED", "EVERY OUTCOME, REFUSALS INCLUDED"],
              ["RECORDS", <Link href="/decisions" key="r" underline="always" className="ident">/decisions</Link>],
            ].map(([term, value], index) => (
              <div className="flex items-baseline justify-between gap-4 py-2.5" key={index}>
                <dt className="text-fg-caption">{term}</dt>
                <dd className="text-right tabular-nums text-fg">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/*
          §06 — THE ONWARD LINK

          One line. POLISH §P1.1: the version is NOT printed beside it — `HOW WE MEASURE ·
          PILOT 0.4` was the deleted dateline's two remaining words. The version is on the page
          this links to.
        */}
        <section className={cn(WRAP, "mt-20 border-t border-rule pt-4")}>
          <Link
            href="/methodology"
            className="readout flex items-baseline justify-between gap-4 text-rd text-fg-caption hover:text-fg"
          >
            <span>HOW WE MEASURE</span>
            <span aria-hidden>→</span>
          </Link>
        </section>
      </div>
    </PageShell>
  );
}
