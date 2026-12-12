"use client";
import { useEffect, useRef } from "react";
import { COLORS, PixelView, agentPixels, bayer, building, ditherRect, hash, rect, text, textWidth } from "@/components/street/pixel";

/**
 * The standoff as one street at night: Muse walks up to Amazon's door, gets the refusal page,
 * and walks off to Walmart, Target or Best Buy instead (GeekWire, Axios; see the record below).
 * Drawn as pixel art, 3 world units (of 900 x 560) to an art pixel.
 */
const WW = 900;
const WH = 560;
const GY = 470; // the pavement
const AMAZON = { x: 560, w: 330, top: 150, door: 720 };
const SHOPS = [
  { name: "Walmart", x: 382, door: 452 },
  { name: "Target", x: 214, door: 284 },
  { name: "Best Buy", x: 46, door: 116 },
];
const SHOP_H = 176;
const LOOP = 12.5;
const STOP = 652; // where Muse stands at Amazon's door

type C = CanvasRenderingContext2D;

function clamp(x: number, a = 0, b = 1) { return Math.max(a, Math.min(b, x)); }
function easeInOut(x: number) { return x < 0.5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2; }
function easeOut(x: number) { const k = clamp(x); return 1 - (1 - k) ** 3; }

/** Where Muse is, and what the street is doing, at time t in the loop. */
function pose(t: number, n: number) {
  const shop = SHOPS[n % SHOPS.length];
  const tt = t % LOOP;
  let x: number, alpha = 1, notice = 0, refuse = 0, shopDoor = 0, walking = true;
  if (tt < 3.6) {
    x = -70 + (STOP + 70) * easeInOut(tt / 3.6);
  } else if (tt < 6.4) {
    x = STOP; walking = false;
    refuse = easeOut((tt - 3.9) / 0.3);
    notice = easeOut((tt - 4.0) / 0.5);
  } else if (tt < 9.6) {
    const q = easeInOut((tt - 6.4) / 3.2);
    x = STOP + (shop.door - STOP) * q;
    refuse = 1 - clamp((tt - 6.4) / 0.8);
    notice = 1 - clamp((tt - 6.4) / 0.5);
    shopDoor = easeOut((tt - 8.8) / 0.5);
  } else {
    x = shop.door; walking = false;
    shopDoor = 1 - clamp((tt - 10.8) / 0.6);
    alpha = 1 - clamp((tt - 9.75) / 0.3);
  }
  return { x, alpha, notice, refuse, shopDoor, walking, shop };
}

// one art pixel is 3 world units here
const U = 3;
const a = (v: number) => Math.round(v / U);
const G = a(GY);

/** The still street: sky, skyline, pavement, the four facades. Painted once per size. */
function paintStill(c: C, x0: number, w: number, h: number) {
  ditherRect(c, x0, 0, w, G, COLORS.sky, (_x, y) => y / G);
  for (let i = 0; i < 50; i++) rect(c, x0 + Math.floor(hash(i, 5) * w), Math.floor(hash(i, 9) * G * 0.5), 1, 1, hash(i, 2) > 0.8 ? "#9aa3bd" : "#3c4560");
  let bx = x0 - 10, k = 0;
  while (bx < x0 + w + 10) {
    const bw = 14 + Math.floor(hash(k, 1) * 24), bh = 30 + Math.floor(hash(k, 2) * 50);
    rect(c, bx, G - 8 - bh, bw, bh + 8, COLORS.far[k % 2]);
    for (let wy = G - bh; wy < G - 12; wy += 5) for (let wx = bx + 2; wx < bx + bw - 2; wx += 4)
      if (hash(wx, wy) > 0.9) rect(c, wx, wy, 2, 2, "#3a2c1a");
    bx += bw + 2; k++;
  }
  rect(c, x0, G, w, h - G, COLORS.pave[0]);
  ditherRect(c, x0, G, w, 18, COLORS.pave, (_x, y) => 0.85 - (y - G) / 26);
  rect(c, x0, G, w, 1, COLORS.stone[2]);
  rect(c, x0, G + 18, w, 1, COLORS.stone[1]);
  for (let x = Math.floor(x0 / 24) * 24; x < x0 + w; x += 24) rect(c, x, G + 1, 1, 17, COLORS.pave[0]);

  for (let bx = a(46) - 4 - 56; bx > x0 - 60; bx -= 60) building(c, bx, bx + 56, G - 50 - Math.floor(hash(bx, 1) * 30), 0, G - 6);
  for (let bx = a(AMAZON.x + AMAZON.w) + 4; bx < x0 + w + 60; bx += 60) building(c, bx, bx + 56, G - 60 - Math.floor(hash(bx, 2) * 30), 0, G - 6);
  for (const sh of SHOPS) {
    const x = a(sh.x), top = a(GY - SHOP_H);
    building(c, x, x + a(150), top, 0, G - 42);
    rect(c, x + 4, top + 5, a(150) - 8, 11, COLORS.out);
    rect(c, x + 5, top + 6, a(150) - 10, 9, "#10141f");
    const tw = textWidth(sh.name);
    text(c, sh.name, x + Math.round(a(150) / 2 - tw / 2), top + 8, COLORS.paper);
  }
  const A = { x: a(AMAZON.x), x1: a(AMAZON.x + AMAZON.w), top: a(AMAZON.top) };
  building(c, A.x, A.x1, A.top, 1, G - 64);
  for (const px of [A.x, A.x1 - 4]) { rect(c, px, A.top, 4, G - A.top, COLORS.stone[1]); rect(c, px, A.top, 1, G - A.top, COLORS.stone[2]); }
  rect(c, A.x - 3, A.top - 3, A.x1 - A.x + 6, 3, COLORS.stone[2]);
  const sw = textWidth("AMAZON", 2) + 12, sx = Math.round((A.x + A.x1) / 2 - sw / 2);
  rect(c, sx, A.top + 6, sw, 15, COLORS.out);
  rect(c, sx + 1, A.top + 7, sw - 2, 13, "#10141f");
  text(c, "AMAZON", sx + 6, A.top + 9, COLORS.warm[5], 2);
}

