/**
 * The street as pixel art, seen straight on: brick, lit windows, a pixel lens over the agent door,
 * agents that step on whole pixels. One art pixel is 4 world units (the engine's units). Everything is
 * drawn into a small canvas in art pixels and scaled up by a whole number, so edges stay crisp.
 * The still parts (sky, skyline, buildings) are painted once per size into a cache.
 */
import { DOOR, EYE, GROUND, SLOT, WINDOW, LOOK, type Kind } from "./art";

export const ART = 4; // world units per art pixel

type C = CanvasRenderingContext2D;

// ---- palette (night). Ramps run dark to light. ----
const P = {
  sky: ["#05070b", "#080b12", "#0b0f19", "#0f1421", "#131a2a"],
  far: ["#0b0f18", "#0e1320", "#121828"],
  brick: ["#151a27", "#1a2030", "#20283b", "#283149"],
  stone: ["#1d2434", "#262f44", "#323c55", "#46516e"],
  out: "#07090e",
  warm: ["#2a1e12", "#4a341b", "#7a5527", "#b07c3a", "#dcaa5c", "#f3d69c"],
  glass: ["#0a0d14", "#101521", "#161d2d"],
  pave: ["#0c1018", "#10151f", "#141a26", "#1a2130"],
  brass: ["#6e4f1c", "#a87a2c", "#d6a446", "#f0cc7a"],
  mint: ["#173d35", "#2f6f5f", "#5fb79d", "#86dcc0", "#c8f5e6"],
  red: ["#4a1c18", "#8f3a31", "#e2695c", "#f3a69b"],
  paper: "#ece8df",
  ink: "#151820",
};

// ---- a 3x5 pixel font ----
const GLYPHS: Record<string, string> = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111",
  F: "111100110100100", G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010",
  K: "101101110101101", L: "100100100100111", M: "101111111101101", N: "110101101101101", O: "010101101101010",
  P: "110101110100100", Q: "010101101110011", R: "110101110101101", S: "011100010001110", T: "111010010010010",
  U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101", Y: "101101010010010",
  Z: "111001010100111", "0": "111101101101111", "1": "010110010010111", "2": "110001010100111", "3": "110001010001110",
  "4": "101101111001001", "5": "111100110001110", "6": "011100111101111", "7": "111001010010010", "8": "111101111101111",
  "9": "111101111001110", "+": "000010111010000", "-": "000000111000000", ".": "000000000000010", ",": "000000000010100",
  "$": "011110010011110", "¢": "010111100111010", ":": "000010000010000", "'": "010010000000000", " ": "000000000000000",
};

/** Width in art pixels of a string at a given size. */
export function textWidth(s: string, size = 1) {
  return s.length * 4 * size - size;
}

/** Draw pixel text with its top-left at (x, y). */
export function text(c: C, s: string, x: number, y: number, color: string, size = 1) {
  c.fillStyle = color;
  let cx = Math.round(x);
  const cy = Math.round(y);
  for (const ch of s.toUpperCase()) {
    const g = GLYPHS[ch] ?? GLYPHS[" "];
    for (let i = 0; i < 15; i++) if (g[i] === "1") c.fillRect(cx + (i % 3) * size, cy + Math.floor(i / 3) * size, size, size);
    cx += 4 * size;
  }
}

// ---- helpers ----
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x: number, y: number) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;
function hash(x: number, y: number) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const A = (w: number) => Math.round(w / ART);

