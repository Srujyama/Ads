"use client";
import { useEffect, useRef, useState, type RefObject } from "react";
import { Odometer } from "@/components/Odometer";
import { STORE } from "@/lib/eyeball/world";
import { Figure } from "@/components/street/Figure";
import s from "./wire.module.css";

/** One signed message on its way between your agent and the store. */
export type Flight = {
  id: number;
  from: "agent" | "store";
  /** none: carries no signature. wait: signed, not checked yet. ok / broken: the check's answer. */
  seal: "none" | "wait" | "ok" | "broken";
  torn?: boolean;
  at: number;
};

export const FLIGHT_MS = 1150;

// The street's values (components/street/art.ts), so the wire is drawn in the same hand.
const LINE = "rgba(150, 162, 186, 0.34)";
const LINE_2 = "rgba(150, 162, 186, 0.18)";
const PAPER = "#ece8df";
const WARM = "241, 210, 154";
const IRIS = "134, 220, 192";
const BAD = "226, 105, 92";

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const quad = (a: number, c: number, b: number, t: number) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * c + t * t * b;

type Geo = { w: number; h: number; k: number; ax: number; sx: number; gy: number };

function geometry(w: number, h: number): Geo {
  const k = Math.max(0.58, Math.min(1, h / 250, w / 680));
  const ax = Math.max(44 * k, Math.min(w * 0.1, 120));
  const sx = w - Math.max(140 * k + 4, Math.min(w * 0.15, 190));
  return { w, h, k, ax, sx, gy: h - 26 * k };
}

/** The two lanes: going out to the store high, coming back low. */
function lane(g: Geo, from: "agent" | "store") {
  const a = { x: g.ax + 34 * g.k, y: g.gy - 78 * g.k };
  const b = { x: g.sx - 146 * g.k, y: g.gy - 70 * g.k };
  const mid = (a.x + b.x) / 2;
  return from === "agent"
    ? { x0: a.x, y0: a.y, cx: mid, cy: g.gy - 200 * g.k, x1: b.x, y1: b.y }
    : { x0: b.x, y0: b.y + 16 * g.k, cx: mid, cy: g.gy - 104 * g.k, x1: a.x + 4 * g.k, y1: a.y + 26 * g.k };
}

/** Where a landed letter rests: a small stack beside whoever received it. i = 0 is the newest. */
function parked(g: Geo, to: "agent" | "store", i: number) {
  const x = to === "agent" ? g.ax + 52 * g.k : g.sx - 166 * g.k;
  return { x: x + i * 6 * g.k * (to === "agent" ? 1 : -1), y: g.gy - 16 * g.k - i * 6 * g.k };
}

/** The lens over the door, as on the street: a ring set in the facade and an aperture of hairlines. */
function Lens({ pupil }: { pupil: RefObject<SVGGElement | null> }) {
  const almond = "M-34 0C-15 -17 15 -17 34 0C15 17 -15 17 -34 0Z";
  return (
    <g transform="translate(0 -112)">
      <circle r="78" fill="url(#w-glow)" />
      <circle r="44" fill="none" stroke={LINE} />
      <circle r="49" fill="none" stroke={LINE_2} />
      {Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return <line key={i} x1={Math.cos(a) * 44} y1={Math.sin(a) * 44} x2={Math.cos(a) * 48} y2={Math.sin(a) * 48} stroke={LINE_2} />;
      })}
      <clipPath id="w-lens"><path d={almond} /></clipPath>
      <path d={almond} fill="#05070b" />
      <g clipPath="url(#w-lens)">
        <g ref={pupil}>
          <circle r="15" fill={`rgba(${IRIS}, 0.18)`} stroke={`rgba(${IRIS}, 0.9)`} />
          {Array.from({ length: 36 }, (_, i) => {
            const a = (i / 36) * Math.PI * 2;
            return <line key={i} x1={Math.cos(a) * 6.5} y1={Math.sin(a) * 6.5} x2={Math.cos(a) * (12 + (i % 3))} y2={Math.sin(a) * (12 + (i % 3))} stroke={`rgba(${IRIS}, 0.5)`} strokeWidth="0.7" />;
          })}
          <circle r="5.6" fill="#020305" stroke={`rgba(${IRIS}, 0.7)`} />
        </g>
      </g>
      <path d={almond} fill="none" stroke="rgba(236, 232, 223, 0.72)" strokeWidth="1.1" />
    </g>
  );
}