/** A shop window, lit warm with shelves of goods. */
function window_(c: C, x: number, y: number, w: number, h: number) {
  rect(c, x - 1, y - 1, w + 2, h + 2, COLORS.out);
  ditherRect(c, x, y, w, h, COLORS.warm, (_x, yy) => 0.38 + ((yy - y) / h) * 0.45);
  for (let sy = y + 10; sy < y + h; sy += 11) {
    rect(c, x, sy, w, 1, COLORS.warm[1]);
    for (let gx = x + 1; gx < x + w - 2; gx += 3 + Math.floor(hash(gx, sy) * 3)) {
      const gh = 2 + Math.floor(hash(sy, gx) * 5);
      rect(c, gx, sy - gh, 2, gh, hash(gx, sy + 3) > 0.5 ? "#5a3a24" : "#2c3a38");
    }
  }
  rect(c, x + Math.floor(w / 2), y, 1, h, COLORS.out);
  rect(c, x - 2, y + h + 1, w + 4, 1, COLORS.stone[3]);
}

/** A sliding door: open 0..1, with light spilling out. */
function door(c: C, x: number, w: number, h: number, open: number, red: number) {
  const y = G - h;
  rect(c, x - 2, y - 2, w + 4, h + 2, COLORS.stone[2]);
  rect(c, x - 1, y - 1, w + 2, h + 1, COLORS.out);
  if (open > 0.02) ditherRect(c, x, y, w, h, COLORS.warm, (_x, yy) => 0.5 + 0.45 * open * ((yy - y) / h));
  else rect(c, x, y, w, h, COLORS.glass[0]);
  const slide = Math.round((w / 2 - 1) * open);
  for (const [lx, lw] of [[x, w / 2 - slide], [x + w / 2 + slide, w / 2 - slide]]) {
    if (lw <= 0) continue;
    rect(c, lx, y, lw, h, COLORS.glass[1]);
    rect(c, lx + 1, y + 2, Math.max(0, lw - 2), Math.round(h * 0.5), "#1a2234");
  }
  for (let yy = G + 1; yy < G + 14; yy++) for (let xx = Math.round(x - (yy - G)); xx < x + w + (yy - G); xx++)
    if (bayer(xx, yy) < (0.08 + 0.45 * open) * (1 - (yy - G) / 14)) rect(c, xx, yy, 1, 1, COLORS.warm[3]);
  if (red > 0) {
    rect(c, x - 4, y + Math.round(h * 0.46), w + 8, 1, COLORS.red[2]);
    for (let yy = -4; yy <= 4; yy++) for (let xx = -6; xx < w + 6; xx++)
      if (bayer(x + xx, y + h * 0.46 + yy) < red * 0.35 * (1 - Math.abs(yy) / 5)) rect(c, x + xx, Math.round(y + h * 0.46) + yy, 1, 1, COLORS.red[1]);
  }
}

