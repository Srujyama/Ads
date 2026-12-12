"use client";
import { useMemo } from "react";
import { Closing, PageHead, Sec } from "../Page";
import { marketEvidence } from "../evidence";
import { Arrive } from "../parts/Arrive";
import { movers } from "../parts/labWords";
import { Lines } from "../parts/Rows";
import { siteSettings, useLabRun } from "../parts/useLabRun";

/**
 * The outside sources Eyeball leans on, each as the rule it shaped, what the source says, and
 * where to read it. Only these three: no market statistics, no traffic figures, nobody else's
 * product news. Then what nobody has measured yet, lower down, said plainly.
 */
const kept: Record<string, { title: string; said: string; use: string; link: string }> = {
  "signed-agents": {
    title: "The agent’s maker signs every request.",
    said: "Web Bot Auth is a draft standard for that, written at the IETF, the group that writes the internet’s standards.",
    use: "A signature shows who runs an agent. To know a person sent it, we also ask that person for a passkey.",
    link: "The Web Bot Auth draft",
  },
  "device-evidence": {
    title: "The person says yes, not just their device.",
    said: "Apple’s Private Access Tokens let a website know a request came from a genuine device, without learning who is using it.",
    use: "A genuine device doesn’t show that its owner sent an agent shopping. So the person says yes once, with a passkey, for that agent.",
    link: "Apple on Private Access Tokens",
  },
  "genuine-experience": {
    title: "Every claim needs a source.",
    said: "The US Federal Trade Commission’s rule bans fake reviews, including ones that misstate the reviewer’s own experience.",
    use: "It covers reviews. We hold every claim in an offer to the same idea: the agent has to be able to check it.",
    link: "The FTC’s rule on fake reviews",
  },
};
const sources = Object.keys(kept).flatMap((id) => marketEvidence.filter((e) => e.id === id));
const count = ["No", "One", "Two", "Three", "Four", "Five"][sources.length] ?? String(sources.length);

export default function Sources() {
  const r = useLabRun(useMemo(() => siteSettings(true), []));
  const { won, lost } = movers(r);
  return (
    <div className="so">
      <Arrive />
      <PageHead
        title={`${count} public sources shaped our offer rules.`}
        beat="Who gets one, and what it says."
        lead="Eyeball hands brands’ offers to the AI agents people send shopping, labelled as paid."
      />

      <Sec id="sources" name="The outside sources">
        <ol className="so-list">
          {sources.map((e) => (
            <li key={e.id} id={e.id}>
              <h2 className="so-title">{kept[e.id].title}</h2>
              <div className="so-body">
                <p className="so-said">{kept[e.id].said}</p>
                <p className="so-use">{kept[e.id].use}</p>
                <p className="so-from">
                  <a href={e.href} target="_blank" rel="noopener noreferrer">
                    {kept[e.id].link}
                  </a>
                </p>
              </div>
            </li>
          ))}
        </ol>
      </Sec>

      <Sec id="untested" title="What nobody has measured yet.">
        <Lines
          items={[
            <>
              Whether a labelled offer changes what real agents choose, beyond better facts. In the{" "}
              <a href="/lab">Decision Lab</a>, a made-up brand&rsquo;s offer won {won.length} of {r.agents.length}{" "}
              made-up agents and lost {lost.length}. Real agents may not do the same.
            </>,
            "How many shopping agents people send today. No source we trust gives that number.",
            "How well Eyeball tells an agent that a person sent from a crawler. Nobody outside has measured it yet.",
            "A market size, or what an offer should cost. We don’t have one, and we won’t make one up.",
            "Advertising law for agents. It needs a lawyer’s reading.",
          ]}
        />
        <p className="so-belief">
          The rest is a belief: agents will do more of the shopping, and brands will pay for a fair hearing if the
          proof holds. A test is how we find out. <a href="/company">About us</a>
        </p>
      </Sec>

      <Closing
        title="Have a stronger source?"
        href="/pilot?interest=other"
        action="Send it to us"
        note="With a line on what it shows."
      />
    </div>
  );
}
