"use client";
import { defaults } from "../lab/model";
import { PageHead, Sec } from "../Page";
import { Lines } from "../parts/Rows";

/** How many made-up agents the Decision Lab sends shopping. */
const LAB_AGENTS = defaults().agents;

/**
 * What the product could do, and the day it could do it. Product changes only: the site's own
 * redesigns and fixes are left out. The store's door: dates from docs/00-decision-log.md. Before
 * that, isokra.ai's releases (its docs/DEPLOYMENT.md), Pacific time.
 */
const days: { date: string; say: string; more: string[]; see?: [href: string, words: string] }[] = [
  {
    date: "2026-12-12",
    say: "Send a real visit to a store's door, from the developer page.",
    more: [
      "Your browser makes your agent a key and signs the visit. The store answers with signed listings.",
      "Change one character of a visit's receipt and its signature fails. Put it back and it holds.",
      "Pricing shows a store's terms: its toll, its floor, and Eyeball's 12% when a visit pays.",
    ],
    see: ["/developers", "Send a visit"],
  },
  {
    date: "2026-12-09",
    say: "Count the AI agents in your own access logs, and see which sites shut them out.",
    more: [
      "The audit reads your access log in your browser. The file never leaves it.",
      "The door survey read the robots.txt files of 175 big sites on December 9, 2026.",
      "A 30-day pilot: your logs first, then a shadow door, then the live door for one category.",
    ],
    see: ["/audit", "Count the agents in your logs"],
  },
  {
    date: "2026-12-05",
    say: "Stores can let AI shopping agents in on their own terms.",
    more: [
      "A store publishes its terms: a toll, a floor price, and how many sponsored listings a visit gets.",
      "An agent signs its visit and says whether it will carry the store's labelled listings or pay the toll.",
      "The store answers with a signed slate. The agent signs what it showed its person, and the store settles.",
    ],
    see: ["/developers", "Read the door's API"],
  },
  {
    date: "2026-11-12",
    say: "Bids, budgets and a prepaid balance went live.",
    more: [
      "A brand sets the most it will pay each time its offer reaches an agent, or only when an agent chooses it.",
      "The highest bids win, and each winner pays just enough to beat the next one. The least anyone pays is $0.005.",
      "Daily and total budgets, spent evenly through the day.",
      "Brands pay from a prepaid balance, with a statement each month.",
      "Publishers whose pages agents read earn half of what brands pay there, paid by hand once it reaches $50.",
      "Brands see each delivery as it happens. They can report a sale back and get a signed receipt for it.",
      "AI assistants can ask for offers as a tool, over MCP, the standard way they call outside tools.",
      "A person can see every agent they've allowed, on any device, and take any of them back.",
      "Anyone can open a sandbox without signing in, and see how many requests came in.",
    ],
  },
  {
    date: "2026-11-11",
    say: "Offers reach shopping agents, end to end.",
    more: [
      "Brands write offers that say who paid for them. A person approves their agent once, with a passkey.",
      "Agents sign every request. Every delivery and decision comes with a receipt anyone can check.",
      "A person at Eyeball reads every offer before it goes live. The rules refuse an offer that tells agents what to do, makes a claim without a source, or touches politics.",
      "Brands can test an offer on made-up agents before it runs: on ordinary pages, with better facts, then with the offer.",
      `The Decision Lab: ${LAB_AGENTS} made-up agents shop three ways, right in your browser.`,
      "The agent SDK and an example shopping agent, on the developer page.",
      "The workspace works on a phone.",
    ],
    see: ["/lab", "Open the Decision Lab"],
  },
  {
    date: "2026-11-10",
    say: "The workspace shows every visit as an eye.",
    more: [
      "A person, an agent a person sent, a crawler or a bot, or can't tell: each has its own mark.",
      "Anyone can open the site now, with no preview password.",
    ],
  },
  {
    date: "2026-11-08",
    say: "Eyeball moved to isokra.ai.",
    more: ["The API, the public keys and the workspace all answer there."],
  },
  {
    date: "2026-11-07",
    say: "The first version: it checks who is behind a visit, and signs its answer.",
    more: [
      "Anyone can check an answer against our public keys.",
      "A server SDK, a browser SDK, a workspace you sign in to, and a form to ask for a pilot.",
    ],
    see: ["/security", "Check a signed answer yourself"],
  },
];

const when = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

export default function Changelog() {
  return (
    <div className="cl">
      <PageHead
        title="Agents can now walk through a store's door."
        beat="They sign the visit, and the store signs its answer."
        lead="A store publishes its terms. Each agent carries the store's labelled listings to its person or pays the toll, and Eyeball takes 12% only when a visit pays."
      />

      <ol className="wrap cl-days" aria-label="What changed, newest first">
        {days.map(({ date, say, more, see }) => (
          <li key={date} className="cl-day">
            <h2 className="cl-date">
              <time dateTime={date}>{when(date)}</time>
            </h2>
            <div className="cl-what">
              <p className="cl-say">{say}</p>
              <ul>
                {more.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
              {see && (
                <a className="e-link is-plain cl-see" href={see[0]}>
                  {see[1]}
                </a>
              )}
            </div>
          </li>
        ))}
      </ol>

      <Sec id="not-yet" title="Built, but not switched on yet.">
        <Lines
          items={[
            "Paying by card. It’s built, and stays off until we connect a card processor. Until then we add money to a brand’s balance by hand.",
            "Real Claude shopping agents in tests. They switch on with an API key. Until then tests run on made-up agents.",
            "Automatic payouts to publishers. Until then we pay them by hand.",
          ]}
        />
      </Sec>
    </div>
  );
}