export function rect(c: C, x: number, y: number, w: number, h: number, color: string) {
  c.fillStyle = color;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

/** A ramp chosen per pixel with ordered dither: t in 0..1 across the ramp. */
export function ditherRect(c: C, x0: number, y0: number, w: number, h: number, ramp: string[], t: (x: number, y: number) => number, ox = 0) {
  for (let y = y0; y < y0 + h; y++) {
    let run = -1, runColor = "";
    for (let x = x0; x <= x0 + w; x++) {
      let col = "";
      if (x < x0 + w) {
        const v = Math.max(0, Math.min(0.999, t(x, y))) * (ramp.length - 1);
        const i = Math.floor(v) + (v - Math.floor(v) > bayer(x + ox, y) ? 1 : 0);
        col = ramp[Math.min(ramp.length - 1, i)];
      }
      if (col !== runColor) {
        if (run >= 0 && runColor) { c.fillStyle = runColor; c.fillRect(run, y, x - run, 1); }
        run = x; runColor = col;
      }
    }
  }
}

// ---- the scene's geometry, in art pixels ----
const G = A(GROUND); // pavement line
const STORE = { x0: A(790), x1: A(1330), top: A(318) };
const HOME = { x0: A(1366), x1: A(1640), top: A(404) };
const WIN_L = { x0: A(826), x1: A(948) }, WIN_R = { x0: A(1172), x1: A(1294) }, WIN_Y = { y0: A(548), y1: A(704) };
const DR = { x0: A(DOOR.x), x1: A(DOOR.x + DOOR.w), top: A(DOOR.top) };
const LENS = { x: A(EYE.x), y: A(EYE.y) + 2, r: 13 };
const SL = { x: A(SLOT.x), y: A(SLOT.y) };
const WN = { x: A(WINDOW.x), y: A(WINDOW.y) };

const NEIGH = [
  { x0: A(150), x1: A(372), top: A(440), tone: 0 },
  { x0: A(380), x1: A(592), top: A(390), tone: 1 },
  { x0: A(600), x1: A(772), top: A(344), tone: 0 },
];

/**
 * Paint the still layer: sky, moon, skyline, neighbours, the store's walls and sign, the home.
 * (x0, w) is the visible art range in scene coordinates; the cache is drawn at that offset.
 */
export function paintStatic(c: C, x0: number, y0: number, w: number, h: number) {
  // sky
  ditherRect(c, x0, y0, w, G - y0, P.sky, (_x, y) => (y - y0) / (G - y0) * 1.05);
  for (let i = 0; i < 70; i++) {
    const sx = x0 + Math.floor(hash(i, 3) * w), sy = y0 + Math.floor(hash(i, 7) * (G - y0) * 0.55);
    rect(c, sx, sy, 1, 1, hash(i, 11) > 0.8 ? "#9aa3bd" : "#4a5470");
  }
  // moon, with a soft ring
  const mx = A(1240), my = A(150);
  for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) {
    const d = Math.hypot(x, y);
    if (d < 9.5 && d > 5.5 && bayer(mx + x, my + y) < (9.5 - d) / 12) rect(c, mx + x, my + y, 1, 1, "#1a2235");
  }
  for (let y = -5; y <= 5; y++) for (let x = -5; x <= 5; x++) {
    const d = Math.hypot(x, y);
    if (d <= 5.2) rect(c, mx + x, my + y, 1, 1, Math.hypot(x + 2, y + 1) < 4.6 ? "#d9dbe6" : "#9ea4b8");
  }
  rect(c, mx + 1, my - 1, 1, 1, "#9ea4b8");
  rect(c, mx - 2, my + 2, 2, 1, "#b3b8c9");

  // far skyline
  let bx = x0 - 20, k = 0;
  while (bx < x0 + w + 20) {
    const bw = 16 + Math.floor(hash(k, 1) * 30), bh = 28 + Math.floor(hash(k, 2) * 70);
    const top = G - 10 - bh;
    rect(c, bx, top, bw, bh + 10, P.far[k % 2]);
    if (hash(k, 4) > 0.6) rect(c, bx + Math.floor(bw / 2), top - 6, 1, 6, P.far[2]);
    for (let wy = top + 4; wy < G - 14; wy += 5) for (let wx = bx + 2; wx < bx + bw - 2; wx += 4)
      if (hash(wx, wy) > 0.9) rect(c, wx, wy, 2, 2, hash(wy, wx) > 0.5 ? "#3a2c1a" : "#2a2416");
    bx += bw + 1 + Math.floor(hash(k, 3) * 6);
    k++;
  }

  // pavement and road
  rect(c, x0, G, w, h, P.pave[0]);
  ditherRect(c, x0, G, w, 18, P.pave, (_x, y) => 0.85 - (y - G) / 26);
  rect(c, x0, G, w, 1, P.stone[2]);
  rect(c, x0, G + 18, w, 1, P.stone[1]);
  rect(c, x0, G + 19, w, 2, "#090c12");
  for (let x = Math.floor(x0 / 24) * 24; x < x0 + w; x += 24) rect(c, x, G + 1, 1, 17, P.pave[0]);
  for (let x = Math.floor(x0 / 40) * 40; x < x0 + w; x += 40) rect(c, x + 6, G + 30, 14, 1, "#222a3a");

  // neighbours: brick with lit and dark windows
  for (const n of NEIGH) building(c, n.x0, n.x1, n.top, n.tone);
  // street lamp
  const lx = A(540);
  rect(c, lx, A(480), 1, G - A(480), P.stone[2]);
  rect(c, lx - 1, G - 3, 3, 3, P.stone[1]);
  rect(c, lx, A(480), 7, 1, P.stone[2]);
  rect(c, lx + 5, A(480) + 1, 4, 1, P.warm[5]);
  for (let y = A(480) + 2; y < G; y++) {
    const half = (y - A(480)) * 0.42;
    for (let x = Math.round(lx + 7 - half); x <= lx + 7 + half; x++) {
      const t = 0.22 * (1 - (y - A(480)) / (G - A(480) + 10));
      if (bayer(x, y) < t) rect(c, x, y, 1, 1, P.warm[2]);
    }
  }

  storeWalls(c);
  homeWalls(c);
}

