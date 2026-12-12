// The small scenes: moments from the home's street, each played once where a page needs it
// (Scene.tsx loads this file in the browser only). Same world as the home: the craft kit draws it
// (home/craft), home/world.js models it, sceneModels.ts adds what the street lacks.
//
// A scene is a pure function of time. pose(t) puts every figure where it is t seconds in, so a
// scene can start anywhere: reduced motion starts at its end, and a resize redraws it at the
// new size without losing its place. Nothing loops; once a scene has played it holds still.
//
// The agents speak. What each one says is read off its own decision in the Decision Lab's run
// (sceneWords.ts), in a speech bubble over its head; the eye on the booth speaks too ("For you,
// from Fennick.", "Nothing for you."). At most two bubbles show at once, none over a shop's name
// or the booth's, and the last frame keeps its bubbles, so a still picture shows a decision.
//
// Each scene is its own shot: where the camera stands (either front corner of the street), how
// close it is, and what it holds in frame. Every agent in a scene is one of the run's own, built
// and coloured for what it cares about most (dressed); one that chose the brand carries its bag.
// Every scene is drawn in the site's light (parts/light.ts): day, dusk or night, its lamps and
// windows lit after dark.
//
//   booth          an agent a person sent walks up to Eyeball's booth and is handed the brand's
//                  labelled offer ("For you, from Fennick."); a crawler rolls by and gets nothing
//   till           the same booth with a till beside the counter: the agent's delivery is
//                  charged (a coin drops in); a crawler and some bots pass, and the till never moves
//   shop           an agent at the brand's door reads the offer: one claim checks out, the one
//                  nobody can check is crossed; it says what it chose and goes in
//   two-shoppers   a store's own assistant and an outside agent both get the same labelled
//                  offer at the booth, say what they chose, and go into the store
//   refused        an offer with an instruction in it reaches the booth; the rules refuse that
//                  line, and the agent is handed only the facts
//   street         the whole street from far off: the line at the booth, agents walking to the
//                  shops they chose, a person's request, crawlers and bots on the road (Company)
//   trip           one agent's trip in four frames (How it works), one per `step`:
//                  1 its person's request and signed note; 2 the booth hands it your offer;
//                  3 at your door it checks each claim; 4 it chooses, and the choice comes back signed
import { createStage, type Actor, type Stage } from "../home/craft/stage.js";
import { pixelCamera, project, type Instance } from "../home/craft/render.js";
import type { Voxels } from "../home/craft/voxel.js";
import {
  BOOTH,
  BOOTH_AT,
  COUNTER,
  SHOPS,
  STREET,
  VIEW,
  agentFrames,
  booth,
  bots,
  card,
  crawler,
  door,
  eye,
  fennick,
  house,
  lampPost,
  lightsOf,
  makeOf,
  smallShop,
  spotInLine,
  street,
  tree,
} from "../home/world.js";
import { shadeOf } from "../home/looks.js";
import { applyLight, skyOf, stageSky } from "./light";
import type { Run } from "../lab/model";
import { STORE, TILL_TOP, assistantFrames, coin, receipt, stand, strip, till } from "./sceneModels";
import { asked, bestCredited, caught, chooses, firstWhere, gives, nothing, reads, readsPlainly, type Line, type Voice } from "./sceneWords";
import { labRun, siteSettings } from "./useLabRun";
import { movers } from "./labWords";

export type SceneName = "booth" | "till" | "shop" | "two-shoppers" | "refused" | "street" | "trip";

/** Something in the picture. `centre` is where its middle stands, from `at`; `size` is how tall
 * and how wide (half) it is, in voxels: words are kept off it and pinned to it. */
export type Body = Actor & {
  at: number[];
  frame?: string;
  turn?: number;
  visible?: boolean;
  centre?: number[];
  size?: { h: number; w: number };
};

/** Where a word goes about the thing it names. */
export type Side = "above" | "below" | "right" | "left";

export interface Words {
  /** Turn a word on or off and pin it to a figure (or a point), on the side it prefers. */
  set(key: string, on: boolean, to?: Body | number[] | null, side?: Side): void;
  /** Mark a part inside a word ("is-shown", "is-struck"…): the page's own CSS draws it. */
  mark(key: string, part: string, state: string, on: boolean): void;
  /**
   * A speech bubble: `who` says `line` (null: says nothing now). It sits over its head (or on
   * `side`), its tail pointing at it. At most two show at once: the two said last.
   */
  say(key: string, line: Line | null, who?: Body | number[] | null, side?: Side): void;
}

/** Where the camera stands, and how close it may come. */
export interface Shot {
  /** The corner it looks from: 1 is the home street's own (shop fronts face the lower right); 0
   * the other front corner (they face the lower left, the street runs down to the right). */
  turn?: 0 | 1;
  /** The most CSS px a voxel's half-width may take: 6 is the street up close, 12 a close-up. */
  most?: number;
  /** CSS px to an art pixel it would rather have: 2 is the home street's grain, 1 a finer one. */
  grain?: number;
}

export interface Built {
  instances: Instance[];
  /** World points the picture must hold. */
  frame: number[][];
  /** Words that hang over the top of the frame: the picture leaves room above it for them. */
  over?: string[];
  /** Places words must not cover (a shop's name, the eye), as world boxes [min, max]. */
  keep?: number[][][];
  /** Seconds it plays. */
  length: number;
  actors: Body[];
  shot?: Shot;
  pose(t: number, words: Words): void;
}

// —— time
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** 0 before t0, 1 after t1, eased in between. */
export const ease = (t: number, t0: number, t1: number) => {
  const k = clamp((t - t0) / (t1 - t0), 0, 1);
  return k * k * (3 - 2 * k);
};
/** Between t0 and t1 (from t0, up to but not including t1). */
export const during = (t: number, t0: number, t1 = Infinity) => t >= t0 && t < t1;

const STRIDE = 1.3;
const STEPS = ["left", "stand", "right", "stand"];

/** Where a figure walking `path` between t0 and t1 is at time t, which way it faces, and how far it has walked. */
export function walk(path: number[][], t0: number, t1: number, t: number) {
  const lens = path.slice(1).map((b, k) => Math.hypot(b[0] - path[k][0], b[2] - path[k][2]));
  const total = lens.reduce((a, b) => a + b, 0);
  const d = total * clamp((t - t0) / (t1 - t0), 0, 1);
  let left = d;
  for (let k = 1; k < path.length; k += 1) {
    const a = path[k - 1],
      b = path[k];
    if (left <= lens[k - 1] || k === path.length - 1) {
      const f = lens[k - 1] ? clamp(left / lens[k - 1], 0, 1) : 1;
      const dx = b[0] - a[0],
        dz = b[2] - a[2];
      return {
        at: [a[0] + dx * f, a[1] + (b[1] - a[1]) * f, a[2] + dz * f],
        turn: Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2,
        d,
        step: t > t0 && t < t1 ? STEPS[Math.floor(d / STRIDE) % 4] : "stand",
        done: t >= t1,
      };
    }
    left -= lens[k - 1];
  }
  return { at: [...path[0]], turn: 3, d: 0, step: "stand", done: false };
}
/** Seconds to walk between two points at a pace (voxels a second). */
export const span = (a: number[], b: number[], pace: number) => Math.hypot(b[0] - a[0], b[2] - a[2]) / pace;

/** Put an agent where its walk has it at time t. `card`: it holds the offer up. */
export function goes(b: Body, path: number[][], t0: number, t1: number, t: number, card = false) {
  const w = walk(path, t0, t1, t);
  b.at = w.at;
  b.turn = w.turn;
  b.frame = (card ? "c" : "") + w.step;
  return w;
}

