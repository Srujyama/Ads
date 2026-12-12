// Types for looks.js: what a shopping agent looks like, by what it cares about most.

/** Builds, by what an agent cares about most: 0 fit, 1 price, 2 reviews. */
export const MAKES: { fit: 0; price: 1; reviews: 2 };
/** The build that goes with what an agent cares about most ("fit", "price", "reviews"). */
export function makeOf(priority: string): number;
/** Each build's shell: [body, top, deep]. */
export const SHELLS: [number, number, number][];
/** How many shades each shell comes in. */
export const SHADES: number;
/** An agent's shell, [body, top, deep], for its build and its shade. */
export function shellOf(make?: number, tint?: number): [number, number, number];
/** The shade the home's street gives agent n (1…40). */
export function shadeOf(n: number): number;
/** The brand's bag, carried by an agent that chose it. */
export const BAG: { body: number; band: number; deep: number };
/** The warm light at the tip of an aerial. */
export const AERIAL: number;
/** A colour as CSS ("#rrggbb"). */
export function css(c: number): string;
