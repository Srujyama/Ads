"use client";

import { useSyncExternalStore } from "react";

const QUERY = "(prefers-reduced-motion: reduce)";

let list: MediaQueryList | null = null;
function media() {
  if (list === null) list = window.matchMedia(QUERY);
  return list;
}

function subscribe(onChange: () => void) {
  const m = media();
  m.addEventListener("change", onChange);
  return () => m.removeEventListener("change", onChange);
}

/**
 * `prefers-reduced-motion`, read from the browser instead of from a motion library.
 *
 * This is the one thing the site used `motion/react` for outside of `HoverLift` and `Magnetic`,
 * and it is nine lines of `useSyncExternalStore`. Importing it from `motion/react` instead put a
 * bundler edge to a 39.1 KB gz package on every route that renders a canvas figure, to answer a
 * media query the platform answers for free (§10.3c).
 *
 * It returns `false` during server render, which differs from `motion`'s `null`, and that is safe
 * for exactly one reason: **nothing may branch its RENDERED OUTPUT on this value.** Use it to
 * decide what an effect does after mount — whether a canvas animates or paints its resting state
 * — never to choose which element to return, or the server and the client will disagree and React
 * will throw the tree away. That was a real bug in `Magnetic`, and the note in that file explains
 * how it presented.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => media().matches,
    () => false,
  );
}
