"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import EyeMark from "../eyes/EyeMark";
import type { Run } from "../lab/model";
import { Closing, PageHead, Sec } from "../Page";
import { AgentMark } from "../parts/AgentMark";
import { Tick } from "../parts/Pixels";
import type { Built } from "../parts/scenes";
import { bestCredited, caught, reads, readsPlainly } from "../parts/sceneWords";
import { siteSettings, useLabRun } from "../parts/useLabRun";
import { acting, type Role, type Saying } from "./HowItWorks";
import { StreetScene } from "./StreetScene";
import type { Room } from "./streetScenes";

/**
 * The company: what it believes, in a sentence anyone gets (the headline), and beside it the
 * street where you watch it happen: Eyeball's eye hands an agent a person sent a brand's offer,
 * and two agents who already have it say what they make of its claims, one checking out and one
 * that can't be checked, in their own words from the Decision Lab's run. Then the three ways a
 * brand can reach a shopping agent drawn as three steps with ours lit, what works today and what
 * doesn't yet, and the ask.
 */

/* ------------------------------------------------------------------ */
/* The street: agents weighing an offer's claims                        */
/* ------------------------------------------------------------------ */

type ScenesKit = typeof import("../parts/scenes");
type WorldKit = typeof import("../home/world.js");
type ModelsKit = typeof import("../parts/sceneModels");

/** Who is where, read off the run the same way on the server and in the browser. */
interface Cast {
  run: Run;
  /** Credits the claim that checks out, and chose the brand. */
  believer: number;
  /** Caught the claim that can't be checked, and chose another shop. */
  doubter: number;
  /** At the counter, being handed the offer; then the line behind it. */
  counter: number;
  line: number[];
  /** Gone in at the brand's door already. */
  inside: number[];
}

function castOf(r: Run): Cast {
  const d = (i: number) => r.results.sponsored.decisions[i];
  const all = r.agents.map((_, i) => i);
  const plain = (i: number) => readsPlainly(d(i));
  const believer = all.find((i) => plain(i) && d(i).outcome === "chose" && !!bestCredited(d(i))) ?? 0;
  const doubter = all.find((i) => plain(i) && d(i).outcome !== "chose" && !!caught(d(i))) ?? 1;
  const rest = all.filter((i) => i !== believer && i !== doubter);
  return {
    run: r,
    believer,
    doubter,
    counter: rest[0],
    line: rest.slice(1, 4),
    inside: rest.filter((i) => d(i).outcome === "chose").slice(0, 3),
  };
}

/** What each of the two says about the claim it weighed. */
function sayings(c: Cast) {
  const r = c.run;
  const d = (i: number) => r.results.sponsored.decisions[i];
  const good = bestCredited(d(c.believer));
  const bad = caught(d(c.doubter));
  const reading = (i: number, id?: string) => (id ? d(i).readings.find((x) => x.claim.id === id) : undefined);
  const yes = reading(c.believer, good?.id);
  const no = reading(c.doubter, bad?.id);
  return { yes: yes ? reads(yes, "them") : null, no: no ? reads(no, "them") : null };
}

/**
 * Eyeball's booth and the brand's shop beside it, from the street's other corner. Agents a person
 * sent wait in line at the booth; the eye hands the one at the counter the brand's offer, and it
 * turns round holding it up. Between the booth and the shop, two agents who already have the offer
 * stand reading it: one says the claim it checked holds, the other that the claim it can't check
 * doesn't count. Some that chose the brand wait at its door. A crawler rolls by and gets nothing.
 */
