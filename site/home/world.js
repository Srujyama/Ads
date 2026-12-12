// The home's street. A run of shoe shops, each with its name painted over its front,
// and Eyeball's booth on the pavement before them, the eye on its roof. Built from the
// craft kit (./craft), the same way the first street was.
//
// What each thing stands for:
//   Eyeball's booth       Eyeball: it checks who is asking and hands over the offer
//   Fennick               the brand under test (made-up, from the Decision Lab's shoe task)
//   Tarnside, Lowtide,
//   Corriemoor            the other shoes on the agents' shortlists (made-up too)
//   a robot in lake blue,
//   brass or heather, a
//   round lens            a shopping agent a person sent, holding its person's signed note; its
//                         colour and build are what it cares about most (looks.js)
//   the card it is handed Fennick's offer, labelled as paid (an ink edge at the top, like the
//                         card the page hangs over the booth)
//   a rust bag            it chose Fennick
//   a dark cart, a
//   square lens           a crawler its operator signed for: nothing for it at the booth
//   small dark bots       bots nobody signs for: nothing for them either
//
// Models face +z (toward the viewer's lower right at turn 1) unless turned.
// One voxel is about 12 cm. A model with lamps or lit windows carries their light (`lights`, in its
// own voxels), so any scene that stands it in the street can light it after dark (lightsOf).

import { Voxels, soft, glow, lamp, fade, nocast, hash3, mix, ramp } from "./craft/voxel.js";
import { AERIAL, BAG, SHADES, makeOf, shellOf } from "./looks.js";

// —— palette. The page's tokens first (src/eyes/tokens.css), then the street's materials.
export const C = {
  paper: 0xeef0ed, // --paper
  ink: 0x11161a, // --ink
  white: 0xfbfcfa, // --white
  iris: 0x12a873, // the eye's green (src/eyes/glyph.ts): only ever in Eyeball's own eye
  pale: 0x98a19c, // glyph.ts pale
  // stone
  slab: 0xd5d9d4, slabJoint: 0xbfc6c1, curb: 0xa3aba6, back: 0xc4cac5,
  road: 0x50575c, roadLight: 0x5c6368, paint: 0xe7ebe8,
  plaster: 0xe8eae5, plasterShade: 0xd6dad4, plasterLight: 0xf4f5f1,
  stone: 0xe2dccf, stoneShade: 0xd2cbbb, stoneLight: 0xece7dc,
  // Fennick: rust and slate
  rust: 0xc0603a, rustDeep: 0x9c4a2b, cream: 0xf1ece0,
  slate: 0x2c353d, slateDeep: 0x1d242a,
  // Tarnside: lake blue
  lake: 0x4a6784, lakeDeep: 0x2f4660,
  // Lowtide: sand
  sand: 0xcf9f48, sandDeep: 0x8a6420,
  // Corriemoor: moss
  moss: 0x5f7a52, mossDeep: 0x3c5234,
  brick: 0xa9573f, brickDeep: 0x8d4733,
  wood: 0x8a5a36, woodDeep: 0x6b4327,
  leaf: [0x35573a, 0x3f6643, 0x4c754c, 0x5d8657, 0x739a66],
  terracotta: 0xb9663f,
  glass: 0xffd98a, glassCool: 0xa9c9cf,
  iron: 0x2c3038, ironLight: 0x444a55,
  steel: 0xc9ced3, steelDeep: 0x9aa1a8,
  body: 0xf2f3ef, // an agent's white face plate
  // crawlers and bots: another kind, dark, their square lenses lit cold from inside
  crawler: 0x3b444c, crawlerTop: 0x4e5862, crawlerDeep: 0x262c32,
  bot: 0x40484f, botTop: 0x2a3036, lensCool: 0xcdeef4,
  brass: 0xd8ad45, brassDeep: 0xb08525,
  amber: 0xf2a93b,
};

/** Light a model gives off after dark, in its own voxels: [x, y, z], a colour, how far it reaches. */
const light = (at, color, radius, power) => ({ at, color, radius, power });
/** Every lamp and lit window of the models standing in a scene, where they stand. */
export function lightsOf(instances) {
  const out = [];
  for (const it of instances) {
    const own = it.model?.lights;
    if (!own || it.visible === false) continue;
    const [ax, ay, az] = it.at ?? [0, 0, 0];
    for (const l of own) out.push({ ...l, at: [ax + l.at[0], ay + l.at[1], az + l.at[2]] });
  }
  return out;
}