/** The offer card flying from the eye to an agent's raised hand between t0 and t1. */
export function hands(c: Body, eyeAt: number[], to: Body, t0: number, t1: number, t: number) {
  c.visible = t > t0 && t < t1;
  if (!c.visible) return;
  const k = ease(t, t0, t1);
  const from = [eyeAt[0] + 4, eyeAt[1] - 2, eyeAt[2] + 3];
  const end = [to.at[0] - 4, 12, to.at[2] - 1];
  c.at = [from[0] + (end[0] - from[0]) * k, from[1] + (end[1] - from[1]) * k + Math.sin(k * Math.PI) * 3, from[2] + (end[2] - from[2]) * k];
}

/** Something small flying from one point to another between t0 and t1, in an arc. */
export function flies(c: Body, from: number[], to: number[], t0: number, t1: number, t: number, arc = 4) {
  c.visible = t > t0 && t < t1;
  if (!c.visible) return;
  const k = ease(t, t0, t1);
  c.at = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k + Math.sin(k * Math.PI) * arc, from[2] + (to[2] - from[2]) * k];
}

// —— the cast
export const agent = (at: number[], frames: Record<string, Voxels> = agentFrames()): Body => ({
  frames,
  frame: "stand",
  at: [...at],
  turn: 3,
  id: null,
  pivot: [1.5, 0, 1],
  shadowRadius: 1.9,
  centre: [1.5, 0, 1],
  size: { h: 17, w: 3 },
});
export const theEye = (at: number[]): Body => ({
  frames: { "-1": eye(-1), "0": eye(0), "1": eye(1), "2": eye(2), down: eye("down") },
  frame: "2",
  at: [...at],
  id: null,
  shadow: false,
  centre: [6, 0, 1],
  size: { h: 10, w: 6 },
});
export const flying = (): Body => ({ model: card(), at: [0, 0, 0], visible: false, shadow: false, id: null });

const wardrobe = new Map<string, Record<string, Voxels>>();
/** Agent i of a run, as the street draws it: built and coloured for what it cares about most, in
 * the shade the home gives it; `tone: "ink"` once it has chosen the brand (it carries the bag). */
export function dressed(r: Run, i: number, tone: "grey" | "ink" = "grey"): Record<string, Voxels> {
  const a = r.agents[((i % r.agents.length) + r.agents.length) % r.agents.length];
  const make = makeOf(a.priority);
  const tint = shadeOf(a.n);
  const key = `${tone}|${make}|${tint}`;
  let f = wardrobe.get(key);
  if (!f) wardrobe.set(key, (f = agentFrames({ tone, make, tint })));
  return f;
}
export const cart = (at: number[]): Body => ({
  frames: { stand: crawler(0), roll: crawler(1) },
  frame: "stand",
  at: [...at],
  turn: 3,
  id: null,
  pivot: [2.5, 0, 3.5],
  shadowRadius: 3.4,
  centre: [2.5, 0, 3.5],
  size: { h: 12, w: 4 },
});
export const flock = (at: number[]): Body => ({
  frames: { stand: bots(0), left: bots(1), right: bots(2) },
  frame: "stand",
  at: [...at],
  turn: 3,
  id: null,
  pivot: [3, 0, 3],
  shadowRadius: 3.6,
  centre: [3, 0, 3],
  size: { h: 5, w: 4 },
});
/** A crawler rolling along the road between t0 and t1. */
export function rolls(b: Body, path: number[][], t0: number, t1: number, t: number) {
  const w = walk(path, t0, t1, t);
  b.at = w.at;
  b.turn = w.turn;
  b.frame = w.done || t < t0 ? "stand" : Math.floor(w.d / 1.5) % 2 ? "roll" : "stand";
  return w;
}
/** Bots hopping along the road between t0 and t1. */
export function hops(b: Body, path: number[][], t0: number, t1: number, t: number) {
  const w = walk(path, t0, t1, t);
  b.at = w.at;
  b.turn = w.turn;
  b.frame = w.done || t < t0 ? "stand" : ["stand", "left", "stand", "right"][Math.floor(w.d / 1.2) % 4];
  return w;
}

// —— the places
export const EYE_AT = [BOOTH_AT[0] + Math.floor(BOOTH.W / 2) - 6, 35, BOOTH_AT[2] + 1];
export const ROAD = STREET.roadZ;
export const WALK = STREET.walkZ;
/** The near edge of the road a scene shows (it thins out past here). */
export const NEAR = ROAD + 5;
/** The eye on its round board, and the booth's name board under it. */
export const BOOTH_KEEP = [
  [
    [EYE_AT[0] - 1, EYE_AT[1] - 4, EYE_AT[2]],
    [EYE_AT[0] + 13, EYE_AT[1] + 10, EYE_AT[2] + 2],
  ],
  [
    [BOOTH_AT[0], BOOTH_AT[1] + 16, BOOTH_AT[2]],
    [BOOTH_AT[0] + BOOTH.W, BOOTH_AT[1] + 25, BOOTH_AT[2] + BOOTH.D],
  ],
];
/** Fennick's shop where it stands on the street, its door, and its name board (words keep off it). */
export const FENNICK_AT = [SHOPS.fennick.x0, 1, 2];
export const FENNICK_DOOR = [SHOPS.fennick.x0 + 21, 2, 17];
export const FENNICK_KEEP = [
  [7, 19, 16],
  [40, 28, 17],
];

/** Eyeball's booth before the house, a lamp to its left and (unless something stands there) a tree to its right. */
export function boothBlock(withTree = true): Instance[] {
  return [
    { model: house(), at: [56, 1, 2], id: null },
    { model: booth(), at: [...BOOTH_AT], id: null },
    { model: lampPost(), at: [53, 2, STREET.wall], id: null },
    ...(withTree ? [{ model: tree(3), at: [100, 2, 20], id: null }] : []),
  ];
}
/** What a booth scene must show: the house and the eye over it, and the street from x0 to x1. */
export const boothFrame = (x0: number, x1: number) => [
  [56, 37, 2],
  [90, 37, 2],
  [EYE_AT[0] + 6, EYE_AT[1] + 10, EYE_AT[2]],
  [x0, 0, NEAR],
  [x1, 0, NEAR],
  [x0, 0, STREET.wall],
  [x1, 0, STREET.wall],
];

/** The site's one run (shoes, Fennick, seed 7, 40 agents, with the $20 deal) and its brand. */
const siteRun = () => labRun(siteSettings(true));

/** booth: who gets the offer. */
function boothScene(): Built {
  const x0 = 44,
    x1 = 114;
  const r = siteRun();
  const a = agent([102, 2, WALK], dressed(r, 0));
  const e = theEye(EYE_AT);
  const c = flying();
  const k = cart([x1 + 2, 2, ROAD]);
  const counter = [COUNTER[0], 2, WALK];
  // it is nearly at the counter when the picture starts: the eye speaks within a second or two
  const from = [counter[0] + 14, 2, WALK];
  const arrive = 1.2;
  const give = [1.4, 1.9];
  return {
    instances: [{ model: strip(x0, x1, 14), at: [0, 0, 0], id: null }, ...boothBlock()],
    frame: boothFrame(x0, x1),
    keep: BOOTH_KEEP,
    length: 7.4,
    actors: [e, a, c, k],
    pose(t, w) {
      goes(a, [from, counter], 0, arrive, t, t >= give[1]);
      if (t >= arrive) a.turn = 2;
      // got it: turns down the street toward the shops, the offer held up
      if (t >= 3.6) goes(a, [counter, [counter[0] - 6, 2, WALK]], 3.6, 4.4, t, true);
      hands(c, EYE_AT, a, give[0], give[1], t);
      // a crawler rolls up the road once the agent is served: the eye looks it over, and hands it nothing
      const r2 = rolls(k, [[x1 + 2, 2, ROAD], [80, 2, ROAD]], 2.2, 6.2, t);
      const passing = Math.abs(r2.at[0] + 2.5 - (EYE_AT[0] + 6)) < 12;
      e.frame = t < arrive - 0.3 ? "2" : passing || t >= 6.2 ? "0" : "down";
      // the eye says who it is for, then that there is nothing for the crawler
      w.say("eye", during(t, give[0] - 0.2, 4.6) ? gives(r.brand.brand) : t >= 4.6 ? nothing : null, e, "left");
      w.set("agent", t >= give[1] + 0.1, a, "above");
      w.set("crawler", r2.at[0] < 96, k, "below");
    },
  };
}

