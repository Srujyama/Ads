"use client";
import { useEffect, useRef, useState } from "react";
import type { State } from "@/lib/eyeball/sim";
import { Odometer } from "./Odometer";
import { COLORS, PixelView, bayer, lensAt, rect, ticketPixels } from "./street/pixel";
import s from "./daystory.module.css";

export type StoryVisit = { state: State; agent: string };

const ORDER: State[] = ["bought", "carried", "toll", "dropped", "turned"];
const WORDS: Record<State, string> = {
  bought: "Bought it",
  carried: "Carried your listing",
  toll: "Paid the toll",
  dropped: "Came free",
  turned: "Turned away",
};
const STEPS = [
  { at: 0.0, text: "Every agent that came today walks up to your door." },
  { at: 0.22, text: "The eye reads each signature. Bots without one never get in." },
  { at: 0.45, text: "Signed agents carry your sponsored listings to their person, or pay the toll." },
  { at: 0.68, text: "Some find nothing sponsored that fits, and come in free." },
];

/** The whole day, at your scroll: 240 visits pass the eye and land in five stacks. */
export function DayStory({ visits }: { visits: StoryVisit[] }) {
  const wrap = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const [p, setP] = useState(0);
  const counts = ORDER.map((st) => visits.filter((v) => v.state === st).length);
  const total = visits.length;

  // landed counts at progress p
  const landedAt = (pp: number) => {
    const c: Record<State, number> = { bought: 0, carried: 0, toll: 0, dropped: 0, turned: 0 };
    visits.forEach((v, i) => { if (pp >= start(i, total) + TRAVEL) c[v.state]++; });
    return c;
  };
  const landed = landedAt(p);
  const step = [...STEPS].reverse().find((x) => p >= x.at) ?? STEPS[0];
  const paidNow = landed.bought + landed.carried + landed.toll;

  useEffect(() => {
    const el = wrap.current!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) { queueMicrotask(() => setP(1)); return; }
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = el.getBoundingClientRect();
        const span = r.height - window.innerHeight;
        setP(Math.max(0, Math.min(1, -r.top / span)));
      });
    };
    on();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, []);

  const view = useRef<PixelView | null>(null);
  useEffect(() => {
    const v = (view.current ??= new PixelView(cv.current!));
    const fit = () => v.fit(Math.max(170, Math.min(300, cv.current!.getBoundingClientRect().width / 3)));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  useEffect(() => {
    const v = view.current;
    if (!v) return;
    if (v.canvas.width !== Math.round(v.canvas.getBoundingClientRect().width * v.dpr)) v.fit(Math.max(170, Math.min(300, v.canvas.getBoundingClientRect().width / 3)));
    const c = v.ctx;
    const w = v.w, h = v.h;
    c.clearRect(0, 0, w, h);

    const eyeX = Math.round(w * 0.5), eyeY = Math.round(h * 0.17);
    const binW = Math.floor(w / 5);
    const binX = (k: number) => binW * k + Math.floor(binW / 2);
    const floor = h - 2;
    const tw = 7, th = 10, gap = 1;
    const perRow = Math.max(3, Math.floor((binW - 4) / (tw + gap)));

    // the lens, and a faint ring around it
    for (let yy = -16; yy <= 16; yy++) for (let xx = -20; xx <= 20; xx++) {
      const d = Math.hypot(xx, yy * 1.2);
      if (d > 14 && d < 19 && bayer(eyeX + xx, eyeY + yy) < 0.22 * (1 - (d - 14) / 5)) rect(c, eyeX + xx, eyeY + yy, 1, 1, COLORS.mint[1]);
    }
    lensAt(c, eyeX, eyeY, 12, { x: Math.sin(p * 40) * 4, y: 2 }, 1, 0.4, 0);

    const stackIdx: Record<State, number> = { bought: 0, carried: 0, toll: 0, dropped: 0, turned: 0 };
    visits.forEach((vv, i) => {
      const s0 = start(i, total);
      const u = (p - s0) / TRAVEL;
      if (u < 0) return;
      const k = ORDER.indexOf(vv.state);
      const slot = stackIdx[vv.state]++;
      const col = slot % perRow, row = Math.floor(slot / perRow);
      const lx = binX(k) - Math.floor((perRow * (tw + gap)) / 2) + col * (tw + gap);
      const ly = floor - (row + 1) * (th + gap);
      const sx = -10 + (i % 12) * 3, sy = eyeY + ((i * 37) % 30) - 15;
      let x: number, y: number;
      if (u >= 1) { x = lx; y = ly; }
      else if (u < 0.45) {
        const q = u / 0.45;
        x = sx + (eyeX - 16 - sx) * easeOut(q);
        y = sy + (eyeY - 4 - sy) * q;
      } else if (vv.state === "turned" && u < 0.7) {
        const q = (u - 0.45) / 0.25;
        x = eyeX - 16 - q * 30; y = eyeY - 4 - Math.sin(q * Math.PI) * 14;
      } else {
        const q = vv.state === "turned" ? (u - 0.7) / 0.3 : (u - 0.45) / 0.55;
        const fx = vv.state === "turned" ? eyeX - 46 : eyeX + 14;
        const e = easeInOut(q);
        x = fx + (lx - fx) * e;
        y = eyeY - 4 + (ly - eyeY + 4) * e - Math.sin(q * Math.PI) * 18;
      }
      const X = Math.round(x), Y = Math.round(y);
      for (const [px, py, colr] of ticketPixels(vv.state)) { c.fillStyle = colr; c.fillRect(X + px, Y + py, 1, 1); }
    });
    v.show();
  }, [p, visits, total]);

  return (
    <section id="day" ref={wrap} className={s.story} aria-label="The whole day">
      <div className={s.sticky}>
        <div className={`wrap ${s.inner}`}>
          <div className={s.words}>
            <h2 className="head">The whole day, at your pace.</h2>
            <p key={step.text} className={s.step}>{step.text}</p>
            <p className={s.count}>
              <span className="paid"><Odometer value={String(paidNow)} /></span> of <Odometer value={String(Object.values(landed).reduce((a, b) => a + b, 0))} /> paid their way so far.
            </p>
          </div>
          <div className={s.board}>
            <canvas ref={cv} className={s.canvas} aria-hidden="true" />
            <ol className={s.bins}>
              {ORDER.map((st, k) => (
                <li key={st} className={st === "turned" ? s.bad : st === "dropped" ? s.plain : s.money}>
                  <b><Odometer value={String(landed[st])} /></b>
                  <span>{WORDS[st]}</span>
                  <span className="sr-only">{counts[k]} of {total} today</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
    </section>
  );
}

const TRAVEL = 0.12;
function start(i: number, n: number) { return (i / n) * 0.84; }
function easeOut(t: number) { return 1 - Math.pow(1 - t, 3); }
function easeInOut(t: number) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

