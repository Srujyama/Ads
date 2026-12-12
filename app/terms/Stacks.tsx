"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Odometer } from "@/components/Odometer";
import { STATE_WORDS } from "@/components/Ticket";
import type { State } from "@/lib/eyeball/sim";
import s from "./page.module.css";

export type StackVisit = { id: string; state: State; label: string; changed: boolean };

const ORDER: State[] = ["bought", "carried", "toll", "dropped", "turned"];
const PAYS = new Set<State>(["bought", "carried", "toll"]);
// The street's palette (components/street/art.ts), so the stacks are drawn in the same hand.
const PAPER = "#ece8df";
const INK = "#0a0d14";
const HOLE = "#07090e";
const BRASS = "#d6a446";
const BAD = "#e2695c";
const MUTED = "#8c919e";
const LINE = "rgba(150, 162, 186, 0.34)";
const LINE_2 = "rgba(150, 162, 186, 0.14)";
const IRIS = "#86dcc0";
/** Inset of each stack from its column's rule; matches the padding of the counts under it. */
const padOf = (binW: number) => (binW < 90 ? 6 : 12);

type Fly = {
  id: string; state: State; label: string; changed: boolean;
  bin: number; slot: number;
  x: number; y: number; // where it is drawn now
  fx: number; fy: number; // where this flight started
  t0: number; dur: number; arc: number;
};

/**
 * The day in five stacks, one ticket per visit. When the terms change, every ticket whose ending
 * changed lifts off its stack and flies, on an arc, to its new one. Hover a ticket to read it;
 * click to open its receipt.
 */
