// The street, live. Shopping agents a person sent wait in a line up the pavement to Eyeball's
// booth. The eye on its roof hands each one the brand's offer ("For you, from Fennick."), which
// comes out across the counter; the agent reads it and says what it decided, in its own words,
// from the lab's run (run.ts, in the voice every scene on the site uses): one that chose another
// shop says why as it walks off to it ("Lowtide is $21 cheaper. I'll go there."); one that chose
// you walks down to your door, says why there and goes in ("Wide fit checks out. $119 with your
// deal."). Crawlers and bots go by on the road; the eye tells them "Nothing for you."
// An agent that chose the brand picks up its bag as it decides (rust and cream, the way its mark in
// the tally carries it); the one that walked away once your offer was marked as paid drops your
// offer on the pavement outside your door and walks on. No two agents are alike: each is built
// and coloured for what it cares about most in the run (world.js agent, looks.js), and while it
// waits in line it looks about. Crawlers and bots on the road are dark, their square lenses lit.
// As each agent goes in at a door, the page hears of it (onEnter), and its mark in the tally answers.
//
// The street is drawn in the site's light (parts/light.ts): by day on the page's paper; at dusk
// under a low warm sun with its windows and lamps lit; at night under a deep sky with a moon.
//
// The street is a small model (who is where, doing what, saying what) stepped by the clock, and
// the stage and the words follow it. It opens already going, on the moment whose next seconds
// show the most decisions (opening()): one your offer won at your door, the eye handing the next
// one your offer, one walking off to another shop. So the first frame (and the only one, with
// reduced motion) shows decisions being made.
//
// Every word the street says is placed each frame where it covers nothing that matters: never a
// shop's front, never the booth's name or the eye, never the words over the sky or the offer,
// never another agent's words. It hangs under its speaker's feet, out over the pavement and the
// road, on a longer stem when it has to; with no room anywhere it waits until it has some.
//
// The page can point at one agent (spotlight): the street holds still, everyone else steps out
// of the picture, that agent stands at the door of the shop it chose and its decision shows.
import { createStage, type Actor } from "./craft/stage.js";
import type { Voxels } from "./craft/voxel.js";
import { street, door, eye, crawler, bots, card, agentFrames, makeOf, TINT_COUNT, SHOPS, STREET, BOOTH, BOOTH_AT, HOUSE, spotInLine, VIEW, C, type ShopId } from "./world.js";
import type { Kind, Walker } from "./run";
import { applyLight, skyOf, stageSky } from "../parts/light";

/** A box in CSS pixels from the canvas's top left. */
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface StreetOptions {
  canvas: HTMLCanvasElement;
  /** Words the street makes (what the agents and the eye say) go in here; it lies exactly over the canvas. */
  layer: HTMLElement;
  /** The brand's offer, drawn by the page; it hangs by the booth's eye. */
  offer: HTMLElement | null;
  /** Every agent, in the order they come down the street. */
  walkers: Walker[];
  /** wide: the words over the street's sky; mid and narrow: the street in its own box under them. */
  mode: "wide" | "mid" | "narrow";
  reduce: boolean;
  /** Wide: the words lying over the street's sky. The roofs pass under them, and nothing said in
   * the street lies over them. */
  words?: Box[];
  /** What the eye says: handing an agent your offer, and to a crawler or a bot going by. */
  eye: { give: string; none: string };
  /** An agent in the street was clicked: open its decision. */
  onPick?: (i: number) => void;
  /** An agent went in at the door of the shop it chose (an index into the run's agents). */
  onEnter?: (i: number) => void;
  /** The sentence for an agent the page points at. */
  say: (w: Walker) => string;
}

export interface Street {
  /** Point at one agent (an index into the run's agents), or at nobody. `quiet` leaves its words out. */
  spotlight(i: number | null, quiet?: boolean): void;
  destroy(): void;
}

type Body = Actor & { frames: Record<string, Voxels>; frame: string; at: number[]; id: string };

// —— the pace of the street, in seconds and voxels a second
/** Agents waiting in line behind the one at the counter: the line runs on off the picture. */
const WAITING = 8;
/** Where a new agent joins the line from, past the last one. */
const ARRIVE = 22;
/** Stepping up the line and to the counter. */
const STEP = 10;
/** Down the pavement to your door, having chosen you. */
const PACE = 9;
/** Down the pavement past it, to another shop. */
const PACE_ON = 8;
/** In at a door. */
const PACE_IN = 5;
/** At the counter: the eye looks the agent over, hands it the offer, and it reads it. */
const LOOK = 0.3;
const HAND = 0.4;
const READ = 0.7;
/** How long "For you, from Fennick." stays up, from the moment the offer is handed over: about
 * until the eye hands the next agent the offer. */
const GIVE_HOLD = 2.5;
/** How long "Nothing for you." stays up. */
const NONE_HOLD = 2.2;
/** The eye lets its words to an agent stand this long before it turns to a crawler going by. */
const GIVE_LEAST = 1.2;
/** An agent that chose you starts saying why this many voxels before your door, once the one
 * before it has gone in... */
const SAY_AHEAD = 22;
/** ...stands at your door saying it this long, then goes in, */
const DOOR_IN = 2.6;
/** ...its words staying up this long as it turns to go. */
const SAY_GOING = 0.35;
/** One that chose another shop says why as it walks off from the counter: for this long at
 * least, and on, while no other agent speaks, up to SAY_MOST. */
const SAY_ON = 3.4;
const SAY_MOST = 6;
/** Voxels kept between agents waiting to go in at your door. */
const BEHIND = 8;
/** The lane nearer the road that agents walking on take, past any waiting at your door. */
const ON_Z = STREET.walkZ + 3;
/** Seconds of street played before the first frame, so it opens mid-flow. */
const PRE = 26;
const DT = 1 / 30;
/** Seconds between crawlers and bots on the road. */
const TRAFFIC = 13;
/** Seconds an agent waiting in line looks one way before it may glance another. */
const IDLE = 2.1;
/** Seconds your offer lies on the pavement where the agent that walked away dropped it. */
const DROPPED = 14;

/** Where a bubble sits about the one speaking. */
type Side = "right" | "left" | "above" | "below";
interface Say {
  /** Its own number, so its words are drawn once. */
  id: number;
  text: string;
  /** Seconds it stays up. */
  left: number;
  /** Seconds it has been up. */
  up: number;
  kind: Kind | "give" | "none";
}
type Phase = "line" | "up" | "look" | "hand" | "read" | "walk" | "door" | "on" | "in";
const DOOR = SHOPS.fennick.door;
interface Agent {
  /** Its own number on the street: the same walker comes round again, later, as a new one. */
  id: number;
  w: Walker;
  x: number;
  z: number;
  turn: number;
  walked: number;
  moving: boolean;
  /** Holding your offer. */
  card: boolean;
  /** Chose you: it carries your bag. */
  ink: boolean;
  phase: Phase;
  wait: number;
  route: number[][];
  say: Say | null;
  /** It has said what it decided. */
  said: boolean;
  /** It walked away from you and has dropped your offer outside your door. */
  dropped: boolean;
}
/** Your offer, lying on the pavement where an agent dropped it. */
interface Drop {
  id: number;
  x: number;
  z: number;
  left: number;
}
interface Car {
  id: number;
  kind: "crawler" | "bots";
  x: number;
  speed: number;
  rolled: number;
  /** The eye has told it there's nothing for it. */
  heard: boolean;
}

/** A number from 0 to 99 that stays the same for the same two inputs. */
const roll = (a: number, b: number) => (((Math.imul(a + 1, 73856093) ^ Math.imul(b + 7, 19349663)) >>> 0) % 997) % 100;