/** till: what is charged, and what never is. */
function tillScene(): Built {
  const x0 = 44,
    x1 = 120;
  const r = siteRun();
  const a = agent([100, 2, WALK], dressed(r, 1));
  const e = theEye(EYE_AT);
  const c = flying();
  const k = cart([118, 2, ROAD]);
  const b = flock([122, 2, STREET.botZ]);
  // the till on its stand beside the counter, its coin slot open to the sky
  const standAt = [92, 2, 19];
  const tl: Body = {
    frames: { shut: till(false), open: till(true) },
    frame: "shut",
    at: [standAt[0], standAt[1] + TILL_TOP, standAt[2]],
    id: null,
    shadow: false,
    centre: [3.5, 0, 1.5],
    size: { h: 7, w: 4 },
  };
  const slot = [tl.at[0] + 3, tl.at[1] + 5, tl.at[2] + 1];
  const money: Body = { model: coin(), at: [...slot], visible: false, shadow: false, id: null };
  const counter = [COUNTER[0] - 4, 2, WALK];
  const arrive = 2.2;
  const give = [2.7, 3.2];
  const drop = [3.3, 3.9];
  return {
    instances: [{ model: strip(x0, x1, 14), at: [0, 0, 0], id: null }, ...boothBlock(false), { model: stand(), at: standAt, id: null }],
    frame: boothFrame(x0, x1),
    keep: BOOTH_KEEP,
    length: 8.4,
    actors: [e, tl, money, a, c, k, b],
    pose(t, w) {
      goes(a, [[100, 2, WALK], counter], 0, arrive, t, t >= give[1]);
      if (t >= arrive) a.turn = 2;
      hands(c, EYE_AT, a, give[0], give[1], t);
      // the delivery is charged: a coin drops into the till, its drawer slides out and back
      money.visible = t >= drop[0] && t < drop[1];
      const f = clamp((t - drop[0]) / (drop[1] - drop[0]), 0, 1);
      money.at = [slot[0], slot[1] + 12 * (1 - f * f), slot[2]];
      tl.frame = t >= drop[1] - 0.05 && t < drop[1] + 0.7 ? "open" : "shut";
      const r2 = rolls(k, [[118, 2, ROAD], [52, 2, ROAD]], 1.0, 6.6, t);
      const h = hops(b, [[122, 2, STREET.botZ], [74, 2, STREET.botZ]], 2.4, 7.4, t);
      const near = (x: number) => Math.abs(x - (EYE_AT[0] + 6)) < 10;
      e.frame = t < arrive - 0.3 ? "2" : near(r2.at[0] + 2.5) || near(h.at[0] + 3) || t >= 7.4 ? "0" : "down";
      w.say("eye", during(t, give[0], 5.2) ? gives(r.brand.brand) : t >= 5.2 ? nothing : null, e, "left");
      w.set("till", t >= drop[1], tl, "above");
      // the words for the road ride along with the bots, the last to pass
      w.set("road", t >= 5.4, b, "below");
    },
  };
}

/** The agent a scene follows to the brand's door: one the offer won, that read it the usual way. */
function wonReader() {
  const r = siteRun();
  const { won } = movers(r);
  const i = won.find((n) => readsPlainly(r.results.sponsored.decisions[n])) ?? won[0] ?? firstWhere(r, (n) => r.results.sponsored.decisions[n].outcome === "chose");
  return { r, i: Math.max(0, i), d: r.results.sponsored.decisions[Math.max(0, i)] };
}

/** shop: the agent at the brand's door, reading its offer. */
function shopScene(): Built {
  const x0 = -8,
    x1 = 64;
  const { r, i, d } = wonReader();
  const doorAt = FENNICK_DOOR;
  const a = agent([60, 2, WALK], dressed(r, i));
  const ink = dressed(r, i, "ink");
  const grey = a.frames!;
  const dr: Body = { frames: { stand: door(false), open: door(true) }, frame: "stand", at: doorAt, id: null, shadow: false };
  const front = [doorAt[0] + 1.5, 2, WALK];
  const sill = [doorAt[0] + 1.5, 2, 18.5];
  const said = chooses(r, i, "sponsored");
  return {
    instances: [
      { model: strip(x0, x1, 12), at: [0, 0, 0], id: null },
      { model: fennick(), at: [...FENNICK_AT], id: null },
      { model: lampPost(), at: [-3, 2, STREET.wall], id: null },
      { model: tree(5), at: [54, 2, 20], id: null },
    ],
    frame: [
      [0, 40, 2],
      [47, 38, 2],
      [x0, 0, NEAR],
      [x1, 0, NEAR],
      [x1, 0, STREET.wall],
    ],
    keep: [FENNICK_KEEP],
    length: 8.4,
    actors: [dr, a],
    pose(t, w) {
      goes(a, [[60, 2, WALK], front], 0, 2.6, t, true);
      if (t >= 2.6) a.turn = 2;
      // reads the offer at the door, claim by claim, decides, then steps in
      a.frames = t >= 5.4 && d.outcome === "chose" ? ink : grey;
      if (t >= 6.2) goes(a, [front, sill], 6.2, 7.0, t, true);
      dr.frame = t >= 6.0 ? "open" : "stand";
      w.set("card", t >= 2.8 && t < 5.4, a, "right");
      w.mark("card", "check", "is-shown", t >= 3.5);
      w.mark("card", "cross", "is-shown", t >= 4.3);
      w.say("agent", t >= 5.4 ? said : null, a, "right");
      w.set("chose", t >= 7.1, a, "below");
    },
  };
}

