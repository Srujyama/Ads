import type { Metadata } from "next";
import Link from "next/link";
import {
  Breadcrumb,
  Callout,
  MetricCell,
  PageShell,
  ProvenanceStamp,
  SectionHead,
} from "@/components";
import { Magnetic } from "@/components/motion/Magnetic";
import { count, pct, pts } from "@/lib/format";
import { getBenchmark, getExperiments, lookupBrand } from "@/lib/metrics";

/**
 * The founding partner page.
 *
 * docs/05-failure-gates.md F4 is the whole brief: the fatal assumption is that brands will not
 * share outcome data at all, so the page has to make the *first* ask the one that moves the least
 * data — Level 1, where the partner validates internally and nothing of theirs is transmitted.
 * Everything here is arranged around that: what they get is stated in figures from the live corpus,
 * what we ask for is stated as a ladder with Level 1 as the default, and what we will never ask for
 * is an explicit list so the page survives being forwarded to privacy and legal unaccompanied.
 *
 * Tone rule inherited from the rest of the site: this is a measurement institution describing an
 * engagement, not a landing page. No testimonials, no logos, no invented commerce figures, and
 * every benchmark number is read from lib/metrics rather than typed.
 */

/**
 * Programme length, in weekly cycles. This is a design decision about the engagement, not a
 * measurement, so it lives here — but every figure derived from it multiplies a real corpus count.
 */
const WEEKS = 8;

/**
 * The schedule exists to answer one question a buyer asks silently: when do you start asking me
 * for things? The right-hand column is the answer — "nothing" in half the rows, and no data in
 * any of them.
 */
const SCHEDULE: Array<[string, string, string]> = [
  [
    "1",
    "We agree what we will test, and write it down before we look",
    "Your product list, and the shopping situations you actually compete in. No data.",
  ],
  [
    "1–2",
    "We add your situations and agree which requirements are must-haves",
    "Sign-off on the situations and on the must-haves. An approval, not data.",
  ],
  ["2–5", "Four weeks of measurement against the wider set of situations", "Nothing."],
  [
    "5",
    "A read halfway through. We design one test and write it down before running it.",
    "One decision: which thing you want tested.",
  ],
  ["5–7", "We re-run the same situations with that one thing changed", "Nothing."],
  [
    "8",
    "A private report for your leadership, and a ninety-minute review",
    "Nothing. If you want to compare against your own sales, that starts here.",
  ],
];

type Ladder = {
  id: string;
  name: string;
  summary: string;
  /** Data that physically moves out of the partner's environment. */
  moves: string;
  /** The explicit never-list for this level, stated at the level rather than in a footnote. */
  never: string;
  approvals: string;
  review: string;
};

/**
 * The partner ladder from docs/00-decision-log.md, stated at the resolution a security reviewer
 * needs. Level 1 is rendered as the default everywhere it appears: a study that dies in vendor
 * review measures nothing, and Level 1 is the only rung with no vendor data flow to review.
 */