function live(c: C, t: number, n: number) {
  const p = pose(t, n);
  for (const sh of SHOPS) {
    const x = a(sh.x);
    window_(c, x + 4, G - 37, 12, 24);
    window_(c, x + 34, G - 37, 12, 24);
    door(c, a(sh.door) - 7, 14, 30, sh === p.shop ? p.shopDoor : 0, 0);
  }
  window_(c, a(AMAZON.x + 26), G - 57, 25, 50);
  window_(c, a(AMAZON.x + AMAZON.w - 100), G - 57, 25, 50);
  door(c, a(AMAZON.door) - 15, 30, 50, 0, 0.4 + 0.6 * p.refuse);

  if (p.alpha > 0) {
    const fx = a(p.x) - 4;
    const step = p.walking ? Math.floor(p.x / 9) % 4 : 1;
    c.globalAlpha = p.alpha;
    rect(c, fx + 1, G, 7, 1, "rgba(0,0,0,0.55)");
    for (const [px, py, col] of agentPixels("orbit", step, { lit: true })) { c.fillStyle = col; c.fillRect(fx + px, G + py, 1, 1); }
    const tw = textWidth("MUSE");
    text(c, "MUSE", a(p.x) - Math.floor(tw / 2), G + 4, COLORS.paper);
    c.globalAlpha = 1;
  }

  if (p.notice > 0.01) {
    const w = 56, h = 26;
    const nx = a(AMAZON.door) - w / 2, ny = G - 50 - 6 - h + Math.round((1 - p.notice) * 3);
    c.globalAlpha = p.notice;
    rect(c, nx + 1, ny + 1, w, h, "rgba(0,0,0,0.5)");
    rect(c, nx, ny, w, h, COLORS.paper);
    rect(c, nx, ny, 1, h, COLORS.red[2]);
    // words from the refusal page Amazon showed (GeekWire, Axios)
    text(c, "UNAUTHORIZED", nx + 4, ny + 3, COLORS.red[2]);
    text(c, "AI AGENT", nx + 4, ny + 9, COLORS.ink);
    for (let i = 0; i < 3; i++) rect(c, nx + 4, ny + 17 + i * 3, 30 - i * 7, 1, "#9a968c");
    c.globalAlpha = 1;
  }
  return p;
}

export function ShutDoor({ className }: { className?: string }) {
  const cv = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = cv.current!;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const view = new PixelView(canvas);
    const still = document.createElement("canvas");
    let offX = 0, offY = 0;
    let t = 0.6, n = 0, last = 0, raf = 0, seen = true;

    const fit = () => {
      const r = canvas.getBoundingClientRect();
      // a phone closes in on Amazon and the shops beside it
      const phone = r.width < 720;
      // the picture needs Amazon's roof to the kerb: world 120 to 530
      view.fit((phone ? 640 : WW) / U, phone ? Infinity : 140);
      offX = phone ? view.w - a(890) : Math.round((view.w - a(WW)) / 2);
      offY = view.h - a(WH);
      still.width = view.w; still.height = view.h;
      const sc = still.getContext("2d")!;
      sc.setTransform(1, 0, 0, 1, offX, offY);
      paintStill(sc, -offX, view.w, view.h - offY);
    };
    const draw = () => {
      const c = view.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = COLORS.sky[0];
      c.fillRect(0, 0, view.w, view.h);
      c.drawImage(still, 0, 0);
      c.setTransform(1, 0, 0, 1, offX, offY);
      live(c, t, n);
      view.show();
    };
    const frame = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const before = Math.floor(t / LOOP);
      t += dt;
      if (Math.floor(t / LOOP) !== before) n++;
      draw();
      raf = seen && !document.hidden ? requestAnimationFrame(frame) : 0;
    };
    const start = () => {
      if (reduce.matches) { t = 5.2; draw(); return; }
      if (!raf && seen && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); }
    };
    fit();
    start();
    if (reduce.matches) draw();
    const ro = new ResizeObserver(() => { fit(); draw(); });
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; start(); });
    io.observe(canvas);
    const vis = () => start();
    document.addEventListener("visibilitychange", vis);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", vis);
    };
  }, []);

  return (
    <canvas
      ref={cv}
      className={className}
      role="img"
      aria-label="Meta's Muse agent walks up to Amazon's door, is shown the refusal page, and walks off to shop at Walmart, Target or Best Buy instead."
    />
  );
}
