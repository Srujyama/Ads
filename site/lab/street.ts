/**
 * The Decision Lab's street: where you watch the made-up agents shop (browser only; Lab.tsx loads
 * it through pages/StreetScene). The shops of the run's task stand along one pavement, seen from
 * the street's other corner from the home's. Every agent stands in front of the shop it chose on
 * one trip, facing you: in ink at your door, in its own grey at another's. On a first look they
 * come down the street and gather at those doors. Pick another trip, or change the deal or a
 * source, and the agents whose minds it changes walk over to their new shops, turning ink as they
 * reach yours. Two of them say why, in their own words from the run (parts/sceneWords): one at your
 * door and one at another's. Over your shop, how many chose you.
 *
 * Like every scene on the site it is a pure function of time (parts/scenes.ts): pose(t) puts
 * everyone where they are t seconds in, so reduced motion opens on the end and a resize keeps its
 * place. Nothing loops; once everyone has arrived it holds still.
 */
import { C, SHOPS, TINT_COUNT, agentFrames, door, fennick, lampPost, makeOf, smallShop, wordWidth, type Frames } from "../home/world.js";
import type { Instance } from "../home/craft/render.js";
import { Voxels } from "../home/craft/voxel.js";
import { FENNICK_KEEP, agent, walk, type Body, type Built } from "../parts/scenes";
import { strip } from "../parts/sceneModels";
import { chooses, readsPlainly, type Line } from "../parts/sceneWords";
import { movers } from "../parts/labWords";
import { conditions, draw, type Condition, type Run } from "./model";

/** The size of the picture (StreetScene measures it). */
export interface Room {
  width: number;
  height: number;
}

export interface LabStreetCast extends Room {
  run: Run;
  trip: Condition;
  /** The same agents on the trip shown before (or before the deal or a source changed): they walk
   *  over from there. Null: they come down the street. */
  from: { run: Run; trip: Condition } | null;
}

// ———————————————————————————————————————————————————————————————— the shops

interface Shop {
  id: string;
  x0: number;
  W: number;
  /** Where its crowd centres: its door. */
  door: number;
  /** Over its roof, where the words about it hang. */
  top: number;
  /** The highest points of it a picture must hold: its roof's corners, a gable, a board. */
  roof: number[][];
  instances: Instance[];
  /** Its name board, which words keep off. */
  board: number[][];
}

/** Where the home's street has room for a shop. Any task's shops take these lots, the brand the
 *  task is about nearest where the agents come from, the way Fennick stands on the home's street. */
const LOTS = [
  { x0: 0, W: 48 },
  { x0: -42, W: 37 },
  { x0: -80, W: 33 },
  { x0: -127, W: 43 },
  { x0: -169, W: 38 },
  { x0: -211, W: 38 },
];
type Look = "plain" | "tall" | "low" | "gable";
const PAINT: { color: number; deep: number; look: Look }[] = [
  { color: C.rust, deep: C.rustDeep, look: "plain" },
  { color: C.lake, deep: C.lakeDeep, look: "tall" },
  { color: C.sand, deep: C.sandDeep, look: "low" },
  { color: C.moss, deep: C.mossDeep, look: "gable" },
  { color: C.brick, deep: C.brickDeep, look: "plain" },
  { color: C.wood, deep: C.woodDeep, look: "tall" },
];
/** The home's shoe shops, as the home paints them. */
const HOME: Record<string, { color: number; deep: number; look: Look }> = {
  tarnside: { color: C.lake, deep: C.lakeDeep, look: "tall" },
  lowtide: { color: C.sand, deep: C.sandDeep, look: "low" },
  corriemoor: { color: C.moss, deep: C.mossDeep, look: "gable" },
};