export function building(c: C, x0: number, x1: number, top: number, tone: number, windowsTo = G - 14) {
  for (let y = top; y < G; y++) {
    for (let x = x0; x < x1; x++) {
      const row = Math.floor((y - top) / 2);
      const off = row % 2 ? 2 : 0;
      const mortar = (y - top) % 2 === 1 || (x - x0 + off) % 4 === 0;
      c.fillStyle = mortar ? P.brick[0] : P.brick[1 + ((hash(Math.floor((x + off) / 4), row) * 3) | 0) % 2 + tone * 0];
      c.fillRect(x, y, 1, 1);
    }
  }
  rect(c, x0, top, x1 - x0, 2, P.stone[1]);
  rect(c, x0 - 1, top - 1, x1 - x0 + 2, 1, P.stone[2]);
  for (let y = top + 6; y < windowsTo; y += 12) {
    for (let x = x0 + 5; x < x1 - 8; x += 10) {
      const lit = hash(x, y) > 0.72;
      rect(c, x - 1, y - 1, 6, 9, P.out);
      if (lit) {
        ditherRect(c, x, y, 4, 7, P.warm, (_, yy) => 0.45 + (yy - y) / 14);
        rect(c, x, y + 3, 4, 1, P.warm[1]);
      } else {
        rect(c, x, y, 4, 7, P.glass[1]);
        rect(c, x, y, 1, 1, P.glass[2]);
      }
      rect(c, x - 1, y + 7, 6, 1, P.stone[1]);
    }
  }
}

function storeWalls(c: C) {
  const { x0, x1, top } = STORE;
  // facade: stone with a brick field
  for (let y = top; y < G; y++) for (let x = x0; x < x1; x++) {
    const row = Math.floor((y - top) / 2);
    const off = row % 2 ? 2 : 0;
    const mortar = (y - top) % 2 === 1 || (x - x0 + off) % 5 === 0;
    c.fillStyle = mortar ? P.brick[1] : P.brick[2 + (hash(Math.floor((x + off) / 5), row) > 0.7 ? 1 : 0)];
    c.fillRect(x, y, 1, 1);
  }
  // cornice and parapet
  rect(c, x0 - 3, top - 3, x1 - x0 + 6, 3, P.stone[2]);
  rect(c, x0 - 3, top - 3, x1 - x0 + 6, 1, P.stone[3]);
  rect(c, x0 - 2, top, x1 - x0 + 4, 2, P.stone[1]);
  for (let x = x0; x < x1; x += 4) rect(c, x, top + 2, 2, 1, P.stone[1]);
  // pilasters
  for (const px of [x0, x1 - 4]) { rect(c, px, top, 4, G - top, P.stone[1]); rect(c, px, top, 1, G - top, P.stone[2]); }
  // the sign board
  const sy = top + 4, sw = textWidth("HALDEN GOODS", 2) + 12;
  const sx = Math.round((x0 + x1) / 2 - sw / 2);
  rect(c, sx, sy, sw, 15, P.out);
  rect(c, sx + 1, sy + 1, sw - 2, 13, "#10141f");
  rect(c, sx, sy + 15, sw, 1, P.stone[2]);
  text(c, "HALDEN GOODS", sx + 6, sy + 3, P.warm[5], 2);
  // lens housing (a stone ring; the lens is drawn live)
  for (let y = -LENS.r - 5; y <= LENS.r + 5; y++) for (let x = -LENS.r - 5; x <= LENS.r + 5; x++) {
    const d = Math.hypot(x, y * 1.15);
    if (d <= LENS.r + 4 && d > LENS.r + 1) rect(c, LENS.x + x, LENS.y + y, 1, 1, d > LENS.r + 3 ? P.stone[1] : (x + y) < 0 ? P.stone[3] : P.stone[2]);
  }
  // window frames and sills (glass is live)
  for (const wv of [WIN_L, WIN_R]) {
    rect(c, wv.x0 - 2, WIN_Y.y0 - 2, wv.x1 - wv.x0 + 4, WIN_Y.y1 - WIN_Y.y0 + 4, P.out);
    rect(c, wv.x0 - 3, WIN_Y.y1 + 2, wv.x1 - wv.x0 + 6, 2, P.stone[3]);
    // awning stripes kept small and dark: a fabric band over each window
    for (let x = wv.x0 - 3; x < wv.x1 + 3; x++) {
      const stripe = Math.floor((x - wv.x0) / 3) % 2 === 0;
      rect(c, x, WIN_Y.y0 - 8, 1, 4, stripe ? "#3a2a1c" : "#22191a");
      rect(c, x, WIN_Y.y0 - 4, 1, 1, stripe ? "#2a1e14" : "#181213");
    }
  }
  // door frame
  rect(c, DR.x0 - 3, DR.top - 3, DR.x1 - DR.x0 + 6, G - DR.top + 3, P.stone[2]);
  rect(c, DR.x0 - 3, DR.top - 3, DR.x1 - DR.x0 + 6, 1, P.stone[3]);
  rect(c, DR.x0 - 1, DR.top - 1, DR.x1 - DR.x0 + 2, G - DR.top + 1, P.out);
  // toll slot plate
  rect(c, SL.x - 6, SL.y - 10, 12, 15, P.out);
  rect(c, SL.x - 5, SL.y - 9, 10, 13, "#11151f");
}

