"use client";

import { useEffect } from "react";

/**
 * Smooth scroll, the scrolled flag, and the one thing smooth scroll must never touch: the reader's
 * place in a page they are coming back to. docs/DESIGN-SYSTEM.md §5.6.
 *
 * Lenis was an interpolation layer over native scroll plus a `requestAnimationFrame` loop on every
 * route, and it was deliberately uninstalled: nothing on the site is driven by scroll position any
 * more, so it was only making the page slower to read. What it also did was offset in-page anchors
 * past the sticky masthead, and that is `scroll-padding-block-start` in CSS now.
 *
 * **`data-scroll-behavior="smooth"` is the load-bearing line for FORWARD navigation.** Next's
 * router calls `disableSmoothScrollDuringRouteTransition`, which reads exactly that attribute
 * (`next/dist/shared/lib/router/utils/disable-smooth-scroll.js`) and pins `scroll-behavior: auto`
 * for the one frame it scrolls in. Without the attribute the router cannot tell our animation from
 * its own, measures mid-flight, and leaves you at an arbitrary offset on the page you navigated to
 * — the bug that landed you halfway down a brand page. The inline style rather than a class,
 * because the attribute path restores `htmlElement.style.scrollBehavior` afterwards.
 *
 * ---------------------------------------------------------------------------------------------
 * THE BACK BUTTON — and why that attribute was never enough
 *
 * The attribute covers the scrolls *Next* performs, and history scroll restoration is not one of
 * them. Next 16's App Router never sets `history.scrollRestoration`, so it stays `auto` and the
 * **user agent** restores the offset itself on the frame after `popstate` — `app-router.js`
 * dispatches a traverse there and scrolls nothing. A user-agent scroll obeys `scroll-behavior`, so
 * with `smooth` on `<html>` the restore stops being a jump and becomes a ~600ms animation that
 * starts at the TOP of the document — and, like every smooth scroll, it is cancelled by the first
 * wheel tick or arrow key the reader touches.
 *
 * Measured at 1440: scroll to a known offset, open an item, press Back.
 *
 * | route | offset | smooth: y at 80ms | auto: y at 80ms | smooth + one ArrowDown at 50ms |
 * |---|---|---|---|---|
 * | `/decisions` | 1200 | 10 (reaches 1200 at ~640ms) | **1200** | **40** |
 * | `/methodology` | 1091 | 25 (reaches 1091 at ~640ms) | **1091** | **42** |
 * | `/research/mention-is-not-choice` | 1200 | 25 | **1200** | — |
 * | `/brands/asics` | 1042 | 10 | **1042** | — |
 *
 * `/dashboard/*` never had the bug, and that is the control that names the cause: it mounts this
 * component with `smooth={false}` and restores to the exact pixel inside 80ms. So does every
 * public route under `prefers-reduced-motion: reduce`, where the effect below never ran. Smooth
 * scrolling was ruled out once on a reduced-motion retest — "still broken" — and that retest was
 * reading Next's forward scroll-to-top, which is a different scroll, not a restore. Under reduced
 * motion the restore is exact.
 *
 * So the intent (`data-scroll-behavior`) stays declared for the router, and the *style* is pinned
 * to `auto` across the frames in which the user agent restores: `popstate` fires ~14ms before the
 * restoring scroll and the scroll lands on the frame after that, so two frames covers it.
 *
 * The listener is installed once, at module scope, and never removed. Per-instance registration
 * has a trap: a traversal that crosses a route boundary unmounts this component and mounts another
 * one *between* the pin and its release, so a cleanup that cancelled the release would strand
 * `<html>` on `auto` for good. Nothing about a two-frame pin needs tearing down.
 *
 * `smooth={false}` on `/dashboard/*`: taking the scroll wheel away from someone doing a job is
 * simply wrong, and `app/layout.tsx` already learned that once. The scrolled flag still applies
 * there — it is what puts the rule under the masthead once the page has moved.
 */

/** Whether the mounted shell wants smooth scrolling at all (the `smooth` prop × reduced motion). */
let smoothWanted = false;
/** True only across the frames in which the user agent restores a history scroll offset. */
let traversing = false;
let releaseFrame = 0;
let pinInstalled = false;

function applyScrollBehavior() {
  const root = document.documentElement;
  if (smoothWanted) root.dataset.scrollBehavior = "smooth";
  else delete root.dataset.scrollBehavior;
  root.style.scrollBehavior = traversing ? "auto" : smoothWanted ? "smooth" : "";
}

function pinAutoAcrossRestoration() {
  traversing = true;
  applyScrollBehavior();
  cancelAnimationFrame(releaseFrame);
  releaseFrame = requestAnimationFrame(() => {
    releaseFrame = requestAnimationFrame(() => {
      traversing = false;
      applyScrollBehavior();
    });
  });
}

function installTraversalPin() {
  if (pinInstalled) return;
  pinInstalled = true;
  window.addEventListener("popstate", pinAutoAcrossRestoration, { capture: true });
}

export function SmoothScrollAfterLoad({ smooth = true }: { smooth?: boolean }) {
  /*
   * A `scroll-padding-block-end` of `calc(var(--readout-h) + 8px)` used to be set here, reserving
   * the bottom 34px of the viewport because a `position: fixed` status line sat in front of it and
   * a focus stop could land behind it (`tools/ux.mjs --only keyboard`: "covered by dl.readout").
   *
   * Nothing is fixed to the bottom of any route now — the public rail went with POLISH §P1.4 and
   * the dashboard's `AccountRail` with this pass — so that padding was holding 34px of the page
   * out of the "optimal viewing region" to clear an element that does not exist. The toaster is
   * down there, but a transient overlay is not an obstruction the scroll has to plan around.
   */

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
    /* The pin is installed whether or not *this* route wants smooth scrolling, because the route
       you traverse back to may be one that does, and the listener outlives every mount. */
    installTraversalPin();
    smoothWanted = smooth && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    applyScrollBehavior();
    return () => {
      smoothWanted = false;
      applyScrollBehavior();
    };
  }, [smooth]);

  return null;
}