function weighShot(S: ScenesKit, W: WorldKit, M: ModelsKit, room: Room, c: Cast): Built {
  const narrow = room.width < 600;
  const r = c.run;
  const look = (i: number, tone: "grey" | "ink") => W.agentFrames({ tone, make: W.makeOf(r.agents[i].priority), tint: i % W.TINT_COUNT });
  const said = sayings(c);
  const roles: Role[] = [];
  const lines: Saying[] = [];
  const DOOR_X = S.FENNICK_DOOR[0] + 1.5;

  // the ones that chose the brand, at its door, facing it
  c.inside.forEach((i, k) => roles.push({ path: [[DOOR_X - 5 + k * 5, 2, 20.5 + (k % 2) * 2]], face: 2, look: look(i, "ink") }));
  // the two weighing the offer, at the kerb between the shop and the booth, holding it up, facing
  // you; what they say falls on the open road side, clear of the shop's name and the booth's
  // (a phone shows one bubble, the doubter's: there it stands where the road below it is open)
  const believer = roles.push({ path: [[51, 2, 28.6]], face: 0, cardFirst: true, look: look(c.believer, "grey") }) - 1;
  const doubter = roles.push({ path: [narrow ? [36, 2, 29.4] : [13, 2, 28.6]], face: 0, cardFirst: true, look: look(c.doubter, "grey") }) - 1;
  if (said.yes) lines.push({ key: "yes", who: believer, line: said.yes, from: 0.4, side: "below" });
  if (said.no) lines.push({ key: "no", who: doubter, line: said.no, from: 1.7, side: "below" });
  // the line at the booth, facing it
  c.line.forEach((i, k) => roles.push({ path: [W.spotInLine(k + 1)], face: 3, look: look(i, "grey") }));
  const act = acting(S, roles, lines);

  // the one at the counter: handed the offer, it turns round holding it up
  const atCounter = S.agent([...W.COUNTER], look(c.counter, "grey"));
  const card = S.flying();
  const eye = S.theEye(S.EYE_AT);
  const give = [1.0, 1.5];
  // a crawler on the road: it rolls past the booth and gets nothing
  const cart = S.cart([128, 2, S.ROAD]);
  const length = 5.2;

  const x0 = narrow ? -2 : -8,
    x1 = narrow ? 112 : 118;
  return {
    instances: [
      { model: M.strip(x0, x1, 12), at: [0, 0, 0], id: null },
      { model: W.fennick(), at: [...S.FENNICK_AT], id: null },
      ...S.boothBlock(false),
    ],
    // the brand's shop and Eyeball's booth whole, roofs and all, the line up the street from the
    // booth and the road before them
    frame: [
      [0, 34, 2],
      [48, 34, 2],
      [56, 37, 2],
      [90, 37, 2],
      [S.EYE_AT[0] + 6, S.EYE_AT[1] + 10, S.EYE_AT[2]],
      [x0 + 10, 0, S.NEAR - 3],
      [W.spotInLine(3)[0] + 6, 0, S.NEAR - 3],
      [W.spotInLine(3)[0] + 6, 0, W.STREET.wall],
    ],
    keep: [S.FENNICK_KEEP, ...S.BOOTH_KEEP],
    shot: { turn: 0, most: 6 },
    length,
    actors: [eye, card, atCounter, cart, ...act.bodies],
    pose(t, w) {
      act.pose(t, w);
      atCounter.at = [...W.COUNTER];
      atCounter.turn = t >= give[1] + 0.4 ? 0 : 2;
      atCounter.frame = t >= give[1] ? "cstand" : "stand";
      S.hands(card, S.EYE_AT, atCounter, give[0], give[1], t);
      eye.frame = t >= give[0] - 0.4 && t < give[1] + 0.6 ? "down" : "2";
      // it rolls the length of the street and out of the picture before the end
      const rolled = S.rolls(cart, [[128, 2, S.ROAD], [-14, 2, S.ROAD]], 0, length - 0.4, t);
      cart.visible = !rolled.done;
    },
  };
}

const buildStreet = (c: Cast) => () =>
  Promise.all([import("../parts/scenes"), import("../home/world.js"), import("../parts/sceneModels")]).then(
    ([S, W, M]) =>
      (room: Room) =>
        weighShot(S, W, M, room, c),
  );

/** What the street shows, for screen readers. */
function streetLabel(c: Cast): string {
  const said = sayings(c);
  const words = [
    "Eyeball's booth on a street of shops. Shopping agents a person sent wait in line, and the eye hands the one at the counter a brand's offer.",
  ];
  if (said.yes) words.push(`An agent holding the offer says “${said.yes.text}”`);
  if (said.no) words.push(`Another says “${said.no.text}”`);
  words.push("A crawler rolls past on the road and gets nothing.");
  return words.join(" ");
}

/* ------------------------------------------------------------------ */
/* Three steps up, and the one we stand on                              */
/* ------------------------------------------------------------------ */

