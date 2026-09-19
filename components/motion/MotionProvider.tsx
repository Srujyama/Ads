"use client";

import Lenis from "lenis";
import { useEffect } from "react";

/**
 * Smooth scroll, and the one place it is configured.
 *
 * Scroll is a material on this site — several sections are driven by scroll position rather than
 * merely revealed by it — and native scroll is too twitchy to drive an animation from. Lenis
 * interpolates it so a scroll-linked scene moves like a camera instead of a scrubber.
 *
 * Settings are deliberately conservative. Heavy smoothing reads as input lag, which is the single
 * most common way this library makes a site feel worse rather than better.
 *
 * Disabled outright under `prefers-reduced-motion`: hijacking scroll is exactly what that setting
 * exists to opt out of.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduced.matches) return;

    const lenis = new Lenis({
      duration: 1.05,
      lerp: 0.11,
      // Trackpads already interpolate; only smooth the mouse wheel.
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 1,
      touchMultiplier: 1.6,
    });

    let frame = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      frame = requestAnimationFrame(raf);
    };
    frame = requestAnimationFrame(raf);

    // An in-page anchor has to go through Lenis or it fights the interpolation and lands twice.
    const onAnchor = (event: MouseEvent) => {
      const anchor = (event.target as HTMLElement | null)?.closest?.('a[href^="#"]');
      if (!anchor) return;
      const id = anchor.getAttribute("href")!.slice(1);
      const target = id && document.getElementById(id);
      if (!target) return;
      event.preventDefault();
      lenis.scrollTo(target, { offset: -80 });
    };
    document.addEventListener("click", onAnchor);

    return () => {
      document.removeEventListener("click", onAnchor);
      cancelAnimationFrame(frame);
      lenis.destroy();
    };
  }, []);

  return <>{children}</>;
}