/** Halden Goods as a hairline elevation, standing on (0, 0). */
function Store({ pupil }: { pupil: RefObject<SVGGElement | null> }) {
  const windows = [-112, 52];
  return (
    <g>
      <path d="M-112 0L-52 0L-40 24L-124 24Z M52 0L112 0L124 24L40 24Z M-22 0L22 0L40 24L-40 24Z" fill="url(#w-spill)" />
      <rect x="-130" y="-208" width="260" height="208" fill="#10141e" stroke={LINE} />
      <line x1="-142" x2="142" y1="-208" y2="-208" stroke={LINE} />
      <line x1="-142" x2="142" y1="-200" y2="-200" stroke={LINE} />
      <line x1="-130" x2="130" y1="-158" y2="-158" stroke={LINE_2} />
      <line x1="-118" x2="-118" y1="-200" y2="0" stroke={LINE_2} />
      <line x1="118" x2="118" y1="-200" y2="0" stroke={LINE_2} />
      <text x="0" y="-172" textAnchor="middle" className={s.sign}>{STORE.name}</text>
      <Lens pupil={pupil} />
      {windows.map((x) => (
        <g key={x}>
          <rect x={x} y="-60" width="60" height="50" fill="#16130f" />
          <rect x={x} y="-60" width="60" height="50" fill="url(#w-win)" stroke={LINE} />
          <line x1={x + 30} x2={x + 30} y1="-60" y2="-10" stroke={LINE} />
          <line x1={x - 5} x2={x + 65} y1="-5" y2="-5" stroke="rgba(150, 162, 186, 0.5)" />
        </g>
      ))}
      <rect x="-28" y="-66" width="56" height="66" fill="none" stroke="rgba(150, 162, 186, 0.5)" />
      <rect x="-22" y="-60" width="22" height="60" fill="#0e121b" stroke={LINE} />
      <rect x="0" y="-60" width="22" height="60" fill="#0e121b" stroke={LINE} />
    </g>
  );
}

/** A signed message: a thin sheet of paper with three lines of type, and its seal once it has one. */
function Letter({ f }: { f: Flight }) {
  const tone = f.seal === "ok" ? `rgba(${IRIS}, 0.95)` : f.seal === "broken" ? `rgba(${BAD}, 0.95)` : "rgba(150, 162, 186, 0.75)";
  return (
    <>
      <g className={f.torn ? s.torn : undefined}>
        <rect x="-20" y="-13" width="40" height="26" rx="1" fill={PAPER} fillOpacity={f.torn ? 0.82 : 0.94} stroke={f.torn ? `rgba(${BAD}, 0.95)` : "none"} />
        <path d="M-14 -6h26M-14 -1h22M-14 4h13" stroke="rgba(21, 24, 32, 0.4)" strokeWidth="1" />
        {f.torn && <path d="M-2 -13L3 -4L-2 3L2 13" fill="none" stroke="#0a0d14" strokeWidth="2.2" />}
      </g>
      {f.seal !== "none" && (
        <g transform="translate(15 8)">
          <g key={f.seal} className={f.seal === "wait" ? s.sealWait : s.sealIn}>
            {f.seal === "ok" && <circle className={s.pulse} r="8" fill="none" stroke={tone} />}
            <circle r="8" fill="#0a0d14" stroke={tone} />
            <path d="M-5 0C-2 -3 2 -3 5 0C2 3 -2 3 -5 0Z" fill="none" stroke={tone} strokeWidth="0.9" />
            {f.seal === "broken" && <path d="M-3 -8L1 -2L-1 2L3 8" fill="none" stroke={tone} strokeWidth="1.1" />}
          </g>
        </g>
      )}
    </>
  );
}

