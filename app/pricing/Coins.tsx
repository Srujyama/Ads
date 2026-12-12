"use client";
import { useEffect, useRef } from "react";

// The street's palette (components/street/art.ts): hairlines on ink, brass for money.
const INK = "#0a0d14";
const HOLE = "#07090e";
const PAPER = "#ece8df";
const BRASS = "#d6a446";
const LINE = "rgba(150, 162, 186, 0.34)";
const LINE_2 = "rgba(150, 162, 186, 0.18)";
const LINE_3 = "rgba(150, 162, 186, 0.5)";
/** Where the trays sit, as fractions of the width. The amounts under the canvas use the same split. */
export const TRAY = { you: [0, 0.68], eye: [0.76, 1] } as const;

/**
 * One visit's money as one-cent coins. They drop through the slot onto a splitter: about one coin in
 * eight goes to Eyeball's tray, the rest to yours. When the split leaves a fraction of a cent, the
 * last coin stops on the blade and is cut in two. `onLand` reports cents landed in each tray so
 * the amounts under the trays can count up as the coins arrive.
 */
export function Coins({
  cents, fee, run, onLand,
}: { cents: number; fee: number; run: string; onLand: (you: number, eye: number) => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const land = useRef(onLand);
  useEffect(() => { land.current = onLand; }, [onLand]);

  useEffect(() => {
    const c = cv.current!;
    const ctx = c.getContext("2d")!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let w = 0, h = 0;
    const fit = () => {
      const r = c.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      c.width = Math.round(r.width * dpr);
      c.height = Math.round(r.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      w = r.width; h = r.height;
    };
    fit();

    // Which coin goes where. E whole coins to Eyeball, spread evenly; a fraction f cuts the last coin.
    const N = Math.round(cents);
    const exact = N * fee;
    const E = Math.floor(exact + 1e-9);
    const f = Math.round((exact - E) * 1000) / 1000;
    const M = f > 0 ? N - 1 : N;
    const side: ("you" | "eye" | "cut")[] = [];
    for (let i = 0; i < M; i++) side.push(Math.floor(((i + 1) * E) / M) > Math.floor((i * E) / M) ? "eye" : "you");
    if (f > 0) side.push("cut");

    // Geometry, recomputed from the canvas size each frame.
    const geo = () => {
      const narrow = w < 520;
      const youCols = narrow ? 12 : 24, eyeCols = narrow ? 4 : 6;
      // the trays' inner edges, inset from their walls
      const youX0 = w * TRAY.you[0] + 6, youX1 = w * TRAY.you[1] - 6, eyeX0 = w * TRAY.eye[0] + 6, eyeX1 = w * TRAY.eye[1] - 6;
      const r = Math.min((youX1 - youX0) / youCols, (eyeX1 - eyeX0) / eyeCols) / 2 - 1;
      const floor = h - 6;
      const mid = w * (TRAY.you[1] + TRAY.eye[0]) / 2;
      const blade = { x: mid, y: h * 0.34 };
      return { youCols, eyeCols, youX0, youX1, eyeX0, eyeX1, r, floor, blade, slot: { x: mid, y: 16 } };
    };
    const seat = (tray: "you" | "eye", k: number) => {
      const g = geo();
      const cols = tray === "you" ? g.youCols : g.eyeCols;
      const x0 = tray === "you" ? g.youX0 : g.eyeX0;
      const x1 = tray === "you" ? g.youX1 : g.eyeX1;
      const pitch = (x1 - x0) / cols;
      const col = k % cols, row = Math.floor(k / cols);
      return { x: x0 + pitch * (col + 0.5), y: g.floor - 3 - g.r - row * (g.r * 2 + 2) };
    };

    type Coin = { tray: "you" | "eye"; k: number; t0: number; part: number; from?: { x: number; y: number }; landed: boolean };
    const coins: Coin[] = [];
    const counts = { you: 0, eye: 0 };
    const gap = Math.max(14, Math.min(60, 1500 / Math.max(1, N)));
    const start = 250; // ms after the till comes into view
    let base = Infinity;
    side.forEach((sd, i) => {
      const t0 = start + i * gap;
      if (sd === "cut") {
        coins.push({ tray: "eye", k: counts.eye++, t0, part: f, landed: false });
        coins.push({ tray: "you", k: counts.you++, t0, part: 1 - f, landed: false });
      } else coins.push({ tray: sd, k: counts[sd]++, t0, part: 1, landed: false });
    });
    const DROP = 380, SLIDE = 420, HOLD = 900;
    const sum = { you: 0, eye: 0 };

    const pos = (cn: Coin, now: number, cut: boolean) => {
      const g = geo();
      const dt = now - cn.t0;
      if (dt < 0) return null;
      const top = g.blade.y - g.r;
      if (dt < DROP) { const q = dt / DROP; return { x: g.slot.x, y: g.slot.y + (top - g.slot.y) * q * q, phase: "drop" as const }; }
      const hold = cut ? HOLD : 0;
      if (dt < DROP + hold) return { x: g.blade.x, y: top, phase: "hold" as const };
      const to = seat(cn.tray, cn.k);
      const q = (dt - DROP - hold) / SLIDE;
      if (q >= 1) return { x: to.x, y: to.y, phase: "seat" as const };
      const e = 1 - Math.pow(1 - q, 3);
      const sx = g.blade.x + (cn.tray === "you" ? -g.r * 1.4 : g.r * 1.4);
      const arc = Math.sin(q * Math.PI) * (cn.tray === "you" ? 48 : 20);
      return { x: sx + (to.x - sx) * e, y: top + (to.y - top) * q * q - arc, phase: "slide" as const, q };
    };

    let raf = 0;
    let running = true;
    const render = () => {
      const now = reduce ? Infinity : performance.now() - base;
      const g = geo();
      ctx.clearRect(0, 0, w, h);
      // the trays: open hairline boxes, a firmer floor
      const wall = 44;
      for (const [x0, x1] of [[w * TRAY.you[0] + 0.5, w * TRAY.you[1] - 0.5], [w * TRAY.eye[0] + 0.5, w * TRAY.eye[1] - 0.5]]) {
        ctx.strokeStyle = LINE; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(x0, g.floor - wall); ctx.lineTo(x0, g.floor + 0.5); ctx.moveTo(x1, g.floor + 0.5); ctx.lineTo(x1, g.floor - wall); ctx.stroke();
        ctx.strokeStyle = LINE_3;
        ctx.beginPath(); ctx.moveTo(x0, Math.round(g.floor) + 0.5); ctx.lineTo(x1, Math.round(g.floor) + 0.5); ctx.stroke();
      }
      // the guide from the slot to the blade, and the two chutes off it
      ctx.strokeStyle = LINE_2; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(Math.round(g.slot.x) + 0.5, g.slot.y + 6); ctx.lineTo(Math.round(g.blade.x) + 0.5, g.blade.y - 4);
      ctx.moveTo(g.blade.x - 10, g.blade.y + 30); ctx.quadraticCurveTo(g.blade.x - 60, g.floor - wall - 40, (g.youX0 + g.youX1) / 2 + (g.youX1 - g.youX0) * 0.3, g.floor - wall - 8);
      ctx.moveTo(g.blade.x + 10, g.blade.y + 30); ctx.quadraticCurveTo(g.blade.x + 40, g.floor - wall - 30, (g.eyeX0 + g.eyeX1) / 2, g.floor - wall - 8);
      ctx.stroke();
      // the slot the coins come through: a plate with a brass slit, like the store's toll slot
      ctx.fillStyle = INK;
      ctx.fillRect(g.slot.x - 26, g.slot.y - 10, 52, 16);
      ctx.strokeStyle = LINE; ctx.strokeRect(Math.round(g.slot.x - 26) + 0.5, g.slot.y - 9.5, 52, 16);
      ctx.fillStyle = BRASS;
      ctx.fillRect(g.slot.x - 14, g.slot.y - 3, 28, 2);
      // the splitter blade, in hairline
      ctx.fillStyle = HOLE; ctx.strokeStyle = LINE_3;
      ctx.beginPath();
      ctx.moveTo(g.blade.x, g.blade.y - 2);
      ctx.lineTo(g.blade.x + 8, g.blade.y + 32);
      ctx.lineTo(g.blade.x - 8, g.blade.y + 32);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      let busy = false;
      let changed = false;
      for (const cn of coins) {
        const cut = cn.part < 1;
        const p = reduce ? { ...seat(cn.tray, cn.k), phase: "seat" as const } : pos(cn, now, cut);
        if (!p) { busy = true; continue; }
        if (p.phase !== "seat") busy = true;
        else if (!cn.landed) { cn.landed = true; sum[cn.tray] += cn.part; changed = true; }
        // a cut coin waiting on the blade is drawn whole once, with the cut line across it
        if (cut && p.phase === "hold") {
          if (cn.tray === "eye") {
            const since = now - cn.t0 - DROP;
            const R = g.r * Math.min(1.6, 1 + since / 300);
            coin(ctx, p.x, p.y - (R - g.r), R, 1, null);
            if (since > HOLD * 0.45) {
              p.y -= R - g.r;
              const a0 = -Math.PI / 2;
              ctx.strokeStyle = PAPER; ctx.lineWidth = 1;
              ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(a0) * R * 1.25, p.y + Math.sin(a0) * R * 1.25);
              const a1 = a0 + Math.PI * 2 * cn.part;
              ctx.moveTo(p.x, p.y); ctx.lineTo(p.x + Math.cos(a1) * R * 1.25, p.y + Math.sin(a1) * R * 1.25);
              ctx.stroke();
            }
          }
          continue;
        }
        if (cut && p.phase === "drop") { if (cn.tray === "eye") coin(ctx, p.x, p.y, g.r, 1, null); continue; } // the pair falls as one coin
        const grow = cut && p.phase === "slide" ? 1 + 0.6 * (1 - p.q) : 1;
        coin(ctx, p.x, p.y, g.r * grow, cn.part, cut ? (cn.tray === "eye" ? "first" : "rest") : null);
      }
      if (changed) land.current(Math.round(sum.you * 1000) / 1000, Math.round(sum.eye * 1000) / 1000);
      running = busy && !reduce && base !== Infinity;
      if (running) raf = requestAnimationFrame(render);
    };
    land.current(0, 0);
    // The coins wait until you can see the till, then drop.
    const go = () => { if (base === Infinity) { base = performance.now(); raf = requestAnimationFrame(render); } };
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { go(); io.disconnect(); } }, { threshold: 0.5 });
    if (reduce) { running = false; render(); } else { io.observe(c); render(); }
    const ro = new ResizeObserver(() => { fit(); if (!running || base === Infinity) render(); });
    ro.observe(c);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); };
  }, [cents, fee, run]);

  return <canvas ref={cv} className="coins" aria-hidden="true" style={{ width: "100%", height: "100%", display: "block" }} />;
}

/** A one-cent coin seen from above, flat brass with a fine inner ring. A part of one is drawn as its wedge. */
function coin(c: CanvasRenderingContext2D, x: number, y: number, r: number, part: number, which: "first" | "rest" | null) {
  c.save();
  c.fillStyle = BRASS;
  c.beginPath();
  if (which) {
    // the Eyeball piece is the wedge from the top, clockwise; your piece is the rest
    const a0 = -Math.PI / 2;
    const span = Math.PI * 2 * part;
    const start = which === "first" ? a0 : a0 + Math.PI * 2 * (1 - part);
    c.moveTo(x, y);
    c.arc(x, y, r, start, start + span);
    c.closePath();
  } else c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  if (!which && r > 4) {
    c.strokeStyle = "rgba(255, 236, 190, 0.6)"; c.lineWidth = 0.8;
    c.beginPath(); c.arc(x, y, r * 0.66, 0, Math.PI * 2); c.stroke();
  }
  c.restore();
}