/** two-shoppers: the store's own assistant and an outside agent, the same offer for both. */
function twoScene(): Built {
  const x0 = -6,
    x1 = 112;
  const r = siteRun();
  const shopW = 44;
  const doorX = Math.floor(shopW / 2) - 1.5;
  // two agents of the run that chose the advertiser's shoes: the store's own first
  const yes = r.results.sponsored.decisions.flatMap((d, n) => (d.outcome === "chose" ? [n] : []));
  const [iOwn, iOut] = [yes[0] ?? 0, yes.find((n) => movers(r).won.includes(n)) ?? yes[1] ?? 1];
  const own = agent([110, 2, WALK], assistantFrames());
  const out = agent([98, 2, WALK], dressed(r, iOut));
  const e = theEye(EYE_AT);
  const c1 = flying();
  const c2 = flying();
  const spotOut = [62, 2, WALK];
  const spotOwn = [77, 2, WALK];
  const arrive = 2.5;
  return {
    instances: [
      { model: strip(x0, x1, 12), at: [0, 0, 0], id: null },
      { model: smallShop({ color: STORE.front, deep: STORE.deep, name: STORE.name, W: shopW }), at: [0, 1, 4], id: null },
      { model: booth(), at: [...BOOTH_AT], id: null },
      { model: lampPost(), at: [53, 2, STREET.wall], id: null },
      { model: tree(7), at: [100, 2, 20], id: null },
    ],
    frame: [
      [0, 26, 4],
      [EYE_AT[0] + 6, EYE_AT[1] + 10, EYE_AT[2]],
      [x0, 0, NEAR],
      [x1, 0, NEAR],
      [x1, 0, STREET.wall],
    ],
    keep: [
      ...BOOTH_KEEP,
      [
        [4, 14, 16],
        [40, 23, 17],
      ],
    ],
    length: 9.4,
    actors: [e, out, own, c1, c2],
    pose(t, w) {
      const got = t >= 3.6;
      goes(out, [[98, 2, WALK], spotOut], 0, arrive - 0.2, t, got);
      goes(own, [[110, 2, WALK], spotOwn], 0.1, arrive, t, got);
      if (t >= arrive) {
        out.turn = 2;
        own.turn = 2;
      }
      hands(c1, EYE_AT, out, 3.0, 3.6, t);
      hands(c2, EYE_AT, own, 3.1, 3.6, t);
      // both take the same offer into the store: the outside agent first, the store's own behind it
      if (t >= 4.2) goes(out, [spotOut, [doorX + 6, 2, WALK]], 4.2, 6.4, t, true);
      if (t >= 4.4) goes(own, [spotOwn, [doorX + 15, 2, WALK]], 4.4, 6.8, t, true);
      e.frame = t < arrive - 0.4 ? "2" : t < 4.3 ? "down" : "-1";
      w.say("eye", during(t, 3.0, 5.0) ? gives(r.brand.brand) : null, e, "right");
      w.say("out", t >= 6.4 ? chooses(r, iOut, "sponsored", { place: "store" }) : null, out, "above");
      w.say("own", t >= 6.8 ? chooses(r, iOwn, "sponsored", { place: "store" }) : null, own, "above");
      w.set("own", during(t, 3.8, 6.8), own, "above");
      w.set("outside", during(t, 3.8, 6.4), out, "above");
    },
  };
}

/** refused: the line that tells the agent what to do never reaches it. */
function refusedScene(): Built {
  const x0 = 46,
    x1 = 108;
  const r = siteRun();
  const a = agent([100, 2, WALK], dressed(r, 2));
  const e = theEye(EYE_AT);
  const c = flying();
  const counter = [COUNTER[0], 2, WALK];
  const arrive = 2.2;
  const give = [4.0, 4.5];
  return {
    instances: [{ model: strip(x0, x1, 12), at: [0, 0, 0], id: null }, ...boothBlock()],
    frame: boothFrame(x0, x1),
    over: ["sheet"],
    keep: BOOTH_KEEP.slice(1),
    length: 6.6,
    actors: [e, a, c],
    pose(t, w) {
      goes(a, [[100, 2, WALK], counter], 0, arrive, t, t >= give[1]);
      if (t >= arrive) a.turn = 2;
      hands(c, EYE_AT, a, give[0], give[1], t);
      // the eye reads the offer, line by line, before anything is handed over
      const reading = t >= 1.0 && t < 3.0;
      e.frame = reading ? ["-1", "0", "1", "2"][Math.floor((t - 1.0) / 0.25) % 4] : t < arrive ? "2" : "down";
      w.set("sheet", true, [EYE_AT[0] + 6, EYE_AT[1] + 11, EYE_AT[2] + 1], "above");
      w.mark("sheet", "order", "is-struck", t >= 2.6);
      w.mark("sheet", "stamp", "is-shown", t >= 3.1);
      w.say("eye", t >= give[0] ? gives(r.brand.brand) : null, e, "left");
      w.set("agent", t >= give[1] + 0.1, a, "right");
    },
  };
}

/**
 * street: the whole street from far off. The line at Eyeball's booth, one agent handed the offer,
 * the ones before it walking down to the shops they chose, a crawler and bots on the road. Who goes
 * where is the run's, agent by agent. One agent, still up the street, says what its person asked.
 */
function streetScene(narrow = false): Built {
  const r = siteRun();
  const s = street();
  const e = theEye(EYE_AT);
  const c = flying();
  const dr: Body = { frames: { stand: door(false), open: door(true) }, frame: "stand", at: [...FENNICK_DOOR], id: null, shadow: false };
  const shopOf = (n: number) => {
    const id = r.results.sponsored.decisions[n].chose as keyof typeof SHOPS | null;
    return SHOPS[id && id in SHOPS ? id : "corriemoor"];
  };
  // the run's agents in its order: the first six already on their way down the street to the
  // shops they chose, strung out between the booth and the far end (each still short of its own
  // shop's door); the next at the counter; the line behind it
  const n = r.agents.length;
  const walking = [0, 1, 2, 3, 4, 5].map((k) => {
    const door = shopOf(k).door;
    const x = Math.max(door + 10 + k * 2, COUNTER[0] - 10 - k * 19);
    return { i: k, from: [x, 2, WALK + (k % 2 ? 2 : 0)], b: agent([x, 2, WALK], dressed(r, k)) };
  });
  const atBooth = { i: 6, b: agent([...COUNTER], dressed(r, 6)) };
  const line = [7, 8, 9, 10].map((k, j) => ({ i: k % n, b: agent(spotInLine(j + 1), dressed(r, k)) }));
  /** Its own look once it has chosen: the brand's bag if it chose the brand. */
  const after = (i: number) => dressed(r, i, r.results.sponsored.decisions[i].chose === r.brand.id ? "ink" : "grey");
  const k1 = cart([150, 2, ROAD]);
  const b1 = flock([160, 2, STREET.botZ]);
  const asker = line[line.length - 1];
  const give = [1.2, 1.7];
  const length = 9.5;
  // each walker heads for the door of the shop it chose, and goes in
  const route = (i: number, from: number[]) => {
    const shop = shopOf(i);
    return [from, [shop.door, 2, WALK], [shop.door, 2, STREET.wall - 2]];
  };
  return {
    instances: s.instances,
    // the whole street; on a phone, from Lowtide up to the booth's line, so it isn't a smudge
    frame: narrow
      ? [
          [SHOPS.lowtide.x0 + 4, 24, 4],
          [EYE_AT[0] + 6, EYE_AT[1] + 10, EYE_AT[2]],
          [SHOPS.lowtide.x0 + 8, 0, NEAR - 4],
          [spotInLine(2)[0] + 6, 0, NEAR - 4],
          [spotInLine(2)[0] + 6, 0, STREET.wall],
        ]
      : [
          [SHOPS.corriemoor.x0 + 4, 30, 4],
          [EYE_AT[0] + 6, EYE_AT[1] + 10, EYE_AT[2]],
          [SHOPS.corriemoor.x0 + 8, 0, NEAR - 2],
          [spotInLine(4)[0] + 8, 0, NEAR - 2],
          [spotInLine(4)[0] + 8, 0, STREET.wall],
        ],
    keep: [...BOOTH_KEEP, FENNICK_KEEP],
    shot: { turn: 1, most: 3, grain: 1 },
    length,
    actors: [e, dr, ...walking.map((x) => x.b), atBooth.b, ...line.map((x) => x.b), c, k1, b1],
    pose(t, w) {
      for (const { i, from, b } of walking) {
        const path = route(i, from);
        b.frames = after(i);
        // a stroll: the ones going furthest are still on their way when the picture holds
        const there = span(path[0], path[1], 5) + span(path[1], path[2], 4);
        const wk = goes(b, path, 0, there, t, true);
        b.visible = !wk.done;
      }
      // the one at the booth is handed the offer, then sets off down the street
      const a = atBooth.b;
      a.at = [...COUNTER];
      a.turn = 2;
      a.frame = t >= give[1] ? "cstand" : "stand";
      hands(c, EYE_AT, a, give[0], give[1], t);
      if (t >= 2.6) {
        const path = route(atBooth.i, [...COUNTER]);
        a.frames = after(atBooth.i);
        const wk = goes(a, path, 2.6, 2.6 + span(path[0], path[1], 9) + span(path[1], path[2], 6), t, true);
        a.visible = !wk.done;
      }
      // the line steps up one place
      line.forEach(({ b }, j) => {
        goes(b, [spotInLine(j + 1), spotInLine(j)], 3.0 + j * 0.2, 4.2 + j * 0.2, t);
        if (t >= 4.2 + j * 0.2) b.turn = j === 0 ? 2 : 3;
      });
      dr.frame = walking.some(({ b }) => b.visible !== false && Math.abs(b.at[0] - FENNICK_DOOR[0] - 1.5) < 2 && b.at[2] < WALK - 1) ? "open" : "stand";
      rolls(k1, [[150, 2, ROAD], [-30, 2, ROAD]], 0, length, t);
      hops(b1, [[160, 2, STREET.botZ], [10, 2, STREET.botZ]], 0.6, length, t);
      e.frame = during(t, give[0] - 0.4, 2.6) ? "down" : "2";
      w.say("ask", t >= 0.4 ? asked(r) : null, asker.b, "above");
      w.set("booth", t >= 1.0, [BOOTH_AT[0] + BOOTH.W / 2, 26, BOOTH_AT[2] + BOOTH.D], "above");
      w.set("shops", t >= 1.6, [SHOPS.tarnside.x0 + 4, 30, 4], "above");
    },
  };
}

