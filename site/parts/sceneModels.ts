// What the small scenes need that the home's street doesn't draw: a short stretch of the street
// that thins out into the paper at both ends, a till and a coin for Eyeball's booth, and a
// shopping agent in a store's own colours. Same kit and palette as the street (home/world.js),
// which this file only reads, so the home stays exactly as it is.
import { Voxels, fade, glow, hash3, mix, nocast, soft } from "../home/craft/voxel.js";
import { C, STREET, agentFrames, smallShop } from "../home/world.js";

/**
 * A stretch of the street from x0 to x1: pavement before the shop fronts, the curb, the road.
 * Both ends and the far edge of the road thin out into the paper over `ends` voxels, the way
 * the home's street does at its two ends.
 */
export function strip(x0: number, x1: number, ends = 12): Voxels {
  const g = new Voxels({ jitter: 0.03 });
  const { wall, curbZ, roadEnd } = STREET;
  g.terrain(
    x0,
    -4,
    x1,
    roadEnd,
    (x, z) => (z > curbZ ? 0 : 1),
    (x, y, z) => {
      const endFade = Math.max(0, (x0 + ends - x) / ends, (x - (x1 - ends)) / ends);
      const roadFade = z > roadEnd - 7 ? (z - (roadEnd - 7)) / 7 : 0;
      const backFade = z < 0 ? -z / 4 : 0;
      const f = Math.max(endFade, roadFade, backFade);
      let c: number;
      if (z > curbZ) {
        const dash = z === curbZ + 8 && (x + 400) % 12 < 6;
        c = dash ? C.paint : hash3(x, 3, z) > 0.88 ? C.roadLight : C.road;
      } else if (z === curbZ) c = C.curb;
      else if (z < wall) c = C.back;
      else {
        // paving slabs, 6 by 4, with a joint line
        const joint = (x + 600) % 6 === 0 || (z - wall) % 4 === 3;
        c = joint
          ? C.slabJoint
          : hash3(Math.floor((x + 600) / 6), 1, Math.floor((z - wall) / 4)) > 0.7
            ? mix(C.slab, 0xffffff, 0.12)
            : C.slab;
      }
      c = soft(c);
      return f > 0 ? fade(c, Math.min(7, Math.round(f * 7 + (hash3(x, 9, z) - 0.5) * 2.2))) : c;
    },
  );
  return g;
}

/**
 * A till for the end of the booth's counter: a slate cabinet with a lit window for the sum, a
 * coin slot on top and a drawer that slides out when a delivery is charged. Front faces +z.
 * 7 wide, 6 tall, 3 deep (the drawer comes out 2 more).
 */
export function till(open = false): Voxels {
  const v = new Voxels({ jitter: 0.02 });
  const W = 7;
  // the drawer: shut, its brass pull flush with the front; open, slid out with coins in it
  if (open) {
    v.box(1, 0, 3, W - 2, 0, 4, C.steelDeep);
    v.box(1, 1, 3, W - 2, 1, 4, (x, y, z) => (z === 4 || x === 1 || x === W - 2 ? C.steel : (x + z) % 2 ? C.brass : C.brassDeep));
    v.box(1, 0, 0, W - 2, 1, 2, C.slateDeep);
  } else {
    v.box(0, 0, 0, W - 1, 1, 2, (x, y, z) => (z === 2 && y === 1 && x === 3 ? C.brass : C.slateDeep));
  }
  if (open) v.box(0, 0, 0, 0, 1, 2, C.slateDeep).box(W - 1, 0, 0, W - 1, 1, 2, C.slateDeep);
  // the cabinet, and the keys on its sloped front
  v.box(0, 2, 0, W - 1, 3, 2, (x, y, z) => (z === 2 && y === 3 && x > 0 && x < W - 1 && x % 2 ? C.steel : C.slate));
  v.box(0, 4, 0, W - 1, 4, 1, C.slate);
  // the window for the sum: lit amber, in a slate frame, standing up at the back
  v.box(1, 5, 0, W - 2, 6, 0, (x, y) => (y === 6 || x === 1 || x === W - 2 ? C.slateDeep : glow(C.amber)));
  // the coin slot, a dark line on top
  v.set(3, 4, 1, nocast(C.slateDeep));
  return v;
}