export function Stacks({ visits, lit }: { visits: StackVisit[]; lit: Set<string> | null }) {
  const router = useRouter();
  const cv = useRef<HTMLCanvasElement>(null);
  const flies = useRef<Map<string, Fly>>(new Map());
  const size = useRef({ w: 0, h: 0, tw: 0 });
  const most = useRef(1);
  const litRef = useRef(lit);
  const hoverRef = useRef<string | null>(null);
  const raf = useRef(0);
  const draw = useRef<() => void>(() => {});
  const [hover, setHover] = useState<{ label: string; x: number; y: number } | null>(null);

  const counts = ORDER.map((st) => visits.filter((v) => v.state === st).length);

  // Ticket size: as large as fits the tallest stack in the canvas.
  const layout = (w: number, h: number, most: number) => {
    const binW = w / 5;
    const pad = padOf(binW);
    let tw = Math.min(10, Math.max(6, binW / 13));
    for (;;) {
      const gx = tw * 0.4, th = tw * 1.45, gy = tw * 0.34;
      const perRow = Math.max(3, Math.floor((binW - pad * 2 + gx) / (tw + gx)));
      const rows = Math.ceil(most / perRow);
      if (rows * (th + gy) <= h - 30 || tw <= 4.5) return { tw, th, gx, gy, perRow, binW, pad };
      tw -= 0.25;
    }
  };

  const spot = (bin: number, slot: number) => {
    const { w, h } = size.current;
    const L = layout(w, h, most.current);
    const col = slot % L.perRow, row = Math.floor(slot / L.perRow);
    return {
      x: L.binW * bin + L.pad + col * (L.tw + L.gx),
      y: h - 8 - (row + 1) * (L.th + L.gy) + L.gy,
      tw: L.tw, th: L.th,
    };
  };

  // New day: give every ticket its new place, and send the ones that moved on their way.
  useEffect(() => {
    litRef.current = lit;
  }, [lit]);

  useEffect(() => {
    const c = cv.current!;
    const ctx = c.getContext("2d")!;

    const fit = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      size.current = { w: r.width, h: r.height, tw: 0 };
    };
    fit();

    const render = () => {
      const { w, h } = size.current;
      const now = performance.now();
      ctx.clearRect(0, 0, w, h);
      // five ruled columns, one per stack, continuing the rules of the counts below
      const bw = w / 5;
      ctx.lineWidth = 1;
      ctx.strokeStyle = LINE_2;
      for (let k = 1; k < 5; k++) { const x = Math.round(bw * k) + 0.5; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      // and a fine floor under each stack
      ctx.strokeStyle = LINE;
      const p = padOf(bw);
      for (let k = 0; k < 5; k++) { ctx.beginPath(); ctx.moveTo(bw * k + p, h - 4.5); ctx.lineTo(bw * (k + 1) - p, h - 4.5); ctx.stroke(); }
      let moving = false;
      const L = litRef.current;
      const air: Fly[] = [];
      for (const f of flies.current.values()) {
        const to = spot(f.bin, f.slot);
        const q = Math.max(0, Math.min(1, (now - f.t0) / f.dur));
        if (q < 1) moving = true;
        if (q >= 1) { f.x = to.x; f.y = to.y; }
        else {
          const e = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
          f.x = f.fx + (to.x - f.fx) * e;
          f.y = f.fy + (to.y - f.fy) * e - Math.sin(q * Math.PI) * f.arc;
        }
        const flying = q > 0 && q < 1 && f.arc > 0;
        if (flying) { air.push(f); continue; }
        const a = L && !L.has(f.id) ? 0.16 : 1;
        ticket(ctx, f.x, f.y, to.tw, to.th, f.state, a, false, f.changed, f.id === hoverRef.current);
      }
      // tickets in the air are drawn last, above the stacks
      for (const f of air) {
        const to = spot(f.bin, f.slot);
        ticket(ctx, f.x, f.y, to.tw, to.th, f.state, 1, true, false, false);
      }
      if (moving) raf.current = requestAnimationFrame(render);
      else raf.current = 0;
    };
    draw.current = () => { if (!raf.current) raf.current = requestAnimationFrame(render); };

    const ro = new ResizeObserver(() => { fit(); render(); });
    ro.observe(c);
    return () => { ro.disconnect(); cancelAnimationFrame(raf.current); raf.current = 0; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const now = performance.now();
    const map = flies.current;
    const prevMost = most.current;
    most.current = Math.max(1, ...ORDER.map((st) => visits.filter((v) => v.state === st).length));
    const { w } = size.current;
    const idx = [0, 0, 0, 0, 0];
    let launched = 0;
    const moved = visits.filter((v) => { const f = map.get(v.id); return f && f.state !== v.state; }).length;
    visits.forEach((v, i) => {
      const bin = ORDER.indexOf(v.state);
      const slot = idx[bin]++;
      const f = map.get(v.id);
      if (!f) {
        // first load: the day arrives through the top, in the order it happened
        const to = spot(bin, slot);
        map.set(v.id, {
          id: v.id, state: v.state, label: v.label, changed: v.changed, bin, slot,
          x: w / 2, y: -30, fx: w / 2 + Math.sin(i * 1.7) * 40, fy: -30,
          t0: now + (reduce ? 0 : 120 + i * 5), dur: reduce ? 1 : 600, arc: reduce ? 0 : Math.max(20, (to.y + 30) * 0.08),
        });
        return;
      }
      const switched = f.state !== v.state;
      const shifted = f.bin !== bin || f.slot !== slot || prevMost !== most.current;
      f.label = v.label; f.changed = v.changed;
      if (!switched && !shifted) return;
      const from = { x: f.x, y: f.y };
      f.fx = from.x; f.fy = from.y;
      f.state = v.state; f.bin = bin; f.slot = slot;
      if (reduce) { f.t0 = now; f.dur = 1; f.arc = 0; return; }
      if (switched) {
        const to = spot(bin, slot);
        const dist = Math.hypot(to.x - from.x, to.y - from.y);
        f.t0 = now + launched++ * Math.min(8, 400 / Math.max(1, moved));
        f.dur = 460 + Math.min(240, dist * 0.5);
        f.arc = 24 + Math.min(80, Math.abs(to.x - from.x) * 0.25);
      } else {
        f.t0 = now + 60; f.dur = 320; f.arc = 0;
      }
    });
    draw.current();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visits]);

  useEffect(() => { draw.current(); }, [lit]);

  const pick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    for (const f of flies.current.values()) {
      const to = spot(f.bin, f.slot);
      if (mx >= f.x - 2 && mx <= f.x + to.tw + 2 && my >= f.y - 2 && my <= f.y + to.th + 2) return { f, x: f.x + to.tw / 2, y: f.y };
    }
    return null;
  };

  return (
    <div className={s.stacks}>
      <div className={s.board}>
        <canvas
          ref={cv}
          className={s.canvas}
          aria-hidden="true"
          onMouseMove={(e) => {
            const hit = pick(e);
            const id = hit?.f.id ?? null;
            if (id !== hoverRef.current) {
              hoverRef.current = id;
              setHover(hit ? { label: hit.f.label, x: hit.x, y: hit.y } : null);
              draw.current();
            }
          }}
          onMouseLeave={() => { hoverRef.current = null; setHover(null); draw.current(); }}
          onClick={(e) => { const hit = pick(e); if (hit) router.push(`/visits/${hit.f.id}`); }}
          style={{ cursor: hover ? "pointer" : "default" }}
        />
        {hover && (
          <p className={s.tip} style={{ left: hover.x, top: hover.y }} aria-hidden="true">{hover.label}</p>
        )}
      </div>
      <ol className={s.bins}>
        {ORDER.map((st, k) => (
          <li key={st} className={st === "turned" ? s.bad : st === "dropped" ? s.plain : s.money}>
            <b><Odometer value={String(counts[k])} label={`${counts[k]} ${STATE_WORDS[st].toLowerCase()}`} /></b>
            <span>{STATE_WORDS[st]}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function ticket(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, st: State, a: number, moving: boolean, changed: boolean, hot: boolean) {
  c.save();
  c.globalAlpha = a;
  const notch = w * 0.18;
  c.beginPath();
  c.moveTo(x, y);
  if (st === "toll") { c.lineTo(x + w * 0.6, y); c.lineTo(x + w, y + w * 0.4); } else c.lineTo(x + w, y);
  c.lineTo(x + w, y + h * 0.45);
  c.arc(x + w, y + h * 0.5, notch, -Math.PI / 2, Math.PI / 2, true);
  c.lineTo(x + w, y + h);
  c.lineTo(x, y + h);
  c.lineTo(x, y + h * 0.55);
  c.arc(x, y + h * 0.5, notch, Math.PI / 2, -Math.PI / 2, true);
  c.closePath();
  c.fillStyle = st === "bought" ? PAPER : INK;
  c.fill();
  c.lineWidth = 1;
  c.strokeStyle = hot ? IRIS : st === "turned" ? BAD : st === "dropped" ? MUTED : moving && PAYS.has(st) ? BRASS : PAPER;
  c.stroke();
  if (st === "toll") { c.strokeStyle = BRASS; c.lineWidth = 1.4; c.beginPath(); c.moveTo(x + w * 0.6, y); c.lineTo(x + w, y + w * 0.4); c.stroke(); }
  if (st === "carried" || st === "bought") {
    c.fillStyle = HOLE;
    c.beginPath(); c.arc(x + w / 2, y + h * 0.26, w * 0.19, 0, Math.PI * 2); c.fill();
    c.strokeStyle = BRASS; c.lineWidth = 1; c.stroke();
  }
  if (changed) {
    // it ends differently from today: a fine line under it
    c.fillStyle = PAPER;
    c.fillRect(x + w * 0.15, y + h + 1.5, w * 0.7, 1);
  }
  c.restore();
}