// —— letters for the signs: capitals on a 3-by-5 grid (M, N and W 5 wide, I 1). N's stroke runs
// corner to corner: a short one, high up, read as an M ("FEMMICK").
const FONT = {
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

/** How many voxels wide a word is in the sign letters. */
export function wordWidth(word) {
  return [...word].reduce((w, ch, i) => w + (FONT[ch]?.[0].length ?? 3) + (i ? 1 : 0), 0);
}

/** Paint a word into the face at depth z, its bottom row at y, centred on cx. */
function letters(v, word, cx, y, z, color) {
  let x = Math.round(cx - wordWidth(word) / 2 + 0.5);
  for (const ch of word) {
    const rows = FONT[ch];
    if (rows) v.sprite(rows, { "#": color }, x, y, z);
    x += (rows?.[0].length ?? 3) + 1;
  }
}

// —— the street. Shop fronts stand on z = wall; people walk at walkZ; crawlers and bots use the road.
export const STREET = { x0: -150, x1: 150, wall: 18, walkZ: 25, curbZ: 31, roadZ: 36, botZ: 40, roadEnd: 46 };

export function ground() {
  const g = new Voxels({ jitter: 0.03 });
  const { x0, x1, wall, curbZ, roadEnd } = STREET;
  g.terrain(x0, -4, x1, roadEnd, (x, z) => (z > curbZ ? 0 : 1), (x, y, z) => {
    // the far ends and the road's edge thin out into the paper
    const endFade = Math.max(0, (x0 + 18 - x) / 18, (x - (x1 - 18)) / 18);
    const roadFade = z > roadEnd - 7 ? (z - (roadEnd - 7)) / 7 : 0;
    const backFade = z < 0 ? -z / 4 : 0;
    const f = Math.max(endFade, roadFade, backFade);
    let c;
    if (z > curbZ) {
      const dash = z === curbZ + 8 && ((x + 400) % 12) < 6;
      c = dash ? C.paint : hash3(x, 3, z) > 0.88 ? C.roadLight : C.road;
    } else if (z === curbZ) c = C.curb;
    else if (z < wall) c = C.back;
    else {
      // paving slabs, 6 by 4, with a joint line
      const joint = (x + 600) % 6 === 0 || (z - wall) % 4 === 3;
      c = joint ? C.slabJoint : hash3(Math.floor((x + 600) / 6), 1, Math.floor((z - wall) / 4)) > 0.7 ? mix(C.slab, 0xffffff, 0.12) : C.slab;
    }
    c = soft(c);
    return f > 0 ? fade(c, Math.min(7, Math.round(f * 7 + (hash3(x, 9, z) - 0.5) * 2.2))) : c;
  });
  return g;
}

const stripe = (a, b) => (x) => (Math.floor((x + 1) / 3) % 2 ? b : a);
// tar-and-gravel roofs: a fixed speckle so a flat roof reads as a roof, not a slab
const gravel = (x, y, z) => {
  const h = hash3(x, 7, z);
  return h > 0.82 ? 0xa9a69c : h < 0.18 ? 0x8a877e : 0x9a978d;
};

// Fennick's: two floors, plaster above a slate shopfront, a rust awning, its name between
// the upper windows. Front faces +z; door at x = 21…27.
export function fennick() {
  const v = new Voxels({ jitter: 0.03 });
  const W = 48, D = 16, H1 = 14, H2 = 28;
  const plaster = (x, y, z) => (hash3(x, y, z) > 0.86 ? C.plasterShade : hash3(x + 5, y, z) > 0.9 ? C.plasterLight : C.plaster);
  const brick = (x, y, z) => ((y % 2 === 0 ? x : x + 2) % 4 === 0 || hash3(x, y, z) > 0.82 ? C.brickDeep : C.brick);
  v.shell(0, 1, 0, W - 1, H2, D - 1, (x, y, z) => (y <= H1 ? (z === D - 1 ? C.slate : brick(x, y, z)) : plaster(x, y, z)), { open: "bottom" });
  v.box(-1, H1 + 1, -1, W, H1 + 2, D, (x, y) => (y === H1 + 2 ? C.plasterLight : C.plasterShade));
  v.box(-1, H2 + 1, -1, W, H2 + 1, D, C.plasterShade);
  v.box(0, H2 + 2, 0, W - 1, H2 + 3, D - 1, (x, y, z) => (x === 0 || x === W - 1 || z === 0 || z === D - 1 ? plaster(x, y, z) : y === H2 + 2 ? gravel(x, y, z) : null));

  // shop windows with shoes in them
  for (const [a, b] of [[3, 17], [31, 44]]) {
    v.carve(a, 4, D - 1, b, 11, D - 1);
    v.box(a, 4, D - 2, b, 11, D - 2, (x, y) => lamp((x - a + (11 - y)) % 7 === 2 ? 0xfff0c2 : C.glass));
    for (let x = a; x <= b; x += 7) v.box(x, 4, D - 1, x, 11, D - 1, C.slateDeep);
    v.box(a - 1, 3, D - 1, b + 1, 3, D, C.slateDeep);
    v.box(a - 1, 12, D - 1, b + 1, 12, D - 1, C.slateDeep);
  }
  // a shoe on each stand: a low wedge, toe out
  const shoes = [[5, C.rust], [9, C.ink], [13, C.rust], [33, C.ink], [37, C.rust], [41, C.cream]];
  for (const [x, col] of shoes) {
    v.box(x, 4, D - 1, x + 2, 4, D - 1, nocast(C.ink));
    v.box(x, 5, D - 1, x + 2, 5, D - 1, nocast(col));
    v.set(x, 6, D - 1, nocast(col));
  }

  // the door opening (the door itself is its own model, so it can open)
  v.carve(21, 1, D - 1, 27, 12, D - 1);
  v.box(20, 1, D - 1, 20, 13, D - 1, C.slateDeep).box(28, 1, D - 1, 28, 13, D - 1, C.slateDeep).box(20, 13, D - 1, 28, 13, D - 1, C.slateDeep);

  // upper windows at the very corners, a rust shutter on the outer side of each, so the name
  // between them gets the whole middle of the front
  for (const [x, side] of [[2, -1], [42, 1]]) {
    v.carve(x, 19, D - 1, x + 3, 25, D - 1);
    v.box(x, 19, D - 2, x + 3, 25, D - 2, (px, py) => lamp(py === 22 ? 0xcaa255 : C.glass));
    v.box(x - 1, 18, D - 1, x + 4, 18, D, C.plasterLight);
    const s0 = side < 0 ? x - 2 : x + 4;
    v.box(s0, 19, D, s0 + 1, 25, D, (px, py) => (py % 2 ? C.rustDeep : C.rust));
  }
  // its name, in rust on a cream board with a clear voxel of cream round the letters
  v.box(7, 18, D - 1, 39, 26, D - 1, (x, y) => (y === 18 || y === 26 || x === 7 || x === 39 ? C.rustDeep : C.cream));
  letters(v, "FENNICK", 23, 20, D - 1, C.rust);

  v.carve(W - 1, 19, 5, W - 1, 25, 9);
  v.box(W - 2, 19, 5, W - 2, 25, 9, lamp(C.glass));
  v.box(W, 1, 1, W, H2, 1, C.steelDeep);

  // the awning: rust and cream, stepping down away from the wall
  const s = stripe(C.rust, C.cream);
  for (const [a, b] of [[1, 18], [30, W - 2]]) {
    v.box(a, 13, D, b, 13, D + 1, s);
    v.box(a, 12, D + 2, b, 12, D + 3, s);
    v.box(a, 11, D + 4, b, 11, D + 4, s);
    v.box(a, 10, D + 4, b, 10, D + 4, (x) => (Math.floor((x + 1) / 3) % 2 ? null : C.rustDeep));
  }

  // on the roof: a water tank, a vent, an aerial
  v.tube(9, H2 + 3, 6, 3.2, 6, (x, y, z) => (y === H2 + 5 ? C.woodDeep : hash3(x, 0, z) > 0.5 ? C.wood : 0x9a6a40));
  v.tube(9, H2 + 9, 6, 3.6, 1, C.woodDeep);
  for (const [x, z] of [[7, 4], [11, 4], [7, 8], [11, 8]]) v.box(x, H2 + 3, z, x, H2 + 3, z, C.iron);
  v.box(30, H2 + 3, 5, 35, H2 + 5, 9, (x, y, z) => (y === H2 + 5 ? C.steel : (x + z) % 2 ? C.steelDeep : C.steel));
  v.box(42, H2 + 3, 10, 42, H2 + 9, 10, C.iron);
  v.box(41, H2 + 7, 10, 43, H2 + 7, 10, C.iron);
  // after dark its two shop windows light the pavement before them
  v.lights = [light([12, 6, D + 4], [1, 0.8, 0.5], 16, 1.6), light([39, 6, D + 4], [1, 0.8, 0.5], 16, 1.6)];
  return v;
}

// A one-floor shoe shop down the street, its name on a board over the door. `color`/`deep`
// are its own; the door is in the middle. `look` gives each shop on the home's street a front of
// its own (the default is the plain stone shop the scenes use):
//   tall    a floor higher, its front in glazed tiles under one flat canopy, small windows upstairs
//   low     a low shack in painted planks, its name board standing up over the roof
//   gable   all stone, a stepped gable over the front with a round window in it
export function smallShop({ color, deep, name, W = 34, D = 14, look = "plain" }) {
  const v = new Voxels({ jitter: 0.03 });
  const H = look === "tall" ? 30 : look === "low" ? 16 : 22;
  const stone = (x, y, z) => (hash3(x, y, z) > 0.86 ? C.stoneShade : hash3(x + 4, y, z) > 0.92 ? C.stoneLight : C.stone);
  const courses = (x, y, z) => (y % 3 === 0 && hash3(x, y, z) > 0.5 ? C.stoneShade : stone(x, y, z));
  const tile = (x, y) => ((x + y) % 2 ? color : mix(color, 0xffffff, 0.14));
  const plank = (x, y) => (x % 9 === 4 ? deep : y % 2 ? color : mix(color, C.cream, 0.32));
  // the front: the shop's own colour up to the sign (tiles, planks or plain), then stone or plaster
  const front = (x, y, z) => {
    if (look === "low") return plank(x, y);
    if (look === "gable") return courses(x, y, z);
    if (look === "tall") return y <= 12 ? tile(x, y) : y % 4 === 0 ? C.plasterShade : C.plaster;
    return y <= 12 ? color : courses(x, y, z);
  };
  v.shell(0, 1, 0, W - 1, H, D - 1, (x, y, z) => (z === D - 1 ? front(x, y, z) : courses(x, y, z)), { open: "bottom" });
  // parapet and a cornice
  v.box(-1, H + 1, -1, W, H + 1, D, look === "low" ? deep : C.stoneShade);
  v.box(0, H + 2, 0, W - 1, H + 3, D - 1, (x, y, z) => (x === 0 || x === W - 1 || z === 0 || z === D - 1 ? stone(x, y, z) : y === H + 2 ? gravel(x, y, z) : null));
  const mid = Math.floor(W / 2);
  // on the roof: a skylight and a vent (a tall shop has a water tank's legs and a railing instead)
  if (look === "tall") {
    for (let x = 2; x < W - 2; x += 3) v.box(x, H + 3, 1, x, H + 4, 1, C.iron);
    v.box(1, H + 5, 1, W - 2, H + 5, 1, C.iron);
    v.box(W - 9, H + 3, 5, W - 6, H + 6, 8, (x, y) => (y === H + 6 ? C.steel : (x + y) % 2 ? C.steelDeep : C.steel));
  } else if (look !== "low") {
    v.box(6, H + 3, 4, 11, H + 3, 8, (x, y, z) => (x === 6 || x === 11 || z === 4 || z === 8 ? C.steelDeep : lamp(C.glassCool)));
    v.box(W - 10, H + 3, 5, W - 8, H + 5, 7, (x, y) => (y === H + 5 ? C.steel : C.steelDeep));
  }
  // a stepped gable over the front, stone with a coping on every step, a round window in it
  if (look === "gable") {
    for (let h = 1; h <= 9; h += 1) {
      const half = Math.max(3, Math.floor(W / 2) - 2 - Math.floor((h - 1) / 2) * 4);
      v.box(mid - half, H + 1 + h, D - 2, mid + half, H + 1 + h, D - 1, (x, y, z) => (h % 2 === 0 || h === 9 ? C.stoneShade : stone(x, y, z)));
    }
    v.tube(mid, H + 4, D - 1, 2.6, 1, (x, y) => lamp(y === H + 5 ? 0xcaa255 : C.glass), { axis: "z" });
    v.tube(mid, H + 4, D, 3.2, 1, deep, { axis: "z", inner: 2.4 });
  }
  // the name board over the door: cream, framed in the shop's deep colour, a clear row of cream
  // round the letters so they read as letters. On the low shack it stands up over the roof.
  const sw = wordWidth(name) + 4;
  const s0 = Math.round((W - sw) / 2);
  const b0 = look === "low" ? 15 : 13;
  const b1 = b0 + 8;
  v.box(s0, b0, D - 1, s0 + sw - 1, b1, D - 1, (x, y) => (y === b0 || y === b1 || x === s0 || x === s0 + sw - 1 ? deep : C.cream));
  if (look === "low") {
    // its back, and two posts holding it up from the roof
    v.box(s0, H + 1, D - 2, s0 + sw - 1, b1, D - 2, deep);
    v.box(s0 + 2, H + 1, D - 4, s0 + 2, b1 - 1, D - 3, C.woodDeep).box(s0 + sw - 3, H + 1, D - 4, s0 + sw - 3, b1 - 1, D - 3, C.woodDeep);
  }
  letters(v, name, s0 + (sw - 1) / 2, b0 + 2, D - 1, deep);
  // windows either side of the door; upstairs, a row of small ones on the tall shop
  for (const [a, b] of [[3, mid - 6], [mid + 6, W - 4]]) {
    v.carve(a, 4, D - 1, b, 10, D - 1);
    v.box(a, 4, D - 2, b, 10, D - 2, (x, y) => lamp((x - a + (10 - y)) % 6 === 2 ? 0xfff0c2 : C.glass));
    v.box(a - 1, 3, D - 1, b + 1, 3, D, deep);
    v.box(a - 1, 11, D - 1, b + 1, 11, D - 1, deep);
    for (let x = a + 1; x < b; x += 3) v.box(x, 4, D - 1, x + 1, 5, D - 1, nocast(x % 2 ? C.ink : C.cream));
  }
  if (look === "tall") {
    for (const x of [3, mid - 2, W - 8]) {
      v.carve(x, 24, D - 1, x + 4, 27, D - 1);
      v.box(x, 24, D - 2, x + 4, 27, D - 2, (px, py) => lamp(py === 26 ? 0xcaa255 : C.glassCool));
      v.box(x - 1, 23, D - 1, x + 5, 23, D, C.plasterLight);
    }
  }
  // the door
  v.carve(mid - 2, 1, D - 1, mid + 2, 10, D - 1);
  v.box(mid - 2, 1, D - 2, mid + 2, 10, D - 2, nocast(look === "gable" ? deep : look === "low" ? C.woodDeep : 0x2a2118));
  v.box(mid - 3, 1, D - 1, mid - 3, 11, D - 1, deep).box(mid + 3, 1, D - 1, mid + 3, 11, D - 1, deep).box(mid - 3, 11, D - 1, mid + 3, 11, D - 1, deep);
  if (look === "tall") {
    // one flat canopy the width of the shop, a cream edge along its front
    v.box(1, 12, D, W - 2, 12, D + 2, (x, y, z) => (z === D + 2 ? C.cream : deep));
  } else if (look === "low") {
    // a plain canvas awning over each window, no stripes, a fringe of its deep colour
    for (const [a, b] of [[2, mid - 5], [mid + 5, W - 3]]) {
      v.box(a, 12, D, b, 12, D + 1, color);
      v.box(a, 11, D + 2, b, 11, D + 2, (x) => (x % 2 ? deep : color));
    }
  } else {
    // a short striped awning over each window
    const s = stripe(color, C.cream);
    for (const [a, b] of [[2, mid - 5], [mid + 5, W - 3]]) {
      v.box(a, 12, D, b, 12, D + 1, s);
      v.box(a, 11, D + 2, b, 11, D + 2, s);
    }
  }
  // after dark each window lights the pavement before it
  v.lights = [[3, mid - 6], [mid + 6, W - 4]].map(([a, b]) => light([(a + b) / 2, 6, D + 3], [1, 0.8, 0.5], 13, 1.2));
  return v;
}

// A plain house up the street, behind Eyeball's booth.
export function house() {
  const v = new Voxels({ jitter: 0.035 });
  const W = 34, D = 15, H = 34;
  const wall = (x, y, z) => (hash3(x, y, z) > 0.85 ? 0xcfd4d0 : hash3(x + 3, y, z) > 0.92 ? 0xe4e8e4 : 0xdadfdb);
  v.shell(0, 1, 0, W - 1, H, D - 1, (x, y, z) => (y <= 3 ? C.plasterShade : wall(x, y, z)), { open: "bottom" });
  v.box(-1, H + 1, -1, W, H + 1, D, C.plasterShade);
  v.box(0, H + 2, 0, W - 1, H + 2, D - 1, (x, y, z) => (x === 0 || x === W - 1 || z === 0 || z === D - 1 ? C.plaster : gravel(x, y, z)));
  for (const y of [16, 26])
    for (const x of [4, 15, 26]) {
      v.carve(x, y, D - 1, x + 3, y + 5, D - 1);
      v.box(x, y, D - 2, x + 3, y + 5, D - 2, (px, py) => lamp(py === y + 3 ? 0xcaa255 : C.glassCool));
      v.box(x - 1, y - 1, D - 1, x + 4, y - 1, D, C.plasterLight);
    }
  return v;
}

// Eyeball's booth: a porcelain kiosk on the pavement in the site's own ink, a counter where an
// agent stops, its name on a board above the agent's reach, and a post on the roof that holds
// the eye (a model of its own, so it can look about). Front faces +z.
export const BOOTH = { W: 31, D: 5 };
export function booth() {
  const v = new Voxels({ jitter: 0.02 });
  const { W, D } = BOOTH;
  const panel = (x, y, z) => (hash3(x, y, z) > 0.92 ? C.plasterShade : C.white);
  // the cabinet under the counter: porcelain, ink at the corners and along the foot, three panels
  v.box(0, 1, 0, W - 1, 7, D - 1, (x, y, z) => (y === 1 || x === 0 || x === W - 1 ? C.ink : panel(x, y, z)));
  for (let x = 3; x + 6 < W; x += 9) v.box(x, 3, D - 1, x + 6, 6, D - 1, (px, py) => (px === x || px === x + 6 || py === 3 || py === 6 ? C.plasterShade : C.white));
  // the counter top, one step out over the pavement
  v.box(-1, 8, 0, W, 8, D, C.ink);
  // the open window: a shallow, lit back wall between two ink posts
  v.box(1, 9, 1, W - 2, 15, 2, (x, y, z) => (z === 1 ? null : glow(y === 15 ? 0xfff6dc : C.plasterLight)));
  v.box(0, 9, 0, 0, 15, D - 1, C.ink).box(W - 1, 9, 0, W - 1, 15, D - 1, C.ink);
  // the name board, flush with the front so nothing shades it, white round the letters
  v.box(0, 16, 0, W - 1, 24, D - 1, (x, y, z) => (z !== D - 1 ? C.plasterShade : y === 16 || y === 24 || x === 0 || x === W - 1 ? C.ink : C.white));
  letters(v, "EYEBALL", (W - 1) / 2, 18, D - 1, C.ink);
  // a flat roof with an ink edge
  v.box(-1, 25, -1, W, 25, D, (x, y, z) => (z === D || x === -1 || x === W ? C.ink : C.plasterLight));
  // the post the eye stands on
  v.box(Math.floor(W / 2), 26, 1, Math.floor(W / 2), 28, 1, C.ink);
  // its lit window throws a little warm light over the counter and whoever stands at it
  v.lights = [light([W / 2, 12, D + 4], [1, 0.86, 0.62], 15, 1.3)];
  return v;
}

// The door itself is its own model so it can open.
export function door(open = false) {
  const v = new Voxels({ jitter: 0.02 });
  if (open) {
    v.box(0, 0, -5, 0, 11, 0, (x, y, z) => (y >= 6 && y <= 9 && z <= -1 && z >= -4 ? lamp(C.glass) : C.rustDeep));
    v.box(1, 0, -6, 6, 11, -6, nocast(0x2a2118)); // the dark of the shop inside
    return v;
  }
  v.box(0, 0, 0, 6, 11, 0, (x, y) => {
    if (y >= 6 && y <= 9 && x >= 1 && x <= 5) return lamp(x === 3 ? 0xcaa255 : C.glass);
    if (y === 0 || y === 11 || x === 0 || x === 6) return C.rustDeep;
    return y <= 4 && x >= 1 && x <= 5 && (y === 1 || y === 4 || x === 1 || x === 5) ? C.rustDeep : C.rust;
  });
  v.set(5, 5, 1, C.brass).set(5, 4, 1, C.brassDeep);
  return v;
}

// The eye on the booth: Eyeball. Frames: looking left (-1), ahead (0), right (1, 2),
// down at whoever is at the counter ("down"), and shut.
const EYE_ROWS = {
  open: [
    "....kkkkk....",
    "..kkwwwwwkk..",
    ".kwwwwwwwwwk.",
    "kwwwwwwwwwwwk",
    "kwwwwwwwwwwwk",
    "kwwwwwwwwwwwk",
    ".kwwwwwwwwwk.",
    "..kkwwwwwkk..",
    "....kkkkk....",
  ],
  shut: [
    ".............",
    ".............",
    ".............",
    "k...........k",
    ".kk.......kk.",
    "...kkkkkkk...",
    ".............",
    ".............",
    ".............",
  ],
};

export function eye(look = 0, shut = false) {
  const v = new Voxels({ jitter: 0 });
  // a round board behind it: an ink rim on porcelain
  v.tube(6, 3, 0, 6.9, 1, C.ink, { axis: "z" });
  v.tube(6, 3, 1, 6.1, 1, C.white, { axis: "z" });
  if (shut) {
    v.sprite(EYE_ROWS.shut, { k: C.ink }, 0, -1, 2);
    return v;
  }
  v.sprite(EYE_ROWS.open, { k: C.ink, w: glow(0xfffcf4) }, 0, -1, 2);
  const down = look === "down";
  const cx = 6 + (down ? 0 : Number(look) * 2), cy = down ? 2 : 3;
  for (let dx = -2; dx <= 2; dx += 1)
    for (let dy = -2; dy <= 2; dy += 1) {
      if (Math.abs(dx) + Math.abs(dy) > 3) continue;
      if (cy + dy < 0) continue;
      const pupil = Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && Math.abs(dx) + Math.abs(dy) < 2;
      v.set(cx + dx, cy + dy, 2, pupil ? C.ink : glow(C.iris));
    }
  v.set(cx - 1, cy + 1, 2, glow(0xffffff));
  return v;
}

// —— street furniture
export function lampPost() {
  const v = new Voxels({ jitter: 0.03 });
  v.box(-1, 0, -1, 1, 0, 1, C.ironLight).box(0, 1, 0, 0, 21, 0, C.iron);
  v.box(0, 21, 0, 0, 21, 2, C.iron);
  v.box(-1, 19, 1, 1, 19, 3, C.iron);
  v.box(-1, 17, 1, 1, 18, 3, (x, y, z) => (Math.abs(x) === 1 && (z === 1 || z === 3) ? null : lamp(0xffd27a)));
  v.lights = [light([...LAMP_HEAD], [1, 0.74, 0.4], 32, 2.6)];
  return v;
}
export const LAMP_HEAD = [0.5, 17, 2.5];

export function tree(seed = 1) {
  const v = new Voxels({ jitter: 0.05 });
  v.box(-2, 0, -2, 3, 2, 3, (x, y, z) => (y === 2 && x >= -1 && x <= 2 && z >= -1 && z <= 2 ? 0x4a3524 : hash3(x, y, z) > 0.8 ? 0xa0583a : C.terracotta));
  v.limb(0.5, 2, 0.5, 0.5, 12, 0.5, 1.1, 0.8, (x, y, z) => (hash3(x, y, z) > 0.7 ? C.woodDeep : C.wood));
  const leaf = (x, y, z) => soft(ramp(C.leaf, hash3(x + seed, y, z) * 0.45 + (y - 9) / 16));
  v.blob(0.5, 17, 0.5, 6.4, 5.6, 6.4, leaf, { fill: 0.93, seed });
  v.blob(3.5, 14.5, -1, 3.6, 3, 3.6, leaf, { fill: 0.9, seed: seed + 4 });
  return v;
}

export function bench() {
  const v = new Voxels({ jitter: 0.04 });
  for (const x of [0, 9]) v.box(x, 0, 0, x, 2, 0, C.iron).box(x, 0, 3, x, 5, 3, C.iron);
  v.box(0, 3, 0, 9, 3, 2, (x, y, z) => (z === 1 ? C.woodDeep : C.wood));
  v.box(0, 5, 3, 9, 6, 3, (x, y) => (y === 5 ? C.wood : C.woodDeep));
  return v;
}

// —— lenses, from the site's marks (src/eyes/glyph.ts): round for an agent, square for a bot;
// the centre solid only when somebody signed for it.
const LENS = {
  round: [".kkk.", "kwwwk", "kwcwk", "kwwwk", ".kkk."],
  square: ["kkkkk", "kwwwk", "kwcwk", "kwwwk", "kkkkk"],
};

// —— a shopping agent a person sent: a robot in its own colour, a white face plate round its
// round lens, holding its person's note (white paper, an ink seal: the person signed it). `card`
// adds Fennick's offer, held up high where it shows, drawn like the card over the booth: white, an
// ink edge along the top, one line of print.
// No two people send the same agent, so they are not drawn alike. `make` is what the agent cares
// about most in the lab's run (shared/lab, its priority), and it shows in its build and its colour
// (looks.js, which the page's marks draw from too):
//   fit      lake blue, the plain one, an aerial with a light
//   price    brass, short and squat, a flat brim where the aerial would be
//   reviews  heather, tall, a long aerial
// `tint` is its shade of that colour. `tone: "ink"` is the same agent once it has chosen the
// brand: it carries the brand's bag at its side, rust with a cream band (the marks under the street
// draw it the same way, parts/AgentMark). `shell` dresses it in other colours: [body, top, deep];
// `head` gives it a head of another colour, [sides, top] (a store's own assistant, in uniform).
export const TINT_COUNT = SHADES;
export { makeOf };

export function agent({ card = false, tone = "grey", make = 0, tint = 0, shell = null, head = null } = {}, step = "stand") {
  const v = new Voxels({ jitter: 0.025 });
  const swing = step === "left" ? 1 : step === "right" ? -1 : 0;
  const bag = tone === "ink";
  const [body, top, deep] = shell ?? shellOf(make, tint);
  // where each part sits, by build: the legs' top, then the body (five high) and the head (five)
  const leg = make === 1 ? 1 : make === 2 ? 3 : 2;
  const b0 = leg + 1;
  const b1 = b0 + 4;
  const h0 = b1 + 1;
  const h1 = h0 + 4;
  // legs
  for (const [x, s] of [[0, swing], [2, -swing]]) v.box(x, 0, 0 + s, x, leg, 1 + s, (px, y) => (y === 0 ? C.iron : deep));
  // body, so the white note and card stand out against it; the squat build is a voxel wider
  const wide = make === 1 ? 1 : 0;
  v.box(-1 - wide, b0, 0, 3 + wide, b1, 2, (x, y) => (y === b0 ? deep : y === b1 ? top : body));
  // arms reach forward to hold the note in both hands
  const la = -2 - wide;
  const ra = 4 + wide;
  v.box(la, b0 + 2, 1, la, b0 + 4, 1, deep).box(la, b0 + 2, 2, la, b0 + 2, 3, deep);
  if (!card) v.box(ra, b0 + 2, 1, ra, b0 + 4, 1, deep).box(ra, b0 + 2, 2, ra, b0 + 2, 3, deep);
  // the note from its person: a small white paper held up in front, the person's ink seal on it
  v.box(0, b0 + 1, 4, 2, b0 + 3, 4, (x, y) => (x === 1 && y === b0 + 2 ? C.ink : y === b0 + 3 ? 0xe4e7e2 : C.white));
  // head: five wide, its shell all round and a shade lighter on top; on its face the round lens,
  // an ink ring round a white eye
  const rows = LENS.round;
  const [headSide, headTop] = head ?? [body, top];
  v.box(-1, h0, -1, 3, h1, 2, (x, y, z) => {
    if (z !== 2) return y === h1 ? headTop : headSide;
    const ch = rows[h1 - y][x + 1];
    return ch === "k" || ch === "c" ? C.ink : ch === "w" ? C.body : headSide;
  });
  if (make === 1) {
    // a flat brim, out over the lens
    v.box(-2, h1 + 1, -1, 4, h1 + 1, 3, deep);
  } else {
    // an aerial with a small light; a long one on the tall build
    const tip = make === 2 ? h1 + 3 : h1 + 2;
    v.box(1, h1 + 1, 0, 1, tip - 1, 0, deep).set(1, tip, 0, glow(AERIAL));
  }
  if (bag) {
    // the brand's bag, hanging at its side from its hand: rust, a cream band along the top, a
    // handle over it
    const x0 = ra + 1;
    v.box(x0, b0 - 1, 0, x0 + 2, b0 + 1, 1, (x, y) => (y === b0 + 1 ? BAG.band : BAG.body));
    v.set(x0, b0 + 2, 1, BAG.deep).set(x0 + 2, b0 + 2, 1, BAG.deep).set(x0 + 1, b0 + 3, 1, BAG.deep);
  }
  if (card) {
    // right arm up, holding Fennick's offer clear of the head, at the same height on every
    // build (under the booth's name board when it stands at the counter)
    v.box(ra, b0 + 3, 1, ra, 9, 1, deep);
    v.box(ra + 1, 10, 1, ra + 7, 16, 1, offerFace(ra + 1, 10));
  }
  return v;
}

// The offer's face, as the page draws it over the booth: white, an ink edge along the top, one
// line of print. (x0, y0) is its bottom left corner; it is 7 wide and 7 tall.
const offerFace = (x0, y0) => (x, y) => (y === y0 + 6 ? C.ink : y === y0 + 3 && x >= x0 + 1 && x <= x0 + 4 ? C.ink : C.white);

// The offer card on its own, for the moment it passes from the booth to an agent. `flat`: dropped,
// lying on the pavement, its ink edge away from you (an agent that walked away from the brand).
export function card(flat = false) {
  const v = new Voxels({ jitter: 0 });
  if (flat) v.box(0, 0, 0, 6, 0, 4, (x, y, z) => (z === 0 ? C.ink : z === 2 && x >= 1 && x <= 4 ? C.ink : C.white));
  else v.box(0, 0, 0, 6, 6, 0, offerFace(0, 0));
  return v;
}

// —— a crawler whose operator signed: a dark cart on wheels, a square lens lit cold from inside
// (its centre solid: somebody signed for it), a brass plate. Nothing in its hands.
export function crawler(roll = 0) {
  const v = new Voxels({ jitter: 0.025 });
  for (const [x, z] of [[0, 0], [4, 0], [0, 5], [4, 5]]) v.box(x, 0, z, x, 1, z + 1, roll && (x + z) % 2 ? C.ironLight : C.iron);
  v.box(0, 2, 0, 4, 7, 6, (x, y) => (y === 7 ? C.crawlerTop : y === 2 ? C.crawlerDeep : C.crawler));
  // the lens on its front
  const rows = LENS.square;
  for (let r = 0; r < 5; r += 1)
    for (let c = 0; c < 5; c += 1) {
      const ch = rows[r][c];
      v.set(c, 7 - r, 7, ch === "k" || ch === "c" ? C.ink : glow(C.lensCool));
    }
  // the operator's plate on its side, and a mast with a flag
  v.box(5, 3, 2, 5, 5, 4, (x, y, z) => (y === 4 && z !== 3 ? C.brassDeep : C.brass));
  v.box(2, 8, 1, 2, 11, 1, C.iron);
  v.box(2, 10, 2, 2, 11, 4, C.crawlerDeep);
  return v;
}

// —— bots nobody signs for: small and dark, each with a hollow square eye lit cold, in a cluster.
export function bots(hop = 0) {
  const v = new Voxels({ jitter: 0.02 });
  const one = (x, z, up) => {
    v.box(x, 0 + up, z, x + 1, 2 + up, z + 1, (px, py, pz) => (py === 1 + up && pz === z + 1 ? C.ink : py === 2 + up ? C.crawlerTop : C.bot));
    v.set(x + (hop % 2), 1 + up, z + 1, glow(C.lensCool));
    v.set(x, 3 + up, z, C.botTop);
  };
  one(0, 0, hop === 1 ? 1 : 0);
  one(3, 2, hop === 2 ? 1 : 0);
  one(1, 4, hop === 1 ? 1 : 0);
  one(5, 5, hop === 2 ? 1 : 0);
  one(4, -1, 0);
  return v;
}

// Every pose an agent needs: walking with the note, then walking with the card as well.
// `tone: "ink"` draws them all as an agent that has chosen the brand, its bag at its side; `make`,
// `tint`, `shell` and `head` as agent().
export function agentFrames({ tone = "grey", make = 0, tint = 0, shell = null, head = null } = {}) {
  const o = { tone, make, tint, shell, head };
  return {
    stand: agent(o, "stand"), left: agent(o, "left"), right: agent(o, "right"),
    cstand: agent({ ...o, card: true }, "stand"), cleft: agent({ ...o, card: true }, "left"), cright: agent({ ...o, card: true }, "right"),
  };
}

// —— where things are
// Seen from turn 1: shop fronts face the lower right; the street runs from the lower left
// (the far shops) to the upper right (where the agents come from, past the booth).
export const VIEW = { turn: 1, sun: [0.4, 0.78, 0.48] };

/** The shops, from the booth down the street. `door` is the x an agent walks to; `x0` where the shop starts. */
export const SHOPS = {
  fennick: { name: "Fennick", x0: 0, W: 48, door: 24 },
  tarnside: { name: "Tarnside", x0: -42, W: 37, door: -42 + 18 },
  lowtide: { name: "Lowtide", x0: -80, W: 33, door: -80 + 16 },
  corriemoor: { name: "Corriemoor", x0: -127, W: 43, door: -127 + 21 },
};

/** Eyeball's booth stands on the pavement in front of the house, before the shops. */
export const BOOTH_AT = [58, 2, STREET.wall];
/** The plain house behind the booth: where it stands and how big it is (house() draws it). */
export const HOUSE = { at: [56, 1, 2], W: 34, D: 15, H: 34 };
/** Where an agent stands at the booth's counter: on its way down the pavement, turned to the booth. */
export const COUNTER = [BOOTH_AT[0] + (BOOTH.W - 3) / 2, 2, STREET.walkZ];

export function street() {
  const { wall } = STREET;
  const lamps = [[-3, 2, wall], [53, 2, wall], [-45, 2, wall], [-84, 2, wall]];
  const shopAt = (id) => [SHOPS[id].x0, 1, 4];
  const instances = [
    { model: ground(), at: [0, 0, 0], id: null },
    { model: fennick(), at: [SHOPS.fennick.x0, 1, 2], id: "fennick" },
    { model: smallShop({ color: C.lake, deep: C.lakeDeep, name: "TARNSIDE", W: SHOPS.tarnside.W, look: "tall" }), at: shopAt("tarnside"), id: "tarnside" },
    { model: smallShop({ color: C.sand, deep: C.sandDeep, name: "LOWTIDE", W: SHOPS.lowtide.W, look: "low" }), at: shopAt("lowtide"), id: "lowtide" },
    { model: smallShop({ color: C.moss, deep: C.mossDeep, name: "CORRIEMOOR", W: SHOPS.corriemoor.W, look: "gable" }), at: shopAt("corriemoor"), id: "corriemoor" },
    { model: house(), at: [...HOUSE.at], id: null },
    { model: booth(), at: [...BOOTH_AT], id: "booth" },
    ...lamps.map((at) => ({ model: lampPost(), at, id: null })),
  ];
  return {
    turn: VIEW.turn,
    sun: VIEW.sun,
    instances,
    // every lamp post, lit shop window and the booth's window, for after dark
    lamps: lightsOf(instances),
    doorAt: [SHOPS.fennick.x0 + 21, 2, 17],
    eyeAt: [BOOTH_AT[0] + Math.floor(BOOTH.W / 2) - 6, 2 + 33, BOOTH_AT[2] + 1],
  };
}

/** Where the n-th agent in line stands (0 is at the booth's counter). The line starts just behind
 * the one at the counter, clear of the offer it holds up, and runs on up the pavement past the
 * booth's end, one agent every 8 voxels. */
export const spotInLine = (n) => (n === 0 ? [...COUNTER] : [COUNTER[0] + 4 + n * 8, 2, STREET.walkZ]);

// For `craft render`: the street with everyone placed, the way the first screen opens.
export default function preview() {
  const s = street();
  const out = { ...s, instances: [...s.instances] };
  out.light = { sun: s.sun, sunColor: [1.0, 0.94, 0.82], sunPower: 0.74, skyColor: [0.8, 0.88, 1.0], skyPower: 0.5, glow: 1, night: 0 };
  out.background = C.paper;
  out.instances.push({ model: door(false), at: s.doorAt, id: "door" });
  out.instances.push({ model: eye("down"), at: s.eyeAt, id: "eye" });
  const a = agentFrames();
  out.instances.push({ model: a.cstand, at: spotInLine(0), id: "at-booth", turn: 2, pivot: [1.5, 0, 1] });
  for (let i = 1; i <= 5; i += 1) out.instances.push({ model: a.stand, at: spotInLine(i), id: `q${i}`, turn: 3, pivot: [1.5, 0, 1] });
  out.instances.push({ model: a.cleft, at: [10, 2, STREET.walkZ], id: "walking-on", turn: 3, pivot: [1.5, 0, 1] });
  out.instances.push({ model: crawler(0), at: [40, 2, STREET.roadZ], id: "crawler", turn: 3, pivot: [2.5, 0, 3.5] });
  out.instances.push({ model: bots(0), at: [86, 2, STREET.botZ], id: "bots", turn: 3, pivot: [3, 0, 3] });
  return out;
}
