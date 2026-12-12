"use client";
import { useMemo, useState } from "react";
import { clock, simulateDay, summarise, today, type DaySummary, type Visit } from "@/lib/eyeball/sim";
import { dollars, errandLine } from "@/lib/eyeball/view";
import { AGENTS, CATALOGUE, EYEBALL_FEE, STORE, TERMS_DEFAULT, agent, product, productName, type Terms } from "@/lib/eyeball/world";
import type { Voxels } from "../home/craft/voxel.js";
import { Closing, PageHead, Sec } from "../Page";
import type { Body, Built } from "../parts/scenes";
import { labRun, siteSettings } from "../parts/useLabRun";
import { StreetScene } from "./StreetScene";
import type { Room } from "./streetScenes";

/*
 * Pricing, for this repo's door. A store publishes its terms: a toll, a floor under every sponsored
 * listing, and how many sponsored slots a visit gets. Each agent that signs its visit carries the
 * store's labelled sponsored listings to its person, or pays the toll. Advertisers pay for the
 * listings an agent showed. Eyeball takes 12% of what that brings the store, and nothing from a
 * visit that pays nothing. Every number here is worked out from the made-up day at the made-up
 * store (lib/eyeball/sim.ts), the same day /pilot states and the API's rules decide.
 */

/** The made-up day at the store's own terms, and its sums. */
const DAY = today();
const SUM = summarise(DAY);
/** Eyeball's fee, as it is said: 12%. */
const FEE = `${Math.round(EYEBALL_FEE * 100)}%`;
/** The pilot's length in days (docs/06-pilot.md, and /pilot). */
const PILOT_DAYS = 30;

const toCent = (n: number) => Math.round(n * 100) / 100;
/** Eyeball's part of a day: what agents brought, less what the store keeps, as summarise rounds them. */
const taken = (s: DaySummary) => toCent(s.earned - s.kept);
/** What one visit's receipt gives each side: the arithmetic settle() signs (lib/eyeball/live.ts),
 * the fee on the visit's total, each to the cent. */
const settled = (total: number) => ({ keep: toCent(total * (1 - EYEBALL_FEE)), fee: toCent(total * EYEBALL_FEE) });