/**
 * trip: one agent's trip, a frame at a time (`step` 1 to 4), each played once and held.
 *   1  up the street, holding its person's note: it says what its person asked for
 *   2  at Eyeball's booth: the eye hands it your offer; a crawler rolls by and gets nothing
 *   3  at your door, your offer held up: it checks each claim, one that checks out, one that doesn't
 *   4  it chooses, and its choice goes back to Eyeball, signed
 * The agent is one the offer won in the site's run, so what it says at the end is the deal.
 */
function tripScene(step: number, voice: Voice): Built {
  const { r, i, d } = wonReader();
  const grey = dressed(r, i);
  const ink = dressed(r, i, "ink");
  const brand = r.brand.brand;
  const e = theEye(EYE_AT);
  const front = [FENNICK_DOOR[0] + 1.5, 2, WALK];
  const doorBody = (): Body => ({ frames: { stand: door(false), open: door(true) }, frame: "stand", at: [...FENNICK_DOOR], id: null, shadow: false });

  if (step === 1) {
    // up the street from the booth: the agent walks in holding its person's note, stops, and
    // says what it was sent for; the eye on the booth has seen it coming
    const x0 = 50,
      x1 = 132;
    const a = agent([132, 2, WALK], grey);
    const stop = [110, 2, WALK];
    return {
      instances: [
        { model: strip(x0, x1, 10), at: [0, 0, 0], id: null },
        { model: house(), at: [56, 1, 2], id: null },
        { model: booth(), at: [...BOOTH_AT], id: null },
        { model: tree(3), at: [96, 2, 20], id: null },
      ],
      // the agent close, up the street, and the whole booth it is walking to
      frame: [
        [BOOTH_AT[0], 26, BOOTH_AT[2] + BOOTH.D],
        [EYE_AT[0] + 6, EYE_AT[1] + 10, EYE_AT[2]],
        [stop[0] + 4, 22, WALK],
        [BOOTH_AT[0] + 6, 0, NEAR - 4],
        [stop[0] + 10, 0, NEAR - 4],
      ],
      keep: BOOTH_KEEP,
      shot: { turn: 1, most: 9 },
      length: 4.4,
      actors: [e, a],
      pose(t, w) {
        goes(a, [[132, 2, WALK], stop], 0, 1.4, t);
        // it turns to face you, its person's note held up in both hands
        if (t >= 1.4) a.turn = 0;
        e.frame = t < 1.4 ? "2" : "1";
        w.say("ask", t >= 0.5 ? asked(r) : null, a, "above");
        w.set("note", t >= 1.6, [stop[0] + 1.5, 5, stop[2] + 4.5], "below");
      },
    };
  }

  if (step === 2) {
    // at the booth, close, from the street's other corner: a crawler rolls by and gets nothing;
    // the agent steps up to the counter and the eye hands it your offer
    const x0 = 46,
      x1 = 116;
    const a = agent([108, 2, WALK], grey);
    const c = flying();
    const k = cart([118, 2, ROAD]);
    const counter = [COUNTER[0], 2, WALK];
    const give = [2.5, 3.0];
    return {
      instances: [{ model: strip(x0, x1, 10), at: [0, 0, 0], id: null }, ...boothBlock(false)],
      frame: [
        [EYE_AT[0] + 6, EYE_AT[1] + 10, EYE_AT[2]],
        [BOOTH_AT[0] - 2, 22, BOOTH_AT[2] + BOOTH.D],
        [BOOTH_AT[0] + BOOTH.W, 20, BOOTH_AT[2]],
        [counter[0] + 14, 0, WALK],
        [BOOTH_AT[0], 0, ROAD + 1],
        [counter[0] + 6, 0, ROAD + 1],
      ],
      keep: BOOTH_KEEP,
      shot: { turn: 0, most: 10 },
      length: 5.6,
      actors: [e, a, c, k],
      pose(t, w) {
        goes(a, [[108, 2, WALK], counter], 0.2, 2.2, t, t >= give[1]);
        // at the counter it faces the eye; handed your offer, it turns round holding it up
        if (t >= 2.2) a.turn = t >= give[1] + 0.4 ? 0 : 2;
        hands(c, EYE_AT, a, give[0], give[1], t);
        const rr = rolls(k, [[118, 2, ROAD], [30, 2, ROAD]], 0, 3.6, t);
        k.visible = !rr.done;
        const passing = !rr.done && Math.abs(rr.at[0] + 2.5 - (EYE_AT[0] + 6)) < 14;
        e.frame = passing ? "0" : t >= 2.0 ? "down" : "2";
        w.say("eye", passing ? nothing : t >= give[0] - 0.3 ? gives(brand) : null, e, "left");
      },
    };
  }

  // at your door
  const x0 = -10,
    x1 = 58;
  const a = agent([60, 2, WALK], grey);
  const dr = doorBody();
  const good = bestCredited(d);
  const bad = caught(d);
  const readings = [good, bad].flatMap((cl) => (cl ? d.readings.filter((x) => x.claim.id === cl.id) : []));
  const sill = [FENNICK_DOOR[0] + 1.5, 2, 18.5];
  const doorFrame = [
    [2, 30, 16],
    [46, 30, 16],
    [x0 + 10, 0, NEAR - 2],
    [x1 - 6, 0, NEAR - 2],
    [x1 - 6, 0, STREET.wall],
  ];
  const doorScene = {
    instances: [
      { model: strip(x0, x1, 10), at: [0, 0, 0], id: null },
      { model: fennick(), at: [...FENNICK_AT], id: null },
      { model: lampPost(), at: [-3, 2, STREET.wall], id: null },
      { model: tree(5), at: [54, 2, 20], id: null },
    ] as Instance[],
    keep: [FENNICK_KEEP],
  };

  if (step === 3) {
    // it steps up to your door, your offer held up, and checks each claim out loud
    const from = [front[0] + 9, 2, WALK];
    return {
      ...doorScene,
      frame: doorFrame,
      shot: { turn: 1, most: 10 },
      length: 4.4,
      actors: [dr, a],
      pose(t, w) {
        goes(a, [from, front], 0, 0.7, t, true);
        if (t >= 0.7) a.turn = 0;
        w.say("first", t >= 0.8 && readings[0] ? reads(readings[0], voice) : null, a, "right");
        w.say("second", t >= 2.0 && readings[1] ? reads(readings[1], voice) : null, a, "right");
      },
    };
  }

  // 4: wide, from your door up the street to the booth: it chooses, goes in, and its choice flies
  // back up the street to the eye, signed
  const slip: Body = { model: receipt(), at: [0, 0, 0], visible: false, shadow: false, id: null };
  const said = chooses(r, i, "sponsored", { voice });
  const wide = [
    { model: strip(-10, 100, 10), at: [0, 0, 0], id: null },
    { model: fennick(), at: [...FENNICK_AT], id: null },
    { model: lampPost(), at: [-3, 2, STREET.wall], id: null },
    ...boothBlock(false),
  ] as Instance[];
  const catchAt = [EYE_AT[0] + 2, EYE_AT[1] + 2, EYE_AT[2] + 3];
  return {
    instances: wide,
    frame: [
      [2, 30, 16],
      [EYE_AT[0] + 6, EYE_AT[1] + 10, EYE_AT[2]],
      [BOOTH_AT[0] + BOOTH.W, 24, BOOTH_AT[2]],
      [4, 0, NEAR - 3],
      [BOOTH_AT[0] + BOOTH.W, 0, NEAR - 3],
    ],
    keep: [FENNICK_KEEP, ...BOOTH_KEEP],
    shot: { turn: 1, most: 7 },
    length: 5.2,
    actors: [e, dr, a, slip],
    pose(t, w) {
      a.at = [...front];
      a.turn = 0;
      const chose = d.outcome === "chose";
      a.frames = t >= 0.3 && chose ? ink : grey;
      a.frame = "cstand";
      w.say("chose", t >= 0.3 ? said : null, a, "above");
      if (chose && t >= 3.4) {
        goes(a, [front, sill], 3.4, 4.2, t, true);
        a.turn = 2;
      }
      dr.frame = chose && t >= 3.2 ? "open" : "stand";
      // the choice, signed, flies back up the street to the eye, which takes it
      flies(slip, [front[0] + 2, 18, front[2]], catchAt, 1.2, 2.8, t, 10);
      e.frame = t >= 1.0 && t < 2.9 ? "-1" : "down";
      w.set("signed", t >= 2.8, [EYE_AT[0] + 12, EYE_AT[1] + 4, EYE_AT[2] + 1], "right");
    },
  };
}

