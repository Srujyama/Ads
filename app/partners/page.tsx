import type { Metadata } from "next";
import Link from "next/link";
import {
  Callout,
  MetricCell,
  PageShell,
  ProvenanceStamp,
  SectionHead,
} from "@/components";
import { Band, Grid, Stack } from "@/components/layout";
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
 * It answers one question — what do I get, and what do you want from me — so the method itself is
 * linked rather than restated. That belongs to /methodology, and the independence rules the FAQ
 * leans on belong to /about.
 */

/**
 * Programme length, in weekly cycles. This is a design decision about the engagement, not a
 * measurement, so it lives here — but every figure derived from it multiplies a real corpus count.
 */
const WEEKS = 8;

/** The literal Level 2 file, kept as a header line rather than a schema table. Six columns. */
const EXPORT_HEADER = "week,channel,category,sessions,orders,revenue";
const EXPORT_ROWS_PER_WEEK = 6;

/**
 * The schedule exists to answer one question a buyer asks silently: when do you start asking me
 * for things? The right-hand column is the answer — "nothing" in half the rows, and no data in
 * any of them.
 */
const SCHEDULE: Array<[string, string]> = [
  [
    "1–2",
    "Your product list, the situations you compete in, and sign-off on which requirements are must-haves. An approval, not data.",
  ],
  ["2–5", "Nothing. Four weeks of measurement against the wider set of situations."],
  ["5–7", "One decision: which single thing you want the re-run to change."],
  ["8", "Nothing. Comparing against your own sales starts here, if you want to."],
];

type Ladder = {
  id: string;
  name: string;
  /** Data that physically moves out of the partner's environment. */
  moves: React.ReactNode;
  /** The explicit never-list for this level, stated at the level rather than in a footnote. */
  never: string;
  /** Who signs, and how long their review runs. One question, asked by one reader. */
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
    moves: "Nothing. There is no agreement and no connection.",
    never: "Nothing applies. No data moves in either direction.",
    review: "Nobody has to approve anything. Every brand in the public index is already here.",
  },
  {
    id: "Level 1",
    name: "You check it yourself",
    moves:
      "Nothing of yours. We hand you the weekly numbers and a ready-to-run SQL and notebook pack; your analyst runs the comparison on your own systems and sends back a signed one-page finding.",
    never:
      "Every raw value. Rows, counts, revenue and ids stay where they are, because the analysis runs where your data already lives.",
    review:
      "Your analytics lead, and usually nobody else. Usually no security review at all, because no data flows to a supplier to review. That is the whole reason it is the default.",
  },
  {
    id: "Level 2",
    name: "Totals only, nothing personal",
    moves: (
      <>
        One CSV a week, {EXPORT_ROWS_PER_WEEK} rows: <code className="mono">{EXPORT_HEADER}</code>.
        Counts and total order value by week, channel and category. Nothing that identifies a
        person, a visit, a device or an order.
      </>
    ),
    never:
      "Customer ids, emails, addresses, order lines, payment data, browsing logs. The file holds no key that joins to any of them.",
    review:
      "Your analytics lead plus one privacy or legal reviewer, signing off a six-column file. Days rather than weeks: no personal data, no live connection, no logins issued.",
  },
  {
    id: "Level 3",
    name: "A read-only view you write",
    moves:
      "Exactly the columns in a view your team writes and owns, read-only, switchable off at any moment without telling us first.",
    never:
      "Anything outside the view. No write access, no underlying tables, no personal columns. If a view holds them, we decline it rather than negotiate.",
    review:
      "Analytics, privacy or legal, security and whoever owns the warehouse — four signatures, realistically — then weeks of full supplier security review: sign-on, access, logs, retention, storage, sub-processors.",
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
  "Any total small enough to identify a person. You hold those back before the file leaves you.",
  "Margins, unit costs and supplier terms. Nothing we run needs them.",
];

/**
 * `.dt` right-aligns every cell but the first, which is correct for figures and wrong for the two
 * tables here that carry prose. It also sets `white-space: nowrap` below the layout breakpoint so
 * a numeric row stays legible while the table scrolls — which on a sentence turned the ladder into
 * 3,237px of sideways scroll at 390px. These cells opt out of both and hold a floor width instead.
 */