export function Wire({ flights, keyReady, said, tone, kept }: { flights: Flight[]; keyReady: boolean; said: string; tone: "ok" | "bad" | "paid" | ""; kept: string | null }) {
  const box = useRef<HTMLDivElement>(null);
  const letters = useRef(new Map<number, SVGGElement>());
  const pupil = useRef<SVGGElement>(null);
  const lanes = useRef<SVGGElement>(null);
  const flightsRef = useRef(flights);
  const [geo, setGeo] = useState<Geo | null>(null);
  const geoRef = useRef<Geo | null>(null);

  useEffect(() => { flightsRef.current = flights; }, [flights]);

  useEffect(() => {
    const el = box.current!;
    const fit = () => {
      const r = el.getBoundingClientRect();
      const g = geometry(r.width, r.height);
      geoRef.current = g;
      setGeo(g);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let look = { x: 0, y: 0 };
    let last = performance.now();
    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const g = geoRef.current;
      if (g) {
        const fs = flightsRef.current;
        const landedTo = { agent: [] as Flight[], store: [] as Flight[] };
        let target: { x: number; y: number } | null = null;
        let moving = "";
        for (const f of fs) {
          const t = reduce ? 1 : (now - f.at) / FLIGHT_MS;
          if (t >= 1) landedTo[f.from === "agent" ? "store" : "agent"].push(f);
        }
        for (const f of fs) {
          const node = letters.current.get(f.id);
          if (!node) continue;
          const t = reduce ? 1 : Math.max(0, (now - f.at) / FLIGHT_MS);
          const to = f.from === "agent" ? "store" : "agent";
          if (t >= 1) {
            const list = landedTo[to];
            const i = list.length - 1 - list.indexOf(f);
            const p = parked(g, to, i);
            // a short settle after landing: the sheet lowers onto the pile, no bounce
            const since = reduce ? 1 : Math.min(1, (now - f.at - FLIGHT_MS) / 240);
            const drop = (1 - since) * (1 - since) * -8 * g.k;
            node.setAttribute("transform", `translate(${p.x} ${p.y + drop}) scale(${g.k})`);
            node.style.opacity = i > 2 ? "0" : String(1 - i * 0.25);
          } else {
            const L = lane(g, f.from);
            const e = easeInOut(t);
            const x = quad(L.x0, L.cx, L.x1, e);
            const y = quad(L.y0, L.cy, L.y1, e);
            const dx = 2 * (1 - e) * (L.cx - L.x0) + 2 * e * (L.x1 - L.cx);
            const dy = 2 * (1 - e) * (L.cy - L.y0) + 2 * e * (L.y1 - L.cy);
            const tilt = (Math.atan2(dy, dx) * 180) / Math.PI;
            const lean = f.from === "agent" ? tilt * 0.2 : (tilt - 180) * 0.2;
            node.setAttribute("transform", `translate(${x} ${y}) rotate(${lean}) scale(${g.k})`);
            node.style.opacity = String(Math.min(1, t * 6));
            target = { x, y };
            moving = f.from;
          }
        }
        if (lanes.current && lanes.current.dataset.busy !== moving) lanes.current.dataset.busy = moving;
        // the lens follows whatever is moving, otherwise rests on your agent
        const ex = g.sx, ey = g.gy - 112 * g.k;
        const at = target ?? { x: g.ax, y: g.gy - 60 * g.k };
        const ang = Math.atan2(at.y - ey, at.x - ex);
        const goal = { x: Math.cos(ang) * 10, y: Math.sin(ang) * 4 };
        const kk = reduce ? 1 : 1 - Math.exp(-7 * dt);
        look = { x: look.x + (goal.x - look.x) * kk, y: look.y + (goal.y - look.y) * kk };
        pupil.current?.setAttribute("transform", `translate(${look.x} ${look.y})`);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className={s.wire}>
      <div className={s.scene} ref={box}>
        {geo && (
          <svg className={s.svg} width={geo.w} height={geo.h} viewBox={`0 0 ${geo.w} ${geo.h}`} aria-hidden="true">
            <defs>
              <linearGradient id="w-win" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={`rgba(${WARM}, 0.2)`} />
                <stop offset="1" stopColor={`rgba(${WARM}, 0.42)`} />
              </linearGradient>
              <linearGradient id="w-spill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={`rgba(${WARM}, 0.08)`} />
                <stop offset="1" stopColor={`rgba(${WARM}, 0)`} />
              </linearGradient>
              <radialGradient id="w-glow">
                <stop offset="0" stopColor={`rgba(${IRIS}, 0.14)`} />
                <stop offset="1" stopColor={`rgba(${IRIS}, 0)`} />
              </radialGradient>
            </defs>

            {/* the pavement: one curb line */}
            <rect x="0" y={geo.gy} width={geo.w} height={geo.h - geo.gy} fill="#0d1119" />
            <line x1="0" x2={geo.w} y1={geo.gy + 0.5} y2={geo.gy + 0.5} stroke="rgba(150, 162, 186, 0.28)" />

            {/* the two lanes */}
            <g ref={lanes} className={s.lanes}>
              {(["agent", "store"] as const).map((from) => {
                const L = lane(geo, from);
                return <path key={from} data-lane={from} className={s.lane} d={`M${L.x0} ${L.y0} Q${L.cx} ${L.cy} ${L.x1} ${L.y1}`} />;
              })}
            </g>

            {/* your agent: its visor lights once its key is made */}
            <g transform={`translate(${geo.ax} ${geo.gy}) scale(${geo.k * 1.15})`}>
              <Figure kind="lark" lit={keyReady} />
            </g>
            <text x={geo.ax} y={geo.gy + 16 * geo.k} textAnchor="middle" className={s.name}>Your agent</text>

            {/* the store, the lens over its door */}
            <g transform={`translate(${geo.sx} ${geo.gy}) scale(${geo.k})`}>
              <Store pupil={pupil} />
            </g>

            {/* the letters */}
            {flights.map((f) => (
              <g
                key={f.id}
                ref={(n) => {
                  if (n) letters.current.set(f.id, n);
                  else letters.current.delete(f.id);
                }}
                className={s.letter}
                style={{ opacity: 0 }}
              >
                <Letter f={f} />
              </g>
            ))}
          </svg>
        )}
      </div>
      <div className={s.strip}>
        <p className={s.said} data-tone={tone} aria-live="polite">
          <span key={said} className={s.saidIn}>{said}</span>
        </p>
        <p className={s.kept} data-on={kept ? "" : undefined}>
          <span className={s.keptLabel}>The store keeps</span>
          <b className={kept ? "paid" : undefined}>{kept ? <Odometer value={kept} /> : "0¢"}</b>
        </p>
      </div>
    </div>
  );
}