const WORDS = ["no", "one", "two", "three", "four", "five"];
/** A small count said as a word. */
const say = (n: number) => WORDS[n] ?? String(n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const count = (n: number) => n.toLocaleString("en-US");
/** Who runs an agent, in the made-up world's words, with the site's apostrophe. */
const makerOf = (id: string) => agent(id).maker.replace(/'/g, "’");

/**
 * Three visits from the day, one for each way a visit pays you: two sponsored listings shown, one
 * shown, and the toll. They come to the till in the order they came that day. The first is the
 * receipt at the foot of the page.
 */
const SERVED = [
  DAY.find((v) => v.charges.length === 2),
  DAY.find((v) => v.charges.length === 1),
  DAY.find((v) => v.paidBy === "toll"),
]
  .filter((v): v is Visit => v !== undefined)
  .sort((a, b) => a.n - b.n);
const RECEIPT = SERVED.find((v) => v.paidBy === "listings") ?? DAY.find((v) => v.earned > 0)!;

/* ---------- The till ---------- */

/** The parts the street is drawn with. They draw on a canvas, so they load in the browser, with the picture. */
type Kit = {
  s: typeof import("../parts/scenes");
  w: typeof import("../home/world.js");
  m: typeof import("../parts/sceneModels");
  t: typeof import("../parts/sceneWords");
};
const loadKit = (): Promise<Kit> =>
  Promise.all([import("../parts/scenes"), import("../home/world.js"), import("../parts/sceneModels"), import("../parts/sceneWords")]).then(
    ([s, w, m, t]) => ({ s, w, m, t }),
  );
/** The eight corners of a box in the street: a picture that holds them holds all of what stands there. */
const corners = (a: number[], b: number[]) =>
  [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [n & 1 ? b[0] : a[0], n & 2 ? b[1] : a[1], n & 4 ? b[2] : a[2]]);

/**
 * Close on the till at Eyeball's booth, from the street's own corner (isokra.ai's shot, as it was
 * drawn there). Three agents a person sent, each built for what it cares about most (the site's
 * run gives them their make and grey): the first was served before the picture opens and walks off
 * down the street; the second is handed your results at the counter, and a coin drops into the
 * till; then the third. Each one's tag says what its visit paid you, from the moment it pays. A
 * pack of bots hops down the road to the booth: the eye tells them there is nothing for them, and
 * the till never moves. All three agents stay in the picture.
 */
function tillShot({ s, w, m, t: words }: Kit, room: Room): Built {
  const narrow = room.width < 600;
  const { BOOTH, BOOTH_AT, COUNTER, STREET } = w;
  const { EYE_AT, WALK, NEAR } = s;
  const r = labRun(siteSettings(true));
  const looks = new Map<string, Record<string, Voxels>>();
  const dress = (i: number) => {
    const make = w.makeOf(r.agents[i].priority);
    const tint = (i * 3) % w.TINT_COUNT;
    const key = `${make}.${tint}`;
    let f = looks.get(key);
    if (!f) looks.set(key, (f = w.agentFrames({ make, tint })));
    return f;
  };
  const counter = [COUNTER[0], 2, WALK];
  const waitAt = w.spotInLine(1);
  // where the served ones stop, down the street, turned to you
  const stops = narrow ? [[45, 2, WALK + 1], [58, 2, WALK + 1]] : [[30, 2, WALK + 1], [47, 2, WALK + 1]];
  const e = s.theEye(EYE_AT);
  const a = s.agent([56, 2, WALK], dress(0));
  const b = s.agent(counter, dress(1));
  const c = s.agent(waitAt, dress(2));
  const card = s.flying();
  const x0 = narrow ? 42 : 20,
    x1 = narrow ? 104 : 132;

  // the big till on its stand at the end of the counter, its coin slot open to the sky
  const standAt = [BOOTH_AT[0] + BOOTH.W + 2, 2, 20];
  const tl: Body = {
    frames: { shut: m.bigTill(false), open: m.bigTill(true) },
    frame: "shut",
    at: [standAt[0], standAt[1] + m.TILL_TOP, standAt[2]],
    id: null,
    shadow: false,
    centre: [4.5, 0, 2],
    size: { h: 9, w: 5 },
  };
  const slot = [tl.at[0] + 4, tl.at[1] + 5, tl.at[2] + 1];
  const money: Body = { model: m.coin(), at: [...slot], visible: false, shadow: false, id: null };
  // a pack of bots hops down the road and stops before the till
  const b1 = s.flock([x1 + 4, 2, STREET.botZ]);
  const botsStop = [standAt[0] - 2, 2, STREET.botZ];

  // the first was served before the picture opened; the second is at the counter; the third waits
  const aThere = s.span([56, 2, WALK], stops[0], 11);
  const give = [
    [0.2, 0.6],
    [0, 0],
  ];
  const drop = [
    [0.65, 1.05],
    [0, 0],
  ];
  const bLeave = 1.15;
  const bThere = bLeave + s.span(counter, stops[1], 11);
  const cStep = 1.25;
  const cAt = cStep + s.span(waitAt, counter, 13);
  give[1] = [cAt + 0.15, cAt + 0.55];
  drop[1] = [cAt + 0.6, cAt + 1.0];
  const bots = [0.8, 3.2];
  const length = Math.max(bThere + 0.8, drop[1][1] + 1.6, bots[1] + 1.2);

  return {
    // the booth on its own on the pavement, no house behind it: a tree over the till, a lamp at
    // the counter's other end
    instances: [
      { model: m.strip(x0, x1, 12), at: [0, 0, 0], id: null },
      { model: w.booth(), at: [...BOOTH_AT], id: null },
      { model: w.lampPost(), at: [BOOTH_AT[0] - 5, 2, STREET.wall], id: null },
      { model: w.tree(5), at: [standAt[0] + 5, 2, STREET.wall - 4], id: null },
      { model: m.stand(9), at: standAt, id: null },
    ],
    // the booth and the eye on it, the tree, the till, the three agents, the road, and the street
    // from end to end, thinning out into the paper
    frame: [
      ...corners([BOOTH_AT[0] - 1, 0, BOOTH_AT[2] - 1], [BOOTH_AT[0] + BOOTH.W, 30, BOOTH_AT[2] + BOOTH.D + 1]),
      ...corners([standAt[0] - 2, 0, STREET.wall - 11], [standAt[0] + 12, 27, STREET.wall + 3]),
      ...corners([standAt[0], 0, standAt[2] - 1], [standAt[0] + 10, m.TILL_TOP + 11, standAt[2] + 5]),
      [EYE_AT[0] + 6, EYE_AT[1] + 10, EYE_AT[2]],
      [stops[0][0] - 2, 19, stops[0][2]],
      [x0, 0, STREET.wall],
      [x0, 0, NEAR - 2],
      [x1, 0, NEAR - 2],
      [x1, 0, STREET.wall],
    ],
    keep: s.BOOTH_KEEP,
    shot: { turn: 1, most: narrow ? 5 : 6, grain: 2 },
    length,
    actors: [e, tl, money, a, b, c, card, b1],
    pose(t, wd) {
      // the first: on its way down the street, then turned to you
      const wa = s.goes(a, [[56, 2, WALK], stops[0]], 0, aThere, t, true);
      if (wa.done) a.turn = 0;
      // the second: handed your results at the counter, pays, then off down the street
      b.at = [...counter];
      b.turn = 2;
      b.frame = t >= give[0][1] ? "cstand" : "stand";
      if (t >= bLeave) {
        const wb = s.goes(b, [counter, stops[1]], bLeave, bThere, t, true);
        if (wb.done) b.turn = 0;
      }
      // the third: waits its turn, steps up, is handed your results, pays, and turns to go
      c.at = [...waitAt];
      c.turn = 3;
      c.frame = "stand";
      if (t >= cStep) s.goes(c, [waitAt, counter], cStep, cAt, t);
      if (t >= cAt) {
        c.at = [...counter];
        c.turn = t >= drop[1][1] + 0.3 ? 3 : 2;
        c.frame = t >= give[1][1] ? "cstand" : "stand";
      }
      // the card flies to whoever is at the counter; the coin follows it into the till
      const serving = t < give[1][0] - 0.2 ? 0 : 1;
      s.hands(card, EYE_AT, serving ? c : b, give[serving][0], give[serving][1], t);
      const falling = drop.findIndex(([d0, d1]) => t >= d0 && t < d1);
      money.visible = falling >= 0;
      if (falling >= 0) {
        const f = s.clamp((t - drop[falling][0]) / (drop[falling][1] - drop[falling][0]), 0, 1);
        money.at = [slot[0], slot[1] + 12 * (1 - f * f), slot[2]];
      }
      tl.frame = drop.some(([, d1]) => t >= d1 - 0.05 && t < d1 + 0.7) ? "open" : "shut";

      // the road: the bots hop down to the booth and stop before the till; once it has served
      // the agents, the eye looks them over and tells them there is nothing for them
      s.hops(b1, [[x1 + 4, 2, STREET.botZ], botsStop], bots[0], bots[1], t);
      b1.visible = b1.at[0] < x1 - 4;
      const busy = (k: number) => t >= give[k][0] - 0.4 && t < drop[k][1] + 0.3;
      const handing = busy(0) || busy(1);
      const botsHere = t >= bots[1] - 0.2;
      e.frame = handing ? "down" : botsHere ? "1" : "2";
      wd.say("eye", !handing && botsHere ? words.nothing : null, e, "right");

      // what each visit paid you, at the agent's feet, from the moment it pays
      wd.set("paid1", true, a, "below");
      wd.set("paid2", t >= drop[0][1], b, "below");
      wd.set("paid3", t >= drop[1][1], c, "below");
    },
  };
}

const FIRST = ["The first", "The second", "The third"];

/** What one agent at the till did, for screen readers. */
function servedSays(v: Visit, i: number) {
  const who = FIRST[i] ?? "The next";
  if (v.paidBy === "toll") return `${who} paid your ${dollars(v.earned)} toll instead.`;
  const n = v.charges.length;
  return `${who} carried ${say(n)} of your sponsored ${n === 1 ? "listing" : "listings"} to its person, and your advertisers paid you ${dollars(v.earned)} for ${n === 1 ? "it" : "them"}.`;
}

const TILL_LABEL = [
  `${cap(say(SERVED.length))} AI agents, each sent by a person, come to Eyeball’s booth at your door one at a time.`,
  ...SERVED.map(servedSays),
  "A pack of bots that won’t sign hops down the road. The eye tells them there is nothing for them, and the till never moves.",
].join(" ");

/* ---------- Your terms ---------- */

/** The agents that would rather pay a toll than carry listings, lowest limit first. */
const PAYERS = AGENTS.filter((a) => a.signed && a.mode === "toll").sort((a, b) => a.maxToll - b.maxToll);
/** Your advertisers' sponsored listings, each with its bid. */
const CAMPAIGNS = CATALOGUE.filter((p) => p.bid !== undefined);
/** How far each term moves: past the most any agent pays as a toll, past the top bid, and to the
 * most sponsored listings one errand can fit. Beyond these, the day stays the same. */
const RANGE = {
  toll: { min: 0.01, max: toCent(Math.max(...PAYERS.map((a) => a.maxToll)) + 0.1), step: 0.01 },
  floor: { min: 0.05, max: toCent(Math.max(...CAMPAIGNS.map((p) => p.bid!)) + 0.05), step: 0.01 },
  maxSponsored: {
    min: 0,
    max: Math.max(...[...new Set(CAMPAIGNS.map((p) => p.category))].map((k) => CAMPAIGNS.filter((p) => p.category === k).length)),
    step: 1,
  },
};

const same = (a: Terms, b: Terms) => a.toll === b.toll && a.floor === b.floor && a.maxSponsored === b.maxSponsored && a.fill === b.fill;
const visits = (n: number) => `${count(n)} ${n === 1 ? "visit" : "visits"}`;
const centsSpoken = (n: number) => `${Math.round(n * 100)} cents`;

function tollNote(toll: number) {
  const over = PAYERS.filter((a) => toll > a.maxToll);
  if (over.length) {
    return over
      .map((a) => `Over ${dollars(a.maxToll)}, ${makerOf(a.id)} ${a.overLimit === "carry" ? "carries your listings instead" : "leaves"}.`)
      .join(" ");
  }
  const n = PAYERS.length;
  return n === 1
    ? "One agent would rather pay than carry, and pays it."
    : `${cap(say(n))} agents would rather pay than carry, and ${n === 2 ? "both" : "all"} pay it.`;
}

function floorNote(floor: number) {
  const n = CAMPAIGNS.filter((p) => p.bid! >= floor).length;
  const of = CAMPAIGNS.length;
  if (n === 0) return `None of your ${of} sponsored listings bids this much, so none fills a slot.`;
  return `${n === of ? "All" : n} of your ${of} sponsored listings bid this much or more. Each one shown pays at least this.`;
}

const slotsNote = (n: number) =>
  n === 0
    ? "No sponsored listings, so only your toll pays you."
    : `Up to ${say(n)} labelled ${n === 1 ? "listing" : "listings"} beside the plain results in each visit.`;

type Kind = "carried" | "toll" | "plain" | "left" | "turned";
type Outcome = { kind: Kind; n: number; did: string; money?: number; from?: string };

/** Every visit of the day by what it did, in the two groups the money splits them into. */
function outcomes(s: DaySummary, t: Terms) {
  const paid: Outcome[] = [
    { kind: "carried", n: s.carried, did: "carried your sponsored listings to their person", money: s.fromListings, from: "from your advertisers" },
    { kind: "toll", n: s.toll, did: `paid your ${dollars(t.toll)} toll`, money: s.fromTolls, from: "from the agents" },
  ];
  const free: Outcome[] = [
    { kind: "plain", n: s.dropped, did: "showed plain results only" },
    { kind: "left", n: s.turnedToll, did: "left rather than pay your toll" },
    { kind: "turned", n: s.turnedUnsigned, did: `came unsigned and ${s.turnedUnsigned === 1 ? "was" : "were"} turned away` },
  ];
  return { paid: paid.filter((o) => o.n > 0), free: free.filter((o) => o.n > 0) };
}

/** One term you can move: its name and value, the slider, and what it does at this value. */
function Slider({
  id,
  name,
  value,
  shown,
  spoken,
  note,
  range,
  onMove,
}: {
  id: string;
  name: string;
  value: number;
  shown: string;
  spoken: string;
  note: string;
  range: { min: number; max: number; step: number };
  onMove: (v: number) => void;
}) {
  return (
    <label className="pr-slider">
      <span className="pr-slider-head">
        <span className="pr-slider-name">{name}</span>
        <b className="pr-slider-value">{shown}</b>
      </span>
      <input
        type="range"
        min={range.min}
        max={range.max}
        step={range.step}
        value={value}
        onChange={(e) => onMove(Number(e.target.value))}
        aria-label={name}
        aria-valuetext={spoken}
        aria-describedby={`${id}-note`}
      />
      <span className="pr-slider-note" id={`${id}-note`}>
        {note}
      </span>
    </label>
  );
}

/** The day's visits by what each did: those that paid their way, then those that paid nothing. One mark per visit. */
function Ladder({ paid, free }: { paid: Outcome[]; free: Outcome[] }) {
  const row = (o: Outcome) => (
    <li key={o.kind} className={`pr-row is-${o.kind}`}>
      <p className="pr-did">
        <span className="pr-n">{count(o.n)}</span> {o.did}
      </p>
      {o.money === undefined ? (
        <p className="pr-money is-none">nothing</p>
      ) : (
        <p className="pr-money">
          <b>{dollars(o.money)}</b> {o.from}
        </p>
      )}
      <span className="pr-marks" aria-hidden="true">
        {Array.from({ length: o.n }, (_, i) => (
          <i key={i} />
        ))}
      </span>
    </li>
  );
  return (
    <div className="pr-ladder">
      {paid.length > 0 && (
        <>
          <p className="pr-group">Paid their way</p>
          <ul className="pr-list" aria-label="The visits that paid their way">
            {paid.map(row)}
          </ul>
        </>
      )}
      <p className={`pr-group is-out${paid.length ? "" : " is-first"}`}>Paid nothing, and cost you nothing</p>
      <ul className="pr-list is-out" aria-label="The visits that paid nothing">
        {free.map(row)}
      </ul>
    </div>
  );
}

/** Your toll, your floor and your slots, moved by hand: the same day comes again at your terms. */
function YourTerms() {
  const [terms, setTerms] = useState<Terms>(TERMS_DEFAULT);
  const s = useMemo(() => (same(terms, TERMS_DEFAULT) ? SUM : summarise(simulateDay(terms))), [terms]);
  const { paid, free } = outcomes(s, terms);
  const move = (key: "toll" | "floor" | "maxSponsored") => (v: number) =>
    setTerms((t) => ({ ...t, [key]: key === "maxSponsored" ? Math.round(v) : toCent(v) }));
  const nothing = s.visits - s.paid;

  return (
    <div className="pr-terms">
      <div className="pr-you">
        <p className="pr-ask">
          Agents read your terms before they come in. Move them, and the same {count(s.visits)} visits come again,
          each agent deciding by its own limits.
        </p>
        {/* the sliders come before the answer, so a longer answer never moves one while it is dragged */}
        <div className="pr-sliders">
          <Slider
            id="pr-toll"
            name="Your toll"
            value={terms.toll}
            shown={dollars(terms.toll)}
            spoken={centsSpoken(terms.toll)}
            note={tollNote(terms.toll)}
            range={RANGE.toll}
            onMove={move("toll")}
          />
          <Slider
            id="pr-floor"
            name="Your floor"
            value={terms.floor}
            shown={dollars(terms.floor)}
            spoken={centsSpoken(terms.floor)}
            note={floorNote(terms.floor)}
            range={RANGE.floor}
            onMove={move("floor")}
          />
          <Slider
            id="pr-slots"
            name="Sponsored slots in each visit"
            value={terms.maxSponsored}
            shown={String(terms.maxSponsored)}
            spoken={`${terms.maxSponsored} ${terms.maxSponsored === 1 ? "slot" : "slots"}`}
            note={slotsNote(terms.maxSponsored)}
            range={RANGE.maxSponsored}
            onMove={move("maxSponsored")}
          />
        </div>
        {!same(terms, TERMS_DEFAULT) && (
          <button type="button" className="e-btn is-quiet pr-reset" onClick={() => setTerms(TERMS_DEFAULT)}>
            Put your terms back
          </button>
        )}
      </div>
      {/* what the day pays you, then every visit by what it did: beside the sliders, so both
          answer while one is dragged */}
      <div className="pr-day">
        <div className="pr-answer" aria-live="polite">
          {s.earned > 0 ? (
            <>
              <p className="pr-answer-say">
                <span className="pr-answer-bid">The day brings you {dollars(s.earned)}.</span>{" "}
                <b>You keep {dollars(s.kept)}.</b>
              </p>
              <p className="pr-answer-why">
                Eyeball’s {FEE} is {dollars(taken(s))}, from the {visits(s.paid)} that paid. The {count(nothing)} that
                paid nothing cost you nothing.
              </p>
            </>
          ) : (
            <>
              <p className="pr-answer-say">
                <span className="pr-answer-bid">The day brings you nothing.</span> <b>Eyeball takes nothing.</b>
              </p>
              <p className="pr-answer-why">No visit paid its way at these terms.</p>
            </>
          )}
        </div>
        <Ladder paid={paid} free={free} />
      </div>
    </div>
  );
}

/* ---------- Fit ---------- */

/** The same day with the slots filled by bid alone, the way a page for people fills them. */
const BY_BID = simulateDay({ ...TERMS_DEFAULT, fill: "bid" });
const handed = (d: Visit[]) => d.reduce((n, v) => n + v.sponsored.length, 0);
const shown = (d: Visit[]) => d.reduce((n, v) => n + v.shown.length, 0);

function Fit() {
  const bid = summarise(BY_BID);
  return (
    <div className="pr-fit">
      <p className="pr-fit-say">Only listings that fit what the person asked for fill your slots.</p>
      <p className="pr-fit-how">
        That day, agents left out {handed(DAY) - shown(DAY)} of the {handed(DAY)} sponsored listings they were handed.
        Filled by bid alone, as a page for people is, they would have left out {handed(BY_BID) - shown(BY_BID)} of{" "}
        {handed(BY_BID)}, and the day would have brought you {dollars(bid.earned)}, not {dollars(SUM.earned)}.
      </p>
    </div>
  );
}

/* ---------- One visit's receipt ---------- */

function Receipt({ v }: { v: Visit }) {
  const { keep, fee } = settled(v.earned);
  const sold = v.bought ? product(v.bought) : null;
  return (
    <div className="pr-receipt">
      <figure className="slip pr-slip" aria-label={`The receipt for one visit, at ${clock(v.minute)}`}>
        <p className="slip-title">Receipt, {clock(v.minute)}</p>
        <div className="slip-lines">
          <p className="slip-line">
            <span className="slip-k">The agent</span>
            <span>{cap(makerOf(v.agentId))}</span>
          </p>
          <p className="slip-line">
            <span className="slip-k">Asked for</span>
            <span>{errandLine(v)}</span>
          </p>
          {v.paidBy === "toll" ? (
            <p className="slip-line">
              <span className="slip-k">Paid</span>
              <span className="pr-sum">
                <span>Your toll</span>
                <span className="e-lead-dots" aria-hidden="true" />
                <b>{dollars(v.earned)}</b>
              </span>
            </p>
          ) : (
            <div className="slip-line">
              <span className="slip-k">Shown</span>
              <ul className="pr-shown">
                {v.charges.map((c) => (
                  <li key={c.productId} className="pr-sum">
                    <span>{productName(product(c.productId))}</span>
                    <span className="e-lead-dots" aria-hidden="true" />
                    <b>{dollars(c.amount)}</b>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="slip-line">
            <span className="slip-k">Eyeball’s {FEE}</span>
            <span className="pr-sum">
              <span>of {dollars(v.earned)}</span>
              <span className="e-lead-dots" aria-hidden="true" />
              <b>{dollars(fee)}</b>
            </span>
          </p>
          <p className="slip-line pr-keep">
            <span className="slip-k">You keep</span>
            <span className="pr-sum">
              <span />
              <span className="e-lead-dots" aria-hidden="true" />
              <b>{dollars(keep)}</b>
            </span>
          </p>
        </div>
        {sold && (
          <p className="pr-sold">
            They bought the {productName(sold)} for ${sold.price}. The sale is all yours.
          </p>
        )}
      </figure>
      <div className="pr-receipt-say">
        <p>
          Each visit settles on its own. The agent signs a report of what it showed its person, your store signs what
          each side is owed, and Eyeball’s {FEE} comes off that visit’s total.
        </p>
        <p>So a visit that pays nothing leaves nothing to take a share of.</p>
        <p>
          <a className="e-link is-plain" href="/developers">
            Send the door a visit and settle it yourself
          </a>
        </p>
      </div>
    </div>
  );
}

const FREE = [
  "Bots that won’t sign their visits. The door stays shut.",
  "A visit where the agent showed plain results only.",
  "People. They shop your pages as they do today.",
  `What people buy. The $${count(SUM.sponsoredSales)} they spent through sponsored listings that day is all yours.`,
  `The ${PILOT_DAYS} days of the pilot.`,
];

export default function Pricing() {
  return (
    <div className="pr">
      <PageHead
        title={
          <>
            Agents brought you {dollars(SUM.earned)}. You keep <b>{dollars(SUM.kept)}</b>.
          </>
        }
        beat={`Eyeball takes ${FEE}, and only when a visit pays.`}
      >
        <div className="pr-side">
          <p className="e-lead">
            Agents that sign their visits carry your labelled sponsored listings to their person, or pay your toll. In
            this made-up example, you’re {STORE.name}, {STORE.what}, on a day of {count(SUM.visits)} agent visits.
          </p>
          <div className="page-acts">
            <a className="e-btn is-large" href="/pilot?interest=retail">
              Start a pilot
            </a>
          </div>
        </div>
        <StreetScene
          name="till"
          className="pr-scene"
          build={() => loadKit().then((kit) => (room: Room) => tillShot(kit, room))}
          label={TILL_LABEL}
        >
          {SERVED.map((v, k) => (
            <p key={v.id} className="scn-tag pr-cost" data-tag={`paid${k + 1}`}>
              <b>{dollars(v.earned)}</b>
            </p>
          ))}
        </StreetScene>
      </PageHead>

      <Sec id="terms" title="You set the toll, the floor and the slots.">
        <YourTerms />
      </Sec>

      <Sec id="who" title="Who pays what, and when.">
        <div className="pr-ways">
          <div className="pr-way">
            <h3>You</h3>
            <p>
              Nothing for the {PILOT_DAYS} days of the pilot. After it, {FEE} of what each visit pays you, written on
              that visit’s receipt. A visit that pays nothing costs you nothing.
            </p>
          </div>
          <div className="pr-way">
            <h3>Your advertisers</h3>
            <p>
              Pay when an agent’s signed report says it showed their listing to its person, never for one it left out.
              A listing pays a cent over the next bid down, never less than your floor.
            </p>
          </div>
          <div className="pr-way">
            <h3>The agent</h3>
            <p>
              Carries your labelled listings to its person and pays nothing, or pays your toll and gets plain results.
              One that won’t sign its visit is turned away at the door.
            </p>
          </div>
        </div>
        <p className="pr-after">
          If there is ever a monthly minimum after the pilot, it is in the letter you sign before day 1, never added
          after.
        </p>
        <Fit />
      </Sec>

      <Sec id="free" title="These never cost you anything.">
        <ul className="pr-free">
          {FREE.map((line) => (
            <li key={line}>{line}</li>
          ))}
          <li>
            <a className="e-link is-plain" href="/audit">
              Counting the agents in your own logs.
            </a>
          </li>
        </ul>
      </Sec>

      <Sec id="receipt" title={`Eyeball’s ${FEE} is on every receipt.`}>
        <Receipt v={RECEIPT} />
      </Sec>

      <Closing title="Find out what agents would pay you before you set your terms." href="/pilot?interest=retail" />
    </div>
  );
}

/* ---------- isokra.ai's auction, kept for Publishers ----------
 * site/pages/Publishers.tsx still tells isokra.ai's publisher story and reads its numbers from here,
 * as it did in ../eyeball at 08ac86b (worker/b2a/auction/engine.ts there): three made-up trail-shoe
 * brands bidding per delivery against yours. It is not this page's pricing, and /pricing shows none
 * of it. Move it out, or drop it, once Publishers no longer reads it.
 */

/** The floor price there, and the publisher's share of each charge. */
const ISOKRA_FLOOR = 0.005;
export const SHARE = 0.5;
/** Offers that go back with one request there. */
const ISOKRA_SLOTS = 3;
const rivals: [string, number][] = [
  ["Tarnside", 0.031],
  ["Lowtide", 0.018],
  ["Corriemoor", 0.009],
];

/** isokra.ai's auction when every offer fits equally well: the top three are sent, each pays the
 * least that still beats the next bid, never under the floor; the last one sent pays the floor. */
export function auction(mine: number) {
  const pool = [["Your offer", mine] as [string, number], ...rivals]
    .filter(([, bid]) => bid >= ISOKRA_FLOOR)
    .sort((a, b) => b[1] - a[1]);
  return pool.map(([name, bid], i) => {
    const next = pool[i + 1];
    const sent = i < ISOKRA_SLOTS;
    const pays = !sent ? null : !next ? ISOKRA_FLOOR : Math.max(ISOKRA_FLOOR, Math.min(bid, next[1] + 0.000001));
    return { name, bid, pays, mine: name === "Your offer", next: next?.[0] ?? null };
  });
}
