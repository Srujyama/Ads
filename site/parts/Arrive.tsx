import { useEffect } from "react";

/** Arriving on a link that names a section (/developers#errors) goes to that section.
 * The page is drawn by script after the browser has looked for the section once, so it
 * finds nothing and stays at the top. This looks again once the page is there, and once
 * more when the fonts have settled the layout, unless the reader has already moved. */
export function Arrive() {
  useEffect(() => {
    let id = "";
    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return;
    }
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    let moved = false;
    const stop = () => {
      moved = true;
    };
    const events = ["wheel", "touchmove", "keydown", "pointerdown"] as const;
    for (const name of events) window.addEventListener(name, stop, { passive: true });
    target.scrollIntoView();
    void document.fonts?.ready.then(() => {
      if (!moved) target.scrollIntoView();
    });
    return () => {
      moved = true;
      for (const name of events) window.removeEventListener(name, stop);
    };
  }, []);
  return null;
}