const LADDER: Ladder[] = [
  {
    id: "Level 0",
    name: "You do nothing",
    summary:
      "We publish the index. You share nothing, sign nothing, and get measured exactly the same either way.",
    moves: "Nothing. There is no agreement and no connection.",
    never: "Nothing applies. No data moves in either direction.",
    approvals: "Nobody. Every brand in the public index is already here.",
    review: "None.",
  },
  {
    id: "Level 1",
    name: "You check it yourself",
    summary:
      "We hand you our week-by-week numbers and a ready-to-run SQL and notebook pack. Your analyst runs the comparison against your own traffic and orders, on your own systems. All that comes back to us is whether the link held.",
    moves:
      "Nothing of yours. You send back a signed one-page finding: which way it went, how strong it was, what you controlled for, and how long a delay you assumed.",
    never:
      "Every raw value. Rows, counts, revenue and ids stay where they are, because the analysis runs where your data already lives.",
    approvals:
      "Your analytics lead, and usually nobody else. No data leaves you, and we handle no personal data on your behalf.",
    review:
      "Usually none, because there is no data flowing to a supplier to review. That is the whole reason it is the default.",
  },
  {
    id: "Level 2",
    name: "Totals only, nothing personal",
    summary:
      "One CSV a week of totals by week, channel and category, set out in full below. Six rows a week, small enough to read by eye before anyone sends it.",
    moves:
      "Counts and total order value by week, channel and category. Nothing that identifies a person, a visit, a device or an order.",
    never:
      "Customer ids, emails, addresses, order lines, payment data, browsing logs. The file holds no key that joins to any of them.",
    approvals:
      "Your analytics lead, plus one privacy or legal reviewer signing off a six-column file.",
    review:
      "Days rather than weeks, which is what the design is for: one file layout, no personal data, no live connection, no logins issued.",
  },
  {
    id: "Level 3",
    name: "A read-only view you write",
    summary:
      "We read one view that your team writes and owns, with the least access that works. Only worth the effort once Level 1 or Level 2 has shown the link is real.",
    moves:
      "Exactly the columns in your view and nothing else. Read-only, and you can switch it off at any moment without telling us first.",
    never:
      "Anything outside the view. No write access, no underlying tables, no personal columns. If a view holds them, we decline it rather than negotiate.",
    approvals:
      "Analytics, privacy or legal, security, and whoever owns the warehouse. Four signatures, realistically.",
    review:
      "Weeks. A full supplier security review: sign-on, who can see what, access logs, how long we keep things, where they are stored, and which other companies are involved.",
  },
];

/**
 * The never-list. This is the section that decides whether the page gets forwarded to legal or
 * argued with, so it is written as commitments rather than reassurances, and it is identical at
 * every rung of the ladder.
 */
const NEVER_ASK: string[] = [
  "Customer ids of any kind: hashed, scrambled, internal, or handed to you by another vendor.",
  "Email addresses, phone numbers, postal or delivery addresses.",
  "Single transactions, orders or baskets, at any level of detail, for any period.",
  "Payment data, card tokens, or anything that has passed through your payment processor.",
  "Visit, device or browsing logs, cookie-level exports, or anything tied to one person.",
  "CRM, loyalty or subscriber files, including for matching, enrichment or audience building.",
  "Any total small enough to identify a person. You hold back anything below the minimum count we agree, before the file leaves you.",
  "Margins, unit costs and supplier terms. Nothing we run needs them, and we would rather not hold them.",
];

/**
 * The literal shape of the Level 2 export. Values are masks, not figures: the point of this table
 * is that an analyst can see in ten seconds that it is six rows of counts, and inventing plausible
 * commerce numbers here would be the exact fabrication the kill rules forbid.
 */
const EXPORT_COLUMNS: Array<[string, string, string]> = [
  [
    "week",
    "text",
    "The week these rows cover, as an ISO week. Your week boundary, stated once and then kept fixed.",
  ],
  [
    "channel",
    "text",
    "A channel name your team picks. At minimum the AI-referred one, plus one comparison channel you already trust.",
  ],
  [
    "category",
    "text",
    "Your own category name. It only has to stay the same week to week. It never has to match ours.",
  ],
  [
    "sessions",
    "integer",
    "How many visits in that week, channel and category. A count—not visitor ids and not session ids.",
  ],
  ["orders", "integer", "How many orders. The count, not the orders themselves."],
  [
    "revenue",
    "decimal",
    "Total order value in one stated currency. Gross or net is your call, stated once and kept.",
  ],
];

const EXPORT_ROWS: Array<[string, string, string]> = [
  ["2026-W38", "ai_assistant", "running-shoes"],
  ["2026-W38", "all_other", "running-shoes"],
  ["2026-W39", "ai_assistant", "running-shoes"],
  ["2026-W39", "all_other", "running-shoes"],
  ["2026-W40", "ai_assistant", "running-shoes"],
  ["2026-W40", "all_other", "running-shoes"],
];

/** Column masks, so no cell on this page can be mistaken for an observed value. */
const MASK = { sessions: "#,###", orders: "###", revenue: "##,###.##" } as const;