/** The street as a model: who is where, doing what, saying what. No drawing in here. */
export function streetModel(walkers: Walker[], first: number, words: { give: string; none: string }) {
  const n = walkers.length;
  let next = first;
  const take = () => walkers[((next++ % n) + n) % n];
  let serial = 0;
  let time = 0;
  const agents: Agent[] = [];
  const line: Agent[] = [];
  let counter: Agent | null = null;
  let eyeSay: Say | null = null;
  const cars: Car[] = [];
  const drops: Drop[] = [];
  let spawnIn = Infinity;
  let spawnKind: Car["kind"] = "bots";
  /** Walkers that went in at a door during the last step. */
  const entered: number[] = [];
  const COUNTER = spotInLine(0);

  function add(w: Walker, at: number[]): Agent {
    const a: Agent = { id: serial++, w, x: at[0], z: at[2], turn: 3, walked: 0, moving: false, card: false, ink: false, phase: "line", wait: 0, route: [], say: null, said: false, dropped: false };
    agents.push(a);
    return a;
  }
  // walk toward a point on the pavement; true on arrival
  function stepTo(a: Agent, to: number[], speed: number, dt: number) {
    const dx = to[0] - a.x,
      dz = to[2] - a.z;
    const dist = Math.hypot(dx, dz);
    const step = speed * dt;
    if (dist <= step) {
      a.x = to[0];
      a.z = to[2];
      a.moving = false;
      return true;
    }
    a.x += (dx / dist) * step;
    a.z += (dz / dist) * step;
    a.turn = Math.abs(dx) > Math.abs(dz) ? (dx > 0 ? 1 : 3) : dz > 0 ? 0 : 2;
    a.walked += step;
    a.moving = true;
    return false;
  }
  /** Waiting in line, an agent mostly faces the booth; now and then it turns to the road, or
   * looks back up the street at the ones behind it. Each one in its own time. */
  function lookAbout(a: Agent) {
    const beat = Math.floor((time + (a.id % 7) * 0.61) / IDLE);
    const r = roll(a.id, beat);
    a.turn = r < 22 ? 0 : r < 32 ? 1 : 3;
  }
  function car(kind: Car["kind"], x: number, heard = false) {
    cars.push({ id: serial++, kind, x, speed: kind === "crawler" ? 5 : 4.4, rolled: 0, heard });
  }

  // the line starts full
  for (let k = 0; k < WAITING; k += 1) add(take(), spotInLine(k + 1));
  line.push(...agents);

  function step(dt: number) {
    entered.length = 0;
    time += dt;

    // the road: a crawler or a cluster of bots every so often, nothing for them at the booth
    spawnIn -= dt;
    if (spawnIn <= 0) {
      car(spawnKind, STREET.x1 + 4);
      spawnKind = spawnKind === "bots" ? "crawler" : "bots";
      spawnIn = TRAFFIC;
    }
    for (const c of [...cars]) {
      c.x -= c.speed * dt;
      c.rolled += c.speed * dt;
      if (c.x < STREET.x0 - 6) cars.splice(cars.indexOf(c), 1);
    }
    // the eye tells whatever goes by on the road there's nothing for it, once its words to the
    // agent at the counter have stood long enough to read
    const by = cars.find((c) => !c.heard && c.x <= COUNTER[0] + 12 && c.x >= COUNTER[0] - 14);
    if (by && (!eyeSay || eyeSay.kind !== "give" || eyeSay.up >= GIVE_LEAST)) {
      by.heard = true;
      eyeSay = { id: serial++, text: words.none, left: NONE_HOLD, up: 0, kind: "none" };
    }

    // the line shuffles up, each one looking about while it waits; the next one steps up to the
    // counter as soon as it is free
    line.forEach((a, k) => {
      if (stepTo(a, spotInLine(k + 1), STEP, dt)) lookAbout(a);
    });
    if (!counter && line.length) {
      counter = line.shift()!;
      counter.phase = "up";
      line.push(add(take(), [spotInLine(WAITING)[0] + ARRIVE, 2, STREET.walkZ]));
    }
    if (counter) {
      const a = counter;
      if (a.phase === "up") {
        if (stepTo(a, COUNTER, STEP, dt)) {
          a.turn = 2;
          a.phase = "look";
          a.wait = LOOK;
        }
      } else {
        a.wait -= dt;
        // the eye hands it over once its words to a crawler have been said
        if (a.phase === "look" && a.wait <= 0 && eyeSay?.kind !== "none") {
          a.phase = "hand";
          a.wait = HAND;
          eyeSay = { id: serial++, text: words.give, left: GIVE_HOLD, up: 0, kind: "give" };
        } else if (a.phase === "hand" && a.wait <= 0) {
          a.card = true;
          a.phase = "read";
          a.wait = READ;
        } else if (a.phase === "read" && a.wait <= 0) {
          // decided. One that chose you turns ink and walks down to your door to say why; one
          // that chose another shop says why now, and walks off to it, past your door
          a.ink = a.w.mine;
          counter = null;
          if (a.w.mine) {
            a.phase = "walk";
            a.route = [[DOOR, 2, STREET.walkZ]];
          } else {
            const shop = SHOPS[a.w.shop as ShopId] ?? SHOPS.corriemoor;
            a.phase = "on";
            a.route = [[shop.door, 2, ON_Z], [shop.door, 2, STREET.wall - 3]];
            a.said = true;
            a.say = { id: serial++, text: a.w.says, left: SAY_ON, up: 0, kind: a.w.kind };
          }
        }
      }
    }

    // one that chose you: down the pavement to your door, where it turns to you, says why and
    // goes in. One walking on: down the pavement past it, and in at the shop it chose
    const gone: Agent[] = [];
    /** Someone at your door, or on the way to it, is saying why it chose you. */
    const atYourDoor = (a: Agent) => agents.some((b) => b !== a && b.say && b.w.mine);
    for (const a of agents) {
      if (a.phase === "walk") {
        // one waiting to go in at your door waits behind the one there, a short line of its own
        const ahead = agents.some((b) => b !== a && (b.phase === "walk" || b.phase === "door") && b.x < a.x && a.x - b.x < BEHIND);
        if (ahead) a.moving = false;
        else if (stepTo(a, a.route[0], PACE, dt)) {
          a.phase = "door";
          a.turn = 0;
          a.wait = DOOR_IN;
        }
      }
      // its turn to say why: on its last steps to your door, once the one before it has gone in;
      // it goes in once it has stood there saying it for long enough
      if ((a.phase === "walk" || a.phase === "door") && !a.said && a.x - DOOR <= SAY_AHEAD && !atYourDoor(a)) {
        a.said = true;
        a.say = { id: serial++, text: a.w.says, left: Infinity, up: 0, kind: a.w.kind };
      }
      if (a.phase === "door") {
        if (a.said) a.wait -= dt;
        if (a.wait <= 0) {
          a.phase = "in";
          a.route = [[DOOR, 2, STREET.wall - 3]];
          if (a.say) a.say.left = SAY_GOING;
        }
      } else if (a.phase === "on" || a.phase === "in") {
        // the one your paid offer lost: outside your door it drops your offer, and walks on
        if (a.w.kind === "lost" && !a.dropped && a.x <= DOOR + 3) {
          a.dropped = true;
          a.card = false;
          drops.push({ id: serial++, x: a.x - 1, z: a.z + 2, left: DROPPED });
        }
        if (stepTo(a, a.route[0], a.route.length === 1 ? PACE_IN : PACE_ON, dt)) {
          a.route.shift();
          if (!a.route.length) {
            gone.push(a);
            entered.push(a.w.i);
          }
        }
      }
      if (a.say) {
        a.say.left -= dt;
        a.say.up += dt;
        // one walking on keeps talking while no other agent does
        if (a.say.left <= 0 && !a.w.mine && a.say.up < SAY_MOST && !agents.some((b) => b !== a && b.say)) a.say.left = dt;
        if (a.say.left <= 0) a.say = null;
      }
    }
    for (const a of gone) agents.splice(agents.indexOf(a), 1);
    for (const d of [...drops]) {
      d.left -= dt;
      if (d.left <= 0) drops.splice(drops.indexOf(d), 1);
    }
    if (eyeSay) {
      eyeSay.left -= dt;
      eyeSay.up += dt;
      if (eyeSay.left <= 0) eyeSay = null;
    }
  }

  return {
    agents,
    line,
    cars,
    drops,
    entered,
    step,
    car,
    get counter() {
      return counter;
    },
    get eye() {
      return eyeSay;
    },
    /** Traffic from here on: the next in `wait` seconds. */
    traffic(wait: number, kind: Car["kind"]) {
      spawnIn = wait;
      spawnKind = kind;
    },
  };
}
type Model = ReturnType<typeof streetModel>;