function homeWalls(c: C) {
  const { x0, x1, top } = HOME;
  for (let y = top; y < G; y++) for (let x = x0; x < x1; x++) {
    const plank = (y - top) % 3 === 2;
    c.fillStyle = plank ? "#101521" : (hash(x >> 3, (y - top) / 3 | 0) > 0.8 ? "#1a2131" : "#161c2a");
    c.fillRect(x, y, 1, 1);
  }
  // roof edge
  rect(c, x0 - 3, top - 3, x1 - x0 + 6, 3, P.stone[1]);
  rect(c, x0 - 3, top - 3, x1 - x0 + 6, 1, P.stone[2]);
  // window frame
  rect(c, WN.x - 13, WN.y - 14, 26, 28, P.out);
  rect(c, WN.x - 14, WN.y + 14, 28, 2, P.stone[2]);
  // front door
  rect(c, A(1530), A(610), 11, G - A(610), P.out);
  rect(c, A(1530) + 1, A(610) + 1, 9, G - A(610) - 1, "#1a1410");
  rect(c, A(1530) + 7, A(670), 1, 1, P.brass[2]);
}

export type Frame = {
  door: number; // 0 shut .. 1 open
  slotFlash: number;
  toll: string;
  homeGlow: number;
  parcel: number;
  look: { x: number; y: number }; // world units, from the engine
  open: number; // eyelid 0..1
  tone: number; // 1 signed, -1 refused
  dilate: number;
  beam: { x: number; k: number; tone: number } | null;
  t: number;
};

