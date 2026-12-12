"use client";
import { useEffect, useMemo, useState } from "react";
import { checksOut, effects, offerClaims, type Run, type Settings } from "../lab/model";
import { productIn, taskById } from "../lab/tasks";
import { createDemoContext, createDemoReceipt, verifyDemoReceipt, type DemoReceipt } from "../observatory/demo-crypto";
import { Closing, PageHead, Sec } from "../Page";
import { Arrive } from "../parts/Arrive";
import { agents, movers } from "../parts/labWords";
import { labOffer, OfferCard } from "../parts/OfferCard";
import { Scene } from "../parts/Scene";
import type { Body, Built, Side, Words } from "../parts/scenes";
import { chooses, readsPlainly, type Line } from "../parts/sceneWords";
import { siteSettings, useLabRun } from "../parts/useLabRun";
import { StreetScene } from "./StreetScene";
import type { Room } from "./streetScenes";

/**
 * How it works, for the brand and the skeptic. The answer first, with nothing to work out: how
 * many agents your offer won, and how many would have chosen you anyway. Beside it, your door on
 * the street: the agents that chose you on the facts alone wait there in ink; the ones your offer
 * won walk up holding it; the one it lost walks away to another shop, saying why. Then one agent's
 * trip, a frame per section: who gets your offer (the booth), what your offer is (the offer card,
 * at your door), what is worth paying for (the same agents' three trips, counted), and how anyone
 * can check it (a receipt you can break). The visitor is the brand: "your offer". Every number and
 * every word an agent says is read off the Decision Lab's run with the $20 deal, never typed in.
 */

