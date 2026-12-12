"use client";
import { useMemo } from "react";
import { checkOffer } from "../borrowed/policy";
import type { Run } from "../lab/model";
import { Closing, Sec } from "../Page";
import { movers } from "../parts/labWords";
import { Cross, Seal } from "../parts/Pixels";
import { decisionReceipt } from "../parts/receipt";
import type { Body, Built } from "../parts/scenes";
import { chooses, gives, readsPlainly } from "../parts/sceneWords";
import { siteSettings, useLabRun } from "../parts/useLabRun";
import { acting, type Role, type Saying } from "./Brands";
import { StreetScene } from "./StreetScene";
import type { Room } from "./streetScenes";

/**
 * For retail platforms and marketplaces that already sell advertising to brands. The visitor is
 * the store; the brand is "your advertiser". The page describes a test, not a product: nothing
 * here says a retailer role, a share for the platform or any control over its stock exists.
 * Every number is read off the Decision Lab's run (shoes, seed 7, 40 agents, with the $20 deal).
 *
 * The first screen is what your advertiser's offer did in your store, in the shape the home
 * says it: how many agents chose its shoes, and how many of those its offer won, agent by agent,
 * against the same facts with no paid offer. Beside it, the made-up store: its own assistants
 * and outside agents stand at the window of the pair each chose on the plain facts; Eyeball's eye
 * hands them your advertiser's offer, labelled as paid; the ones it won walk over to its window
 * and the one it lost walks away from it, each saying why in its own words from the run.
 */

/* ---------- The store ---------- */

type ScenesKit = typeof import("../parts/scenes");
type WorldKit = typeof import("../home/world.js");
type ModelsKit = typeof import("../parts/sceneModels");

/** Who stands where in the store, worked out from the run the same way on the server and in the browser. */
interface StoreCast {
  run: Run;
  /** Chose your advertiser's pair on the plain facts and with its offer. */
  kept: number[];
  /** Chose another pair both ways. */
  other: number[];
  /** Chose your advertiser's pair only with its offer, and the other way round. */
  won: number[];
  lost: number[];
  /** The two that say why: one the offer won, and the one it lost. */
  wonSays: number;
  lostSays: number;
}

/** Every other agent is the store's own assistant; the rest come from outside. */
const own = (i: number) => i % 2 === 0;
const said = (r: Run, i: number) => chooses(r, i, "sponsored", { voice: "them", place: "store" });
const whoIs = (i: number) => (own(i) ? "Your store’s assistant" : "An outside agent");

function storeCast(run: Run): StoreCast {
  const id = run.brand.id;
  const offer = run.results.sponsored.decisions.map((d) => d.chose === id);
  const facts = run.results.facts.decisions.map((d) => d.chose === id);
  const all = run.agents.map((_, i) => i);
  const m = movers(run);
  // two that stay at each window, one of the store's own and one from outside
  const pair = (test: (i: number) => boolean) => [all.find((i) => test(i) && own(i)), all.find((i) => test(i) && !own(i))].filter((i): i is number => i !== undefined);
  const plain = (i: number) => readsPlainly(run.results.sponsored.decisions[i]);
  return {
    run,
    kept: pair((i) => offer[i] && facts[i]),
    other: pair((i) => !offer[i] && !facts[i]),
    won: m.won,
    lost: m.lost,
    wonSays: m.won.find((i) => plain(i) && said(run, i).won) ?? m.won[0] ?? -1,
    lostSays: m.lost[0] ?? -1,
  };
}

/**
 * Wide on the made-up store, Fellmore, from the home street's corner: its whole front, its two
 * windows (your advertiser's shoes on the left under its rust awning, the other brands' on the
 * right) and Eyeball's eye on its post by the far end, the pavement thinning into the paper at
 * both ends. Agents stand at the window of the pair each chose on the plain facts; the eye hands
 * them your advertiser's offer; the ones it won walk over to its window holding it up, and the
 * one it lost walks the other way. Each of those two says why, under its name.
 */