/**
 * The big till for a close look (Pricing): an old brass cash register, keys in two rows on its
 * sloped front, a lit window for the sum standing up at the back, a coin slot on top and a drawer
 * that slides out when a delivery is charged. Front faces +z. 9 wide, 9 tall, 4 deep.
 */
export function bigTill(open = false): Voxels {
  const v = new Voxels({ jitter: 0.02 });
  const W = 9;
  // the drawer: shut, a slate band with a brass pull; open, slid out two with coins in it
  if (open) {
    v.box(1, 0, 4, W - 2, 0, 5, C.slateDeep);
    v.box(1, 1, 4, W - 2, 1, 5, (x, y, z) => (z === 5 || x === 1 || x === W - 2 ? C.slate : (x + z) % 2 ? C.brass : C.brassDeep));
    v.box(0, 0, 0, W - 1, 1, 3, (x, y, z) => (x === 0 || x === W - 1 || z < 3 ? C.slateDeep : null));
  } else {
    v.box(0, 0, 0, W - 1, 1, 3, (x, y, z) => (z === 3 && y === 1 && x === 4 ? C.brass : C.slateDeep));
  }
  // the brass body, its keys in two rows on the front
  v.box(0, 2, 0, W - 1, 4, 3, (x, y, z) => (z === 3 && (y === 3 || y === 4) && x > 0 && x < W - 1 && x % 2 ? (y === 4 ? C.white : C.ink) : y === 2 ? C.brassDeep : C.brass));
  v.box(0, 5, 0, W - 1, 5, 2, C.brassDeep);
  // the window for the sum, lit, in a brass frame, standing up at the back
  v.box(1, 6, 0, W - 2, 8, 0, (x, y) => (y === 8 || x === 1 || x === W - 2 ? C.brassDeep : glow(C.amber)));
  // the coin slot, a dark line on top
  v.box(3, 5, 1, 5, 5, 1, nocast(C.ink));
  return v;
}

/** The till on its own slate stand, beside the booth, so a coin can be seen dropping into it. */
export const TILL_TOP = 8;
/** The stand: 7 wide by default (the small till), 9 for the big one. */
export function stand(W = 7): Voxels {
  const v = new Voxels({ jitter: 0.02 });
  v.box(0, 0, 0, W - 1, 0, 3, C.slateDeep);
  v.box(1, 1, 1, W - 2, TILL_TOP - 2, 2, (x, y) => (y % 3 === 0 ? C.slateDeep : C.slate));
  v.box(0, TILL_TOP - 1, 0, W - 1, TILL_TOP - 1, 3, C.slateDeep);
  return v;
}

/** A coin: a brass disc facing the street, with a darker rim. */
export function coin(): Voxels {
  const v = new Voxels({ jitter: 0 });
  v.tube(0, 0, 0, 1.6, 1, (x, y) => (x * x + y * y > 1.4 ? C.brassDeep : C.brass), { axis: "z" });
  return v;
}

/**
 * A receipt: a small white slip with an ink seal in its corner and two lines of print, the way the
 * site draws a signed receipt. It faces +z. 6 wide, 7 tall.
 */
export function receipt(): Voxels {
  const v = new Voxels({ jitter: 0 });
  v.box(0, 0, 0, 5, 6, 0, (x, y) => {
    // the seal: a 3 by 3 ink square, hollow in the middle
    if (x >= 3 && y <= 2) return x === 4 && y === 1 ? C.white : C.ink;
    if ((y === 5 && x >= 1 && x <= 4) || (y === 4 && x >= 1 && x <= 3)) return C.ink;
    return C.white;
  });
  return v;
}

/**
 * The brand's offer as it reaches the booth: a sheet lying flat on the counter, an ink rule along
 * its far edge, a line of print, and the line that gives an order nearest you. `stamped` lays the
 * refusal over that line: a block of the flag's orange. 10 wide (x), 4 deep (z), 1 thick.
 */