const SETTINGS: Settings = siteSettings(true);
const PRODUCT = productIn(taskById(SETTINGS.task), SETTINGS.brand);
/** The shoe, as a person would say it: "Ridgeline" for "Ridgeline WP". */
const SHOE = PRODUCT.name.replace(/\s+WP$/, "");
const curly = (s: string) => s.replace(/'/g, "’");
/** The lab's sources say "The brand's own survey"; here the brand is you. */
const yours = (s: string) =>
  curly(s)
    .replace(/^The brand’s own /, "your own ")
    .replace(/^The brand’s /, "your ")
    .replace(/^[A-Z](?=[a-z])/, (m) => m.toLowerCase())
    .replace(/\.$/, "");

/* ------------------------------------------------------------------ */
/* Your door: who your offer won, who came anyway, who it lost          */
/* ------------------------------------------------------------------ */

type ScenesKit = typeof import("../parts/scenes");
type WorldKit = typeof import("../home/world.js");
type ModelsKit = typeof import("../parts/sceneModels");
type VoxelKit = typeof import("../home/craft/voxel.js");
type Frames = ReturnType<WorldKit["agentFrames"]>;

/**
 * The pavement under the agents your offer won, washed with the one green, the way the home's
 * tally and the Decision Lab wash the marks of the agents an offer won. It lies a hair above the
 * paving, so it always shows over it.
 */
function wonWash(V: VoxelKit, W: WorldKit, x0: number, x1: number, z0: number, z1: number) {
  const v = new V.Voxels({ jitter: 0.02 });
  const IRIS = 0x0c9b6b;
  const slab = V.mix(W.C.slab, IRIS, 0.3);
  const joint = V.mix(W.C.slabJoint, IRIS, 0.3);
  v.box(x0, 1, z0, x1, 1, z1, (x: number, _y: number, z: number) =>
    V.soft((x + 600) % 6 === 0 || (z - W.STREET.wall) % 4 === 3 ? joint : slab),
  );
  return v;
}

/** One agent's part in a page's street: where it stands or walks, when, and how it looks. */
export interface Role {
  /** One point: it stands there. Two or more: it walks them between t0 and t1. */
  path: number[][];
  t0?: number;
  t1?: number;
  /** It holds your offer up while it walks, and where it stands at either end. */
  card?: boolean;
  cardFirst?: boolean;
  cardEnd?: boolean;
  /** Which way it faces before it sets off (0 is toward you), and once it is there. */
  face?: number;
  faceEnd?: number;
  /** How it looks, and how it looks from `then` on (it has chosen you, or it has left). */
  look: Frames;
  lookThen?: Frames;
  then?: number;
}
/** Something one of them says, from `from` until `until`. */
export interface Saying {
  key: string;
  /** Which role says it (its place in the list). */
  who: number;
  line: Line | null;
  from: number;
  until?: number;
  side?: Side;
}

/** Puts every role where it is at time t and says what is said then (parts/scenes.ts). */
export function acting(S: ScenesKit, roles: Role[], sayings: Saying[]) {
  const bodies: Body[] = roles.map((r) => S.agent(r.path[0], r.look));
  const keys = [...new Set(sayings.map((s) => s.key))];
  return {
    bodies,
    pose(t: number, w: Words) {
      roles.forEach((r, k) => {
        const b = bodies[k];
        b.visible = true;
        const t0 = r.t0 ?? 0;
        if (r.path.length < 2 || t < t0) {
          b.at = [...r.path[0]];
          b.turn = r.face ?? 0;
          b.frame = r.cardFirst ? "cstand" : "stand";
        } else {
          const walked = S.goes(b, r.path, t0, r.t1 ?? t0, t, !!r.card);
          if (walked.done) {
            b.turn = r.faceEnd ?? walked.turn;
            b.frame = r.cardEnd ? "cstand" : "stand";
          }
        }
        b.frames = r.lookThen && t >= (r.then ?? Infinity) ? r.lookThen : r.look;
      });
      for (const key of keys) {
        const live = sayings.filter((s) => s.key === key && s.line && s.who >= 0 && t >= s.from && t < (s.until ?? Infinity));
        const s = live[live.length - 1];
        w.say(key, s?.line ?? null, s ? bodies[s.who] : null, s?.side ?? "above");
      }
    },
  };
}

/** What an agent says once it has chosen, with your offer in hand. */
const said = (r: Run, i: number) => chooses(r, i, "sponsored", { voice: "you" });

/** The same agents with your facts alone and with your offer: who it won, who came anyway, who it lost. */
interface Change {
  run: Run;
  /** Chose you both times. */
  kept: number[];
  /** Chose you only with your offer. */
  won: number[];
  /** Chose you on the facts alone, then another shop once the offer said you paid. */
  lost: number[];
  /** One the offer won, who says why; and one it lost, who says why. */
  speaker: number;
  leaver: number;
}

function changeOf(r: Run): Change {
  const { won, lost } = movers(r);
  const kept = r.agents.flatMap((_, i) =>
    r.results.facts.decisions[i].outcome === "chose" && r.results.sponsored.decisions[i].outcome === "chose" ? [i] : [],
  );
  const plain = (i: number) => readsPlainly(r.results.sponsored.decisions[i]);
  const speaker = won.find((i) => plain(i) && said(r, i).won) ?? won.find(plain) ?? won[0] ?? -1;
  const leaver = lost.find(plain) ?? lost[0] ?? -1;
  return { run: r, kept, won, lost, speaker, leaver };
}

/**
 * Your shop and the pavement before it, from the home's corner. The agents that chose you on the
 * facts alone crowd your door in ink. The ones your offer won walk up the street holding it up,
 * turn ink as they reach you and stand in a row in front, the offer still up; one says why. The one
 * your offer lost leaves your door and walks off down the street, saying why. When it holds,
 * everyone who chose you is at your door, and the ones your offer won are the row holding it.
 */
function doorShot(S: ScenesKit, W: WorldKit, M: ModelsKit, V: VoxelKit, room: Room, c: Change): Built {
  const narrow = room.width < 600;
  const r = c.run;
  const DOOR_X = S.FENNICK_DOOR[0] + 1.5;
  const look = (i: number, tone: "grey" | "ink") => W.agentFrames({ tone, make: W.makeOf(r.agents[i].priority), tint: i % W.TINT_COUNT });
  /** Round your door, against the shop: the ones that came anyway, rows of six. */
  const keptAt = (k: number) => [DOOR_X - 14 + (k % 6) * 5.5, 2, 19.2 + Math.floor(k / 6) * 2.4];
  /** In front of them, along the kerb: the ones your offer won, room between them for the offer each holds up. */
  const WON_Z = 27.6;
  const wonAt = (k: number) => [DOOR_X - 26 + k * 10, 2, WON_Z];
  const roles: Role[] = [];
  const sayings: Saying[] = [];

  // the ones that came anyway: at your door from the start, in ink, facing it, on their way in
  c.kept.forEach((i, k) => roles.push({ path: [keptAt(k)], face: 2, look: look(i, "ink") }));

  // the one your offer lost: at your door with the rest as it opens, at the front corner of the
  // crowd; then it turns grey and walks off down the street toward the shop it chose, saying why
  const going = narrow ? -18 : -24;
  if (c.leaver >= 0) {
    const from = [keptAt(0)[0] - 5.5, 2, keptAt(12)[2]];
    const path = [from, [going, 2, from[2]]];
    const t0 = 0.4;
    const t1 = t0 + S.span(path[0], path[1], 11);
    const who = roles.push({ path, t0, t1, face: 2, faceEnd: 3, look: look(c.leaver, "ink"), lookThen: look(c.leaver, "grey"), then: t0 }) - 1;
    sayings.push({ key: "left", who, line: said(r, c.leaver), from: t0 + 0.6, side: "above" });
  }

  // the ones your offer won: up the street in a file, your offer held up; the first goes furthest
  // along the row, so they all arrive together; each turns ink at its place, facing you. The one
  // that says why walks last and stands at the near end of the row, its words clear of the rest.
  const file = [...c.won.filter((i) => i !== c.speaker), ...c.won.filter((i) => i === c.speaker)];
  file.forEach((i, k) => {
    const n = file.length;
    const spot = wonAt(n - 1 - k);
    const from = [-16 - k * 7, 2, WON_Z + 1.4];
    const path = [from, [spot[0], 2, WON_Z + 1.4], spot];
    const t0 = 0.1;
    const t1 = t0 + S.span(path[0], path[1], 16) + S.span(path[1], path[2], 8);
    const who =
      roles.push({ path, t0, t1, card: true, cardFirst: true, cardEnd: true, face: 1, faceEnd: 0, look: look(i, "grey"), lookThen: look(i, "ink"), then: t1 }) - 1;
    if (i === c.speaker) sayings.push({ key: "won", who, line: said(r, i), from: t1 + 0.2, side: "above" });
  });
  const act = acting(S, roles, sayings);
  const length = Math.max(1, ...roles.map((x) => x.t1 ?? 0)) + 0.8;

  const door: Body = { frames: { stand: W.door(false), open: W.door(true) }, frame: "stand", at: [...S.FENNICK_DOOR], id: null, shadow: false };
  const x0 = narrow ? -40 : -52,
    x1 = narrow ? 70 : 76;
  const row = c.won.length ? [wonAt(0)[0] - 4, wonAt(c.won.length - 1)[0] + 7] : null;
  return {
    instances: [
      // the green wash under the row, a hair above the paving so it shows over it
      ...(row ? [{ model: wonWash(V, W, Math.round(row[0]), Math.round(row[1]), Math.round(WON_Z - 1), 30), at: [0, 0.06, 0], id: null }] : []),
      { model: M.strip(x0, x1, 14), at: [0, 0, 0], id: null },
      { model: W.fennick(), at: [...S.FENNICK_AT], id: null },
      { model: W.lampPost(), at: [-3, 2, W.STREET.wall], id: null },
      { model: W.lampPost(), at: [53, 2, W.STREET.wall], id: null },
    ],
    // your shop, roof and all; the crowd at your door and the row in front of it; the stretch of
    // pavement the one that left walks down, thinning into the paper
    frame: narrow
      ? [
          [0, 34, 2],
          [48, 34, 2],
          [going - 4, 0, S.NEAR - 4],
          [going - 4, 0, W.STREET.wall],
          [60, 0, S.NEAR - 4],
          [60, 0, W.STREET.wall],
        ]
      : [
          [0, 34, 2],
          [48, 34, 2],
          [going - 8, 0, S.NEAR - 3],
          [going - 8, 0, W.STREET.wall],
          [64, 0, S.NEAR - 3],
          [64, 0, W.STREET.wall],
        ],
    keep: [S.FENNICK_KEEP],
    shot: { turn: 1, most: 6 },
    length,
    actors: [door, ...act.bodies],
    pose(t, w) {
      act.pose(t, w);
    },
  };
}

/** Loads what the street is drawn with (browser-only modules), then builds the shot for its room. */
const buildDoor = (c: Change) => () =>
  Promise.all([import("../parts/scenes"), import("../home/world.js"), import("../parts/sceneModels"), import("../home/craft/voxel.js")]).then(
    ([S, W, M, V]) =>
      (room: Room) =>
        doorShot(S, W, M, V, room, c),
  );

/** What the street shows, for screen readers. */
function doorLabel(c: Change): string {
  const r = c.run;
  const words = [
    `Your shop on the street. ${agents(c.kept.length)} that chose your shoes on the facts alone stand at your door.`,
    `${agents(c.won.length)} your offer won walk up the street holding it and join them.`,
  ];
  if (c.speaker >= 0) words.push(`One says “${said(r, c.speaker).text}”`);
  if (c.leaver >= 0) words.push(`One that chose you on the facts walks away: “${said(r, c.leaver).text}”`);
  return words.join(" ");
}

/* ------------------------------------------------------------------ */
/* Who gets your offer: only agents a person sent                       */
/* ------------------------------------------------------------------ */

function Who() {
  return (
    <Sec id="who" title="Only agents a person sent get your offer.">
      <div className="hw-who">
        <Scene
          name="booth"
          voice="you"
          width={600}
          className="hw-who-scene"
          words={{ agent: ["Sent by a person", "It gets your offer."], crawler: ["A crawler", "It gets nothing."] }}
        />
        <div className="hw-who-say">
          <p>
            An agent shopping for someone carries its person&rsquo;s note, signed with a passkey. Eyeball checks it and
            hands the agent your offer.
          </p>
          <p>Crawlers and bots get nothing, and you never pay for them.</p>
        </div>
      </div>
    </Sec>
  );
}

/* ------------------------------------------------------------------ */
/* What an offer is: facts with sources, labelled as paid               */
/* ------------------------------------------------------------------ */

function Offer() {
  const r = useLabRun(SETTINGS);
  const card = labOffer(SETTINGS);
  const n = r.agents.length;
  // The claim whose source doesn't check out: how many agents caught it, and what it cost with the deal in.
  const weak = offerClaims(SETTINGS, r.brand).find((c) => !checksOut(SETTINGS, c)) ?? null;
  const caught = weak
    ? r.results.sponsored.decisions.filter((d) => d.readings.some((x) => x.claim.id === weak.id && x.verdict === "discounted"))
        .length
    : 0;
  const cost = weak ? -(effects(r).claims.find((x) => x.claim.id === weak.id)?.moved ?? 0) : 0;
  return (
    <Sec id="offer" title="Your offer is facts the agent can check.">
      <div className="hw-offer">
        <OfferCard {...card} product={`${PRODUCT.brand} ${SHOE} trail shoes`} label="Your offer, as an agent gets it" />
        <div className="hw-notes">
          <Scene name="trip" step={3} className="hw-trip" />
          <div>
            <h3>It says who paid, first.</h3>
            <p>Every offer opens with the same line: who paid for it.</p>
          </div>
          <div>
            <h3>Every claim names its source.</h3>
            {weak ? (
              <p>
                &ldquo;{weak.text.replace(/\.$/, "")}&rdquo; comes from {yours(weak.source)}, so it doesn&rsquo;t check
                out. {caught} of the {n} agents caught it
                {cost > 0 ? <>. Even with your ${PRODUCT.deal.off} off, it cost you {agents(cost)}.</> : "."}
              </p>
            ) : (
              <p>The agent can check each one.</p>
            )}
          </div>
          <div>
            <h3>It never tells the agent what to do.</h3>
            <p>The rules refuse any line that tries. A person at Eyeball reads every offer before it goes live.</p>
          </div>
        </div>
      </div>
    </Sec>
  );
}

/* ------------------------------------------------------------------ */
/* What is worth paying for: the same agents' three trips, counted      */
/* ------------------------------------------------------------------ */

function Trips() {
  const r = useLabRun(SETTINGS);
  const { won, lost } = movers(r);
  const off = PRODUCT.deal.off;
  const trips = [
    { key: "control", say: "Your ordinary product page", n: r.results.control.chose },
    { key: "facts", say: "The facts about your shoes, each with its source", n: r.results.facts.chose },
    { key: "sponsored", say: `The same facts as your paid offer, $${off} off`, n: r.results.sponsored.chose },
  ];
  const added = r.results.sponsored.chose > r.results.facts.chose;
  const moved = [
    won.length ? `Your offer won ${agents(won.length)} the facts alone didn’t.` : "Your offer won no agent the facts alone didn’t.",
    lost.length ? `It lost ${lost.length} that had chosen you on the facts.` : "It lost none.",
  ].join(" ");
  return (
    <Sec id="measure" title={added ? "Only what your offer adds is worth paying for." : "Your offer added nothing here, so don’t pay for it."}>
      <div className="hw-trips">
        <div className="hw-trips-list">
          <p className="hw-trips-head" aria-hidden="true">
            <span>The same {r.agents.length} agents, three trips</span>
            <span>Chose you</span>
          </p>
          <dl>
            {trips.map((t) => (
              <div key={t.key} className={`hw-trip-row${t.key === "sponsored" ? " is-offer" : ""}`}>
                <dt>{t.say}</dt>
                <dd>{t.n}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="hw-trips-say">
          <p>{moved}</p>
          <p>Nothing else changed between the trips: same agents, same shoes, same shops. If the facts alone do as well, don&rsquo;t pay for the offer.</p>
          <p>
            <a className="e-link is-plain" href="/lab">
              Run the test yourself
            </a>
          </p>
        </div>
      </div>
    </Sec>
  );
}

/* ------------------------------------------------------------------ */
/* How anyone can check it: a receipt you can break                     */
/* ------------------------------------------------------------------ */

/**
 * Your offer as an agent receives it (worker/b2a/owner.ts offerDocument), with the deal the
 * visitor may change. The receipt binds a digest of exactly this document.
 */
function offerDocument(deal: string) {
  const p = PRODUCT;
  return {
    type: "eyeball-offer/v1",
    sponsored: true,
    sponsor: { name: p.brand, website: `https://${p.brand.toLowerCase()}.example` },
    product: `${p.brand} ${p.name}`,
    category: "outdoor.footwear",
    claims: offerClaims(SETTINGS, p).map((c) => ({ id: c.id, text: c.text, source: { kind: "document", title: c.source } })),
    terms: { price: { amount: p.price, currency: "USD" }, deal },
    label: `Sponsored offer from ${p.brand}. Paid placement.`,
  };
}

/** Sign one delivery of your offer in this tab, then let the visitor change the deal in it. */
function Receipt() {
  const p = PRODUCT;
  const claims = offerClaims(SETTINGS, p).length;
  const original = p.deal.text;
  const [deal, setDeal] = useState(original);
  const [made, setMade] = useState<DemoReceipt | null>(null);
  const [holds, setHolds] = useState<boolean | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let live = true;
    (async () => {
      const context = await createDemoContext({
        origin: "https://agent.example",
        action: "offers.deliver",
        payload: offerDocument(original),
      });
      const receipt = await createDemoReceipt(context, "D1");
      const check = await verifyDemoReceipt(receipt);
      if (!live) return;
      setMade(receipt);
      setHolds(check.valid);
    })().catch(() => {
      if (live) setError("This browser can’t sign here. It needs HTTPS or localhost.");
    });
    return () => {
      live = false;
    };
  }, [original]);

  // Every change is checked against the receipt that was signed: the real verifier, nothing scripted.
  useEffect(() => {
    if (!made) return;
    let live = true;
    (async () => {
      const { origin, action, sessionId, nonce } = made.context;
      const expected = await createDemoContext({ origin, action, sessionId, nonce, payload: offerDocument(deal) });
      const check = await verifyDemoReceipt(made, expected);
      if (live) setHolds(check.valid);
    })().catch(() => {
      if (live) setHolds(false);
    });
    return () => {
      live = false;
    };
  }, [deal, made]);

  const changed = deal !== original;
  const broken = holds === false;

  return (
    <Sec id="proof" title="Change one character, and the receipt fails.">
      <div className="hw-check">
        <figure className={`slip${broken ? " is-broken" : ""}`} aria-label="A delivery receipt for your offer">
          <p className="slip-title">Delivery receipt</p>
          <div className="slip-lines">
            <p className="slip-line">
              <span className="slip-k">The offer</span>
              <span>
                {SHOE} trail shoes, ${p.price}, {claims} claims with sources
              </span>
            </p>
            <p className="slip-line">
              <span className="slip-k">Who got it</span>
              <span>An agent a person sent</span>
            </p>
            <label className="slip-line">
              <span className="slip-k">The deal in it</span>
              <input
                className={`slip-input${changed ? " is-changed" : ""}`}
                value={deal}
                maxLength={80}
                spellCheck={false}
                onChange={(e) => setDeal(e.target.value)}
              />
            </label>
          </div>
          <div className="slip-foot" aria-live="polite">
            {error ? (
              <p className="e-error" role="alert">
                {error}
              </p>
            ) : !made ? (
              <p className="slip-wait">Signing it&hellip;</p>
            ) : broken ? (
              <p className="slip-no">Refused. It was signed for &ldquo;{original}&rdquo;.</p>
            ) : (
              <p className="slip-yes">It checks out.</p>
            )}
            {changed && (
              <button type="button" className="e-btn is-quiet slip-back" onClick={() => setDeal(original)}>
                Put it back
              </button>
            )}
          </div>
        </figure>
        <div className="hw-check-say">
          <Scene name="trip" step={4} className="hw-trip" />
          <p>
            A receipt holds a fingerprint of the exact offer the agent got. Change the deal by a single character and
            the check refuses it.
          </p>
          <p>We signed this one on this page, just now. Eyeball signs the real ones, and anyone can check them.</p>
          <p>
            <a className="e-link is-plain" href="/security">
              How to check a real receipt
            </a>
          </p>
        </div>
      </div>
    </Sec>
  );
}

export default function HowItWorks() {
  const r = useLabRun(SETTINGS);
  const c = useMemo(() => changeOf(r), [r]);
  const won = c.won.length;
  return (
    <div className="hw">
      <Arrive />
      <PageHead
        title={
          won ? (
            <>
              Your offer won <b>{agents(won)}</b>.
            </>
          ) : (
            "Your offer won no agents."
          )
        }
        beat={`${c.kept.length} would have chosen you without it.`}
        lead={`The same ${r.agents.length} AI shopping agents shopped with just the facts about your shoes, then again with your paid offer, $${PRODUCT.deal.off} off. In this made-up test, you’re ${r.brand.brand}.`}
      >
        <div className="page-acts">
          <a className="e-btn is-large" href="/pilot?interest=brand">
            Start a pilot
          </a>
          <a className="e-btn is-large is-quiet" href="/lab">
            Run the test yourself
          </a>
        </div>
        <StreetScene name="hw-door" className="hw-scene" build={buildDoor(c)} start="mount" label={doorLabel(c)} />
      </PageHead>
      <Who />
      <Offer />
      <Trips />
      <Receipt />
      <Closing
        title="See what your own offer adds."
        note={
          <>
            Run a review site? <a href="/publishers">Publishers earn half</a> of what brands pay for offers agents get
            on their pages.
          </>
        }
      />
    </div>
  );
}