const builders: Record<SceneName, (o: SceneOptions) => Built> = {
  booth: boothScene,
  till: tillScene,
  shop: shopScene,
  "two-shoppers": twoScene,
  refused: refusedScene,
  street: (o) => streetScene((o.room?.width ?? 1000) < 600),
  trip: (o) => tripScene(clamp(Math.round(o.step ?? 1), 1, 4), o.voice ?? "you"),
};

// —— framing: the biggest crisp size that holds the scene, centred
const cams = new Map<string, ReturnType<typeof pixelCamera>>();
/** The projection at a voxel size from a corner, so a point's place is known before there is a stage. */
const camAt = (unit: number, turn: number) => {
  const key = `${unit}/${turn}`;
  let c = cams.get(key);
  if (!c) cams.set(key, (c = pixelCamera({ width: 0, height: 0, unit, turn, center: [0, 0, 0] })));
  return c;
};
/** A voxel is at most this many CSS pixels across, unless a shot says otherwise: the street up close, never a poster. */
const MOST = 6;
/** The light falls from the street's front left whichever corner the camera stands at: fronts lit, sides in shade. */
const sunFor = (turn: number) => (turn === 0 ? [-VIEW.sun[0], VIEW.sun[1], VIEW.sun[2]] : VIEW.sun);

/**
 * The voxel size and the whole number of device pixels to an art pixel that hold the frame in the
 * canvas, with `room` CSS pixels free over it for the words that hang there: the biggest that fits
 * the shot's limit, and of two the same size the one nearer the shot's grain.
 */
function framing(frame: number[][], room: number, width: number, height: number, shot: Shot = {}) {
  const dpr = window.devicePixelRatio || 1;
  const turn = shot.turn ?? VIEW.turn;
  const most = shot.most ?? MOST;
  const grain = shot.grain ?? 2;
  const pad = 8;
  let best = { unit: 2, pixel: Math.max(1, Math.round(dpr)), size: 0, off: Infinity };
  for (const unit of [1, 2, 3, 4, 5, 6]) {
    const pts = frame.map((p) => project(camAt(unit, turn), p));
    const w = Math.max(...pts.map((p) => p[0])) - Math.min(...pts.map((p) => p[0]));
    const h = Math.max(...pts.map((p) => p[1])) - Math.min(...pts.map((p) => p[1]));
    for (let pixel = 1; pixel <= Math.floor(3 * dpr); pixel += 1) {
      const k = pixel / dpr;
      const size = unit * k;
      if (size > most + 0.01) continue;
      // a voxel under a whole art pixel high loses the street's shape
      if (unit < 2 && k > 1.01) continue;
      if (w * k > width - 2 * pad || h * k + room > height - 2 * pad) continue;
      const off = Math.abs(k - grain);
      if (size > best.size + 0.01 || (Math.abs(size - best.size) < 0.01 && off < best.off)) best = { unit, pixel, size, off };
    }
  }
  const { unit, pixel } = best;
  const k = pixel / dpr;
  const pts = frame.map((p) => project(camAt(unit, turn), p));
  const x0 = Math.min(...pts.map((p) => p[0])),
    x1 = Math.max(...pts.map((p) => p[0]));
  const y0 = Math.min(...pts.map((p) => p[1])),
    y1 = Math.max(...pts.map((p) => p[1]));
  // the ground point that lands in the middle, the room over the frame pushing it down
  const sx = (x0 + x1) / 2,
    sy = (y0 + y1) / 2 - room / (2 * k);
  // solve the camera's ground projection for it (y = 0): pixelCamera's two screen rows, x and z parts
  const cs = [1, 0, -1, 0][turn],
    sn = [0, 1, 0, -1][turn];
  const [ax, az] = [unit * (cs + sn), unit * (sn - cs)];
  const [bx, bz] = [(unit / 2) * (cs - sn), (unit / 2) * (sn + cs)];
  const det = ax * bz - az * bx;
  const cx = (sx * bz - az * sy) / det;
  const cz = (ax * sy - bx * sx) / det;
  return { unit, turn, artWidth: (width * dpr) / pixel, center: [cx, 0, cz], k };
}

export interface ScenePlayer {
  /** Seconds it plays for. */
  readonly length: number;
  /** Where it is, in seconds. */
  readonly time: number;
  /** Play from where it is to the end, once. */
  play(): void;
  destroy(): void;
}