/** The parts that change: shop light, door, toll slot, lens, home window, beam. */
export function paintLive(c: C, f: Frame) {
  // shop windows: warm interiors with goods; they breathe a little
  for (const [i, wv] of [WIN_L, WIN_R].entries()) {
    const w = wv.x1 - wv.x0, h = WIN_Y.y1 - WIN_Y.y0;
    ditherRect(c, wv.x0, WIN_Y.y0, w, h, P.warm, (_x, y) => 0.42 + (y - WIN_Y.y0) / h * 0.45, i * 2);
    for (const sy of [WIN_Y.y0 + 12, WIN_Y.y0 + 25, WIN_Y.y1 - 3]) {
      rect(c, wv.x0, sy, w, 1, P.warm[1]);
      for (let x = wv.x0 + 2; x < wv.x1 - 3; x += 4 + Math.floor(hash(x, sy) * 4)) {
        const gh = 3 + Math.floor(hash(sy, x) * 6), gw = 2 + Math.floor(hash(x + 1, sy) * 2);
        const tone = hash(x, sy + 9);
        rect(c, x, sy - gh, gw, gh, tone > 0.66 ? "#5a3a24" : tone > 0.33 ? "#3d3a30" : "#2c3a38");
        rect(c, x, sy - gh, gw, 1, tone > 0.66 ? "#7d5434" : tone > 0.33 ? "#5b574a" : "#40544f");
      }
    }
    rect(c, Math.round((wv.x0 + wv.x1) / 2), WIN_Y.y0, 1, h, P.out);
    // light on the pavement below the window
    for (let y = G + 1; y < G + 12; y++) for (let x = wv.x0 - 2; x < wv.x1 + 2; x++)
      if (bayer(x, y) < 0.32 * (1 - (y - G) / 12)) rect(c, x, y, 1, 1, P.warm[2]);
  }

  // the agent door
  const dw = DR.x1 - DR.x0, dh = G - DR.top;
  if (f.door > 0.02) {
    ditherRect(c, DR.x0, DR.top, dw, dh, P.warm, (_x, y) => 0.55 + 0.4 * f.door * ((y - DR.top) / dh) + 0.1 * f.door);
  } else rect(c, DR.x0, DR.top, dw, dh, P.glass[0]);
  const slide = Math.round((dw / 2 - 2) * f.door);
  for (const [lx, lw] of [[DR.x0, dw / 2 - slide], [DR.x0 + dw / 2 + slide, dw / 2 - slide]]) {
    if (lw <= 0) continue;
    rect(c, lx, DR.top, lw, dh, P.glass[1]);
    rect(c, lx, DR.top, lw, 1, P.glass[2]);
    rect(c, lx + 1, DR.top + 2, Math.max(0, lw - 2), Math.round(dh * 0.55), "#1a2234");
    rect(c, lx + 1, DR.top + 2, 1, Math.round(dh * 0.55), "#24304a");
  }
  // light spilling out of the door
  const spill = 0.16 + 0.5 * f.door;
  for (let y = G + 1; y < G + 18; y++) {
    const spread = (y - G) * 0.9;
    for (let x = Math.round(DR.x0 - spread); x < DR.x1 + spread; x++)
      if (bayer(x, y) < spill * (1 - (y - G) / 18)) rect(c, x, y, 1, 1, P.warm[3]);
  }

  // toll slot: price and the brass slit
  const tw = textWidth(f.toll);
  text(c, f.toll, SL.x - Math.floor(tw / 2), SL.y - 7, P.paper);
  rect(c, SL.x - 3, SL.y, 6, 1, f.slotFlash > 0.1 ? P.brass[3] : P.brass[2]);
  if (f.slotFlash > 0) {
    for (let y = -6; y <= 6; y++) for (let x = -8; x <= 8; x++)
      if (bayer(SL.x + x, SL.y + y) < f.slotFlash * 0.5 * (1 - Math.hypot(x, y) / 9)) rect(c, SL.x + x, SL.y + y, 1, 1, P.brass[2]);
  }

  lens(c, f);
  homeWindow(c, f);

  // the reading: a dithered fan from the lens to the agent
  if (f.beam && f.beam.k > 0.02) {
    const ramp = f.beam.tone < 0 ? P.red : P.mint;
    const tx = A(f.beam.x), ty0 = LENS.y + 10, ty1 = G - 2;
    for (let y = ty0; y < ty1; y++) {
      const u = (y - ty0) / (ty1 - ty0);
      const cx = LENS.x + (tx - LENS.x) * u, half = 1 + u * 7;
      for (let x = Math.round(cx - half); x <= cx + half; x++)
        if (bayer(x, y) < 0.32 * f.beam.k * (1 - u * 0.5)) rect(c, x, y, 1, 1, ramp[2]);
    }
    const sy = Math.round(G - 20 + ((f.t * 30) % 20));
    rect(c, tx - 5, sy, 11, 1, ramp[3]);
  }
}

function lens(c: C, f: Frame) {
  lensAt(c, LENS.x, LENS.y, LENS.r, { x: f.look.x / ART, y: f.look.y / ART }, f.open, f.tone, f.dilate);
}

