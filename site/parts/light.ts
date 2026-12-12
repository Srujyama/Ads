// The light the home's street and every scene on the site are drawn in:
//   day    the paper's own light: the site as it has always been drawn
//   dusk   a warm low sun throwing long shadows, the windows lit and the lamps on, under a sky
//          that deepens from a warm glow over the road to indigo over the roofs
//   night  a deep sky with stars and a moon, lit windows, the lamps on, the eye glowing
// One setting for the whole site, SITE_LIGHT. The address can ask for another (?light=dusk) so the
// three can be compared side by side. The server always draws the site's own, and the browser reads
// the address only once the page is up, so the page the server sends is the page the browser first
// draws (hydration). Words over a picture stay readable in every light: bubbles and tags stay on
// paper, and the home's words over its sky turn light when the sky is dark (home.css, [data-light]).
import type { StageOptions } from "../home/craft/stage.js";
import type { Light } from "../home/craft/render.js";

export type LightName = "day" | "dusk" | "night";
export const LIGHT_NAMES: LightName[] = ["day", "dusk", "night"];

/** The light the whole site is drawn in, unless the address asks for another. */
export const SITE_LIGHT: LightName = "day";

/** The page's paper (tokens.css --paper, world.js C.paper). */
const PAPER = 0xeef0ed;

export interface Sky {
  name: LightName;
  /** The sky over the roofs, and the floor of it under the road. By day both are the paper. */
  top: number;
  floor: number;
  /** The street's light for a camera whose sun stands toward `sun` (null: the kit's own daylight). */
  light(sun: number[]): Light | null;
  /** 0 … 1: stars and the moon. */
  night: number;
  /** 0 … 1: how far the moonlight's cool grade takes the colour out of what it falls on. */
  grade: number;
  /** How far lit windows and lamps throw their light into the dark around them, 0 … 1. */
  spill: number;
}

const SKIES: Record<LightName, Sky> = {
  day: { name: "day", top: PAPER, floor: PAPER, light: () => null, night: 0, grade: 0, spill: 0 },
  dusk: {
    name: "dusk",
    top: 0x2c2e5c,
    floor: 0xecbf9f,
    light: (sun) => {
      // low over the far end of the street, on the day sun's side: the fronts still catch it, warm,
      // and whatever stands on the pavement throws a long shadow down it
      const s = [Math.sign(sun[0] || 1) * 0.84, 0.3, 0.45];
      return { sun: s, sunColor: [1.0, 0.55, 0.28], sunPower: 1.18, skyColor: [0.4, 0.42, 0.86], skyPower: 0.3, glow: 1.7, night: 0.6 };
    },
    night: 0,
    grade: 0,
    spill: 0.55,
  },
  night: {
    name: "night",
    // the praised street's night (claude-tools/craft/examples/eyeball)
    top: 0x0c1030,
    floor: 0x1d2552,
    light: (sun) => ({ sun, sunColor: [0.55, 0.68, 1.0], sunPower: 0.24, skyColor: [0.42, 0.5, 0.82], skyPower: 0.24, glow: 2.4, night: 1 }),
    night: 1,
    // a little short of the kit's full grade, so each agent keeps its colour under the moon
    grade: 0.75,
    spill: 1,
  },
};

const isLight = (s: string | null): s is LightName => !!s && (LIGHT_NAMES as string[]).includes(s);

/** The light to draw in: the address's ?light= when it names one, else the site's. In the browser
 * only; on the server (and before the page is up) it is always the site's. */
export function lightNow(): LightName {
  if (typeof window === "undefined") return SITE_LIGHT;
  try {
    const asked = new URLSearchParams(window.location.search).get("light");
    if (isLight(asked)) return asked;
  } catch {
    // an address that can't be read draws in the site's light
  }
  return SITE_LIGHT;
}

export const skyOf = (name: LightName = lightNow()): Sky => SKIES[name];

const hex = (c: number) => `#${(c & 0xffffff).toString(16).padStart(6, "0")}`;

/**
 * Tell the page which light its pictures are drawn in: `data-light` on the root element, and the
 * sky's two colours as --sky-top and --sky-floor, so the words over a sky can be drawn to suit it.
 * Browser only; call it from an effect.
 */
export function applyLight(name: LightName = lightNow()): Sky {
  const sky = SKIES[name];
  const root = document.documentElement;
  if (root.dataset.light !== name) root.dataset.light = name;
  root.style.setProperty("--sky-top", hex(sky.top));
  root.style.setProperty("--sky-floor", hex(sky.floor));
  return sky;
}

/**
 * What a stage needs to draw its picture in a light. `sun` is the way toward the sun for its camera.
 * `from`/`to`: where the sky turns from its top colour to its floor, in fractions of the picture's
 * height. `moon`: where the moon stands at night ("auto": the quietest patch of sky).
 */
export function stageSky(
  sky: Sky,
  sun: number[],
  o: { from?: number; to?: number; moon?: number[] | "auto" | null } = {},
): Pick<StageOptions, "background" | "light" | "night" | "post"> {
  if (sky.name === "day") return { background: PAPER };
  return {
    background: { top: sky.top, bottom: sky.floor, from: o.from ?? 0, to: o.to ?? 1 },
    light: sky.light(sun) ?? undefined,
    night: sky.night,
    post: {
      grade: sky.grade,
      spill: sky.spill,
      moon: sky.night > 0.5 ? (o.moon ?? "auto") : null,
    },
  };
}