export function sheet(stamped = false): Voxels {
  const v = new Voxels({ jitter: 0 });
  v.box(0, 0, 0, 9, 0, 3, (x, y, z) => {
    if (z === 0) return C.ink;
    if (stamped && z >= 2 && x >= 2 && x <= 8) return 0xe5532d;
    if ((z === 1 && x >= 1 && x <= 6) || (z === 3 && x >= 1 && x <= 8 && x % 3 !== 0)) return C.ink;
    return C.white;
  });
  return v;
}

/** A rubber stamp: an ink handle on a slate block, its orange face down. 4 by 4, 6 tall. */
export function rubberStamp(): Voxels {
  const v = new Voxels({ jitter: 0.02 });
  v.box(0, 0, 0, 3, 0, 3, 0xe5532d);
  v.box(0, 1, 0, 3, 2, 3, C.slateDeep);
  v.box(1, 3, 1, 2, 4, 2, C.ink);
  v.box(0, 5, 0, 3, 5, 3, C.ink);
  return v;
}

/** A made-up store's colours: its front, the deep trim, and its own assistant's uniform: a shell
 * in the store's plum, and a white head (outside agents are their own colour all over). */
export const STORE = {
  name: "FELLMORE",
  front: 0x7e4f6c,
  deep: 0x55334a,
  shell: [0x7e4f6c, 0x9a6b88, 0x55334a] as [number, number, number],
  head: [0xf2f3ef, 0xc9ced3] as [number, number],
};

/** How wide the made-up store is, and where its door and windows are (x, from its left end). */
export const FELLMORE = { W: 60, D: 14, door: 30, ownWindow: [3, 24] as const, otherWindow: [36, 56] as const };

/**
 * The made-up store on the Retailers page: Fellmore, a wide front in glazed tiles of its own
 * colour, its name over the door. In its left window, the advertiser's shoes on their stands
 * (rust and cream, Fennick's colours, under a rust awning); in the right one, the other brands'
 * (lake, sand and moss). An agent picks a pair by the window it goes to. Front faces +z.
 */
export function fellmore(): Voxels {
  const { W, D, ownWindow, otherWindow } = FELLMORE;
  const v = smallShop({ color: STORE.front, deep: STORE.deep, name: STORE.name, W, D });
  const shoes = (a: number, b: number, colours: number[]) => {
    v.carve(a, 4, D - 1, b, 7, D - 1);
    let k = 0;
    for (let x = a + 1; x + 2 <= b; x += 5) {
      const c = colours[k++ % colours.length];
      v.box(x, 4, D - 1, x + 2, 4, D - 1, nocast(C.ink));
      v.box(x, 5, D - 1, x + 2, 5, D - 1, nocast(c));
      v.set(x, 6, D - 1, nocast(c));
    }
  };
  shoes(ownWindow[0], ownWindow[1], [C.rust, C.cream, C.rust]);
  shoes(otherWindow[0], otherWindow[1], [C.lake, C.sand, C.moss]);
  // the advertiser's corner: its window's awning in rust and cream, Fennick's colours
  const mid = Math.floor(W / 2);
  const rust = (x: number) => (Math.floor((x + 1) / 3) % 2 ? C.cream : C.rust);
  v.box(2, 12, D, mid - 5, 12, D + 1, rust);
  v.box(2, 11, D + 2, mid - 5, 11, D + 2, rust);
  return v;
}

/** A slim ink post that holds Eyeball's eye at a store's door. 11 tall. */
export function eyePost(): Voxels {
  const v = new Voxels({ jitter: 0.02 });
  v.box(-1, 0, -1, 1, 0, 1, C.ink);
  v.box(0, 1, 0, 0, 11, 0, C.ink);
  return v;
}

/** Every pose of the street's agent, in another shell (body, top, deep) and with a white head: a
 * store's own assistant, in the store's uniform. */
export function assistantFrames(shell: [number, number, number] = STORE.shell): Record<string, Voxels> {
  return agentFrames({ shell, head: STORE.head });
}
