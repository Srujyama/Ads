"use client";
import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { Built, ScenePlayer } from "../parts/scenes";
import type { Room } from "./streetScenes";

/**
 * A page's own moment on the street (Pricing's till, Agent makers' choice), drawn and played
 * exactly like the shared scenes (parts/Scene.tsx): once, when the page opens or when half of it
 * is in view, then held still; reduced motion shows its end. On the server, and until the
 * drawing loads, it is an empty box of the right size with its words hidden, so nothing jumps
 * and hydration matches. The words are the page's own: every [data-tag] in `children` is pinned
 * to whatever the scene says it is about. It takes the styles of the shared scenes (.scn…).
 */
export function StreetScene({
  name,
  build,
  label,
  children,
  caption,
  start = "mount",
  className,
  style,
}: {
  /** Names the figure (scn-<name>) for styles and tests. */
  name: string;
  /** Loads the scene for the room it has (the module is browser-only). */
  build: () => Promise<(room: Room) => Built>;
  /** What the picture shows, for screen readers. */
  label: string;
  /** The words pinned over the picture. */
  children?: ReactNode;
  caption?: ReactNode;
  start?: "view" | "mount";
  className?: string;
  style?: CSSProperties;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const load = useRef(build);
  load.current = build;

  useEffect(() => {
    const cv = canvas.current,
      ly = layer.current,
      bx = box.current;
    if (!cv || !ly || !bx) return;
    let gone = false;
    let player: ScenePlayer | null = null;
    let wanted = false;
    let size = { width: 0, height: 0 };
    let opening = 0;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    /** Draw it at the size the box has now, from `at` seconds, and play on if it was asked to. */
    async function open(at: number) {
      const ticket = ++opening;
      const [{ openBuilt }, scene] = await Promise.all([import("../parts/scenes"), load.current()]);
      if (gone || ticket !== opening) return;
      const r = bx!.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) return;
      player?.destroy();
      size = { width: r.width, height: r.height };
      player = openBuilt(scene(size), { canvas: cv!, layer: ly!, at });
      if (wanted) player.play();
    }
    void open(reduce ? Infinity : 0);

    const go = () => {
      if (wanted || reduce) return;
      wanted = true;
      player?.play();
    };
    let seen: IntersectionObserver | null = null;
    if (start === "mount") go();
    else {
      seen = new IntersectionObserver(
        (entries) => {
          if (entries.some((e) => e.isIntersecting)) {
            seen?.disconnect();
            go();
          }
        },
        { threshold: 0.5 },
      );
      seen.observe(bx);
    }

    // a new size builds it again for the new room, from where it was
    let timer = 0;
    const sized = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        const r = bx.getBoundingClientRect();
        if (r.width < 1 || (Math.abs(r.width - size.width) < 2 && Math.abs(r.height - size.height) < 2)) return;
        void open(player ? player.time : reduce ? Infinity : 0);
      }, 150);
    });
    sized.observe(bx);

    return () => {
      gone = true;
      clearTimeout(timer);
      seen?.disconnect();
      sized.disconnect();
      player?.destroy();
      player = null;
    };
  }, [name, start]);

  return (
    <figure className={`scn scn-${name}${className ? ` ${className}` : ""}`} style={style}>
      <div className="scn-box" ref={box}>
        <canvas className="scn-canvas" ref={canvas} role="img" aria-label={label} />
        <div className="scn-layer" ref={layer} aria-hidden="true">
          {children}
        </div>
      </div>
      {caption && <figcaption className="scn-cap">{caption}</figcaption>}
    </figure>
  );
}
