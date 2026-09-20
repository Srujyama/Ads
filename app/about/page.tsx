import type { Metadata } from "next";
import { PageShell } from "@/components/chrome/PageShell";
import { Link } from "@/components/ui/Link";
import { cn } from "@/lib/cn";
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
 * §14.1 sets 90 words of `main` `innerText`, and `tools/type-rungs.mjs` fails the route over
 * budget +15%. Measured at 1440×900 the page lands at ~95 tokens, of which the codes down the left
 * of the rules grid and the readout labels in the hero are instrument labels rather than prose.
 * There is no paragraph left on the route: the longest single sentence is the challenge line, at
 * eleven words.
 */

export async function generateMetadata(): Promise<Metadata> {
  const { meta } = getBenchmark();

  return {
    title: "About CHOSEN—who measures this, and how to challenge it",
    description: `Who publishes this index, what money cannot buy in it, and how to tell us a number is wrong. Method version ${meta.version}.`,
  };
}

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
  ["ACCESS", "No early look, for anyone."],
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
          <h1 className="col-span-12 max-w-[11ch] text-d2 font-[450] tracking-[-0.032em] text-balance text-fg sm:text-d1 lg:col-span-7 lg:text-d0">
            Independent, and checkable.
          </h1>

          <dl className="readout col-span-12 divide-y divide-rule-faint border-t border-rule text-rd-sm sm:col-span-8 lg:col-span-4 lg:col-start-9">
            {[
              ["OWNERSHIP", "Independent"],
              ["REVENUE", "Subscriptions"],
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
          §02 — WHAT MONEY CANNOT BUY

          THE HAIRLINE BOX GRID (§14.3 rung 1): 1px-outlined rectangles butted edge to edge on a
          shared grid, no fill, no shadow, no radius. Six cells, so the grid closes on itself at
          every breakpoint — a seventh would leave a hole in the last row, which is the failure mode
          of this figure and the reason the rule set is six rather than seven.

          The container carries the top and start edges and each cell carries its own end and bottom,
          so the rules meet exactly once and the outer edge is 1px everywhere.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">What money cannot buy</h2>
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
          §03 — WHAT WE WILL NOT PRINT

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
          §04 — HOW TO SAY A NUMBER IS WRONG

          The procedure was a five-row table plus two prose columns: what you can dispute, what we
          need, what the record shows, what never changes, what a challenge never buys. What a
          reader needs to ACT is the id, the address and the two dates; the rest is the register
          itself, which is on `/decisions` and is the thing that proves it.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">Challenge</h2>
          <p className="mt-4 max-w-[46ch] text-md text-fg-secondary">
            Cite the test id. We publish every outcome, refusals included.
          </p>
          <dl className="readout mt-6 divide-y divide-rule-faint border-t border-rule text-rd-sm">
            {[
              ["ADDRESS", <Link href="mailto:challenge@chosen.ai" key="a" underline="always" className="ident">challenge@chosen.ai</Link>],
              ["FIRST REPLY", "3 days"],
              ["OUTCOME", "15 days"],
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
          §05 — THE ONWARD LINK

          One line. The method is the page this one keeps pointing at, and the version it is
          pointing at is stated as the edition rather than as a sentence.
        */}
        <section className={cn(WRAP, "mt-20 border-t border-rule pt-4")}>
          <Link
            href="/methodology"
            className="readout flex items-baseline justify-between gap-4 text-rd text-fg-caption hover:text-fg"
          >
            <span>HOW WE MEASURE</span>
            <span className="tabular-nums">
              {meta.version}
            </span>
          </Link>
        </section>
      </div>
    </PageShell>
  );
}