type Paint = "o" | "l" | "w";
const paints: Record<Paint, string> = { o: "co-px-ink", l: "co-px-pale", w: "co-px-white" };

/** A small drawing on the eye marks' grid: o ink, l pale, w white, . nothing. */
function Pixels({ rows, u, className }: { rows: string[]; u: number; className?: string }) {
  const cells: { x: number; y: number; p: Paint }[] = [];
  rows.forEach((row, y) => [...row].forEach((c, x) => c !== "." && cells.push({ x, y, p: c as Paint })));
  return (
    <svg
      className={className}
      width={rows[0].length * u}
      height={rows.length * u}
      viewBox={`0 0 ${rows[0].length} ${rows.length}`}
      shapeRendering="crispEdges"
      aria-hidden="true"
      focusable="false"
    >
      {cells.map(({ x, y, p }) => (
        <rect key={`${x}.${y}`} x={x} y={y} width={1} height={1} className={paints[p]} />
      ))}
    </svg>
  );
}

/** A web page with a brand's facts boxed on it. */
const PAGE = [
  "oooooooooooooo",
  "owwwwwwwwwwwwo",
  "owlllllllwwwwo",
  "owwwwwwwwwwwwo",
  "owllllllllllwo",
  "owlllllllllwwo",
  "owwwwwwwwwwwwo",
  "owoooooooooowo",
  "owowwwwwwwwowo",
  "owowoooooowowo",
  "owowwwwwwwwowo",
  "owoooooooooowo",
  "owwwwwwwwwwwwo",
  "owllllllllllwo",
  "owlllllllwwwwo",
  "owwwwwwwwwwwwo",
  "oooooooooooooo",
];
/** An offer, held out: the ink rule across its top, then its lines. */
const CARD = [
  "ooooooooooo",
  "ooooooooooo",
  "owwwwwwwwwo",
  "owlllllllwo",
  "owwwwwwwwwo",
  "owllllllwwo",
  "owwwwwwwwwo",
  "ooooooooooo",
];

/**
 * Eyeball's eye hands an offer to an agent a person sent; the agent reads it and chooses (it turns
 * to ink, the way every page draws "chose"). Once, when the step is first seen.
 */
function Handoff() {
  const box = useRef<HTMLDivElement>(null);
  const [given, setGiven] = useState(false);
  const [chose, setChose] = useState(false);
  useEffect(() => {
    const node = box.current;
    if (!node) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") {
      setGiven(true);
      setChose(true);
      return;
    }
    let timer = 0;
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        seen.disconnect();
        setGiven(true);
        // it walks up, is handed the offer, reads it, then chooses
        timer = window.setTimeout(() => setChose(true), 2200);
      },
      { threshold: 0.6 },
    );
    seen.observe(node);
    return () => {
      seen.disconnect();
      clearTimeout(timer);
    };
  }, []);
  return (
    <div className={`co-hand${given ? " is-given" : ""}`} ref={box}>
      <EyeMark kind="H1" u={5} />
      <span className="co-card">
        <Pixels rows={CARD} u={5} />
      </span>
      <AgentMark state={chose ? "chose" : "working"} className="co-agent" />
    </div>
  );
}

/** Many brands' offers, for many agents: the exchange that comes later, drawn pale. */
function Fan() {
  return (
    <span className="co-fan">
      <Pixels rows={CARD} u={5} />
      <Pixels rows={CARD} u={5} />
      <Pixels rows={CARD} u={5} />
    </span>
  );
}

function Levels() {
  return (
    <ol className="co-steps" aria-label="Three ways to reach a shopping agent">
      <li className="co-step">
        <div className="co-step-art" aria-hidden="true">
          <Pixels rows={PAGE} u={5} />
        </div>
        <h3>Your facts on a page.</h3>
        <p>People, agents and crawlers all read it. Nobody can tell what it changed.</p>
      </li>
      <li className="co-step is-ours">
        <div className="co-step-art" aria-hidden="true">
          <Handoff />
        </div>
        <p className="co-here">We work here.</p>
        <h3>An agent shopping for someone asks for offers.</h3>
        <p>Only agents that a person sent get one, labelled as paid. Then we see what each one chose.</p>
      </li>
      <li className="co-step is-next">
        <div className="co-step-art" aria-hidden="true">
          <Fan />
        </div>
        <h3>Any agent asks any brand.</h3>
        <p>One open exchange, with every result there to check. That comes later.</p>
      </li>
    </ol>
  );
}