export interface SceneOptions {
  name: SceneName;
  canvas: HTMLCanvasElement;
  /** Holds the scene's words, each `[data-tag=key]`; they are pinned over the canvas. */
  layer: HTMLElement;
  /** Where to start, in seconds (the scene's length or more for its end). */
  at?: number;
  /** trip: which frame of the agent's trip, 1 to 4. */
  step?: number;
  /** Who the words talk to: "you" (the brand) or "them" (the brand by name). */
  voice?: Voice;
  /** The size of the picture (set by openScene): a phone frames less of the street. */
  room?: { width: number; height: number };
}

interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
const meets = (a: Box, b: Box, gap: number) =>
  a.left < b.right + gap && b.left < a.right + gap && a.top < b.bottom + gap && b.top < a.bottom + gap;

/** The other sides to try, in order, when the one a word prefers is taken. */
const TRY: Record<Side, Side[]> = {
  above: ["above", "right", "left", "below"],
  below: ["below", "right", "left", "above"],
  right: ["right", "above", "left", "below"],
  left: ["left", "above", "right", "below"],
};

export function openScene(o: SceneOptions): ScenePlayer {
  const r = o.canvas.getBoundingClientRect();
  return openBuilt(builders[o.name]({ ...o, room: { width: r.width, height: r.height } }), o);
}

// —— the tick and the cross a bubble can open with (parts/Pixels draws the same two)
const TICK = [".......", "......#", ".....##", "#...##.", "##.##..", ".###...", "..#...."];
const CROSS = [".......", "#....#.", ".#..#..", "..##...", "..##...", ".#..#..", "#....#."];
const SVG = "http://www.w3.org/2000/svg";
function pixelMark(rows: string[], u = 2): SVGSVGElement {
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("width", String(rows[0].length * u));
  svg.setAttribute("height", String(rows.length * u));
  svg.setAttribute("viewBox", `0 0 ${rows[0].length} ${rows.length}`);
  svg.setAttribute("shape-rendering", "crispEdges");
  svg.setAttribute("aria-hidden", "true");
  rows.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch !== "#") return;
      const r = document.createElementNS(SVG, "rect");
      r.setAttribute("x", String(x));
      r.setAttribute("y", String(y));
      r.setAttribute("width", "1");
      r.setAttribute("height", "1");
      r.setAttribute("fill", "currentColor");
      svg.append(r);
    }),
  );
  return svg;
}

/**
 * Play a scene a page built itself from the same world and the parts exported above, the same
 * way as the named ones: framed, its words pinned, its agents speaking, once, then still.
 */
