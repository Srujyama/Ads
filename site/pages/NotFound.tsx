"use client";
import { useEffect, useState } from "react";
import type { ActorClass } from "../shared/types";
import EyeMark from "../eyes/EyeMark";

/** The eye opens, looks left, looks right, and shuts again. */
const looking: [number, ActorClass, number][] = [
  [500, "H2", 0],
  [650, "H1", -2],
  [1250, "H1", 2],
  [1850, "H1", 0],
  [2100, "H2", 0],
  [2250, "U", 0],
];

export default function NotFound() {
  const [look, setLook] = useState<{ kind: ActorClass; gx: number }>({ kind: "U", gx: 0 });
  const [path, setPath] = useState("");
  useEffect(() => {
    setPath(window.location.pathname);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timers = looking.map(([ms, kind, gx]) => window.setTimeout(() => setLook({ kind, gx }), ms));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
  }, []);
  return (
    <section className="wrap nf" aria-labelledby="nf-title">
      <EyeMark kind={look.kind} gx={look.gx} u={30} />
      <h1 className="e-display" id="nf-title">
        Nothing here. <span className="e-quiet">We looked.</span>
      </h1>
      <p className="e-lead nf-where">
        {path ? (
          <>
            There&rsquo;s no page at <code>{path}</code>.
          </>
        ) : (
          "There’s no page at this address."
        )}
      </p>
      <div className="page-acts">
        <a className="e-btn is-large" href="/">
          Back to the front page
        </a>
        <a className="e-btn is-large is-quiet" href="/how-it-works">
          How it works
        </a>
      </div>
    </section>
  );
}
