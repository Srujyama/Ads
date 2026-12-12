// The home after the street: one idea a section, each shown with the product's own thing, said
// to the brand ("your offer"). The rows of agents stay in the street's tally and the Decision
// Lab; down here it is the booth and the offer itself.
import { streetRun } from "./home/run";
import { Closing, Sec } from "./Page";
import { labOffer, OfferCard } from "./parts/OfferCard";
import { Scene } from "./parts/Scene";
import { siteSettings } from "./parts/useLabRun";

/** Who gets your offer at the booth, and who gets nothing: the booth up close, played once. */
export function Booth() {
  const s = streetRun();
  return (
    <Sec id="booth" title="Only agents a person sent get your offer.">
      <div className="hm-split">
        <div className="prose hm-say-more">
          <p>{`A person tells their agent what to find: “${s.ask}” They say yes once, with a passkey, and the agent carries that yes each time it asks for offers.`}</p>
          <p>Crawlers and bots get nothing, and you never pay for them.</p>
        </div>
        <Scene
          name="booth"
          words={{ agent: ["Sent by a person", "It gets your offer."], crawler: ["A crawler", "It gets nothing."] }}
        />
      </div>
    </Sec>
  );
}

/** Your offer as the agent receives it: the label, each claim with its source, the terms. */
export function Offer() {
  const card = labOffer(siteSettings(true));
  return (
    <Sec id="offer" title="Your offer is data the agent can check.">
      <div className="hm-split">
        <div className="prose hm-say-more">
          <p>Who paid for it, what it claims, a source for each claim, and the deal.</p>
          <p>The agent checks every source itself. A claim you can't back up costs you its trust.</p>
          <p>
            <a className="hm-link" href="/agents">
              What an agent receives, and what it never will
            </a>
          </p>
        </div>
        <OfferCard {...card} note="It never tells the agent what to do." />
      </div>
    </Sec>
  );
}

const doors: [href: string, name: string, say: string][] = [
  ["/brands", "Brands", "Put your offer in front of the shopping agents people send, and see what it changed."],
  ["/retailers", "Retailers", "Keep selling to your advertisers when agents do the shopping. Test it with three of them."],
  ["/agents", "Agent makers", "Offers your agent can check and weigh. Never an instruction in them."],
];

/** Three doors in, and publishers in one line. */
export function Doors() {
  return (
    <Sec id="for" title="Who it's for.">
      <ul className="hm-doors">
        {doors.map(([href, name, say]) => (
          <li key={href}>
            <a className="hm-door-link" href={href}>
              <span className="hm-door-title">{name}</span>
              <span className="hm-door-line">{say}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="hm-after">
        Publish reviews that agents read? Your pages can earn half of every offer delivered there.{" "}
        <a className="hm-link" href="/publishers">
          For publishers
        </a>
      </p>
    </Sec>
  );
}

const working: [href: string, name: string, say: string][] = [
  ["/developers", "The door API", "An agent signs its visit, and the store answers with signed listings. Send one request from the page."],
  ["/security", "Receipts anyone can check", "Every visit and every report is signed. Check one against the public keys without asking us."],
  ["/audit", "Agents in your logs", "Count the AI agents in your own access logs. The file never leaves your browser."],
  ["/lab", "The Decision Lab", "Test an offer against the same facts, unpaid. Only what it adds is worth paying for."],
];

/** What works today, and the ask. */
export function Today() {
  return (
    <>
      <Sec id="today" title="Working today.">
        <ul className="hm-today">
          {working.map(([href, name, say]) => (
            <li key={href}>
              <a className="hm-today-link" href={href}>
                <span className="hm-today-name">{name}</span>
                <span className="hm-today-say">{say}</span>
              </a>
            </li>
          ))}
        </ul>
      </Sec>
      <Closing title="We're looking for the first retail platform to test it with three of its advertisers." />
    </>
  );
}