/**
 * How much of a decision one frame of the street shows: the eye speaking (with your offer in the
 * agent's hands, not in the air), an agent saying why it chose you (more when your offer won it),
 * one saying why it went elsewhere (less when it stands so near the other that one of the two
 * would be hidden).
 */
function frameScore(m: Model): number {
  const door = m.agents.find((a) => a.say && a.w.mine);
  const on = m.agents.find((a) => a.say && !a.w.mine);
  const apart = !door || !on || Math.abs(on.x - door.x) >= 26;
  const eye = m.eye && !(m.eye.kind === "give" && m.counter?.phase === "hand") ? 1 : 0;
  return eye + (door ? (door.w.kind === "won" ? 1.6 : 1) : 0) + (on ? (apart ? 1 : 0.3) : 0);
}

/**
 * The street to open on: played from the first agent until it is going (PRE seconds), then on
 * through one whole round of the line, scoring every moment by how many decisions its next few
 * seconds show (the moment itself counted twice: with reduced motion it is the only one). The best
 * moment is played again and the street opens there. Nothing in it is random, so every visitor's
 * street opens on the same moment.
 */
function opening(walkers: Walker[], words: { give: string; none: string }): Model {
  const pre = Math.round(PRE / DT);
  const round = Math.round((walkers.length * 2.8) / DT);
  const ahead = Math.round(3.5 / DT);
  const m = streetModel(walkers, 0, words);
  for (let k = 0; k < pre; k += 1) m.step(DT);
  const scores: number[] = [];
  for (let k = 0; k < round + ahead; k += 1) {
    scores.push(frameScore(m));
    m.step(DT);
  }
  let sum = 0;
  for (let j = 0; j < ahead; j += 1) sum += scores[j];
  let best = 0;
  let bestScore = -Infinity;
  for (let s = 0; s < round; s += 1) {
    const score = sum / ahead + scores[s];
    if (score > bestScore) {
      bestScore = score;
      best = s;
    }
    sum += scores[s + ahead] - scores[s];
  }
  const open = streetModel(walkers, 0, words);
  for (let k = 0; k < pre + best; k += 1) open.step(DT);
  return open;
}

// —— the street in voxel steps. Seen from turn 1 (VIEW.turn) a world point lands on screen at
// sx = x + z across and sy = (z − x) / 2 − y down, times however many CSS pixels a step is at the
// scale it is drawn (the stage's unit times its art pixel). Working in steps lets the street be
// framed before there is a stage to ask.
const stepOf = (p: number[]): [number, number] => [p[0] + p[2], (p[2] - p[0]) / 2 - p[1]];
interface Reach {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
/** How far a model standing in the street reaches on screen, in steps, by the corners of its bounds. */
function reachOf(model: Voxels, at: number[]): Reach {
  // (bounds() here gives x0…z1, whatever the type file says)
  const b = model.bounds() as unknown as { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
  const out = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (const x of [b.x0, b.x1 + 1])
    for (const y of [b.y0, b.y1 + 1])
      for (const z of [b.z0, b.z1 + 1]) {
        const [sx, sy] = stepOf([at[0] + x, at[1] + y, at[2] + z]);
        out.left = Math.min(out.left, sx);
        out.right = Math.max(out.right, sx);
        out.top = Math.min(out.top, sy);
        out.bottom = Math.max(out.bottom, sy);
      }
  return out;
}

const WALK = ["left", "stand", "right", "stand"] as const;
const idOf = (i: number) => `a${i}`;
/** The street's own walkers carry a different id, so a spotlit copy is the only one that rings. */
const walkerId = (i: number) => `w${i}`;
/** The middle of the eye's left edge, where the line from the offer card ends. */
const EYE_SIDE = (eyeAt: number[]) => [eyeAt[0] - 1, eyeAt[1] + 3, eyeAt[2] + 1];
/** The middle of the eye's right edge, where its words hang when they hang beside it. */
const EYE_RIGHT = (eyeAt: number[]) => [eyeAt[0] + 14, eyeAt[1] + 3, eyeAt[2] + 1];
/** The top of the eye, where its words hang when they hang over it. */
const EYE_TOP = (eyeAt: number[]) => [eyeAt[0] + 6, eyeAt[1] + 10, eyeAt[2] + 1];
/** CSS pixels of line between the card and the eye, at the least (home.css .hm-offer::after). */
const CARD_GAP = 22;
/** CSS pixels kept between the offer card and the house and booth it hangs beside, and the roofs under it. */
const CARD_ROOM = 16;
/** Room kept between the words and the roofs, in CSS pixels. */
const ROOM = 22;
/** A wide frame shorter than this, in CSS pixels, gets the short offer card. */
const SHORT = 640;
/** CSS pixels between a bubble's tail and the one speaking. */
const TAIL = 12;
/** CSS pixels kept clear at the edges of a street in a box of its own. */
const EDGE = 8;
/** Longer stems a bubble may hang on, in CSS pixels, when there's no room for it right under its speaker. */
const STEMS = [0, 26, 52];
/** At most this many speak at once (fewer on a phone, where the street is small). */
const AT_ONCE = { wide: 3, mid: 3, narrow: 2 } as const;

/** A convex outline on screen: nothing said in the street may lie over it. */
type Outline = [number, number][];
/** The convex hull of some points on screen (monotone chain), clockwise or not, it doesn't matter. */
function hull(points: [number, number][]): Outline {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: Outline = [];
  for (const q of p) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
    lower.push(q);
  }
  const upper: Outline = [];
  for (const q of p.reverse()) {
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], q) <= 0) upper.pop();
    upper.push(q);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
/** A rectangle and a convex outline overlap (separating axes), with `room` kept round the rectangle. */
function overlapsOutline(r: { x: number; y: number; w: number; h: number }, poly: Outline, room: number): boolean {
  const x0 = r.x - room,
    y0 = r.y - room,
    x1 = r.x + r.w + room,
    y1 = r.y + r.h + room;
  const corners: [number, number][] = [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
  ];
  if (poly.every((p) => p[0] < x0) || poly.every((p) => p[0] > x1) || poly.every((p) => p[1] < y0) || poly.every((p) => p[1] > y1)) return false;
  for (let k = 0; k < poly.length; k += 1) {
    const a = poly[k];
    const b = poly[(k + 1) % poly.length];
    const nx = b[1] - a[1],
      ny = a[0] - b[0];
    const ps = poly.map((p) => p[0] * nx + p[1] * ny);
    const rs = corners.map((p) => p[0] * nx + p[1] * ny);
    if (Math.max(...rs) < Math.min(...ps) || Math.min(...rs) > Math.max(...ps)) return false;
  }
  return true;
}