/**
 * `.dt` right-aligns every cell but the first, which is correct for figures and wrong for the two
 * tables here that carry prose. These two objects keep that override in one place rather than
 * scattering a dozen identical inline styles through the markup.
 */
const PROSE_CELL: React.CSSProperties = { textAlign: "left", verticalAlign: "top" };

/** A `tbody` row header gets no `.dt` rule, so it has to carry the cell padding itself. */
const ROW_HEAD: React.CSSProperties = {
  ...PROSE_CELL,
  padding: "var(--space-4) var(--space-3)",
  borderBlockEnd: "1px solid var(--hairline)",
  fontWeight: 400,
};

/**
 * Table headers that are literal identifiers rather than labels. The site uppercases column
 * headings, which is right for "Choice share" and wrong for a CSV column called `week`.
 */
const LITERAL_HEAD: React.CSSProperties = {
  textTransform: "none",
  letterSpacing: 0,
  fontFamily: "var(--font-mono)",
};

const WOULD_REPORT: string[] = [
  "The link between your pick rate and orders credited to AI. What we controlled for and how long a delay we assumed are printed on the same line as the number.",
  "Pick rate, visits from AI, orders credited to AI and revenue, kept as four separate numbers. They measure four different things and never collapse into one score.",
  "How much of the link survives once we allow for the season, for promotions and for catalogue changes. That includes the weeks when the honest answer is that most of it does not.",
  "A margin of error on every estimate, and a plain statement whenever the study is too small to tell two competing explanations apart.",
];

const WOULD_NOT_REPORT: string[] = [
  "A single ROI number. This design cannot produce one you could defend, and producing one anyway is the fastest way to make the whole study worthless.",
  "A claim that AI caused a sales lift, pulled out of a plain correlation, however strong that correlation looks on the chart.",
  "Clicks from AI, described as the whole effect of AI. Someone asks, searches two days later, then buys in a shop. That is real, and referral data cannot see it.",
  "Any finding that only holds for one wording, one day or one assistant. If it does not survive the reworded questions, it does not go in the report.",
];

const FAQ: Array<[string, string]> = [
  [
    "Does taking part change our public score?",
    "No. Nothing that feeds the public index is for sale. The questions, how much each situation counts, who is included and how we score are the same whether you sign, decline or never reply. Paying us changes nothing about who qualifies for what. The data behind your public page is the same either way, and we would rather lose the work than let that stop being true.",
  ],
  [
    "Can we see our data before you publish?",
    "Yes, with a line we will state plainly rather than blur. You see the private report in full before it is final, and we publish nothing from it without your written approval. You can correct a product fact if you have a source for it: a price, a width, a spec. That correction changes the record and the next week. What you cannot do is change a score, and this early look never extends to the public index.",
  ],
  [
    "What if we disagree with a number?",
    "There are two routes, and we will tell you which one you are on. A wrong fact is a correction: a wrong price, a wrong requirement, the wrong product matched. We save a new reading, keep the original, and log it. A disagreement about the method is a dissent: it goes in the report, in your words, next to the number it concerns. A number is never quietly changed.",
  ],
  [
    "What happens if we stop?",
    "You keep the report and the analysis pack. They are yours. We delete any totals you sent us on request, and at Level 1 there is nothing to delete because nothing was sent. The public index carries on exactly as before, because it never depended on your data. Any badge stops on its expiry date. We do not issue ones that never expire.",
  ],
  [
    "Who at CHOSEN sees what we send?",
    "At Level 1, nobody, because nothing arrives. At Levels 2 and 3, named people on the research team, with access tied to their role and every look logged. Work that pools several partners uses anonymous totals, and it must never be able to reveal one partner's economics. If an analysis would, we do not run it.",
  ],
  [
    "What does this cost, and do you want exclusivity?",
    "We agree each founding study one at a time. The first thing we ask for is not a purchase order: it is ninety minutes with your analytics team, going through how we measure. Pricing for an ongoing contract comes after the study has shown you something. We do not sell exclusivity in a category, because it would make the index worse. A testimonial or a logo is not a condition of anything.",
  ],
];

