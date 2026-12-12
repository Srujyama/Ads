"use client";
import { Closing, PageHead, Sec } from "../Page";
import { Arrive } from "../parts/Arrive";
import { Lines, Rows, type Fact } from "../parts/Rows";

/*
 * What this site and the store's door do with what reaches them. It is said for this code, not for
 * isokra.ai's hosted service: no cookies, no sign-in, no analytics, and a door that answers each
 * visit and keeps nothing (lib/eyeball/live.ts). The pilot's rows come from docs/06-pilot.md.
 */

/** Everything a visitor can do here, where it goes, and what is kept. */
const here: Fact[] = [
  [
    "Read a page",
    "Your browser asks this site's server for it.",
    "The server may log the request, as any web server does. Nothing else is kept.",
  ],
  [
    "Count your access log",
    "Your browser reads the file on your computer.",
    "It never leaves your computer, and nothing about it is sent to us.",
  ],
  [
    "Send a visit from the developer page",
    "Your browser makes a key, signs a visit and sends it to the door.",
    "The door answers and keeps nothing. The key lives in that tab and is gone when you close it.",
  ],
  [
    "Write a pilot request",
    "Your browser writes it as you type.",
    "Nothing reaches us until you send it yourself, from your own email.",
  ],
];

/** What one agent's visit carries to the door, from lib/eyeball/protocol.ts. */
const carries = [
  "Its name and its key",
  "The store it is visiting",
  "What its person asked for: the kind of thing, their words, the most they'll pay, a size, and what it must have",
  "Whether it will carry the store's listings or pay the toll",
  "When it was signed",
];

/** The pilot, from docs/06-pilot.md: what we handle, and what we never see. */
const pilot: Fact[] = [
  ["Your access logs", "Stay with you.", "You run the audit on your own machine."],
  [
    "IP addresses, cookies and account ids",
    "Never read by us.",
    "The audit strips them before the daily extract leaves your machine.",
  ],
  [
    "Agent visits",
    "The agent, the page, the time, and how your site answered.",
    "Sent once a day as the extract, during the shadow door's 14 days.",
  ],
  ["Campaign bids", "One export, for the pilot's category only.", "Read through your ad server once the door is live."],
  ["What a person asked their agent for", "Only what the agent tells the door.", "It carries no name or account."],
  ["People's names, emails, addresses and payment details", "Never."],
  ["When you stop", "We delete what you sent within 7 days.", "And we say so in writing."],
];

const agree = [
  "How long we keep it.",
  "How we delete it.",
  "Whether it may train a model.",
  "Who is responsible for securing what.",
  "Who can run evaluations on it.",
];

export default function Privacy() {
  return (
    <div className="docs privacy">
      <Arrive />
      <PageHead
        title="This site keeps nothing about you."
        beat="Your log stays in your browser, and the door forgets every visit."
        lead="There are no cookies, no sign-in and no analytics or ad scripts here. The server that runs the site may log each request, as any web server does."
      />

      <Sec id="here" title="What happens to what you do here.">
        <Rows rows={here} major />
      </Sec>

      <Sec id="door" title="The door answers a visit, then forgets it.">
        <div className="pv-kept">
          <div className="e-box pv-in">
            <h3 className="pv-box-say">An agent&rsquo;s visit carries</h3>
            <dl className="pv-kept-list">
              {carries.map((c) => (
                <div key={c}>
                  <dt>{c}</dt>
                </div>
              ))}
            </dl>
          </div>
          <div className="e-box pv-out">
            <h3 className="pv-box-say">The door keeps</h3>
            <dl className="pv-kept-list">
              <div>
                <dt>Nothing</dt>
                <dd className="pv-gloss">
                  It picks the listings that fit, signs its answer and forgets the visit. It never
                  asks who the person is.
                </dd>
              </div>
            </dl>
            <p className="pv-dropped">
              A report says which listings the agent showed. The door checks it, signs what each side
              is owed, and keeps none of that either.
            </p>
          </div>
        </div>
      </Sec>

      <Sec id="pilot" title="In a pilot, your logs stay with you.">
        <Rows rows={pilot} major />
      </Sec>

      <Sec id="agree" title="Agreed before you share anything.">
        <div className="doc">
          <p className="pv-say">Before any real data leaves your systems, we agree in writing:</p>
          <Lines items={agree} />
          <p className="doc-after">
            The pilot kit has{" "}
            <a href="/downloads/data-sharing-checklist.md" download>
              a checklist for that conversation
            </a>
            .
          </p>
        </div>
      </Sec>

      <Sec id="your-part" title="Your part.">
        <Lines
          items={[
            "Run the audit on your own machine, and send us only the extract it writes.",
            "Keep customers' details out of a pilot request.",
            "The keys in this code are public. Never sign anything real with them.",
          ]}
        />
      </Sec>

      <Closing
        title="Ask us anything about your data."
        href="/pilot?interest=other"
        action="Write to us"
        note="Keep sensitive details out of your first message."
      />
    </div>
  );
}