/** A pixel lens anywhere: centre (x, y), half-width r art pixels; look is in art pixels. */
export function lensAt(c: C, x: number, y: number, r: number, look: { x: number; y: number }, open = 1, tone = 0, dilate = 0) {
  const f = { open, tone, dilate };
  const ramp = f.tone < 0 ? P.red : P.mint;
  const hh = Math.max(0.5, r * 0.62 * f.open);
  // glow around the housing
  for (let yy = -r - 8; yy <= r + 8; yy++) for (let xx = -r - 9; xx <= r + 9; xx++) {
    const d = Math.hypot(xx, yy * 1.15);
    if (d > r + 4 && d < r + 9 && bayer(x + xx, y + yy) < (0.06 + 0.2 * Math.abs(f.tone)) * (1 - (d - r - 4) / 5)) rect(c, x + xx, y + yy, 1, 1, ramp[1]);
  }
  const inside = (xx: number, yy: number) => Math.abs(yy) <= hh * (1 - (xx / r) ** 2);
  const ix = x + Math.round(look.x * 0.6), iy = y + Math.round(look.y * 0.6);
  const ir = Math.max(3, Math.round(r * 0.46)), pr = ir * 0.37 + f.dilate * 1.2;
  for (let yy = -r; yy <= r; yy++) for (let xx = -r; xx <= r; xx++) {
    if (!inside(xx, yy)) continue;
    const px = x + xx, py = y + yy;
    const di = Math.hypot(px - ix, py - iy);
    let col = "#0d1017";
    if (di <= pr) col = "#020305";
    else if (di <= ir) {
      const a = Math.atan2(py - iy, px - ix);
      const fiber = (Math.floor((a + Math.PI) / (Math.PI / 8)) + Math.floor(di)) % 2;
      col = di > ir - 1 ? ramp[3] : ramp[fiber ? 2 : 1 + (di < 4 ? 1 : 0)];
    } else if (!inside(xx, yy + 1) || !inside(xx, yy - 1) || !inside(xx + 1, yy) || !inside(xx - 1, yy)) col = "#c9c5bc";
    rect(c, px, py, 1, 1, col);
  }
  if (f.open > 0.4) rect(c, ix + 1, iy - 3, 1, 1, "#ece8df");
}

function homeWindow(c: C, f: Frame) {
  const x0 = WN.x - 12, y0 = WN.y - 13, w = 24, h = 26;
  ditherRect(c, x0, y0, w, h, P.warm, (_x, y) => 0.3 + 0.35 * f.homeGlow + (y - y0) / h * 0.3);
  // the person at a screen
  rect(c, WN.x - 4, y0 + 8, 5, 5, "#1b140d");
  rect(c, WN.x - 6, y0 + 14, 9, 12, "#1b140d");
  rect(c, WN.x - 5, y0 + 13, 7, 1, "#1b140d");
  rect(c, WN.x + 4, y0 + 15, 5, 4, f.homeGlow > 0.2 ? P.mint[4] : P.mint[2]);
  rect(c, WN.x + 6, y0 + 19, 1, 3, P.out);
  rect(c, WN.x, y0, 1, h, P.out);
  if (f.homeGlow > 0) {
    for (let yy = -20; yy <= 20; yy++) for (let xx = -22; xx <= 22; xx++) {
      const d = Math.hypot(xx, yy);
      if (d > 14 && d < 22 && bayer(WN.x + xx, WN.y + yy) < f.homeGlow * 0.35 * (1 - (d - 14) / 8)) rect(c, WN.x + xx, WN.y + yy, 1, 1, P.warm[3]);
    }
  }
  if (f.parcel > 0) {
    const a = f.parcel > 1.2 ? Math.max(0, 1 - (f.parcel - 1.2) / 0.4) : 1;
    if (a > 0.3) {
      const k = Math.min(1, f.parcel / 0.4);
      const ph = Math.round(6 * k);
      rect(c, A(1500) - 4, G - ph, 8, ph, "#a07a44");
      rect(c, A(1500) - 4, G - ph, 8, 1, "#c79a5a");
      rect(c, A(1500), G - ph, 1, ph, "#6e5230");
    }
  }
}

// ---- agents ----
const HUE_DARK: Record<Kind, string> = { lark: "#4a5a86", orbit: "#3d6a86", basil: "#4c6e4c", ferry: "#7a5f3c", quill: "#62507e", unsigned: "#8f3a31" };
const hex = (rgb: string) => "#" + rgb.split(",").map((v) => Number(v.trim()).toString(16).padStart(2, "0")).join("");

export type Px = [number, number, string];

/**
 * An agent's pixels, relative to its feet (x 0..8 across, y up to -22). Faceless: a visor line in its
 * colour and the mark it carries tell it apart. step 0..3 = left, stand, right, stand.
 */