const PROSE_CELL: React.CSSProperties = {
  textAlign: "left",
  verticalAlign: "top",
  whiteSpace: "normal",
  minInlineSize: "10rem",
};

/**
 * A `tbody` row header gets no `.dt` rule, so it carries the cell padding itself — and the sticky
 * anchoring the breakpoint gives `td:first-child` but not `th:first-child`, without which the
 * level a row belongs to scrolls out of sight on a phone. Inert on a desktop, where the table is
 * not a scroll container.
 */
const ROW_HEAD: React.CSSProperties = {
  ...PROSE_CELL,
  minInlineSize: "8rem",
  padding: "var(--space-4) var(--space-3)",
  borderBlockEnd: "1px solid var(--hairline)",
  fontWeight: 400,
  position: "sticky",
  insetInlineStart: 0,
  zIndex: 2,
  background: "var(--bg)",
};

const FAQ: Array<[string, string]> = [
  [
    "Can we see our data before you publish?",
    "You see the private report in full before it is final, and we publish nothing from it without your written approval. You can correct a product fact with a dated source; you cannot change a score, and the early look never reaches the public index.",
  ],
  [
    "What happens if we stop?",
    "You keep the report and the analysis pack. We delete any totals you sent on request, and at Level 1 there is nothing to delete. The public index carries on, because it never depended on your data, and any badge stops on its expiry date.",
  ],
  [
    "Who at CHOSEN sees what we send?",
    "At Level 1, nobody: nothing arrives. At Levels 2 and 3, named researchers, access tied to role, every look logged. Pooled work uses anonymous totals and must never reveal one partner’s economics — if an analysis would, we do not run it.",
  ],
  [
    "What does it cost, and do you want exclusivity?",
    "We agree each founding study one at a time, and the first ask is ninety minutes with your analytics team, not a purchase order. We do not sell exclusivity in a category: it would make the index worse. A testimonial or a logo is not a condition of anything.",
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
  const exportRowsTotal = EXPORT_ROWS_PER_WEEK * WEEKS;

  const deliverables: Array<[string, string]> = [
    [
      "Your own numbers, week by week",
      `Your pick rate every week with a margin of error on each point, and ${WEEKS} points to look at rather than one.`,
    ],
    [
      "A head-to-head, decision by decision",
      topLoss && topRival
        ? `Only the decisions you actually contested, and when you lose, which brand took it. In this example run, ${pct(topLoss.share)} of ${leader.brand.name}’s losses go to ${topRival.name}—named and counted.`
        : `Only the decisions you actually contested, and when you lose, which brand took it—named and counted, not guessed at.`,
    ],
    [
      "A split by AI assistant",
      `${meta.platformCount} assistants measured separately, each with its own no-answer rate, bad-pick rate and consistency. We record the version each app shows, word for word, and never call an app a model version.`,
    ],
    [
      "A breakdown by shopping situation",
      `${clusters.length} scenarios across ${meta.scenarioCount} questions: where you come first, where you are missing, and the reason behind each decision, handed to whoever owns it.`,
    ],
    [
      "Tests we write down before we run them",
      `${experiments.length} re-runs on the same questions with one thing changed and everything else held: ${experiments.map((experiment) => experiment.name.toLowerCase()).join(", ")}.`,
    ],
    [
      "A private report at the end",
      `What moved, what we refuse to call movement, and what the study cannot tell you. We publish nothing from it without your written approval.`,
    ],
  ];

  return (
    <PageShell>
      {/* --- Hero ------------------------------------------------------------ */}
      <Band pad="tight" gap={6}>
        <Stack gap={5}>
          <div>
            <h1 className="display-2">
              Eight weeks of
              <br />
              measurement.
              <br />
              <em>Your data never moves.</em>
            </h1>
          </div>

          <div className="hero__lower">
            <Stack gap={4}>
              <p className="lead measure">
                A private benchmark built exactly like the public index, pointed at one brand. We
                start at Level 1: we hand you the weekly numbers and a ready-to-run analysis pack,
                your analyst runs the comparison on your own systems, and nothing of yours is sent
                to us.
              </p>
              <Link className="link" href="/methodology">
                How we measure →
              </Link>
            </Stack>
            <Stack>
              <ProvenanceStamp variant="block" />
              <p className="mono mono--quiet">
                {count(meta.evaluationCount)} questions a week · {count(studyEvaluations)} across{" "}
                {WEEKS} weeks at today’s size · sample size {count(meta.effectiveN)}
              </p>
            </Stack>
          </div>
        </Stack>
      </Band>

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
            note="after allowing for repeats of the same situation"
            interval={`smallest change we can spot: ${pts(floor)}–${pts(ceiling)} points`}
          />
        </div>
      </section>

      {/* --- What a partner gets ---------------------------------------------- */}
      <Band>
        <SectionHead
          title={<>Eight weeks, six things you get</>}
          deck="The public method pointed at one brand, stretched to cover the situations that brand competes in."
          note={`Sample size ${count(meta.effectiveN)} a week · version ${meta.version}`}
        />

        <Stack gap={7}>
          <Grid as="cards" cols={3}>
            {deliverables.map(([title, body]) => (
              <div className="card" key={title}>
                <span className="card__title">{title}</span>
                <span className="card__body">{body}</span>
              </div>
            ))}
          </Grid>

          <table role="table" className="dt">
            <caption>
              {WEEKS} weekly runs, a read at the halfway point, a re-run with one thing changed,
              and a private report at the end. Below is every point where we ask you for anything,
              and none of them is data. The smallest change we can spot at today’s size is{" "}
              {pts(floor)}–{pts(ceiling)} points, which is why this runs {WEEKS} weeks rather than
              two.
            </caption>
            <thead>
              <tr>
                <th scope="col">Week</th>
                <th scope="col" style={PROSE_CELL}>
                  What we need from you
                </th>
              </tr>
            </thead>
            <tbody>
              {SCHEDULE.map(([week, needed]) => (
                <tr key={week}>
                  <td className="mono" style={{ color: "var(--fg-subtle)", whiteSpace: "nowrap" }}>
                    {week}
                  </td>
                  <td className="body" style={PROSE_CELL}>
                    {needed}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <Grid cols={2} gap={7}>
            <div className="prose">
              <p>
                <strong>What the report will say.</strong> Pick rate, visits from AI, orders
                credited to AI and revenue stay four numbers that never collapse into one score,
                each with a margin of error, what we controlled for and what delay we assumed. It
                says how much of the link survives the season, promotions and catalogue changes —
                including the weeks when most of it does not.
              </p>
            </div>
            <div className="prose">
              <p>
                <strong>What it will never say.</strong> No single ROI number, because this design
                cannot produce one you could defend. No causal claim pulled out of a correlation,
                however strong it looks. No finding that holds for only one wording, one day or one
                assistant. A supplier who produces an ROI number for you will produce one for your
                competitor next quarter, from the same correlation pointing the other way.{" "}
                <Link className="link" href="/about#refusals">
                  The six things we never print →
                </Link>
              </p>
            </div>
          </Grid>
        </Stack>
      </Band>

      {/* --- What we ask for, and what we never ask for -------------------------- */}
      <Band surface="dark" width="bleed" id="ladder">
        <SectionHead
          title={
            <>
              Four levels. <em>We start at the second one.</em>
            </>
          }
          deck="Sharing your sales data is a step you can take later, not something we need to start. Here is what each level moves, what it never moves, and the list that does not change at any of them."
          note="No level involves personal data. The public index does not change with the level you choose, or with whether you take part at all."
        />

        <Stack gap={7}>
          <table role="table" className="dt">
            <caption className="visually-hidden">
              What moves, what never moves, and who has to approve it, at each level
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
                  Who approves, and how long it takes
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
                    {level.id === "Level 1" && (
                      <span className="flag flag--sig" style={{ marginBlockStart: "var(--space-2)" }}>
                        where we start
                      </span>
                    )}
                  </th>
                  <td className="body" style={PROSE_CELL}>
                    {level.moves}
                  </td>
                  <td className="body" style={PROSE_CELL}>
                    {level.never}
                  </td>
                  <td className="body" style={PROSE_CELL}>
                    {level.review}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <Grid cols={2} gap={6}>
            <Callout label="Why Level 1 is the default">
              It is the only one that can start in a fortnight rather than a quarter, and it is the
              harder test: if the link is real it shows up in <strong>your</strong> warehouse,
              worked out by <strong>your</strong> analyst, against numbers we never see. A finding
              like that is one we cannot have flattered. Level 3 is only worth the effort once
              Level 1 or 2 has shown the link is there.
            </Callout>

            <Callout label="These review times are estimates, not a track record" tone="limit">
              No partner has completed a Level 2 export yet, so the times above are what the design
              aims for, not something we have watched happen. And {exportRowsTotal} rows across{" "}
              {WEEKS} weeks is enough to report a link, not enough to show that one thing caused
              the other — the report will say exactly that.
            </Callout>
          </Grid>

          <Stack gap={4}>
            <h3 className="display-4" id="never">
              What we will never ask for, at any level
            </h3>
            <p className="body measure">
              Written for whoever gets sent this page and has no interest in AI benchmarks. These
              are commitments, not reassurances, and they do not change between Level 1, Level 2
              and Level 3.
            </p>
            <Grid cols={2} gap={4}>
              {NEVER_ASK.map((item) => (
                <div className="check" key={item} style={{ borderBlockEnd: "none" }}>
                  <span className="check__mark mono" aria-hidden="true">
                    ✕
                  </span>
                  <span>{item}</span>
                </div>
              ))}
            </Grid>
            <p className="body measure">
              At Level 1 the question never comes up, because nothing of yours is sent at all. If a
              later conversation asks for something on this list, <strong>the list wins</strong>.
              Send this page back to us. That is what it is for.
            </p>
          </Stack>
        </Stack>
      </Band>

      {/* --- FAQ and the actual ask ----------------------------------------------- */}
      <Band id="faq" pad="tight" gap={6}>
        <SectionHead
          title={<>Four questions that decide this</>}
          deck={
            <>
              None of these has a comfortable answer that is also true, so each one here is the
              true one, written down before the call. Two more sit on About: taking part never
              changes your public score, and a number is never quietly changed —{" "}
              <Link className="link" href="/about#independence">
                the rules that make both true →
              </Link>
            </>
          }
        />

        <Grid as="cards" cols={2}>
          {FAQ.map(([question, answer]) => (
            <div className="card" key={question}>
              <span className="card__title">{question}</span>
              <span className="card__body">{answer}</span>
            </div>
          ))}
        </Grid>

        <div className="split" style={{ "--split-a": "1fr", "--split-b": "0.85fr" } as React.CSSProperties}>
          <Stack gap={5}>
            <h2 className="display-3">
              A look at how we measure. <em>Not a purchase order.</em>
            </h2>
            <p className="body measure">
              Ninety minutes with your analytics team on the method itself: the steps, the records,
              the margins of error, and the things it cannot do. If it does not survive that
              conversation there is no study, and week zero is a better place to find that out than
              week eight.
            </p>
            <Magnetic>
              <a
                className="button button--solid"
                href="mailto:research@chosen.ai?subject=Founding%20Measurement%20Study%3A%20methodology%20review"
              >
                Ask for a method review <span aria-hidden="true">↗</span>
              </a>
            </Magnetic>
          </Stack>

          <Stack gap={4}>
            <p className="micro">Read before the call</p>
            <Link className="link" href="/methodology#limitations">
              What we cannot do yet ↗
            </Link>
            <Link className="link" href="/decisions">
              The decisions every number traces back to ↗
            </Link>
            <Link className="link" href="/dashboard/calibration">
              The sales-comparison page, empty, exactly as it ships today ↗
            </Link>
          </Stack>
        </div>

        <Stack gap={4}>
          <p className="body micro" style={{ textTransform: "none", letterSpacing: 0 }}>
            Every measurement number here is example data, made up to show how this works. Every
            partner number is a placeholder: nobody has shared any sales data with us, and the
            sales-comparison page ships empty until a partner connects.
          </p>
          <ProvenanceStamp variant="block" />
        </Stack>
      </Band>
    </PageShell>
  );
}