// The street's sign letters (home/world.js keeps its font to itself: these are its glyphs), and
// the ones it lacks, drawn on the same 3 by 5 grid. A name the street's font can't paint whole gets
// a board of its own, one voxel proud of the shop's, every letter flush in it.
const FONT: Record<string, string[]> = {
  A: [".#.", "#.#", "###", "#.#", "#.#"],
  B: ["##.", "#.#", "##.", "#.#", "##."],
  C: [".##", "#..", "#..", "#..", ".##"],
  D: ["##.", "#.#", "#.#", "#.#", "##."],
  E: ["###", "#..", "##.", "#..", "###"],
  F: ["###", "#..", "##.", "#..", "#.."],
  I: ["#", "#", "#", "#", "#"],
  K: ["#.#", "#.#", "##.", "#.#", "#.#"],
  L: ["#..", "#..", "#..", "#..", "###"],
  M: ["#...#", "##.##", "#.#.#", "#...#", "#...#"],
  N: ["#...#", "##..#", "#.#.#", "#..##", "#...#"],
  O: [".#.", "#.#", "#.#", "#.#", ".#."],
  R: ["##.", "#.#", "##.", "#.#", "#.#"],
  S: [".##", "#..", ".#.", "..#", "##."],
  T: ["###", ".#.", ".#.", ".#.", ".#."],
  W: ["#...#", "#...#", "#.#.#", "##.##", "#...#"],
  Y: ["#.#", "#.#", ".#.", ".#.", ".#."],
};
const HAS = Object.keys(FONT).join("");
Object.assign(FONT, {
  G: [".##", "#..", "#.#", "#.#", ".##"],
  H: ["#.#", "#.#", "###", "#.#", "#.#"],
  J: ["..#", "..#", "..#", "#.#", ".#."],
  P: ["##.", "#.#", "##.", "#..", "#.."],
  Q: [".#.", "#.#", "#.#", "##.", ".##"],
  U: ["#.#", "#.#", "#.#", "#.#", "###"],
  V: ["#.#", "#.#", "#.#", "#.#", ".#."],
  X: ["#.#", "#.#", ".#.", "#.#", "#.#"],
  Z: ["###", "..#", ".#.", "#..", "###"],
});
const D = 14;
const boardRows = (look: Look) => (look === "low" ? 15 : 13);

/** The street's still models, made once: picking another trip only moves the agents. */
const made = new Map<string, Voxels | null>();
function once<T extends Voxels | null>(key: string, make: () => T): T {
  if (!made.has(key)) made.set(key, make());
  return made.get(key) as T;
}

/** A board of its own for a name the street's font can't paint whole, laid over the shop's. */
function board(name: string, W: number, look: Look, deep: number): Voxels | null {
  if ([...name].every((ch) => HAS.includes(ch))) return null;
  const v = new Voxels({ jitter: 0.03 });
  const sw = wordWidth(name) + 4;
  const s0 = Math.round((W - sw) / 2);
  const b0 = boardRows(look),
    b1 = b0 + 8;
  v.box(s0, b0, D, s0 + sw - 1, b1, D, (x, y) => (y === b0 || y === b1 || x === s0 || x === s0 + sw - 1 ? deep : C.cream));
  let x = Math.round(s0 + (sw - 1) / 2 - wordWidth(name) / 2 + 0.5);
  for (const ch of name) {
    const rows = FONT[ch];
    if (rows) v.sprite(rows, { "#": deep }, x, b0 + 2, D);
    x += (rows?.[0].length ?? 3) + 1;
  }
  return v;
}

