"use client";
import type { ReactNode } from "react";
import type { Run } from "../lab/model";
import { Closing, PageHead, Sec } from "../Page";
import { Arrive } from "../parts/Arrive";
import { labRun, siteSettings } from "../parts/useLabRun";

type Qa = readonly [question: string, answer: ReactNode];

/* The site's one result (CONCEPT.md section 3), with the $20 deal, read off the run, never typed in. */
const run: Run = labRun(siteSettings(true));
const facts = run.results.facts.chose;
const paid = run.results.sponsored.chose;
const off = run.brand.deal.text.match(/\$\d+ off/)?.[0] ?? "its deal";

/* Every answer is open: the answer is what someone came for. Each one says only what is true
   today (digest/product.md section 5). */
const groups: { title: string; id: string; items: Qa[] }[] = [
  {
    title: "What it is",
    id: "idea",
    items: [
      [
        "What is advertising to AI shopping agents?",
        <>
          A person sends an AI agent to shop for them, say for &ldquo;{run.task.ask.replace(/\.$/, "")}.&rdquo; A brand
          pays to hand that agent an offer, labelled as paid: claims about the product, a source for each, and the
          terms. The agent weighs it like anything else it reads, and may ignore it.
        </>,
      ],
      [
        "Why not just publish better product data?",
        <>
          You should. That&rsquo;s why we test every offer against the same facts, unpaid. A paid offer adds a label
          saying who paid, and it can carry a deal. Only what that adds is worth paying for. In the Decision
          Lab&rsquo;s made-up test, a brand&rsquo;s facts won {facts} of {run.agents.length} agents, and its paid
          offer, with {off}, took it to {paid}. <a href="/lab">Run it yourself</a>.
        </>,
      ],
      [
        "What is the Decision Lab?",
        <>
          A test that runs in your browser. {run.agents.length} AI shopping agents shop for the same thing three ways,
          and you can see what each one chose and why. The agents and the brands are made-up.{" "}
          <a href="/lab">Open it</a>.
        </>,
      ],
      [
        "What can an offer say?",
        <>
          Claims about the product, each with a source the agent can check, and the terms: price, deal, how long it
          lasts. It can&rsquo;t tell the agent what to do, or what to say to its person.{" "}
          <a href="/how-it-works#offer">See one</a>.
        </>,
      ],
      [
        "Do people see these offers?",
        "Only if their agent passes one on, with its label saying who paid. A publisher’s page looks the same as always to the people reading it.",
      ],
    ],
  },
  {
    title: "Who gets an offer",
    id: "who",
    items: [
      [
        "How do you know a person sent an agent?",
        <>
          Two signatures. The person says yes once, with a passkey, for one agent and the kinds of shopping they pick.
          The agent&rsquo;s maker signs every request. With only one of the two, there&rsquo;s no offer.{" "}
          <a href="/how-it-works#who">The details</a>.
        </>,
      ],
      [
        "Do crawlers count?",
        "Never. A crawler, a bot, or anything we can’t identify gets no offer and never counts as a delivery, signed or not.",
      ],
      [
        "What about election and political pages?",
        "No offers. Not on pages about elections, candidates or political issues, and not for shopping tasks that touch them.",
      ],
    ],
  },
  {
    title: "If you run a retail platform",
    id: "retail",
    items: [
      [
        "Can our own shopping assistant use it?",
        "Yes, through the same API any agent uses. Your shoppers say yes once with a passkey, and your assistant gets offers with signed receipts. We’d set up the first test with you.",
      ],
      [
        "Can we bring our own advertisers?",
        <>
          That&rsquo;s the test we&rsquo;re looking for: three of your advertisers, each with a labelled offer,
          measured three ways. For now each brand writes its offers in our workspace, with no import from your ad
          systems. <a href="/retailers">For retail platforms</a>.
        </>,
      ],
      [
        "Do outside agents get the same offers?",
        "Any agent with its person’s permission and its maker’s signature can ask, and it gets offers in the same labelled format. We’d agree with you which outside agents may get your advertisers’ offers.",
      ],
      [
        "What would the platform earn?",
        "We agree that with you before a pilot starts: a share for the platform, which offers can show in your assistant, and who gets credit for a sale. No retail platform runs Eyeball yet.",
      ],
    ],
  },
  {
    title: "What works today",
    id: "today",
    items: [
      [
        "Is any of this live?",
        "The door is. An agent can sign a visit, get the store's signed listings and report what it showed. No store, brand or agent maker is connected yet.",
      ],
      [
        "Can my agent use it today?",
        <>
          Yes. Make it an Ed25519 key, sign a visit to <code>/api/v1/visit</code>, then report what it showed at 
          <code>/api/v1/report</code>. The whole visit is one file: 
          <a href="https://github.com/Srujyama/Ads/blob/main/examples/agent.mjs">examples/agent.mjs</a>. Or <a href="/developers">send one from your browser</a>.
        </>,
      ],
      [
        "Is there an MCP server?",
        <>
          Not yet. The door speaks plain HTTPS with signed JSON. <a href="/developers">Read the API</a>.
        </>,
      ],
      [
        "How do you measure what an offer did?",
        <>
          We run the same shopping task three ways, on the same agents. The offer gets credit only for what it added
          over the brand&rsquo;s plain facts. <a href="/how-it-works">See it agent by agent</a>.
        </>,
      ],
      [
        "How accurate is it?",
        `Nobody outside has measured it yet. The ${run.agents.length} agents in the Decision Lab are made-up, and tests with real AI shopping agents aren’t switched on yet.`,
      ],
      [
        "Can I check a result without trusting you?",
        <>
          Yes. Every receipt is signed, and our public keys are published. <a href="/security">Check one</a>.
        </>,
      ],
    ],
  },
  {
    title: "Money and privacy",
    id: "terms",
    items: [
      [
        "What does it cost a brand?",
        <>
          A brand pays per delivery or per choice, at the second-highest bid, from $0.005. Crawlers, bots, unproven
          agents and the sandbox cost nothing. Card payments aren&rsquo;t connected yet, so no brand has been charged.{" "}
          <a href="/pricing">Pricing</a>.
        </>,
      ],
      [
        "What do publishers earn?",
        <>
          By default, half of what brands pay for offers that reach agents from their page. It&rsquo;s paid by hand
          once it passes $50, and no publisher has been paid yet. <a href="/publishers">For publishers</a>.
        </>,
      ],
      [
        "What do you keep about people?",
        <>
          As little as we can. For an agent: who signed for it, and when its permission ends. Never what the person
          asked it to find. <a href="/privacy">The full list</a>.
        </>,
      ],
    ],
  },
];

export default function Faq() {
  return (
    <div className="qa">
      <Arrive />
      <PageHead
        title="Questions."
        lead={
          <>
            Short answers for brands, retail platforms and the people who build shopping agents. If yours
            isn&rsquo;t here, <a href="/pilot?interest=other">ask us</a>.
          </>
        }
      />
      {groups.map((g) => (
        <Sec title={g.title} id={g.id} key={g.id}>
          <dl className="qa-list">
            {g.items.map(([q, a]) => (
              <div className="qa-one" key={q}>
                <dt>{q}</dt>
                <dd>{a}</dd>
              </div>
            ))}
          </dl>
        </Sec>
      ))}
      <Closing
        title="Try it with your own offer."
        note={
          <>
            Or see it first on made-up agents in <a href="/lab">the Decision Lab</a>.
          </>
        }
      />
    </div>
  );
}