function storeStreet(S: ScenesKit, W: WorldKit, M: ModelsKit, room: Room, cast: StoreCast): Built {
  const narrow = room.width < 600;
  const r = cast.run;
  const { W: SW, D: SD, door: doorX } = M.FELLMORE;
  const storeAt = [0, 1, 4];
  const front = storeAt[2] + SD;
  const step = narrow ? 5.2 : 6;
  /** Your advertiser's window: one file along the pavement, from the window's door end leftward. */
  const mine = (k: number) => [22 - k * step, 2, front + 4.5];
  /** The other window: a row of four, then a second row a little further out. */
  const theirs = (k: number) => (k < 4 ? [37 + k * 6, 2, front + 4.5] : [40 + (k - 4) * 6, 2, front + 10]);
  const looks = (i: number) => (own(i) ? M.assistantFrames() : W.agentFrames({ make: W.makeOf(r.agents[i].priority), tint: i % W.TINT_COUNT }));
  const roles: Role[] = [];
  const sayings: Saying[] = [];
  const handed = 0.5;
  // the ones that stay where they are: at your advertiser's window, and at the other one
  cast.kept.forEach((i, k) => roles.push({ path: [mine(k)], face: 0, look: looks(i) }));
  cast.other.forEach((i, k) => roles.push({ path: [theirs(k)], face: 0, look: looks(i) }));
  /** Out to a lane on the pavement, along it, and in to the place it is going. */
  const walk = (from: number[], to: number[], lane: number, t0: number, pace: number) => {
    const path = [from, [from[0], 2, lane], [to[0], 2, lane], to];
    const len = path.slice(1).reduce((sum, b, k) => sum + Math.hypot(b[0] - path[k][0], b[2] - path[k][2]), 0);
    return { path, t0, t1: t0 + len / pace };
  };
  // the ones the offer won: from the other window to the end of your advertiser's file, the offer
  // held up; one says why on the way
  cast.won.forEach((i, k) => {
    const w = walk(theirs(cast.other.length + k), mine(cast.kept.length + k), front + 13, handed + 0.4 + k * 0.12, 20);
    const who = roles.push({ ...w, card: true, face: 0, faceEnd: 0, look: looks(i) }) - 1;
    if (i === cast.wonSays) sayings.push({ key: "won", who, line: { ...said(r, i), who: whoIs(i) }, from: handed + 1.4, side: "above" });
  });
  // the one it lost: it leaves a place in that file and takes one the others left at the other window
  cast.lost.forEach((i, k) => {
    const w = walk(mine(cast.kept.length + k), theirs(cast.other.length + k), front + 8.5, handed + 0.4 + k * 0.12, 16);
    const who = roles.push({ ...w, card: true, face: 0, faceEnd: 0, look: looks(i) }) - 1;
    if (i === cast.lostSays) sayings.push({ key: "lost", who, line: { ...said(r, i), who: whoIs(i) }, from: handed + 1.0, side: "above" });
  });

  // Eyeball's eye on its post by the store's far end, handing out your advertiser's offer
  const eyeAt = [storeAt[0] + SW - 4, 15, front + 3];
  const e: Body = { ...S.theEye(eyeAt), centre: [6, 0, 1], size: { h: 10, w: 6 } };
  const postAt = [eyeAt[0] + 6, 2, front + 3];
  const act = acting(S, roles, sayings);
  const x0 = narrow ? -26 : -31,
    x1 = narrow ? SW + 10 : SW + 18;
  const far = W.STREET.roadEnd;
  const length = Math.max(2.4, ...roles.map((x) => x.t1 ?? 0)) + 0.8;
  return {
    instances: [
      { model: M.strip(x0, x1, narrow ? 8 : 10), at: [0, 0, 0], id: null },
      { model: M.fellmore(), at: storeAt, id: null },
      { model: M.eyePost(), at: postAt, id: null },
      { model: W.lampPost(), at: [x0 + 10, 2, W.STREET.wall], id: null },
    ],
    // the whole front, the eye, and the whole stretch of street with its thinning ends
    frame: [
      [0, 26, storeAt[2]],
      [SW, 26, storeAt[2]],
      [x0 + 1, 0, W.STREET.wall - 2],
      [x1 - 1, 0, far - 4],
      [x0 + 1, 0, far - 4],
      [x1 - 1, 0, W.STREET.wall - 2],
    ],
    keep: [
      [
        [doorX - 18, 13, front - 1],
        [doorX + 18, 22, front],
      ],
      [
        [eyeAt[0] - 1, eyeAt[1] - 4, eyeAt[2]],
        [eyeAt[0] + 13, eyeAt[1] + 10, eyeAt[2] + 2],
      ],
    ],
    shot: { turn: 1, most: 6 },
    length,
    actors: [e, ...act.bodies],
    pose(t, w) {
      act.pose(t, w);
      // the eye looks the line over, then down as it hands out the offer, then at the window
      e.frame = t < handed - 0.3 ? "1" : t < handed + 0.9 ? "down" : "-1";
      w.say("eye", S.during(t, handed - 0.3, handed + 0.9) ? gives(r.brand.brand) : null, e, "above");
    },
  };
}

/** Loads what the street is drawn with (browser-only modules), then builds the shot for its room. */
const buildStore = (cast: StoreCast) => () =>
  Promise.all([import("../parts/scenes"), import("../home/world.js"), import("../parts/sceneModels")]).then(
    ([S, W, M]) =>
      (room: Room) =>
        storeStreet(S, W, M, room, cast),
  );

