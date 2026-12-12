"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Odometer } from "@/components/Odometer";
import s from "./page.module.css";

export type Check = "checking" | "ok" | "broken";

type Bench = {
  checks: Record<string, Check>;
  report: (id: string, c: Check) => void;
  total: number;
  /** When the receipts started printing (performance.now()), or null before they come into view. */
  runAt: number | null;
  start: () => void;
};
const Ctx = createContext<Bench>({ checks: {}, report: () => {}, total: 0, runAt: null, start: () => {} });

export const useBench = () => useContext(Ctx);

/** Holds what every receipt on the page last checked to, so the page can say how many still match. */
export function Bench({ total, children }: { total: number; children: React.ReactNode }) {
  const [checks, setChecks] = useState<Record<string, Check>>({});
  const [runAt, setRunAt] = useState<number | null>(null);
  const report = useCallback((id: string, c: Check) => setChecks((m) => (m[id] === c ? m : { ...m, [id]: c })), []);
  const start = useCallback(() => setRunAt((t) => t ?? performance.now()), []);
  const value = useMemo(() => ({ checks, report, total, runAt, start }), [checks, report, total, runAt, start]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** The roll the receipts print onto. It waits until you can see it, then prints them one by one. */
export function Strip({ children }: { children: React.ReactNode }) {
  const { runAt, start } = useBench();
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = el.current;
    if (!node) return;
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) {
        start();
        io.disconnect();
      }
    }, { rootMargin: "0px 0px -15% 0px" });
    io.observe(node);
    return () => io.disconnect();
  }, [start]);
  return (
    <div ref={el} className={`${s.strip} ${runAt !== null ? s.run : ""}`}>
      {children}
    </div>
  );
}

/** The running count beside the receipts: how many signatures still match what is written. */
export function Tracker() {
  const { checks, total } = useBench();
  const all = Object.values(checks);
  const done = all.filter((c) => c !== "checking").length >= total;
  const matching = all.filter((c) => c === "ok").length;
  const broken = done && matching < total;

  if (total === 0) return null;
  return (
    <div className={`${s.tracker} ${broken ? s.trackerBroken : ""} ${done && !broken ? s.trackerOk : ""}`} aria-live="polite">
      <p className={s.trackNum}>
        {total === 1 ? (
          !done ? "Checking the signature." : broken ? "The signature no longer matches." : "The signature matches."
        ) : (
          <>
            <span className={s.trackBig}>
              <Odometer value={String(matching)} /> of {total}
            </span>
            signatures match.
          </>
        )}
      </p>
      <p className={s.trackTry}>{broken ? "Put it back, and the seal closes again." : "Change a word in the receipt."}</p>
    </div>
  );
}

/** A number that rolls up from zeros once the page is on screen. */
export function Roll({ value, after = 300 }: { value: string; after?: number }) {
  const [shown, setShown] = useState(() => value.replace(/\d/g, "0"));
  useEffect(() => {
    const t = window.setTimeout(() => setShown(value), after);
    return () => window.clearTimeout(t);
  }, [value, after]);
  return <Odometer value={shown} label={value} />;
}
