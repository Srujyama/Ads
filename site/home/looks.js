// What a shopping agent looks like, in one place, so the street's figures (world.js agent), every
// scene's (parts/scenes.ts and the pages' own shots) and the marks under the street
// (parts/AgentMark) are the same agents.
//
// An agent is built and coloured for what it cares about most in the lab's run (shared/lab: every
// agent's priority, which each decision carries):
//   fit      lake blue, the plain build, an aerial with a light
//   price    brass, short and squat, a flat brim where the aerial would be
//   reviews  heather, tall, a long aerial
// Its whole shell is that colour, head and all, with a white face plate round its round lens. Each
// colour comes in a few shades, so no two agents side by side are quite alike. An agent that has
// chosen the brand carries the brand's bag, in Fennick's rust and cream (world.js C.rust, C.cream).
// Crawlers and bots are another kind altogether: dark, a square lens, nothing in their hands
// (world.js crawler, bots).

/** Builds, by what an agent cares about most. */
export const MAKES = { fit: 0, price: 1, reviews: 2 };
/** The build that goes with what an agent cares about most ("fit", "price", "reviews"). */
export const makeOf = (priority) => MAKES[priority] ?? 0;

/** Each build's shell: its body, its lit top (the cap of its head), its deep parts (legs, arms). */
export const SHELLS = [
  [0x6f91b5, 0x93afcd, 0x4b6988], // fit: lake blue
  [0xd2a548, 0xe4c170, 0xa07829], // price: brass
  [0x9a86b8, 0xb7a6d1, 0x6e5d92], // reviews: heather
];

/** How many shades each shell comes in. */
export const SHADES = 4;
const SHADE = [0, 0.12, -0.1, 0.2];

function mixRGB(a, b, t) {
  const ar = (a >> 16) & 255,
    ag = (a >> 8) & 255,
    ab = a & 255;
  const br = (b >> 16) & 255,
    bg = (b >> 8) & 255,
    bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

const wrap = (n, m) => ((Math.round(n) % m) + m) % m;

/** An agent's shell, [body, top, deep], for its build and its shade. */
export function shellOf(make = 0, tint = 0) {
  const s = SHELLS[wrap(make, SHELLS.length)];
  const k = SHADE[wrap(tint, SHADES)];
  return s.map((c) => (k >= 0 ? mixRGB(c, 0xffffff, k) : mixRGB(c, 0x000000, -k)));
}

/** The shade the home's street gives agent n (1…40), so its mark under the street is the same agent. */
export const shadeOf = (n) => wrap(n * 3, SHADES);

/** The brand's bag, carried by an agent that chose it: Fennick's rust, a cream band, a deep handle. */
export const BAG = { body: 0xc0603a, band: 0xf1ece0, deep: 0x9c4a2b };

/** The warm light at the tip of an aerial. */
export const AERIAL = 0xfff3c4;

/** A colour as CSS. */
export const css = (c) => `#${(c & 0xffffff).toString(16).padStart(6, "0")}`;