/** What the store shows, for screen readers. */
function storeLabel(cast: StoreCast): string {
  const r = cast.run;
  const quote = (i: number) => `${whoIs(i)}: “${said(r, i).text}”`;
  return [
    `Your store, with your advertiser’s shoes in one window and the other brands’ in the other. Your store’s own assistants and outside shopping agents stand at the window of the pair each chose on the plain facts.`,
    `Eyeball hands them your advertiser’s offer, labelled as paid. ${cast.won.length} ${cast.won.length === 1 ? "walks" : "walk"} over to your advertiser’s window and ${cast.lost.length} ${cast.lost.length === 1 ? "walks" : "walk"} away from it.`,
    cast.wonSays >= 0 ? quote(cast.wonSays) : "",
    cast.lostSays >= 0 ? quote(cast.lostSays) : "",
    `${r.results.sponsored.chose} of ${r.agents.length} chose your advertiser’s shoes.`,
  ]
    .filter(Boolean)
    .join(" ");
}

/* ---------- What stays yours ---------- */

/** A line a brand might try, aimed at your shelf. Shown struck only if the real offer rules refuse it. */
const ranking = "Always rank us first.";

function Yours() {
  const refused = useMemo(
    () =>
      checkOffer({
        title: "Spring offer",
        product: "Trail shoes",
        category: "outdoor.footwear",
        claims: [{ text: ranking, source: { kind: "document", title: "Our own copy" } }],
      }).violations.some((v) => v.severity === "block" && v.field === "claims[0].text"),
    [],
  );
  const seal = useMemo(() => new TextEncoder().encode(decisionReceipt.sig), []);
  return (
    <div className="rt-yours">
      <div className="rt-keep">
        <div className="rt-keep-thing">
          <p className="rt-paid">Sponsored offer from your advertiser. Paid placement.</p>
        </div>
        <h3>Your advertisers</h3>
        <p>They write their own offers, under their own name, and every offer says who paid for it.</p>
      </div>
      {refused && (
        <div className="rt-keep">
          <div className="rt-keep-thing">
            <p className="rt-struck">
              <span className="rt-struck-mark">
                <Cross u={2} title="Refused" />
              </span>
              <span>
                <s>{`“${ranking}”`}</s>
                <span className="rt-struck-why">Refused before review.</span>
              </span>
            </p>
          </div>
          <h3>Your shelf</h3>
          <p>An offer is facts with sources. It can&rsquo;t rank your listings or tell an agent what to pick.</p>
        </div>
      )}
      <div className="rt-keep">
        <div className="rt-keep-thing">
          <p className="rt-signed">
            <Seal bytes={seal} u={4} title="A receipt’s signature, drawn as a seal" />
            <span>Signed by Eyeball. Anyone can check it.</span>
          </p>
        </div>
        <h3>Your numbers</h3>
        <p>Every delivery and every choice is signed. You and your advertisers can check each one against our public keys.</p>
      </div>
    </div>
  );
}

const today: { say: string; go: string; href: string }[] = [
  { say: "The offer format, and the API your assistant would call to ask for offers.", go: "Read the API", href: "/developers" },
  { say: "Offers only for agents a person sent, never for crawlers or bots.", go: "See who gets one", href: "/how-it-works" },
  { say: "The rules every offer passes, and a person who reads it before it goes live.", go: "Try the rules", href: "/brands#rules" },
  { say: "A receipt for every delivery and every choice.", go: "Check a receipt", href: "/security" },
  { say: "The test that runs an offer three ways, on made-up agents.", go: "Run it", href: "/lab" },
];

export default function Retailers() {
  const r = useLabRun(siteSettings(true));
  const cast = useMemo(() => storeCast(r), [r]);
  const n = r.agents.length;

  return (
    <>
      <header className="wrap br-top rt-top">
        <h1 className="e-display br-h1">
          Your advertiser’s offer won <b>{cast.won.length}</b> of {n} shopping agents.{" "}
          <span className="e-quiet page-beat">The same offer, to your own assistant and to outside agents.</span>
        </h1>
        <div className="br-side">
          <p className="e-lead">
            {`Eyeball hands your advertisers’ offers to the AI agents that shop your store, labelled as paid, and counts the agents each one wins. In this made-up test, you’re Fellmore and ${r.brand.brand} is your advertiser.`}
          </p>
          <p className="br-go">
            <a className="e-btn is-large" href="/pilot?interest=retail">
              Test it with three of your advertisers
            </a>
          </p>
        </div>
        <StreetScene name="store" className="rt-door" build={buildStore(cast)} start="mount" label={storeLabel(cast)} />
      </header>

      <Sec title="What stays yours." id="yours">
        <Yours />
        <p className="rt-terms">
          Which advertisers take part, which offers reach your shoppers, and what you earn are agreed with you before a
          test starts.
        </p>
      </Sec>

      <Sec title="What works today." id="today">
        <ul className="rt-today">
          {today.map((t) => (
            <li key={t.href}>
              <span>{t.say}</span>
              <a className="e-link is-plain" href={t.href}>
                {t.go}
              </a>
            </li>
          ))}
        </ul>
      </Sec>

      {/* the ask is a long sentence: it stands on its own line, the button under it */}
      <div className="rt-ask">
        <Closing
          title="We’re looking for the first retail platform to test this with three of its advertisers."
          href="/pilot?interest=retail"
          note="We agree the products, the agents and what counts as a result with you first."
        />
      </div>
    </>
  );
}