export function generateMetadata(): Metadata {
  const { meta } = getBenchmark();

  const title = "Founding partners—an eight-week private benchmark";
  const description = `What a founding partner gets, and exactly what we ask for. An eight-week private benchmark across ${meta.scenarioCount} questions and ${meta.platformCount} AI assistants, plus four levels of data sharing. We start at the one where none of your data leaves your systems. Example data, version ${meta.version}.`;

  return {
    title,
    description,
    openGraph: { title, description },
  };
}

export default function PartnersPage() {
  const { meta, brands, clusters, movers, overall } = getBenchmark();
  const experiments = getExperiments();

  const leader = brands[0]!;
  const topLoss = leader.substitution.cells[0];
  const topRival = topLoss ? lookupBrand(topLoss.winnerId) : undefined;

  // The smallest change this panel could call at 95%, across brands. It is the honest answer to
  // "what will eight weeks actually tell me": a floor on detectable movement, not a promise.
  const detectable = movers.map((mover) => mover.detectable);
  const floor = Math.min(...detectable);
  const ceiling = Math.max(...detectable);

  // Everything below is arithmetic on real corpus counts, never a typed figure.
  const studyEvaluations = meta.evaluationCount * WEEKS;
  const exportRowsTotal = EXPORT_ROWS.length * WEEKS;

  const deliverables: Array<[string, string]> = [
    [
      "Your own numbers, week by week",
      `Your pick rate every week with a margin of error on each point, and ${WEEKS} points to look at rather than one. The public page shows a number. The study shows the movement, and how sure we are about every change in it.`,
    ],
    [
      "A head-to-head, decision by decision",
      topLoss && topRival
        ? `Only the decisions you actually contested, where both brands were serious options. Plus who wins instead: when you lose, which brand took it. In this example run, ${pct(topLoss.share)} of the decisions ${leader.brand.name} loses go to ${topRival.name}—named and counted, not guessed at.`
        : `Only the decisions you actually contested, where both brands were serious options. Plus who wins instead: when you lose, which brand took the decision—named and counted, not guessed at.`,
    ],
    [
      "A split by AI assistant",
      `${meta.platformCount} assistants measured separately, each with its own no-answer rate, bad-pick rate and consistency. ${pct(overall.noDecisionRate)} of questions get no answer at all this week, and that rate differs by assistant. We write down the version each app shows us, word for word, on every record. But an app is not a model version, and we will not present it to you as one.`,
    ],
    [
      "A breakdown by shopping situation",
      `${clusters.length} shopping scenarios across ${meta.scenarioCount} questions: where you come first, and where you are missing. Then the reason behind each decision, handed to whoever owns it—product, price, evidence, the range you stock, where you sell, or how you are described.`,
    ],
    [
      "Tests we write down before we run them",
      `${experiments.length} re-runs on exactly the same questions, with one thing changed and everything else held: ${experiments.map((experiment) => experiment.name.toLowerCase()).join(", ")}. The margin of error is worked out on the difference itself, and we decide what we are measuring before the changed run starts.`,
    ],
    [
      "A private report at the end",
      `One document at week ${WEEKS}: what moved, what we refuse to call movement and why, which change moved the decision, and what the study cannot tell you. Yours to pass around internally. We publish nothing from it without your written approval.`,
    ],
  ];

  return (
    <PageShell>
      {/* --- Hero ------------------------------------------------------------ */}
      <section className="band band--tight frame">
        <Breadcrumb trail={[{ label: "Founding partners" }]} />

        <div style={{ marginBlockStart: "var(--space-6)" }}>
          <div style={{ marginBlock: "var(--space-5)" }}>
            <h1 className="display-2">
              Eight weeks of
              <br />
              measurement.
              <br />
              <em>Your data never moves.</em>
            </h1>
          </div>

          <div className="hero__lower">
            <p className="lead measure">
              A founding partner gets a private benchmark built the same way as the public index:{" "}
              {meta.scenarioCount} questions, {meta.platformCount} AI assistants,{" "}
              {count(meta.validDecisionCount)} decisions counted every week. We start at Level 1.
              There we hand you the numbers and a ready-to-run analysis pack, and your team runs
              the comparison on your own systems. Nothing of yours is sent to us.
            </p>
            <div className="stack">
              <ProvenanceStamp variant="block" />
              <p className="mono" style={{ color: "var(--fg-subtle)" }}>
                {count(meta.evaluationCount)} questions a week · {count(studyEvaluations)} across{" "}
                {WEEKS} weeks at today’s size · sample size {count(meta.effectiveN)} after allowing
                for repeats
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* --- Instrument size -------------------------------------------------- */}
      <section className="frame">
        {/* The cells are direct children: `.metric + .metric` paints the inner rules and the
            left padding, so a per-cell wrapper would break the row apart. */}
        <div className="metrics">
          <MetricCell
            label="Study length"
            value={`${WEEKS} weeks`}
            note={`${WEEKS} weekly runs, plus one re-run with a single thing changed`}
          />
          <MetricCell
            label="Questions"
            value={count(meta.scenarioCount)}
            note={`${clusters.length} shopping scenarios · ${meta.variantCount} wordings × ${meta.repeatCount} repeats each`}
          />
          <MetricCell
            label="Decisions counted a week"
            value={count(meta.validDecisionCount)}
            note={`from ${count(meta.evaluationCount)} questions · ${pct(overall.noDecisionRate)} no answer, ${pct(overall.invalidRate)} bad picks`}
          />
          <MetricCell
            label="Sample size"
            value={count(meta.effectiveN)}
            note="after allowing for repeats of the same situation, not the raw record count"
            interval={`smallest change we can spot: ${pts(floor)}–${pts(ceiling)} points`}
          />
        </div>
      </section>

      {/* --- What a partner gets ---------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>Eight weeks, six things you get</>}
          deck="The private study is the public method pointed at one brand, and stretched to cover the situations that brand competes in. Same steps, same records, same refusal to guess a winner."
          note={`Sample size ${count(meta.effectiveN)} a week · the margin of error allows for repeats of the same situation · version ${meta.version}`}
        />

        <div className="cards" style={{ "--cols": "2" } as React.CSSProperties}>
          {deliverables.map(([title, body]) => (
            <div className="card" key={title}>
              <span className="card__title">{title}</span>
              <span className="card__body">{body}</span>
            </div>
          ))}
        </div>

        <table role="table" className="dt" style={{ marginBlockStart: "var(--space-7)" }}>
          <caption>
            The schedule, and the three points where we ask you for anything. None of them is data.
          </caption>
        <thead>
          <tr>
            <th scope="col">Week</th>
            <th scope="col" style={PROSE_CELL}>
              What happens
            </th>
            <th scope="col" style={PROSE_CELL}>
              What we need from you
            </th>
          </tr>
        </thead>
        <tbody>
          {SCHEDULE.map(([week, happens, needed]) => (
            <tr key={week}>
              <td className="mono" style={{ color: "var(--fg-subtle)", whiteSpace: "nowrap" }}>
                {week}
              </td>
              <td style={PROSE_CELL}>{happens}</td>
              <td className="body" style={PROSE_CELL}>
                {needed}
              </td>
            </tr>
          ))}
        </tbody>
        </table>

        <Callout label="What eight weeks can and cannot settle">
          At today’s size, the smallest change we can spot is {pts(floor)}–{pts(ceiling)} points,
          depending on where a brand sits. Anything shorter than two comparable weeks cannot show a
          trend at all, which is why this runs {WEEKS} weeks rather than two. If your question
          needs a smaller change than that, the answer is more situations, not a longer stare at
          the same ones.
        </Callout>
      </section>

      {/* --- The ladder -------------------------------------------------------- */}
      <section className="band" data-surface="dark" id="ladder">
        <SectionHead
          title={
            <>
              Four levels. <em>We start at the second one.</em>
            </>
          }
          deck="Sharing your sales data is a step you can take later, not something we need to start. You begin at the level that moves the least data, and nothing makes you go further. We built the index to work even if nobody ever does."
          note="The public index does not change with the level you choose, or with whether you take part at all."
        />

        {/* The ladder paints its own gaps with `currentColor`, which on the dark surface would put
            near-white 1px rules between the steps. Repointed at the hairline token instead. */}
        <div
          className="ladder"
          style={{ background: "var(--hairline-strong)", borderColor: "var(--hairline-strong)" }}
        >
          {LADDER.map((level) => (
            <div className="ladder__step" key={level.id}>
              <span className="ladder__level">{level.id}</span>
              <span className="ladder__title">{level.name}</span>
              <span className="ladder__body">{level.summary}</span>
              {level.id === "Level 1" && (
                <span style={{ marginBlockStart: "auto" }}>
                  <span className="flag flag--sig">default starting point</span>
                </span>
              )}
            </div>
          ))}
        </div>

        <table role="table" className="dt" style={{ marginBlockStart: "var(--space-7)" }}>
          <caption>
            The four questions a security reviewer will ask, answered at every level.
          </caption>
        <thead>
          <tr>
            <th scope="col">Level</th>
            <th scope="col" style={PROSE_CELL}>
              What moves
            </th>
            <th scope="col" style={PROSE_CELL}>
              What never moves
            </th>
            <th scope="col" style={PROSE_CELL}>
              Who has to approve
            </th>
            <th scope="col" style={PROSE_CELL}>
              How long a security review takes
            </th>
          </tr>
        </thead>
        <tbody>
          {LADDER.map((level) => (
            <tr key={level.id}>
              <th scope="row" style={ROW_HEAD}>
                <span className="mono" style={{ color: "var(--fg-subtle)", display: "block" }}>
                  {level.id}
                </span>
                <strong>{level.name}</strong>
              </th>
              <td className="body" style={PROSE_CELL}>
                {level.moves}
              </td>
              <td className="body" style={PROSE_CELL}>
                {level.never}
              </td>
              <td className="body" style={PROSE_CELL}>
                {level.approvals}
              </td>
              <td className="body" style={PROSE_CELL}>
                {level.review}
              </td>
            </tr>
          ))}
        </tbody>
        </table>

        <div
          className="stack"
          style={{ "--stack-gap": "var(--space-4)", marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <Callout label="Why Level 1 is the default">
            It is the only level with no data flowing to a supplier to review. So it is the only
            one that can start in a fortnight rather than a quarter. It is also the harder test. If
            the link between what AI picks and what you sell is real, it shows up in{" "}
            <strong>your</strong> warehouse. It is worked out by <strong>your</strong> analyst,
            against numbers we never see. A finding like that is one we cannot have flattered.
          </Callout>

          <Callout label="These review times are estimates, not a track record" tone="limit">
            No partner has completed a Level 2 export yet. So the times above are what the design
            aims for and what we plan around, not something we have watched happen. We would rather
            tell you that now than have you find it out in the third meeting.
          </Callout>
        </div>
      </section>

      {/* --- The never-list ----------------------------------------------------- */}
      <section className="band" id="never" style={{ background: "var(--bg-sunken)" }}>
        <SectionHead
          title={<>The list that does not change at any level</>}
          deck="This part is written for whoever gets sent this page and has no interest in AI benchmarks. These are commitments, not reassurances, and they are the same at Level 1, Level 2 and Level 3."
          note="No level involves personal data. There is no level at which the list below becomes negotiable."
        />

        <div className="checks">
          {NEVER_ASK.map((item) => (
            <div className="check" key={item}>
              <span className="check__mark mono" aria-hidden="true">
                ✕
              </span>
              <span>{item}</span>
              <span />
            </div>
          ))}
        </div>

        <div
          className="prose"
          style={{ marginBlockStart: "var(--space-6)", maxWidth: "46rem" }}
        >
          <p>
            At Level 1 the question never comes up, because nothing of yours is sent at all. That is
            usually the quickest way through a review. At Level 2 the whole transfer is the
            six-column file below, and you can open it in a text editor before it goes. At Level 3
            it is a view your team writes. If that view holds anything on this list, we decline it
            rather than negotiate.
          </p>
          <p>
            If a later conversation asks for something on this list,{" "}
            <strong>the list wins</strong>. Send this page back to us. That is what it is for.
          </p>
        </div>
      </section>

      {/* --- The Level 2 export, literally --------------------------------------- */}
      <section className="band frame" id="export">
        <SectionHead
          title={
            <>
              Six rows a week. <em>This is the whole file.</em>
            </>
          }
          deck="If your team decides Level 1 has shown enough to be worth going further, this is the whole next step. Not a pipeline and not an integration: one CSV a week, produced by a scheduled query, small enough to check by eye before anyone sends it."
          note={`One file a week · ${EXPORT_ROWS.length} rows each · about ${exportRowsTotal} rows across the whole ${WEEKS}-week study`}
        />

        <p className="mono" style={{ color: "var(--fg-muted)", marginBlockEnd: "var(--space-5)" }}>
          week,channel,category,sessions,orders,revenue
        </p>

        <table role="table" className="dt">
          <caption>
            What the weekly file looks like. The values are placeholders: this page holds no
            partner data, and never will.
          </caption>
        <thead>
          {/* Headers are generated from the schema below, so the table and the CSV header line
              above it cannot drift apart. */}
          <tr>
            {EXPORT_COLUMNS.map(([column, type]) => (
              <th
                key={column}
                scope="col"
                style={type === "text" ? { ...LITERAL_HEAD, textAlign: "left" } : LITERAL_HEAD}
              >
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {EXPORT_ROWS.map(([week, channel, category]) => (
            <tr key={`${week}-${channel}`}>
              <td className="mono">{week}</td>
              <td className="mono" style={PROSE_CELL}>
                {channel}
              </td>
              <td className="mono" style={PROSE_CELL}>
                {category}
              </td>
              <td className="mono" style={{ color: "var(--fg-subtle)" }}>
                {MASK.sessions}
              </td>
              <td className="mono" style={{ color: "var(--fg-subtle)" }}>
                {MASK.orders}
              </td>
              <td className="mono" style={{ color: "var(--fg-subtle)" }}>
                {MASK.revenue}
              </td>
            </tr>
          ))}
        </tbody>
        </table>

        <div
          className="grid"
          style={{ "--cols": "2", "--grid-gap": "var(--space-7)", marginBlockStart: "var(--space-7)" } as React.CSSProperties}
        >
          <div>
            <table role="table" className="evidence">
            <caption className="visually-hidden">What each column in the Level 2 file means</caption>
            <thead>
              <tr>
                <th scope="col">Column</th>
                <th scope="col">What it means</th>
                <th scope="col">Type</th>
              </tr>
            </thead>
            <tbody>
              {EXPORT_COLUMNS.map(([column, type, definition]) => (
                <tr key={column}>
                  <th
                    scope="row"
                    style={{ ...LITERAL_HEAD, whiteSpace: "nowrap", verticalAlign: "top" }}
                  >
                    <code className="mono" style={{ color: "var(--fg)" }}>
                      {column}
                    </code>
                  </th>
                  <td className="body">{definition}</td>
                  <td className="mono" style={{ color: "var(--fg-subtle)" }}>
                    {type}
                  </td>
                </tr>
              ))}
            </tbody>
            </table>
          </div>

          <div
            className="stack"
            style={{ "--stack-gap": "var(--space-4)" } as React.CSSProperties}
          >
            <Callout label="The rules attached to the file">
              No keys: nothing in it joins back to a person, a visit, a device or an order. You
              hold back any total below the minimum count you set, before the file leaves you. You
              choose what a channel means and which currency you use, state both once, and keep
              them fixed. A definition that shifts mid-study hurts the analysis more than a rough
              one held steady.
            </Callout>

            <Callout label="What a file this small can support" tone="limit">
              {EXPORT_ROWS.length} rows a week across {WEEKS} weeks is {exportRowsTotal} rows in
              total. That is enough to report a link, with what we controlled for and how long a
              delay we assumed. It is not enough to show that one thing caused the other, and the
              report will say exactly that rather than leave the impression open.
            </Callout>
          </div>
        </div>
      </section>

      {/* --- What we would and would not report ---------------------------------- */}
      <section className="band" data-surface="dark" id="claims">
        <SectionHead
          title={<>The line we will not cross to make the study look conclusive</>}
          deck="Comparing our numbers with your sales means comparing two things measured in completely different ways. The useful version says what it assumes. The useless version squashes them into one number that cannot be wrong because it cannot be checked."
          note="Pick rate, visits from AI, orders credited to AI and revenue stay four separate numbers in every report we write."
        />

        <div
          className="grid"
          style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}
        >
          <div className="stack">
            <h3 className="lead">We would report</h3>
            <ul className="stack" style={{ "--stack-gap": "var(--space-4)" } as React.CSSProperties}>
              {WOULD_REPORT.map((item) => (
                <li className="body" key={item}>
                  {item}
                </li>
              ))}
            </ul>
          </div>

          <div className="stack">
            <h3 className="lead">We would refuse to report</h3>
            <ul className="stack" style={{ "--stack-gap": "var(--space-4)" } as React.CSSProperties}>
              {WOULD_NOT_REPORT.map((item) => (
                <li className="body" key={item}>
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div style={{ marginBlockStart: "var(--space-6)" }}>
          <Callout label="Why the refusals are the point" tone="warn">
            A supplier who will produce a single ROI number for you will produce one for your
            competitor next quarter. Same loose correlation, pointing the other way. What
            makes us worth anything is that we say no. That is only believable if the no is written
            down before the work starts, on a page you can hold us to.
          </Callout>
        </div>
      </section>

      {/* --- FAQ ------------------------------------------------------------------ */}
      <section className="band frame" id="faq">
        <SectionHead
          title={<>The six questions that decide this</>}
          deck="None of these has an answer that is both comfortable and true. Each answer below is the true one, written down before the call so it cannot be softened during it."
        />

        <div className="cards" style={{ "--cols": "2" } as React.CSSProperties}>
          {FAQ.map(([question, answer]) => (
            <div className="card" key={question}>
              <span className="card__title">{question}</span>
              <span className="card__body">{answer}</span>
            </div>
          ))}
        </div>
      </section>

      {/* --- The actual ask -------------------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" }}>
        <div className="split" style={{ "--split-a": "1fr", "--split-b": "0.85fr" } as React.CSSProperties}>
          <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
            <h2 className="display-3">
              A look at how we measure. <em>Not a purchase order.</em>
            </h2>
            <p className="body measure">
              Ninety minutes with your analytics team, on the method itself: the steps, the
              records, the margins of error, and the things it cannot do. If it does not survive
              that conversation there is no study, and we would rather find that out in week zero
              than week eight.
            </p>
            <Magnetic>
              <a
                className="button button--solid"
                href="mailto:research@chosen.ai?subject=Founding%20Measurement%20Study%3A%20methodology%20review"
              >
                Ask for a method review <span aria-hidden="true">↗</span>
              </a>
            </Magnetic>
          </div>

          <div
            className="stack"
            style={{ "--stack-gap": "var(--space-4)" } as React.CSSProperties}
          >
            <p className="micro">Read before the call</p>
            <Link className="link" href="/methodology">
              How we measure, in full ↗
            </Link>
            <Link className="link" href="/methodology#limitations">
              What we cannot do yet ↗
            </Link>
            <Link className="link" href="/decisions">
              The decisions, where every number traces back to a record ↗
            </Link>
            <Link className="link" href="/dashboard/calibration">
              The sales-comparison page, empty, exactly as it ships today ↗
            </Link>
          </div>
        </div>
      </section>

      {/* --- Provenance -------------------------------------------------------------- */}
      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p
          className="body micro"
          style={{ marginBlockStart: "var(--space-4)", textTransform: "none", letterSpacing: 0 }}
        >
          Every number on this page about the measurement is example data, made up to show how
          this works. None of it reports how a brand really performs. Every number about a partner
          is a placeholder: nobody has shared any sales data with us. The sales-comparison page
          ships empty until a partner connects.
        </p>
      </section>
    </PageShell>
  );
}