export function agentPixels(kind: Kind, step = 1, opts: { lit?: boolean; badge?: boolean; card?: boolean; hover?: boolean } = {}): Px[] {
  const { lit = true, badge = false, card: carrying = false, hover = false } = opts;
  const L = LOOK[kind] ?? LOOK.lark;
  const hue = hex(L.hue), dark = HUE_DARK[kind] ?? HUE_DARK.lark;
  const out: Px[] = [];
  const put = (x: number, y: number, c: string) => out.push([x, y, c]);
  const top = -22 - (step % 2 === 0 ? 0 : 1);
  // legs
  const legL = step === 0 ? -1 : step === 2 ? 1 : 0;
  for (let y = top + 18; y < 0; y++) {
    put(2 + (legL < 0 ? -1 : 0), y, dark); put(3 + (legL < 0 ? -1 : 0), y, dark);
    put(5 + (legL > 0 ? 1 : 0), y, dark); put(6 + (legL > 0 ? 1 : 0), y, dark);
  }
  const rows = [
    [3, 5], [2, 6], [1, 7], [1, 7], [1, 7], [1, 7], [1, 7], [1, 7], [1, 7], [1, 7],
    [1, 7], [1, 7], [1, 7], [1, 7], [1, 7], [1, 7], [2, 6], [2, 6],
  ];
  const outline = hover ? "#ece8df" : hue;
  rows.forEach(([a, b], r) => {
    for (let xx = a; xx <= b; xx++) {
      const edge = xx === a || xx === b || r === 0 || r === rows.length - 1;
      let col = edge ? outline : xx <= 3 ? "#283046" : "#1c2232";
      if (kind === "unsigned" && edge && (xx + r) % 2) col = "#2a1715";
      if (!edge && r === 3 && xx >= 2 && xx <= 6) col = kind === "unsigned" ? P.red[2] : lit ? hue : dark;
      put(xx, top + r, col);
    }
  });
  if (kind !== "unsigned" && lit) put(3, top + 3, "#ece8df");
  const mc = kind === "unsigned" ? P.red[2] : hue;
  const m = L.mark;
  const dots: [number, number][] =
    m === "circle" ? [[0, -1], [-1, 0], [0, 0], [1, 0], [0, 1]]
    : m === "ring" ? [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]
    : m === "triangle" ? [[0, -1], [-1, 1], [0, 0], [0, 1], [1, 1]]
    : m === "square" ? [[-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]
    : m === "diamond" ? [[0, -2], [-1, -1], [0, -1], [1, -1], [-2, 0], [-1, 0], [0, 0], [1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]]
    : [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]];
  for (const [dx, dy] of dots) put(4 + dx, top + 9 + dy, mc);
  if (badge) for (const [dx, dy] of [[0, 1], [1, 2], [2, 1], [3, 0]]) put(9 + dx, top + 1 + dy, P.mint[3]);
  if (carrying) {
    const cx = -3, cy = top - 9;
    for (let y = 0; y < 7; y++) for (let x = 0; x < 15; x++) put(cx + x, cy + y, x === 0 ? P.brass[2] : P.paper);
    for (let x = 3; x < 12; x++) put(cx + x, cy + 2, "#8a7a5a");
    for (let x = 3; x < 9; x++) put(cx + x, cy + 4, "#b0a68f");
    put(4, cy + 7, dark); put(4, cy + 8, dark);
  }
  return out;
}

/** One agent, feet at world (wx, wy). Legs step by distance walked. */
export function agent(c: C, kind: Kind, wx: number, wy: number, walk: number, alpha: number, badge: number, card: boolean, hover: boolean) {
  if (alpha < 0.15) return;
  const x = Math.round(wx / ART) - 4, foot = Math.round(wy / ART);
  const step = Math.floor(walk / 1.6) % 4;
  c.globalAlpha = alpha;
  rect(c, x + 1, foot, 7, 1, "rgba(0,0,0,0.55)");
  rect(c, x + 2, foot + 1, 5, 1, "rgba(0,0,0,0.3)");
  for (const [px, py, col] of agentPixels(kind, step, { badge: badge > 0.3, card, hover })) {
    c.fillStyle = col;
    c.fillRect(x + px, foot + py, 1, 1);
  }
  c.globalAlpha = 1;
}

/** The agent's name in pixel letters under its feet. */
export function agentName(c: C, kind: Kind, wx: number, wy: number, alpha: number, hover: boolean) {
  const name = kind === "unsigned" ? "NO SIGNATURE" : LOOK[kind].name.toUpperCase();
  const w = textWidth(name);
  c.globalAlpha = alpha * (hover ? 1 : 0.55);
  text(c, name, Math.round(wx / ART) - Math.floor(w / 2), Math.round(wy / ART) + 4, hover ? "#ece8df" : "#8c919e");
  c.globalAlpha = 1;
}