function plainShop(id: string, name: string, x0: number, W: number, p: { color: number; deep: number; look: Look }): Shop {
  const at = [x0, 1, 4];
  const sign = name.toUpperCase();
  const sw = wordWidth(sign) + 4;
  const s0 = Math.round((W - sw) / 2);
  const b0 = boardRows(p.look);
  const H = p.look === "tall" ? 30 : p.look === "low" ? 16 : 22;
  const extra = once(`board|${sign}|${W}|${p.look}|${p.deep}`, () => board(sign, W, p.look, p.deep));
  const back = at[2];
  const roof = [
    [x0, H + 4, back],
    [x0 + W, H + 4, back],
    ...(p.look === "gable" ? [[x0 + W / 2, H + 11, back + D - 1]] : []),
    ...(p.look === "tall" ? [[x0 + 2, H + 6, back + 1]] : []),
    ...(p.look === "low" ? [[x0 + s0, b0 + 10, back + D - 1]] : []),
  ];
  return {
    id,
    x0,
    W,
    door: x0 + Math.floor(W / 2),
    top: H + (p.look === "gable" ? 12 : 5),
    roof,
    instances: [
      { model: once(`shop|${sign}|${W}|${p.look}|${p.color}`, () => smallShop({ color: p.color, deep: p.deep, name: sign, W, look: p.look })), at, id: null },
      ...(extra ? [{ model: extra, at, id: null }] : []),
    ],
    board: [
      [x0 + s0, 1 + b0, at[2] + D - 1],
      [x0 + s0 + sw, 2 + b0 + 8, at[2] + D + 1],
    ],
  };
}

/** The shops the agents went into on any trip, and yours even if nobody did. */
function shopsOf(r: Run): Shop[] {
  const ids = new Set<string>([r.brand.id]);
  for (const c of conditions) for (const d of r.results[c].decisions) if (d.chose) ids.add(d.chose);
  const products = r.task.products.filter((p) => ids.has(p.id));
  if (r.task.id === "shoes") {
    let spare = 4;
    return products.map((p) => {
      if (p.id === "fennick")
        return {
          id: p.id,
          x0: SHOPS.fennick.x0,
          W: SHOPS.fennick.W,
          door: SHOPS.fennick.door,
          top: 38,
          roof: [
            [SHOPS.fennick.x0, 33, 2],
            [SHOPS.fennick.x0 + 9, 41, 6],
            [SHOPS.fennick.x0 + SHOPS.fennick.W, 33, 2],
          ],
          instances: [
            { model: once("fennick", fennick), at: [SHOPS.fennick.x0, 1, 2], id: null },
            { model: once("door", () => door(false)), at: [SHOPS.fennick.x0 + 21, 2, 17], id: null },
          ],
          board: FENNICK_KEEP,
        };
      const home = SHOPS[p.id as keyof typeof SHOPS];
      if (home) return plainShop(p.id, home.name, home.x0, home.W, HOME[p.id]);
      const k = spare++;
      return plainShop(p.id, p.brand, LOTS[k].x0, LOTS[k].W, PAINT[k]);
    });
  }
  // another task: its own brand in Fennick's lot, the others down the street in the task's order
  const order = [r.task.brand, ...r.task.products.map((p) => p.id).filter((id) => id !== r.task.brand)];
  return products
    .map((p) => ({ p, k: order.indexOf(p.id) }))
    .sort((a, b) => a.k - b.k)
    .map(({ p }, k) => plainShop(p.id, p.brand, LOTS[k].x0, LOTS[k].W, PAINT[order.indexOf(p.id)] ?? PAINT[k]));
}

// ———————————————————————————————————————————————————————————————— who stands where

interface Spot {
  x: number;
  z: number;
  /** Its row in its shop's crowd, from the shop's front. */
  row: number;
}
/** The pavement before the shops: the rows of a crowd, from just clear of the awnings to the curb. */
const NEAR_SHOP = 23;
const NEAR_ROAD = 29;
/** The road's edge, where agents pass in front of the crowds. */
const LANE = 33;
const at = (r: Run, i: number, c: Condition) => r.results[c].decisions[i].chose;

/**
 * Where every agent stands on one trip: in front of the shop it chose, in as few rows as hold the
 * crowd, centred on the door, the ones there on the most trips nearest it (so a crowd that grows
 * from one trip to the next keeps its front and gains a back). This trip's speakers stand on the
 * row nearest the road, so what they say hangs out over the road and covers nobody.
 */
