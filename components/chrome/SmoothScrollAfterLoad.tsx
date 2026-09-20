"use client";

import { useEffect } from "react";

/**
 * Smooth scroll, and the scrolled flag — both after hydration, and both without Lenis.
 * DESIGN-SYSTEM.md §5.6.
 *
 * Lenis was an interpolation layer over native scroll plus a `requestAnimationFrame` loop on every
 * route, and it was deliberately uninstalled: nothing on the site is driven by scroll position any
 * more, so it was only making the page slower to read. What it also did was offset in-page anchors
 * past the sticky masthead, and that is `scroll-padding-block-start` in CSS now.
 *
 * **`data-scroll-behavior="smooth"` is the load-bearing line.** Next's router calls
 * `disableSmoothScrollDuringRouteTransition`, which reads exactly that attribute
 * (`next/dist/shared/lib/router/utils/disable-smooth-scroll.js`) and pins `scroll-behavior: auto`
 * for the one frame it scrolls in. Without the attribute the router cannot tell our animation from
 * its own, measures mid-flight, and leaves you at an arbitrary offset on the page you navigated to
 * — the bug that landed you halfway down a brand page. The inline style rather than a class,
 * because the attribute path restores `htmlElement.style.scrollBehavior` afterwards, and because
 * an unlayered legacy stylesheet would otherwise outrank a Tailwind utility here.
 *
 * `smooth={false}` on `/dashboard/*`: taking the scroll wheel away from someone doing a job is
 * simply wrong, and `app/layout.tsx` already learned that once. The scrolled flag still applies
 * there — it is what puts the rule under the masthead once the page has moved.
 */
export function SmoothScrollAfterLoad({ smooth = true }: { smooth?: boolean }) {
  /*
   * The bottom 26px of the viewport belongs to the readout rail, which is `position: fixed` and
   * therefore in front of whatever scrolls under it. `scroll-padding-block-end` takes that strip
   * out of the "optimal viewing region", so focusing a control near the end of a page scrolls it
   * clear of the rail instead of behind it — `tools/ux.mjs --only keyboard` reported a focus stop
   * "covered by dl.readout" before this existed. It is the same instrument `chrome.css` already
   * uses at the other end for the masthead, and it is set here rather than in CSS because
   * `app/globals.css` is not this task's to edit.
   */
  useEffect(() => {
    const root = document.documentElement;
    const had = root.style.scrollPaddingBlockEnd;
    root.style.scrollPaddingBlockEnd = "calc(var(--readout-h) + 8px)";
    return () => {
      root.style.scrollPaddingBlockEnd = had;
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const mark = () => {
      if (window.scrollY > 40) root.setAttribute("data-scrolled", "true");
      else root.removeAttribute("data-scrolled");
    };
    mark();
    window.addEventListener("scroll", mark, { passive: true });
    return () => {
      window.removeEventListener("scroll", mark);
      root.removeAttribute("data-scrolled");
    };
  }, []);

  useEffect(() => {
    if (!smooth) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const root = document.documentElement;
    root.dataset.scrollBehavior = "smooth";
    root.style.scrollBehavior = "smooth";
    return () => {
      delete root.dataset.scrollBehavior;
      root.style.scrollBehavior = "";
    };
  }, [smooth]);

  return null;
}