export function openBuilt(built: Built, o: Omit<SceneOptions, "name">): ScenePlayer {
  const rect = o.canvas.getBoundingClientRect();
  // the words that hang over the picture, measured as the page set them
  const room = Math.max(
    0,
    ...(built.over ?? []).map((key) => (o.layer.querySelector<HTMLElement>(`[data-tag="${key}"]`)?.offsetHeight ?? 0) + 26),
  );
  const fit = framing(built.frame, room, rect.width, rect.height, built.shot);
  // the site's light: a sky at dusk and at night, the lamps and lit windows of whatever stands in
  // the picture, the moon in its quietest sky
  const setting = skyOf();
  applyLight(setting.name);
  const sun = sunFor(fit.turn);
  const stage: Stage = createStage(o.canvas, {
    scene: { instances: built.instances, lamps: lightsOf(built.instances) },
    turn: fit.turn,
    sun,
    center: fit.center,
    unit: fit.unit,
    units: [fit.unit],
    artWidth: fit.artWidth,
    ...stageSky(setting, sun, { from: 0.15, to: 1, moon: "auto" }),
    // a scene holds still once it has played: its stars hold still with it
    twinkle: false,
    pan: false,
    zoom: false,
    pickable: () => false,
  });

  // —— the words, pinned to the figures they are about, kept inside the picture and off each
  // other, off the figures, and off the names the scene keeps clear. A page's words are its own
  // elements ([data-tag]); the speech bubbles are made here.
  interface Pin {
    el: HTMLElement;
    on: boolean;
    to: Body | number[] | null;
    side: Side;
    was: Side | null;
    /** A speech bubble: placed first, close over its speaker, its tail at it. */
    says?: boolean;
    /** When a bubble was last turned on: the latest two show. */
    since?: number;
    text?: string;
  }
  const pins = new Map<string, Pin>();
  for (const el of o.layer.querySelectorAll<HTMLElement>("[data-tag]")) {
    el.classList.remove("is-on");
    pins.set(el.dataset.tag!, { el, on: false, to: null, side: "above", was: null });
  }
  const made: HTMLElement[] = [];
  let said = 0;
  const bubble = (key: string): Pin => {
    const id = `say:${key}`;
    let p = pins.get(id);
    if (!p) {
      const el = document.createElement("p");
      el.className = "scn-say";
      el.dataset.say = key;
      o.layer.append(el);
      made.push(el);
      p = { el, on: false, to: null, side: "above", was: null, says: true, since: 0, text: "" };
      pins.set(id, p);
    }
    return p;
  };
  const words: Words = {
    set(key, on, to = null, side = "above") {
      const p = pins.get(key);
      if (!p) return;
      p.to = to;
      p.side = side;
      if (p.on !== on) {
        p.on = on;
        p.el.classList.toggle("is-on", on);
        if (!on) p.was = null;
      }
    },
    mark(key, part, state, on) {
      pins.get(key)?.el.querySelector(`[data-part="${part}"]`)?.classList.toggle(state, on);
    },
    say(key, line, who = null, side = "above") {
      const p = bubble(key);
      const on = !!line && !!who;
      p.to = who;
      p.side = side;
      if (line) {
        const sig = `${line.mark ?? ""}|${line.won ? 1 : 0}|${line.who ?? ""}|${line.text}`;
        if (sig !== p.text) {
          p.text = sig;
          p.el.replaceChildren();
          if (line.mark) {
            const m = document.createElement("span");
            m.className = `scn-say-mark is-${line.mark}`;
            m.append(pixelMark(line.mark === "tick" ? TICK : CROSS));
            p.el.append(m);
          }
          const s = document.createElement("span");
          if (line.who) {
            const b = document.createElement("b");
            b.className = "scn-say-who";
            b.textContent = line.who;
            s.append(b, line.text);
          } else s.textContent = line.text;
          p.el.append(s);
          p.el.classList.toggle("is-won", !!line.won);
          p.was = null;
          // a new line from the same speaker counts as just said
          if (p.on) p.since = ++said;
        }
      }
      if (p.on !== on) {
        p.on = on;
        if (on) p.since = ++said;
        else p.was = null;
      }
    },
  };
  const GAP = 14;
  const at = (p: number[]) => stage.screenOf(p);
  /** A figure on screen: its middle across, its top, its feet, and how wide it is. An agent
   * holding the offer up is wider by the card at its side. */
  function figure(b: Body) {
    const c = b.centre ?? [0, 0, 0];
    const foot = at([b.at[0] + c[0], b.at[1], b.at[2] + c[2]]);
    const top = at([b.at[0] + c[0], b.at[1] + (b.size?.h ?? 0), b.at[2] + c[2]]);
    const card = b.frames && b.frame?.startsWith("c") ? 2.2 : 1;
    const half = (b.size?.w ?? 0) * card * fit.unit * fit.k;
    return { x: foot[0], top: top[1], foot: foot[1], half };
  }
  function boxOf(points: number[][]): Box {
    const s = points.map(at);
    return {
      left: Math.min(...s.map((p) => p[0])),
      right: Math.max(...s.map((p) => p[0])),
      top: Math.min(...s.map((p) => p[1])),
      bottom: Math.max(...s.map((p) => p[1])),
    };
  }
  const corners = ([a, b]: number[][]) =>
    [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [n & 1 ? b[0] : a[0], n & 2 ? b[1] : a[1], n & 4 ? b[2] : a[2]]);
  /** A long sign seen at an angle covers a thin slanting band: keep it clear in short pieces. */
  const pieces = ([a, b]: number[][]): number[][][] => {
    const out: number[][][] = [];
    const nx = Math.max(1, Math.ceil((b[0] - a[0]) / 5)),
      nz = Math.max(1, Math.ceil((b[2] - a[2]) / 5));
    for (let i = 0; i < nx; i += 1)
      for (let j = 0; j < nz; j += 1)
        out.push([
          [a[0] + ((b[0] - a[0]) * i) / nx, a[1], a[2] + ((b[2] - a[2]) * j) / nz],
          [a[0] + ((b[0] - a[0]) * (i + 1)) / nx, b[1], a[2] + ((b[2] - a[2]) * (j + 1)) / nz],
        ]);
    return out;
  };
  const keeps = (built.keep ?? []).flatMap(pieces);
  const place = () => {
    const W = o.canvas.clientWidth,
      H = o.canvas.clientHeight;
    const kept: Box[] = keeps.map((k) => boxOf(corners(k)));
    for (const b of built.actors) {
      if (b.visible === false || !b.size) continue;
      const f = figure(b);
      kept.push({ left: f.x - f.half, right: f.x + f.half, top: f.top, bottom: f.foot });
    }
    const placed: Box[] = [];
    // words pinned to a place (a count, a name) first: they have nowhere else to go; then the
    // speech bubbles (at most the two said last), close over their speakers; then the words
    // that ride with a figure
    const all = [...pins.values()];
    // a phone's picture holds one bubble at a time; a wider one two
    const speaking = all
      .filter((p) => p.says && p.on && p.to)
      .sort((a, b) => (b.since ?? 0) - (a.since ?? 0))
      .slice(0, W < 480 ? 1 : 2)
      .sort((a, b) => (a.since ?? 0) - (b.since ?? 0));
    for (const p of all) if (p.says) p.el.classList.toggle("is-on", speaking.includes(p));
    // the words the picture keeps room for (an offer hung over it) before anything
    const held = new Set((built.over ?? []).map((key) => pins.get(key)).filter((x): x is Pin => !!x));
    const fixed = all.filter((x) => !x.says && !held.has(x) && Array.isArray(x.to));
    const riding = all.filter((x) => !x.says && !held.has(x) && !Array.isArray(x.to));
    // on a phone there is room for little: the one speaking comes next
    const order = [...held, ...(W < 480 ? [...speaking, ...fixed] : [...fixed, ...speaking]), ...riding];
    for (const p of order) {
      if (!p.on || !p.to) continue;
      const w = p.el.offsetWidth,
        h = p.el.offsetHeight;
      const f = Array.isArray(p.to) ? { x: at(p.to)[0], top: at(p.to)[1], foot: at(p.to)[1], half: 0 } : figure(p.to);
      const mid = (f.top + f.foot) / 2;
      type Spot = Box & { side: Side; len: number };
      /** Where the word goes on one side: `len` out along its line, `shift` along its edge. A
       * bubble on the left or right stands level with its speaker's head, not its middle. */
      const spot = (side: Side, len: number, shift: number): Spot => {
        const left =
          side === "right" ? f.x + f.half + len : side === "left" ? f.x - f.half - len - w : f.x - w / 2 + shift;
        const level = p.says ? f.top + Math.min(h / 2, (f.foot - f.top) / 3) : mid;
        const top = side === "above" ? f.top - len - h : side === "below" ? f.foot + len : level - h / 2 + shift;
        return { left, top, right: left + w, bottom: top + h, side, len };
      };
      /** Close first; then further out along a longer line, into free paper; then slid along. */
      const spots = (side: Side) => {
        const across = side === "above" || side === "below";
        const lens = p.says
          ? across
            ? [8, 18, 30, 44, 60]
            : [8, 18, 30, 44]
          : across
            ? [GAP, GAP + 26, GAP + 52, GAP + 80, GAP + 110]
            : [GAP, GAP + 22, GAP + 44];
        // a bubble beside its speaker slides down along it before it gives up a side (a sign is
        // often just over a speaker's head); a label slides either way
        const shifts = across
          ? [0, -0.3 * w, 0.3 * w, -0.45 * w, 0.45 * w]
          : p.says
            ? [0, 0.5 * h, 1.0 * h, 1.5 * h, -0.4 * h]
            : [0, -0.3 * h, 0.3 * h, -0.6 * h, 0.6 * h];
        return lens.flatMap((len) => {
          const out = shifts.map((shift) => spot(side, len, shift));
          // above or below, it may also slide along to just inside the picture's edge
          if (across) {
            const b = spot(side, len, 0);
            const dx = clamp(b.left, 4, Math.max(4, W - w - 4)) - b.left;
            if (dx) out.push(spot(side, len, dx));
          }
          return out;
        });
      };
      const inside = (b: Box) => b.left >= 4 && b.top >= 4 && b.right <= W - 4 && b.bottom <= H - 4;
      // the side it would rather have first, then where it was (so it doesn't hop about), then the rest
      const sides = [...new Set([p.side, ...(p.was ? [p.was] : []), ...TRY[p.side]])];
      const names: Box[] = kept.slice(0, keeps.length);
      let pick: Spot | null = null;
      // clear of everything; then over a figure, but never over a name or other words
      for (const pass of [0, 1]) {
        for (const side of sides) {
          for (const b of spots(side)) {
            if (!inside(b) || names.some((q) => meets(q, b, 2)) || placed.some((q) => meets(q, b, 6))) continue;
            if (pass < 1 && kept.some((q) => meets(q, b, 2))) continue;
            pick = b;
            break;
          }
          if (pick) break;
        }
        if (pick) break;
      }
      // nowhere it can be read: it waits, faded out, until there is room (words never cover words)
      p.el.classList.toggle("is-crowded", !pick);
      if (!pick) continue;
      p.was = pick.side;
      placed.push(pick);
      p.el.style.transform = `translate(${Math.round(pick.left)}px, ${Math.round(pick.top)}px)`;
      p.el.dataset.side = pick.side;
      // the line (or the bubble's tail) from the word to what it names
      const across = pick.side === "above" || pick.side === "below";
      const head = p.says ? f.top + Math.min(h / 2, (f.foot - f.top) / 3) : mid;
      const edge = p.says ? 12 : 10;
      p.el.style.setProperty(
        "--scn-tick",
        `${Math.round(across ? clamp(f.x - pick.left, edge, w - edge) : clamp(head - pick.top, edge, h - edge))}px`,
      );
      p.el.style.setProperty("--scn-len", `${Math.round(pick.len - 1)}px`);
    }
  };
  const offFrame = stage.on("frame", place);

  // —— the clock: pose(t) every frame while it plays, then nothing
  let t = clamp(o.at ?? 0, 0, built.length);
  let playing = false;
  for (const a of built.actors) stage.add(a);
  built.pose(t, words);
  stage.add({
    visible: false,
    shadow: false,
    at: [0, 0, 0],
    id: null,
    update(dt: number) {
      if (!playing) return false;
      t = Math.min(built.length, t + dt);
      built.pose(t, words);
      if (t >= built.length) playing = false;
      return true;
    },
  });

  return {
    length: built.length,
    get time() {
      return t;
    },
    play() {
      if (t < built.length) playing = true;
    },
    destroy() {
      playing = false;
      offFrame();
      stage.destroy();
      for (const p of pins.values()) p.el.classList.remove("is-on");
      for (const el of made) el.remove();
    },
  };
}