function layout(r: Run, trip: Condition, shops: Shop[], speakers: number[]): Spot[] {
  const n = r.agents.length;
  const spots: Spot[] = new Array(n);
  const all = r.agents.map((_, i) => i);
  for (const s of shops) {
    const here = all.filter((i) => at(r, i, trip) === s.id);
    const trips = (i: number) => conditions.filter((c) => at(r, i, c) === s.id).length;
    const when = (i: number) => conditions.reduce((b, c, k) => b + (at(r, i, c) === s.id ? 1 << k : 0), 0);
    here.sort((a, b) => trips(b) - trips(a) || when(b) - when(a) || a - b);
    const lo = s.x0 + 2,
      hi = s.x0 + s.W - 4;
    // as far apart as three rows allow, so a brim or an aerial never runs into the next agent's
    const gap = Math.max(3.6, Math.min(7.5, (hi - lo) / Math.max(1, Math.ceil(here.length / 3) - 1)));
    const cols = Math.floor((hi - lo) / gap) + 1;
    const rows = Math.max(1, Math.ceil(here.length / cols));
    const per = Math.ceil(here.length / rows);
    const slots: Spot[] = [];
    for (let row = 0; row < rows; row += 1) {
      const k = Math.min(per, here.length - row * per);
      const z = rows === 1 ? 26 : NEAR_SHOP + (row * (NEAR_ROAD - NEAR_SHOP)) / (rows - 1);
      // centred on the door, every other row half a place over, kept in front of the shop
      const mid = s.door - 1.5 + (row % 2 ? gap / 2 : 0);
      let x0 = mid - ((k - 1) * gap) / 2;
      x0 = Math.min(Math.max(x0, lo), hi - (k - 1) * gap);
      for (let j = 0; j < k; j += 1) slots.push({ x: Math.round((x0 + j * gap) * 2) / 2, z, row });
    }
    // nearest the shop first; along a row, nearest the door first
    slots.sort((a, b) => a.row - b.row || Math.abs(a.x - s.door) - Math.abs(b.x - s.door));
    const talk = here.filter((i) => speakers.includes(i));
    const front = slots.filter((p) => p.row === rows - 1).sort((a, b) => Math.abs(a.x - s.door) - Math.abs(b.x - s.door));
    const taken = new Set<Spot>();
    talk.forEach((i, k) => {
      const p = front[Math.min(k, front.length - 1)];
      spots[i] = p;
      taken.add(p);
    });
    const free = slots.filter((p) => !taken.has(p));
    here.filter((i) => !talk.includes(i)).forEach((i, k) => (spots[i] = free[k]));
  }
  // an agent that chose nothing at all walks on past the last shop
  const end = Math.max(...shops.map((s) => s.x0 + s.W)) + 8;
  all.forEach((i, k) => {
    if (!spots[i]) spots[i] = { x: end + (k % 3) * 4, z: 27, row: 0 };
  });
  return spots;
}

/**
 * Who speaks on a trip, and what each says: one at your door and one at another shop. With your
 * ad, an agent it won and the one it lost; otherwise, of the agents that chose you (or, if none
 * did, of the rest), one saying what most of them say, and at another shop, the same. An agent
 * only speaks if the one shop it names is the shop it stands at, and the two never say the same.
 */