/** A listing in flight, as a small printed card; scale shrinks it as it lands. */
export function card(c: C, wx: number, wy: number, scale: number) {
  const w = Math.max(5, Math.round(15 * scale)), h = Math.max(3, Math.round(7 * scale));
  const x = Math.round(wx / ART - w / 2), y = Math.round(wy / ART - h / 2);
  rect(c, x, y, w, h, P.paper);
  rect(c, x, y, 1, h, P.brass[2]);
  if (w > 8) rect(c, x + 3, y + Math.floor(h / 2), w - 6, 1, "#8a7a5a");
}

/** A coin, turning: full face, edge, full face. */
export function coin(c: C, wx: number, wy: number, spin: number) {
  const x = Math.round(wx / ART), y = Math.round(wy / ART);
  const f = Math.floor(spin) % 4;
  if (f === 1 || f === 3) { rect(c, x, y - 1, 1, 3, P.brass[2]); return; }
  rect(c, x - 1, y - 1, 3, 3, P.brass[2]);
  rect(c, x - 1, y - 1, 1, 1, P.brass[3]);
  rect(c, x + 1, y + 1, 1, 1, P.brass[1]);
}

/** A point of light. */
export function spark(c: C, wx: number, wy: number, k: number, color: string) {
  if (k < 0.2) return;
  rect(c, Math.round(wx / ART), Math.round(wy / ART), 1, 1, color);
}

export const COLORS = P;
export { bayer, hash };

/**
 * A pixel canvas for any scene: draw in art pixels on `ctx`, then `show()` scales it up by a whole
 * number onto the visible canvas. `fit` picks the scale so about `artWidth` art pixels span the width.
 */
export class PixelView {
  readonly art = document.createElement("canvas");
  readonly ctx = this.art.getContext("2d")!;
  scale = 3; w = 1; h = 1; dpr = 1;
  constructor(readonly canvas: HTMLCanvasElement) {}
  fit(artWidth: number, artHeight = Infinity) {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(r.width * this.dpr);
    this.canvas.height = Math.round(r.height * this.dpr);
    this.scale = Math.max(2, Math.floor(Math.min((r.width * this.dpr) / artWidth, (r.height * this.dpr) / artHeight)));
    this.w = Math.ceil(this.canvas.width / this.scale);
    this.h = Math.ceil(this.canvas.height / this.scale);
    this.art.width = this.w; this.art.height = this.h;
    return this;
  }
  /** CSS pixels per art pixel, for placing DOM over the picture. */
  get cssPerArt() { return this.scale / this.dpr; }
  show() {
    const c = this.canvas.getContext("2d")!;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.imageSmoothingEnabled = false;
    c.clearRect(0, 0, this.canvas.width, this.canvas.height);
    c.drawImage(this.art, 0, 0, this.w * this.scale, this.h * this.scale);
  }
}

/** One visit's ticket as pixels, 7 wide and 10 tall, top-left at (0, 0). Its state is in its shape. */
export function ticketPixels(state: "bought" | "carried" | "toll" | "dropped" | "turned"): Px[] {
  const out: Px[] = [];
  const W = 7, H = 10;
  const notch = (x: number, y: number) => (y === 4 || y === 5) && (x === 0 || x === W - 1);
  if (state === "turned") {
    const red = P.red[2];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (notch(x, y)) continue;
      const topHalf = y < 4 + (x % 2);
      const edge = x === 0 || x === W - 1 || y === 0 || y === H - 1 || y === 3 + (x % 2) || y === 5 + (x % 2);
      if (!edge) continue;
      if (y === 4 + (x % 2)) continue; // the tear
      out.push([x + (topHalf ? -1 : 1), y + (topHalf ? -1 : 0), red]);
    }
    return out;
  }
  const line = state === "dropped" ? "#8c919e" : P.paper;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (notch(x, y)) continue;
    if (state === "toll" && x + (2 - y) > W - 1 && y < 3) {
      if (x + (2 - y) === W) out.push([x, y, P.brass[2]]);
      continue;
    }
    const edge = x === 0 || x === W - 1 || y === 0 || y === H - 1 || ((y === 3 || y === 6) && (x === 1 || x === W - 2));
    const fill = state === "bought" ? P.paper : "#0a0d14";
    out.push([x, y, edge ? line : fill]);
  }
  if (state === "carried" || state === "bought") {
    for (const [x, y] of [[3, 1], [2, 2], [4, 2], [3, 3]]) out.push([x, y, P.brass[2]]);
    out.push([3, 2, "#0a0d14"]);
  }
  for (let x = 2; x < 5; x++) out.push([x, 7, state === "bought" ? "#8a7a5a" : P.stone[1]]);
  return out;
}