export function openStreet(o: StreetOptions): Street {
  const { canvas, layer, offer, walkers, mode, reduce } = o;
  const scene = street();
  const frame = canvas.getBoundingClientRect();
  const width = frame.width || innerWidth;
  const height = frame.height || innerHeight;
  const dpr = window.devicePixelRatio || 1;
  const wide = mode === "wide";
  const byIndex = new Map(walkers.map((w) => [w.i, w]));
  const EYE = scene.eyeAt;
  const far = SHOPS.corriemoor;
  const inst = (id: string) => scene.instances.find((x) => x.id === id)!;

  // the offer shows from here on; it is measured below, and stays out of sight until the street
  // first places it (the stage clears its visibility when it does)
  if (offer) {
    offer.hidden = false;
    offer.style.visibility = "hidden";
    offer.classList.add("is-side");
    // a short wide frame keeps the street whole: the card says whose offer it is and the deal,
    // and its claims wait for the section about the offer
    offer.classList.toggle("is-short", wide && height < SHORT);
  }
  const held = offer ? { w: offer.offsetWidth, h: offer.offsetHeight } : { w: 0, h: 0 };

  // —— the skyline in steps: for every two steps across, the highest point anything standing in the
  // street reaches (the ground and the road are left out)
  const SKY = 2;
  const sky = new Map<number, number>();
  let skyLeft = Infinity;
  for (const it of scene.instances) {
    // (bounds() here gives x0…z1, whatever the type file says)
    const b = it.model.bounds() as unknown as { y1: number; empty: boolean };
    if (b.empty || b.y1 < 4) continue;
    const [ax, ay, az] = it.at;
    it.model.each((x, y, z) => {
      const [sx, sy] = stepOf([ax + x, ay + y + 1, az + z]);
      const k = Math.floor(sx / SKY);
      const was = sky.get(k);
      if (was === undefined || sy < was) sky.set(k, sy);
      if (sx < skyLeft) skyLeft = sx;
    });
  }
  /** The highest point of the street between two step positions across (Infinity: nothing there). */
  const skyOver = (x0: number, x1: number) => {
    let y = Infinity;
    for (let k = Math.floor(x0 / SKY); k <= Math.floor(x1 / SKY); k += 1) y = Math.min(y, sky.get(k) ?? Infinity);
    return y;
  };

  // how much room the eye's words take, to keep them in the picture too
  const sample = bubble("give", o.eye.give);
  const said = { w: sample.offsetWidth, h: sample.offsetHeight };
  sample.remove();

  // —— in a box of its own (tablet, phone) the whole street is in the picture, from the far shop to
  // the booth, so every shop the tally names is there to see; the line runs on off the right. It
  // is drawn at the biggest whole-pixel scale that fits it across, and fits it, the offer card and
  // the eye's words from top to bottom (a phone has fewer art pixels, so the scale steps down)
  const farReach = reachOf(inst("corriemoor").model, inst("corriemoor").at);
  const boothReach = reachOf(inst("booth").model, inst("booth").at);
  const houseReach = reachOf(scene.instances.find((x) => x.at[0] === HOUSE.at[0] && x.at[2] === HOUSE.at[2])!.model, HOUSE.at);
  const across = { left: farReach.left, right: boothReach.right };
  const streetTop = Math.min(houseReach.top, boothReach.top, reachOf(eye(0), EYE).top);
  const streetBottom = stepOf([far.x0 + 6, 0, STREET.roadEnd - 4])[1];
  const eyeMid = stepOf(EYE_SIDE(EYE))[1];
  const eyeTop = stepOf(EYE_TOP(EYE))[1];
  /** CSS pixels the offer card rises over the eye's middle (its line stays level with the eye):
   * clear of the roofs under it, and never so far that the line misses its side. `roofs` and
   * `mid` are on the same scale, whatever it is. */
  const liftOver = (roofs: number, mid: number) => Math.min(held.h - 14, Math.max(held.h / 2, mid - roofs + held.h + CARD_ROOM));
  /** The highest thing in a box of its own at k CSS pixels a step, in steps: the street, the eye's
   * words over the eye, and the card (on a phone at the left edge, on a tablet left of the house). */
  const topAt = (k: number) => {
    const left = mode === "narrow" ? across.left : Math.min(houseReach.left, boothReach.left) - (CARD_ROOM + held.w) / k;
    const roofs = skyOver(left, left + held.w / k);
    return Math.min(streetTop, eyeTop - (TAIL + said.h) / k, eyeMid - liftOver(roofs * k, eyeMid * k) / k);
  };
  let scale = { unit: 2, pixel: 2 * dpr };
  if (!wide) {
    let best: { unit: number; pixel: number; k: number } | null = null;
    for (const unit of [2, 3, 4])
      for (let pixel = 1; pixel <= 8; pixel += 1) {
        const k = (unit * pixel) / dpr;
        const fitsAcross = (across.right - across.left) * k <= width - 2 * EDGE;
        const fitsDown = (streetBottom - topAt(k)) * k + 2 * EDGE <= height;
        if (fitsAcross && fitsDown && (!best || k > best.k + 1e-6)) best = { unit, pixel, k };
      }
    scale = best ?? { unit: 2, pixel: 1 };
  }

  // the site's light: by day the page's paper; at dusk and at night a sky. Over a wide screen's
  // words the dusk sky stays indigo until halfway down, so they read light on it; the moon keeps to
  // the sky's top right corner, over the line, clear of the words and the eye
  const setting = skyOf();
  applyLight(setting.name);
  const lit = stageSky(setting, VIEW.sun, {
    from: wide && setting.name === "dusk" ? 0.5 : 0,
    to: 1,
    moon: wide ? [0.935, 0.085] : mode === "mid" ? [0.93, 0.09] : null,
  });
  const stage = createStage(canvas, {
    scene,
    turn: VIEW.turn,
    sun: VIEW.sun,
    center: [0, 10, 24],
    unit: scale.unit,
    units: [2, 3, 4],
    // wide: two CSS pixels to every art pixel, a voxel four art pixels wide; in a box of its own,
    // the art pixel the scale above chose (still whole device pixels, still crisp)
    artWidth: wide ? Math.round(width / 2) : (width * dpr) / scale.pixel,
    ...lit,
    // the ring round the agent pointed at: ink by day, a warm light after dark
    ring: setting.night > 0.5 ? 0xfff6e2 : C.ink,
    pan: false,
    zoom: false,
    pickable: (id) => typeof id === "string" && /^[aw]\d+$/.test(id),
    onPick: (id) => {
      if (id) o.onPick?.(Number(id.slice(1)));
    },
  });

  // —— where the street sits in its frame. ku is how many CSS pixels one voxel up moves (a step).
  const ku = stage.screenOf([0, 0, 0])[1] - stage.screenOf([0, 1, 0])[1];
  let right = 0;
  let down = 0;
  /** CSS pixels from the eye's side left to the offer card's right edge (the line between). */
  let reach = CARD_GAP;
  /** CSS pixels from the eye's middle up to the offer card's top, once the card has risen clear
   * of the roofs under it; its line stays level with the eye. */
  let lift = 0;
  const s = stage.screenOf;
  const side = s(EYE_SIDE(EYE));
  /** The leftmost screen x of a model standing in the street, before any move. */
  const leftmost = (it: { model: Voxels; at: number[] }, keep: (py: number) => boolean = () => true) => {
    const [ax, ay, az] = it.at;
    let x = Infinity;
    it.model.each((vx, vy, vz) => {
      for (const [cx, cy, cz] of [[vx, vy, vz], [vx, vy + 1, vz + 1], [vx, vy + 1, vz], [vx, vy, vz + 1]]) {
        const [px, py] = s([ax + cx, ay + cy, az + cz]);
        if (keep(py) && px < x) x = px;
      }
    });
    return x;
  };
  /** Screen pixels of a step position, before any move. */
  const px = (sx: number, sy: number) => {
    const o0 = s([0, 0, 0]);
    return [o0[0] + sx * ku, o0[1] + sy * ku];
  };
  /** The skyline in screen pixels, before any move. */
  const skyOverPx = (x0: number, x1: number) => {
    const o0 = s([0, 0, 0]);
    const y = skyOver((x0 - o0[0]) / ku, (x1 - o0[0]) / ku);
    return y === Infinity ? Infinity : o0[1] + y * ku;
  };

  // the card hangs by the eye, to the left of the house behind the booth and the booth itself, so
  // it never lies over either; its line runs level across to the eye
  const sameSpot = (a: number[], b: number[]) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
  let blockLeft = side[0];
  for (const it of scene.instances)
    if (it.id === "booth" || sameSpot(it.at, HOUSE.at))
      blockLeft = Math.min(blockLeft, leftmost(it, (py) => py >= side[1] - held.h - CARD_ROOM && py <= side[1] + held.h / 2 + CARD_ROOM));
  const besideHouse = Math.max(CARD_GAP, side[0] - blockLeft + CARD_ROOM);

  if (wide) {
    // the whole street, from its far end to the line at the booth, rests on the floor of the
    // frame (the tally runs under it); then it slides right until every roof passes under the
    // words over the sky, as far as the booth and its offer stay in the picture. Measured at the
    // first look point, in CSS pixels.
    reach = besideHouse;
    const cardLeft = side[0] - reach - held.w;
    // and it rises off the roofs under it (the eye's line still meets its side), never past the top
    lift = liftOver(skyOverPx(cardLeft, cardLeft + held.w), side[1]);
    const tops = [
      s(EYE_TOP(EYE))[1] - 4,
      side[1] - lift,
      s([HOUSE.at[0] + HOUSE.W, HOUSE.at[1] + HOUSE.H + 3, HOUSE.at[2]])[1],
      s([...spotInLine(3).slice(0, 1), 18, STREET.walkZ])[1],
    ];
    const bottoms = [s([far.x0 + 6, 0, STREET.roadEnd - 4])[1], s([far.door, 2, STREET.curbZ + 2])[1]];
    const rights = [s([BOOTH_AT[0] + BOOTH.W + 1, 1, BOOTH_AT[2] + BOOTH.D + 1])[0], s(EYE_TOP(EYE))[0] + 30];
    const lefts = [px(skyLeft, 0)[0], cardLeft];
    const top = Math.min(...tops);
    const bottom = Math.max(...bottoms);
    const most = width - 24 - Math.max(...rights);
    // rest it on the floor, unless that would push the eye or the offer off the top
    down = Math.max(height - 10 - bottom, 16 - top);
    const clear = (r: number, d: number) =>
      (o.words ?? []).every((b) => {
        const roofsClear = skyOverPx(b.left - ROOM - r, b.right + ROOM - r) + d >= b.bottom + ROOM;
        // the offer card hangs beside the eye: it keeps clear of the words too
        const cardClear = !offer || cardLeft + r >= b.right + ROOM || side[1] + d - lift + held.h <= b.top - ROOM;
        return roofsClear && cardClear;
      });
    // centred in the frame when there is room; further right only as far as the words need
    const span = Math.max(...rights) - Math.min(...lefts);
    right = Math.min(most, (width - span) / 2 - Math.min(...lefts));
    while (!clear(right, down) && right < most) right = Math.min(most, right + 6);
    // still under the words with the booth at the edge: lower it, and let the far end of the
    // road slide under the tally
    let guard = 0;
    while (!clear(right, down) && guard++ < 80) down += 6;
  } else {
    // across: centred, from the far shop to the booth; the line runs off to the right. (A narrow
    // window on a screen with big pixels may have no scale that fits it all: there the booth stays
    // whole with as many shops as fit beside it, the frame's left edge at a shop's front corner,
    // never through a sign.)
    const [l] = px(across.left, 0);
    const [r] = px(across.right, 0);
    if (r - l <= width - 2 * EDGE) right = (width - (r - l)) / 2 - l;
    else {
      const frontLeft = (id: ShopId) => px(SHOPS[id].x0 + STREET.wall, 0)[0];
      const pick = (["corriemoor", "lowtide", "tarnside", "fennick"] as ShopId[]).find((id) => r - frontLeft(id) <= width - 2 * EDGE) ?? "fennick";
      right = EDGE - frontLeft(pick);
    }
    // the card: on a phone at the left edge, over the far shops' roofs, its line reaching across to
    // the eye, so the eye's words have the sky over the booth; on a tablet, left of the house
    reach = mode === "narrow" ? Math.max(besideHouse, side[0] + right - EDGE - held.w) : besideHouse;
    const cardLeft = side[0] - reach - held.w;
    lift = liftOver(skyOverPx(cardLeft, cardLeft + held.w), side[1]);
    // down: centred from the card or the eye's words at the top to the far end's road at the
    // bottom; with no room to spare, the top stays in and the road's far end slides off the floor
    const top = Math.min(side[1] - lift, s(EYE_TOP(EYE))[1] - TAIL - said.h, px(0, streetTop)[1]);
    const bottom = px(0, streetBottom)[1];
    const spare = height - 2 * EDGE - (bottom - top);
    down = spare >= 0 ? EDGE + spare / 2 - top : EDGE - top;
  }
  if (right || down) {
    // moving the look point along x moves the picture across and up; along y, up and down
    const c = stage.center;
    const dx = -right / ku;
    const dy = (down - (ku * dx) / 2) / ku;
    stage.lookAt([c[0] + dx, c[1] + dy, c[2]], { jump: true });
  }
  // drawn once now, so every point read from here on is where the street really is
  stage.renderNow();

  // —— what nothing said in the street may cover: every shop's front with its name (and the
  // awnings and pavement just before it), the booth's name board, and the eye
  const outline = (points: number[][]): Outline => points.map((p) => s(p) as [number, number]);
  const keepClear: Outline[] = [];
  /** The shops whose front, name and all, is in the picture (the page's tests read it off the canvas). */
  const whole: ShopId[] = [];
  for (const id of ["fennick", "tarnside", "lowtide", "corriemoor"] as ShopId[]) {
    const it = inst(id);
    // its front: as far forward as anything over the awnings reaches (the cornice); its top, the
    // highest voxel at the front (the parapet, the name board over the roof, the gable)
    let wall = -Infinity;
    it.model.each((x, y, z) => {
      if (y >= 15 && z > wall) wall = z;
    });
    let top = 0;
    it.model.each((x, y, z) => {
      if (z >= wall - 1 && y > top) top = y;
    });
    const x0 = it.at[0] - 1;
    const x1 = it.at[0] + SHOPS[id].W + 1;
    const zf = it.at[2] + wall + 1;
    const y1 = it.at[1] + top + 1;
    // down to the ground, and out over the awnings and the pavement just before it
    keepClear.push(outline([[x0, 0, zf + 4], [x1, 0, zf + 4], [x1, y1, zf], [x0, y1, zf]]));
    // in the picture: its front from the awnings up, where its name is (on a wide screen the far
    // end's pavement may slide under the tally)
    const named = outline([[x0, 10, zf], [x1, 10, zf], [x1, y1, zf], [x0, y1, zf]]);
    if (named.every(([fx, fy]) => fx >= 0 && fx <= width && fy >= 0 && fy <= height)) whole.push(id);
  }
  canvas.dataset.shops = whole.join(" ");
  /** The outline of a box of world space on screen: the hull of its eight corners. */
  const boxOutline = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) =>
    hull([x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => s([x, y, z]) as [number, number]))));
  {
    const [bx, by, bz] = BOOTH_AT;
    // the name board (booth.js: rows 16 to 24, the whole width, flush with the front); the box
    // round it goes on the canvas too, for the page's tests
    const board = boxOutline(bx, by + 16, bz, bx + BOOTH.W, by + 25, bz + BOOTH.D);
    keepClear.push(board);
    const xs = board.map((p) => p[0]);
    const ys = board.map((p) => p[1]);
    canvas.dataset.sign = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)].map(Math.round).join(" ");
    // and the eye on its post over it: round, so its own outline, not its bounds' (their corners
    // stand well clear of a round board, where the eye's words hang)
    const round: [number, number][] = [];
    eye(0).each((x, y, z) => {
      for (const c of [0, 1]) for (const d of [0, 1]) for (const e of [0, 1]) round.push(s([EYE[0] + x + c, EYE[1] + y + d, EYE[2] + z + e]) as [number, number]);
    });
    keepClear.push(hull(round));
  }

  // —— words pinned into the street
  const unpin: (() => void)[] = [];
  function label(className: string) {
    const el = document.createElement("div");
    el.className = className;
    layer.append(el);
    return el;
  }
  /** A speech bubble: what it decided on a line of its own under the reason ("Lowtide is $21
   * cheaper." over "I'll go there."), the box no wider than its longest line, and a stem that
   * reaches up (or down) to whoever says it when it has to hang further off. */
  function bubble(kind: Say["kind"], text: string) {
    const el = label(`hm-bub is-below is-${kind}`);
    const breaks = [...text.matchAll(/[.!?]\s+(?=[A-Z$“‘])/g)];
    const at = breaks.length ? breaks[breaks.length - 1].index! + 1 : text.length;
    [text.slice(0, at), text.slice(at).trim()].filter(Boolean).forEach((words, k) => {
      const line = document.createElement("span");
      line.className = "hm-bub-line";
      line.textContent = words;
      // the space between them stays in the words, though each has a line of its own
      if (k) el.append(" ");
      el.append(line);
    });
    const stem = document.createElement("span");
    stem.className = "hm-bub-stem";
    el.append(stem);
    // a sentence that wraps leaves its box as wide as it could have been: take it in to the
    // longest line it actually has
    let widest = 0;
    for (const line of el.querySelectorAll(".hm-bub-line")) {
      const range = document.createRange();
      range.selectNodeContents(line);
      for (const r of range.getClientRects()) widest = Math.max(widest, r.width);
      range.detach();
    }
    if (widest) {
      const cs = getComputedStyle(el);
      const edges = cs.boxSizing === "border-box" ? parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + parseFloat(cs.borderLeftWidth) + parseFloat(cs.borderRightWidth) : 0;
      el.style.width = `${Math.ceil(widest + edges + 1)}px`;
    }
    return el;
  }
  // the offer the booth hands over hangs by the eye, a line across to it, so it is plainly the
  // booth's to give and not a sign on a roof
  if (offer) {
    offer.style.setProperty("--hm-reach", `${Math.round(reach)}px`);
    offer.style.setProperty("--hm-line-y", `${Math.round(lift)}px`);
    unpin.push(stage.anchor(offer, EYE_SIDE(EYE), { alignX: "-100%", alignY: "0%", dx: -Math.round(reach), dy: -Math.round(lift) }));
  }

  // —— the door, the eye, the card handed across the counter
  const doorActor = stage.add({ frames: { stand: door(false), open: door(true) }, frame: "stand", at: scene.doorAt, id: "door", shadow: false }) as Body;
  const eyeActor = stage.add({
    frames: { "-1": eye(-1), "0": eye(0), "1": eye(1), "2": eye(2), down: eye("down"), shut: eye(0, true) },
    frame: "2",
    at: scene.eyeAt,
    id: "eye",
    shadow: false,
  }) as Body;
  const flying = stage.add({ model: card(), at: [0, 0, 0], visible: false, shadow: false, id: "card" }) as Body;

  // —— the model, already going; then a crawler on its way up the road to the booth, and bots
  // that have just gone by
  const m = opening(walkers, o.eye);
  const COUNTER = spotInLine(0);
  m.car("crawler", COUNTER[0] + 40);
  m.car("bots", SHOPS.fennick.x0 - 6, true);
  m.traffic(TRAFFIC, "bots");

  // —— drawing the model: one figure per agent, built for what it cares about, in its own grey
  // while it decides, ink once it chose you
  const looks = new Map<string, Record<string, Voxels>>();
  const framesOf = (w: Walker, inked: boolean) => {
    const make = makeOf(w.cares);
    const tint = (w.n * 3) % TINT_COUNT;
    const key = inked ? `ink${make}` : `${make}.${tint}`;
    let f = looks.get(key);
    if (!f) {
      f = agentFrames({ tone: inked ? "ink" : "grey", make, tint });
      looks.set(key, f);
    }
    return f;
  };
  const figures = new Map<number, Body>();
  const carFigures = new Map<number, Body>();
  const dropFigures = new Map<number, Body>();
  const flat = card(true);
  /** How a bubble hangs off its speaker: which side, where along it the tail is, how long its stem. */
  type Pose = { side: Side; lean: number; stem: number };
  /** Words on screen: the element, its size, who says it, when they started, how and where it hangs now. */
  type Spoken = { el: HTMLElement; w: number; h: number; who: number | "eye"; born: number; pose: Pose | null; at: { x: number; y: number } | null };
  const bubbles = new Map<string, Spoken>();
  /** Words fading out: where they were, and who said them. */
  const going = new Set<{ who: number | "eye"; box: { x: number; y: number; w: number; h: number } }>();
  let spot: number | null = null;
  let spotActor: Body | null = null;
  let clock = 0;

  /** Where an agent's words hang from: under its feet, out over the pavement; or over its head. */
  const underFoot = (a: { x: number; z: number }) => [a.x + 1.5, 2, a.z + 2.5];
  const overHead = (a: { x: number; z: number }) => [a.x + 1.5, 19, a.z];
  /** The ways an agent's words may hang, best first. One at your door leans out to the left over
   * the pavement, one walking off from the booth out to the right over the road, so the two sit
   * side by side as one walks down toward the other; then the other ways, then on longer stems. */
  const agentPoses = (mine: boolean): Pose[] => {
    const leans = mine ? [0.86, 0.5, 0.14] : [0.14, 0.5, 0.86];
    return [...STEMS.flatMap((stem) => leans.map((lean) => ({ side: "below" as Side, lean, stem }))), ...leans.map((lean) => ({ side: "above" as Side, lean, stem: 0 }))];
  };
  /** The eye's: beside it over the sky when there is room, else over it, else on its other side. */
  const eyePoses: Pose[] = (wide ? ["right", "above", "left"] : ["above", "right", "left"]).map((side) => ({ side: side as Side, lean: 0.5, stem: 0 }));
  /** The decision of an agent pointed at: under it, else over it, on a longer stem up into the sky if need be. */
  const tagPoses: Pose[] = [
    ...STEMS.flatMap((stem) => [0.5, 0.2, 0.8].map((lean) => ({ side: "below" as Side, lean, stem }))),
    ...[...STEMS, 78].flatMap((stem) => [0.5, 0.2, 0.8].map((lean) => ({ side: "above" as Side, lean, stem }))),
  ];

  /** Where a bubble of this size would sit, hung this way off these points; null if it can't. */
  function hang(pose: Pose, pts: { below: number[]; above: number[]; right?: number[]; left?: number[] }, w: number, h: number) {
    if (pose.side === "right" || pose.side === "left") {
      const p = pose.side === "right" ? pts.right : pts.left;
      if (!p) return null;
      const [x0, y0] = s(p);
      return { x: pose.side === "right" ? x0 + TAIL : x0 - TAIL - w, y: y0 - h / 2, tail: 0 };
    }
    const [x0, y0] = s(pose.side === "below" ? pts.below : pts.above);
    let x = x0 - pose.lean * w;
    x = Math.max(EDGE, Math.min(width - EDGE - w, x));
    const tail = x0 - x;
    if (tail < 12 || tail > w - 12) return null;
    const y = pose.side === "below" ? y0 + TAIL + pose.stem : y0 - TAIL - pose.stem - h;
    return { x, y, tail };
  }

  function draw() {
    const on = spot === null;
    // the agents
    const seen = new Set<number>();
    for (const a of m.agents) {
      seen.add(a.id);
      let f = figures.get(a.id);
      if (!f) {
        f = stage.add({ frames: framesOf(a.w, false), frame: "stand", at: [a.x, 2, a.z], turn: a.turn, id: walkerId(a.w.i), pivot: [1.5, 0, 1], shadowRadius: 1.9 }) as Body;
        figures.set(a.id, f);
      }
      f.at[0] = a.x;
      f.at[2] = a.z;
      f.turn = a.turn;
      f.frames = framesOf(a.w, a.ink);
      f.frame = (a.card ? "c" : "") + (a.moving ? WALK[Math.floor(a.walked / 1.3) % 4] : "stand");
      // one joining the line comes into sight as it steps onto the pavement, never on the bare paper past its end
      f.visible = on && a.x <= STREET.x1 - 4;
    }
    for (const [id, f] of figures)
      if (!seen.has(id)) {
        stage.remove(f);
        figures.delete(id);
      }
    // the road
    const cars = new Set<number>();
    for (const c of m.cars) {
      cars.add(c.id);
      let f = carFigures.get(c.id);
      if (!f) {
        const crawl = c.kind === "crawler";
        const frames: Record<string, Voxels> = crawl ? { stand: crawler(0), roll: crawler(1) } : { stand: bots(0), left: bots(1), right: bots(2) };
        f = stage.add({ frames, frame: "stand", at: [c.x, 2, crawl ? STREET.roadZ : STREET.botZ], turn: 3, id: `t${c.id}`, pivot: crawl ? [2.5, 0, 3.5] : [3, 0, 3], shadowRadius: crawl ? 3.4 : 3.6 }) as Body;
        carFigures.set(c.id, f);
      }
      f.at[0] = c.x;
      f.frame = c.kind === "crawler" ? (Math.floor(c.rolled / 1.5) % 2 ? "roll" : "stand") : ["stand", "left", "stand", "right"][Math.floor(c.rolled / 1.2) % 4];
    }
    for (const [id, f] of carFigures)
      if (!cars.has(id)) {
        stage.remove(f);
        carFigures.delete(id);
      }
    // your offer, dropped outside your door by the agent that walked away
    const dropped = new Set<number>();
    for (const d of m.drops) {
      dropped.add(d.id);
      if (!dropFigures.has(d.id)) dropFigures.set(d.id, stage.add({ model: flat, at: [d.x, 2, d.z], id: null, shadow: false }) as Body);
      dropFigures.get(d.id)!.visible = on;
    }
    for (const [id, f] of dropFigures)
      if (!dropped.has(id)) {
        stage.remove(f);
        dropFigures.delete(id);
      }
    // the offer passing across the counter to the agent there: out of the booth's window and up
    // into its hand, under the booth's name the whole way
    const c = m.counter;
    if (c && c.phase === "hand" && on && !reduce) {
      const k = Math.min(1, 1 - c.wait / HAND);
      const from = [c.x - 8, 10, BOOTH_AT[2] + BOOTH.D];
      const to = [c.x - 8, 12, c.z + 1];
      flying.at = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k, from[2] + (to[2] - from[2]) * k];
      flying.visible = true;
    } else flying.visible = false;
    // your door opens for whoever is going in
    const goingIn = m.agents.some((a) => a.phase === "in");
    doorActor.frame = goingIn ? "open" : "stand";
    // the eye: down at whoever is at the counter, at anything going by, after whoever walks
    // on down the street, else up the line
    const passing = m.cars.some((x) => Math.abs(x.x - (COUNTER[0] + 4)) < 12);
    const checking = c && c.phase !== "up";
    const look = checking ? "down" : passing ? "0" : m.agents.some((a) => a.phase === "on") ? "-1" : "2";
    eyeActor.frame = look;
    // what is being said: each new sentence gets its bubble, placed every frame (keepIn below)
    const now = new Set<string>();
    const sayings: [string, Say, number | "eye"][] = [];
    if (m.eye) sayings.push([`s${m.eye.id}`, m.eye, "eye"]);
    for (const a of m.agents) if (a.say) sayings.push([`s${a.say.id}`, a.say, a.id]);
    for (const [key, say, who] of sayings) {
      now.add(key);
      if (bubbles.has(key)) continue;
      const el = bubble(say.kind, say.text);
      const speaker = who === "eye" ? null : m.agents.find((a) => a.id === who)!;
      if (speaker) el.dataset.agent = String(speaker.w.n);
      // out of sight until it has a place
      el.style.opacity = "0";
      bubbles.set(key, { el, w: el.offsetWidth, h: el.offsetHeight, who, born: clock - say.up, pose: null, at: null });
      // shown on the next frame, so it fades in
      requestAnimationFrame(() => el.classList.add("is-on"));
      if (reduce) el.classList.add("is-on");
    }
    for (const [key, b] of bubbles)
      if (!now.has(key)) {
        bubbles.delete(key);
        b.el.classList.remove("is-on");
        b.el.classList.add("is-going");
        // while it fades, its place stays taken, and its speaker's next words wait for it
        const was = b.pose && b.at && b.el.style.opacity !== "0" ? { who: b.who, box: { ...b.at, w: b.w, h: b.h } } : null;
        if (was) going.add(was);
        window.setTimeout(() => {
          b.el.remove();
          if (was) going.delete(was);
        }, 260);
      }
  }

  /** Put a bubble where a pose hangs it: its box, the side its tail is on, where along it, its stem. */
  function put(el: HTMLElement, pose: Pose, at: { x: number; y: number; tail: number }) {
    el.style.transform = `translate3d(${Math.round(at.x)}px, ${Math.round(at.y)}px, 0)`;
    for (const k of ["is-below", "is-above", "is-right", "is-left"]) el.classList.toggle(k, k === `is-${pose.side}`);
    el.style.setProperty("--hm-tail", `${Math.round(at.tail)}px`);
    el.style.setProperty("--hm-stem", `${pose.stem}px`);
  }

  // —— every frame, each thing said finds a place: the eye first, then whoever started speaking
  // first (nobody is cut off mid-sentence). A place is inside the picture and clear of every
  // shop's front, the booth's name, the eye, the words over the sky, the offer and what is
  // already being said; a bubble keeps its place while it stays clear, and waits out of sight
  // while it has none. The decision of an agent pointed at is placed the same way.
  let spotTag: { el: HTMLElement; w: number; h: number; at: { x: number; z: number }; pose: Pose | null } | null = null;
  const keepIn = stage.on("frame", () => {
    const box = layer.getBoundingClientRect();
    const card = offer && !offer.hidden && offer.style.opacity !== "0" ? offer.getBoundingClientRect() : null;
    const cardBox = card ? { x: card.left - box.left, y: card.top - box.top, w: card.width, h: card.height } : null;
    const words = o.words ?? [];
    const kept: { x: number; y: number; w: number; h: number }[] = [...going].map((g) => g.box);
    const hit = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }, room: number) =>
      a.x < b.x + b.w + room && a.x + a.w > b.x - room && a.y < b.y + b.h + room && a.y + a.h > b.y - room;
    /** Inside the picture and clear of the words over the sky and the offer. */
    const inside = (r: { x: number; y: number; w: number; h: number }, side: Side) =>
      r.x >= EDGE - 2 &&
      // the eye's words beside it never press against the edge of the picture
      r.x + r.w <= width - EDGE + 2 - (side === "right" ? 48 : 0) &&
      r.y >= 4 &&
      r.y + r.h <= height - 4 &&
      !words.some((b) => hit(r, { x: b.left, y: b.top, w: b.right - b.left, h: b.bottom - b.top }, ROOM)) &&
      !(cardBox && hit(r, cardBox, 8));
    /** ...and clear of what is already being said, every shop's front, the booth's name and the eye. */
    const clear = (r: { x: number; y: number; w: number; h: number }, side: Side) =>
      inside(r, side) && !kept.some((k) => hit(r, k, 6)) && !keepClear.some((poly) => overlapsOutline(r, poly, 3));
    /** The first way a bubble can hang that passes, trying the way it hangs now first. */
    const find = (poses: Pose[], now: Pose | null, pts: Parameters<typeof hang>[1], w: number, h: number, ok = clear) => {
      for (const pose of now ? [now, ...poses] : poses) {
        const at = hang(pose, pts, w, h);
        if (at && ok({ x: at.x, y: at.y, w, h }, pose.side)) return { pose, at };
      }
      return null;
    };

    if (spotTag) {
      // what the visitor asked for always shows: clear of everything when it can be; else, with
      // the street hushed, inside the picture where it covers the least of the shops and the booth
      const t = spotTag;
      const pts = { below: underFoot(t.at), above: overHead(t.at) };
      const covers = (r: { x: number; y: number; w: number; h: number }) => {
        let n = 0;
        for (let i = 0; i <= 4; i += 1)
          for (let j = 0; j <= 2; j += 1) {
            const px0 = r.x + (r.w * i) / 4;
            const py0 = r.y + (r.h * j) / 2;
            if (keepClear.some((poly) => overlapsOutline({ x: px0, y: py0, w: 0, h: 0 }, poly, 0))) n += 1;
          }
        return n;
      };
      const strict = find(tagPoses, t.pose, pts, t.w, t.h);
      let least: { pose: Pose; at: { x: number; y: number; tail: number }; n: number } | null = null;
      if (!strict)
        for (const pose of tagPoses) {
          const at = hang(pose, pts, t.w, t.h);
          if (!at || !inside({ x: at.x, y: at.y, w: t.w, h: t.h }, pose.side)) continue;
          const n = covers({ x: at.x, y: at.y, w: t.w, h: t.h });
          if (!least || n < least.n) least = { pose, at, n };
        }
      const got = strict ?? least ?? { pose: tagPoses[0], at: hang(tagPoses[0], pts, t.w, t.h) ?? { x: EDGE, y: EDGE, tail: 12 } };
      t.pose = got.pose;
      put(t.el, got.pose, got.at);
      kept.push({ x: got.at.x, y: got.at.y, w: t.w, h: t.h });
    }
    if (spot !== null) return;
    let shown = 0;
    const spoken = [...bubbles.values()].sort((a, b) => (a.who === "eye" ? -1 : b.who === "eye" ? 1 : a.born - b.born));
    for (const b of spoken) {
      let pts: Parameters<typeof hang>[1] | null = null;
      if (b.who === "eye") pts = { below: EYE_TOP(EYE), above: EYE_TOP(EYE), right: EYE_RIGHT(EYE), left: EYE_SIDE(EYE) };
      else {
        const a = m.agents.find((x) => x.id === b.who);
        if (a) pts = { below: underFoot(a), above: overHead(a) };
      }
      // one whose speaker's last words are still fading waits for them to go
      const waits = [...going].some((g) => g.who === b.who);
      const got = pts && !waits && shown < AT_ONCE[mode] ? find(b.who === "eye" ? eyePoses : agentPoses(!!m.agents.find((x) => x.id === b.who)?.w.mine), b.pose, pts, b.w, b.h) : null;
      if (got) {
        b.pose = got.pose;
        b.at = { x: got.at.x, y: got.at.y };
        put(b.el, got.pose, got.at);
        kept.push({ x: got.at.x, y: got.at.y, w: b.w, h: b.h });
        shown += 1;
        b.el.style.opacity = "";
      } else {
        b.pose = null;
        b.el.style.opacity = "0";
      }
    }
  });
  unpin.push(keepIn);

  // —— the spotlight: the page points at one agent
  function clearSpot() {
    if (spotTag) {
      spotTag.el.remove();
      spotTag = null;
    }
    if (spotActor) {
      stage.remove(spotActor);
      spotActor = null;
    }
    stage.setHover(null);
  }
  let spotQuiet = false;
  function spotlight(i: number | null, quiet = false) {
    if (i === spot && quiet === spotQuiet) return;
    spotQuiet = quiet;
    clearSpot();
    spot = i;
    // everyone else steps out of the picture, and nothing else is said, while the page points at one agent
    layer.classList.toggle("is-hushed", i !== null);
    draw();
    if (i === null) return;
    const w = byIndex.get(i);
    if (!w) return;
    // at the door of the shop it chose, holding the offer it was handed
    const shop = SHOPS[w.shop as ShopId] ?? SHOPS.corriemoor;
    const at = { x: shop.door - 1.5, z: STREET.walkZ - 3 };
    spotActor = stage.add({
      frames: framesOf(w, w.mine),
      // the one that walked away has dropped your offer
      frame: w.kind === "lost" ? "stand" : "cstand",
      at: [at.x, 2, at.z],
      turn: 2,
      id: idOf(i),
      pivot: [1.5, 0, 1],
      shadowRadius: 1.9,
    }) as Body;
    stage.setHover(idOf(i));
    if (quiet) return;
    const el = label(`hm-tag is-spot is-below${w.kind === "won" ? " is-won" : ""}`);
    el.textContent = o.say(w);
    spotTag = { el, w: el.offsetWidth, h: el.offsetHeight, at, pose: null };
  }

  // —— the clock. With reduced motion nothing walks: the street holds its first moment, words and all.
  draw();
  if (!reduce)
    stage.add({
      visible: false,
      shadow: false,
      at: [0, 0, 0],
      id: null,
      update: (dt: number) => {
        // held still while the page points at one agent
        if (spot !== null) return false;
        clock += dt;
        m.step(dt);
        for (const i of m.entered) o.onEnter?.(i);
        draw();
        return true;
      },
    });

  return {
    spotlight,
    destroy() {
      clearSpot();
      stage.destroy();
      for (const off of unpin) off();
      bubbles.clear();
      if (offer) {
        offer.hidden = true;
        offer.style.opacity = "";
        offer.style.visibility = "";
      }
      layer.classList.remove("is-hushed");
      layer.replaceChildren();
    },
  };
}