function voices(r: Run, trip: Condition): { i: number; line: Line }[] {
  const says = (i: number) => chooses(r, i, trip, { voice: "you" });
  const ds = r.results[trip].decisions;
  const all = r.agents.map((_, i) => i);
  const others = r.task.products.filter((p) => p.id !== r.brand.id).map((p) => p.brand);
  const honest = (i: number) => {
    if (ds[i].outcome === "chose") return true;
    const shop = r.task.products.find((p) => p.id === ds[i].chose)?.brand;
    return !!shop && others.filter((b) => says(i).text.includes(b)).every((b) => b === shop);
  };
  /** Of `pool`, one agent that says what most of them say. */
  const common = (pool: number[], first = (_i: number) => 0) => {
    if (!pool.length) return -1;
    const tally = new Map<string, number[]>();
    for (const i of pool) tally.set(says(i).text, [...(tally.get(says(i).text) ?? []), i]);
    const most = [...tally.values()].sort((a, b) => b.length - a.length)[0];
    return [...most].sort((a, b) => first(a) - first(b) || a - b)[0];
  };
  const mine = all.filter((i) => ds[i].outcome === "chose");
  const rest = all.filter((i) => ds[i].outcome !== "chose" && ds[i].chose && honest(i));
  const apart = (i: number, j: number) => j < 0 || (at(r, i, trip) !== at(r, j, trip) && says(i).text !== says(j).text);
  let a = -1,
    b = -1;
  if (trip === "sponsored") {
    const { won, lost } = movers(r);
    a = won.find((i) => readsPlainly(ds[i])) ?? won[0] ?? -1;
    b = lost.find(honest) ?? -1;
  }
  if (a < 0) a = common(mine, (i) => (r.results.sponsored.decisions[i].outcome === "chose" ? 0 : 1));
  if (b < 0) b = common(rest.filter((i) => apart(i, a)));
  if (a < 0) a = common(rest.filter((i) => apart(i, b)));
  return [a, b].filter((i) => i >= 0).map((i) => ({ i, line: says(i) }));
}

// ———————————————————————————————————————————————————————————————— the scene

const kept = new Map<string, Frames>();
/** An agent's poses: built for what it cares about most, in its own grey, or in ink. */
function poses(tone: "grey" | "ink", make: number, tint: number): Frames {
  const key = `${tone}|${make}|${tint}`;
  let f = kept.get(key);
  if (!f) kept.set(key, (f = agentFrames({ tone, make, tint })));
  return f;
}
const dist = (p: number[][]) => p.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - p[k][0], q[2] - p[k][2]), 0);