/* ------------------------------------------------------------------ */
/* What works today, and what doesn't yet                                */
/* ------------------------------------------------------------------ */

const works: { say: string; href: string; go: string }[] = [
  { say: "An agent signs its visit, and the store answers with plain results and labelled sponsored listings.", href: "/developers", go: "Developers" },
  { say: "Every sponsored listing an agent gets says who paid for it.", href: "/how-it-works#offer", go: "See an offer" },
  { say: "Every visit and every report gets a signed receipt anyone can check.", href: "/security", go: "Security" },
  { say: "A store sets its toll and its floor. Eyeball takes 12%, and nothing from a visit that pays nothing.", href: "/pricing", go: "Pricing" },
  { say: "The Decision Lab, with made-up brands, and the count of agents in your own logs, both in your browser.", href: "/lab", go: "Decision Lab" },
];

const notYet: string[] = [
  "No brand, retail platform, publisher or agent maker is connected, so no real offer has reached a real person’s agent.",
  "Nobody outside has measured any of it, and tests with real AI shopping agents aren’t switched on.",
  "Card payments aren’t connected, so no brand has been charged.",
  "Nothing is built for retail platforms yet: no import of your advertisers, and no share for the platform.",
  "No outside proof-of-person service is connected.",
];

function Today() {
  return (
    <div className="co-today">
      <div className="co-col">
        <h3>Works today</h3>
        <ul className="co-list">
          {works.map((w) => (
            <li key={w.say}>
              <span className="co-mark">
                <Tick u={2} />
              </span>
              <span>
                {w.say}{" "}
                <a className="co-go" href={w.href}>
                  {w.go}
                </a>
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div className="co-col is-not">
        <h3>Not yet</h3>
        <ul className="co-list">
          {notYet.map((n) => (
            <li key={n}>
              <span className="co-mark co-dash" aria-hidden="true" />
              <span>{n}</span>
            </li>
          ))}
        </ul>
        <p className="co-after">
          What nobody has measured yet is on <a href="/sources#untested">the sources page</a>.
        </p>
      </div>
    </div>
  );
}

export default function Company() {
  // The agents on the street, and what they say, come from the Decision Lab's run (made-up agents).
  const r = useLabRun(siteSettings(true));
  const plain = useLabRun(siteSettings(false));
  const cast = useMemo(() => castOf(r), [r]);
  const dealWon = r.results.sponsored.chose - plain.results.sponsored.chose;
  const labelLost = plain.results.facts.chose - plain.results.sponsored.chose;
  const count = (k: number) => `${k} agent${k === 1 ? "" : "s"}`;
  return (
    <div className="co">
      <PageHead
        title={`A $${r.brand.deal.off} deal won ${count(dealWon)}. ${labelLost > 0 ? `A paid label alone lost ${labelLost}.` : "A paid label alone won nothing."}`}
        beat="Shopping agents weigh evidence, not ads."
        lead="Eyeball hands a brand’s offer to the AI shopping agents people send, with a source for every claim. Then it shows what the offer changed."
      >
        <div className="page-acts">
          <a className="e-btn is-large" href="/pilot?interest=retail">
            Start a pilot
          </a>
          <a className="e-btn is-large is-quiet" href="/how-it-works">
            See how it works
          </a>
        </div>
        <StreetScene
          name="co-street"
          className="co-scene"
          build={buildStreet(cast)}
          start="mount"
          label={streetLabel(cast)}
          caption={`${r.brand.brand} and every agent on this street are made-up.`}
        />
      </PageHead>
      <Sec id="levels" title="Three ways to reach AI shopping agents. We work on the second.">
        <Levels />
      </Sec>
      <Sec id="today" title="What works today, and what doesn’t yet.">
        <Today />
      </Sec>
      <Closing
        title="We’re looking for the first retail platform to test this with three of its advertisers."
        href="/pilot?interest=retail"
        note="Brands and agent makers are welcome too."
      />
    </div>
  );
}