export function labStreet(cast: LabStreetCast): Built {
  const narrow = cast.width < 600;
  const r = cast.run;
  const seed = r.settings.seed;
  const trip = cast.trip;
  const shops = shopsOf(r);
  const mine = shops.find((s) => s.id === r.brand.id)!;
  const said = voices(r, trip);
  const to = layout(r, trip, shops, said.map((s) => s.i));
  // the same agents, on the trip shown before: their crowds are laid out as they stood then
  const was = cast.from ? layout(cast.from.run, cast.from.trip, shops, voices(cast.from.run, cast.from.trip).map((s) => s.i)) : null;
  const chose = (run: Run, c: Condition, i: number) => run.results[c].decisions[i].outcome === "chose";

  // how each agent gets to where it stands on this trip, and when
  const right = Math.max(...shops.map((s) => s.x0 + s.W));
  const left = Math.min(...shops.map((s) => s.x0));
  const card = trip === "sponsored";
  const moves = r.agents.map((a, i) => {
    const make = makeOf(a.priority);
    const tint = Math.floor(draw(seed, `tint|${i}`) * TINT_COUNT);
    const grey = poses("grey", make, tint),
      ink = poses("ink", make, tint);
    const end = to[i];
    const goal = [end.x, 2, end.z];
    const now = chose(r, trip, i) ? ink : grey;
    if (!was || !cast.from) {
      // already on its way down the street, along the road's edge, then up to its place: the
      // crowd fills from the shop out, and everyone is there within about three seconds
      const from = [Math.min(end.x + 24 + draw(seed, `come|${i}`) * 40, right + 30), 2, LANE];
      const path = [from, [end.x, 2, LANE], goal];
      const t0 = 0.05 + end.row * 0.25 + draw(seed, `when|${i}`) * 0.4;
      return { path, t0, t1: t0 + dist(path) / Math.max(24, dist(path) / 2.2), before: grey, after: now, card };
    }
    const start = was[i];
    const then = chose(cast.from.run, cast.from.trip, i) ? ink : grey;
    const begin = [start.x, 2, start.z];
    const same = at(cast.from.run, i, cast.from.trip) === at(r, i, trip);
    if (start.x === end.x && start.z === end.z) return { path: [goal], t0: 0, t1: 0, before: then, after: now, card: false };
    // a step along its own crowd, or out to the road's edge, across to its new shop, and in
    const path = same ? [begin, goal] : [begin, [start.x, 2, LANE], [end.x, 2, LANE], goal];
    const t0 = same ? 0.5 : 0.1 + draw(seed, `when|${i}|${trip}`) * 0.4;
    const pace = same ? 12 : Math.max(26, dist(path) / 1.9);
    return { path, t0, t1: t0 + dist(path) / pace, before: then, after: now, card: card && !same };
  });
  const bodies: Body[] = moves.map((m) => agent(m.path[0], m.before));

  // the words: your count over your shop once everyone who is coming to you has arrived; each
  // speaker once it stands in its place
  const toYou = moves.filter((_, i) => at(r, i, trip) === r.brand.id || (was && cast.from && at(cast.from.run, i, cast.from.trip) === r.brand.id));
  const counted = Math.max(0.6, ...toYou.map((m) => m.t1)) + 0.1;
  // the other shop's voice first, then the one at your door: a phone holds one bubble, the last said
  const otherAt = said[1] ? moves[said[1].i].t1 + 0.25 : 0;
  const speak = said.map((s, k) => ({ ...s, from: k === 0 && said[1] ? Math.max(moves[s.i].t1 + 0.25, otherAt + 0.7) : moves[s.i].t1 + 0.25 }));
  const length = Math.max(counted, ...moves.map((m) => m.t1), ...speak.map((s) => s.from)) + 0.5;

  const lamps = shops.filter((s) => s.x0 > left).map((s) => ({ model: once("lamp", lampPost), at: [s.x0 - 3, 2, 18], id: null }));
  // the shops, the crowds before them and the road's near edge; over your shop, room for its count.
  // A phone's picture is too narrow for the whole street at a size you can read: it holds the shops
  // nearest the agents' end (the street runs on past its edge)
  const held = narrow ? shops.filter((s) => s.x0 >= right - 140) : shops;
  const x0 = Math.min(...held.map((s) => s.x0)) - 2,
    x1 = right + 4;
  return {
    instances: [
      { model: once(`strip|${left}|${x1}`, () => strip(left - 24, x1 + 34, 16)), at: [0, 0, 0], id: null },
      ...shops.flatMap((s) => s.instances),
      ...lamps,
    ] as Instance[],
    // on a phone, more of the road: the one bubble it holds hangs there, under the crowd
    frame: [...held.flatMap((s) => s.roof), [x0, 0, narrow ? 44 : 35], [x1, 0, narrow ? 44 : 35]],
    over: ["door"],
    keep: shops.map((s) => s.board),
    shot: { turn: 0, most: narrow ? 3 : 4 },
    length,
    actors: bodies,
    pose(t, w) {
      moves.forEach((m, i) => {
        const b = bodies[i];
        const there = t >= m.t1;
        b.frames = there ? m.after : m.before;
        if (m.path.length < 2 || t < m.t0) {
          b.at = [...m.path[0]];
          b.turn = !was && m.path.length > 1 ? 3 : 0;
          b.frame = "stand";
          return;
        }
        if (there) {
          b.at = [...m.path[m.path.length - 1]];
          b.turn = 0;
          b.frame = "stand";
          return;
        }
        const wk = walk(m.path, m.t0, m.t1, t);
        b.at = wk.at;
        b.turn = wk.turn;
        b.frame = (m.card ? "c" : "") + wk.step;
      });
      speak.forEach((s, k) => w.say(`a${k}`, t >= s.from ? s.line : null, bodies[s.i], "below"));
      w.set("door", t >= counted, [mine.door, mine.top, 12], "above");
    },
  };
}
