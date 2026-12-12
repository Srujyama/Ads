/**
 * The street, drawn like an architect's night elevation: hairlines on deep ink, one warm light source
 * (the agent door), a lens over the lintel. World units are 1600 x 900; GROUND is the pavement line.
 * Nothing here has a face. Agents are slim figures told apart by the mark they carry.
 */
export const FONT = { d: "serif", t: "sans-serif", m: "monospace" };

export const W = 1600;
export const H = 900;
export const GROUND = 724;
export const EYE = { x: 1060, y: 462, r: 66 };
export const DOOR = { x: 1012, w: 96, top: 548 };
export const SCAN_X = 948;
export const SLOT = { x: 978, y: 612 };
export const WINDOW = { x: 1452, y: 574 }; // the person's window, where carried listings land
export const DOOR_X = DOOR.x + DOOR.w / 2;

const STORE = { x0: 790, x1: 1330, top: 318 };
const HOME = { x0: 1366, x1: 1600, top: 404 };

export const INK = "#0a0d14";
export const LINE = "rgba(150, 162, 186, 0.34)";
export const LINE_2 = "rgba(150, 162, 186, 0.18)";
export const PAPER = "#ece8df";
export const WARM = "241, 210, 154";
export const BRASS = "#d6a446";
export const IRIS = "134, 220, 192";
export const BAD = "226, 105, 92";

type C = CanvasRenderingContext2D;

function rr(c: C, x: number, y: number, w: number, h: number, r: number) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r);
  c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r);
  c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

function rand(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hair(c: C, color = LINE, w = 1) {
  c.strokeStyle = color;
  c.lineWidth = w;
}

function line(c: C, x0: number, y0: number, x1: number, y1: number) {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.stroke();
}

const SKYLINE = (() => {
  const r = rand(11);
  const out: { x: number; w: number; h: number; lit: { x: number; y: number }[] }[] = [];
  let x = -400;
  while (x < W + 400) {
    const w = 70 + r() * 130, h = 120 + r() * 300;
    const lit = [];
    for (let i = 0; i < 5; i++) if (r() < 0.35) lit.push({ x: 8 + r() * (w - 20), y: 16 + r() * (h - 40) });
    out.push({ x, w, h, lit });
    x += w + 6 + r() * 26;
  }
  return out;
})();

/** Sky, far skyline and pavement, across the full screen. px is a small parallax shift. */
export function backdrop(c: C, sw: number, sh: number, s: number, ox: number, oy: number, px: number) {
  const gy = oy + GROUND * s;
  const sky = c.createLinearGradient(0, 0, 0, gy);
  sky.addColorStop(0, "#06080d");
  sky.addColorStop(1, "#0e131d");
  c.fillStyle = sky;
  c.fillRect(0, 0, sw, sh);

  c.save();
  c.translate(ox, oy);
  c.scale(s, s);
  hair(c, LINE_2, 1 / s);
  for (const b of SKYLINE) {
    const bx = b.x + px * 0.4;
    c.fillStyle = "#0b0f17";
    c.fillRect(bx, GROUND - 40 - b.h, b.w, b.h + 40);
    c.strokeRect(bx + 0.5, GROUND - 40 - b.h + 0.5, b.w, b.h + 40);
    for (const l of b.lit) {
      c.fillStyle = `rgba(${WARM}, 0.16)`;
      c.fillRect(bx + l.x, GROUND - 40 - b.h + l.y, 4, 6);
    }
  }
  c.restore();

  // pavement: one curb line, a kerb, and the road beyond
  c.fillStyle = "#0d1119";
  c.fillRect(0, gy, sw, 74 * s);
  c.fillStyle = "#080a10";
  c.fillRect(0, gy + 74 * s, sw, sh);
  hair(c, "rgba(150, 162, 186, 0.28)", 1);
  line(c, 0, Math.round(gy) + 0.5, sw, Math.round(gy) + 0.5);
  hair(c, LINE_2, 1);
  line(c, 0, Math.round(gy + 74 * s) + 0.5, sw, Math.round(gy + 74 * s) + 0.5);
  const step = 96 * s;
  for (let x = ((ox % step) + step) % step; x < sw; x += step) line(c, x + 0.5, gy, x - 10 * s + 0.5, gy + 74 * s);
}

/** Left of the store: two quiet buildings and a street lamp. */
export function neighbours(c: C) {
  hair(c, LINE_2);
  c.fillStyle = "#0c1018";
  c.fillRect(380, 390, 210, GROUND - 390);
  c.strokeRect(380.5, 390.5, 210, GROUND - 390);
  c.fillRect(600, 344, 170, GROUND - 344);
  c.strokeRect(600.5, 344.5, 170, GROUND - 344);
  c.fillRect(150, 440, 220, GROUND - 440);
  c.strokeRect(150.5, 440.5, 220, GROUND - 440);
  const r = rand(5);
  for (const [x0, y0, w, h] of [[380, 390, 210, 334], [600, 344, 170, 380], [150, 440, 220, 284]]) {
    for (let y = y0 + 30; y < y0 + h - 60; y += 46) {
      for (let x = x0 + 22; x < x0 + w - 30; x += 40) {
        const lit = r() < 0.18;
        c.fillStyle = lit ? `rgba(${WARM}, 0.2)` : "rgba(150, 162, 186, 0.05)";
        c.fillRect(x, y, 16, 22);
      }
    }
  }
  // street lamp: a thin post, a soft cone
  hair(c, "rgba(150, 162, 186, 0.4)", 1.5);
  line(c, 540, GROUND, 540, 480);
  line(c, 540, 480, 566, 480);
  const g = c.createRadialGradient(566, 484, 4, 566, 600, 260);
  g.addColorStop(0, `rgba(${WARM}, 0.16)`);
  g.addColorStop(1, `rgba(${WARM}, 0)`);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(560, 484); c.lineTo(572, 484); c.lineTo(680, GROUND); c.lineTo(452, GROUND);
  c.fill();
  c.fillStyle = `rgba(${WARM}, 0.85)`;
  c.fillRect(558, 481, 16, 3);
}

/** Halden Goods: a facade in hairlines, two lit windows, the agent door, the toll slot. */
export function store(c: C, doorOpen: number, slotFlash: number, toll: string) {
  const { x0, x1, top } = STORE;
  const w = x1 - x0;

  // light that falls out of the windows and the door onto the pavement
  for (const [a, b] of [[826, 948], [1172, 1294]]) {
    const g = c.createLinearGradient(0, GROUND, 0, GROUND + 70);
    g.addColorStop(0, `rgba(${WARM}, 0.1)`);
    g.addColorStop(1, `rgba(${WARM}, 0)`);
    c.fillStyle = g;
    c.beginPath(); c.moveTo(a, GROUND); c.lineTo(b, GROUND); c.lineTo(b + 30, GROUND + 70); c.lineTo(a - 30, GROUND + 70); c.fill();
  }
  const spill = 0.12 + 0.3 * doorOpen;
  const dg = c.createLinearGradient(0, GROUND, 0, GROUND + 74);
  dg.addColorStop(0, `rgba(${WARM}, ${spill})`);
  dg.addColorStop(1, `rgba(${WARM}, 0)`);
  c.fillStyle = dg;
  c.beginPath();
  c.moveTo(DOOR.x, GROUND); c.lineTo(DOOR.x + DOOR.w, GROUND); c.lineTo(DOOR.x + DOOR.w + 70, GROUND + 74); c.lineTo(DOOR.x - 70, GROUND + 74);
  c.fill();

  // facade
  const fg = c.createLinearGradient(0, top, 0, GROUND);
  fg.addColorStop(0, "#0f131d");
  fg.addColorStop(1, "#121722");
  c.fillStyle = fg;
  c.fillRect(x0, top, w, GROUND - top);
  hair(c, LINE);
  c.strokeRect(x0 + 0.5, top + 0.5, w, GROUND - top);
  // cornice and parapet
  line(c, x0 - 12, top + 0.5, x1 + 12, top + 0.5);
  line(c, x0 - 12, top + 10.5, x1 + 12, top + 10.5);
  hair(c, LINE_2);
  line(c, x0, top + 120.5, x1, top + 120.5);
  // pilasters
  for (const x of [x0 + 18, x1 - 18]) line(c, x + 0.5, top + 10, x + 0.5, GROUND);

  // the sign: letters only, no box
  c.save();
  c.fillStyle = "rgba(236, 232, 223, 0.86)";
  c.font = `400 44px ${FONT.d}`;
  c.textAlign = "center";
  c.textBaseline = "alphabetic";
  if ("letterSpacing" in c) (c as C & { letterSpacing: string }).letterSpacing = "6px";
  c.fillText("Halden Goods", (x0 + x1) / 2, top + 84);
  c.restore();

  // two shop windows, lit from inside
  for (const [a, b] of [[826, 948], [1172, 1294]]) {
    const yTop = 548, yBot = 704;
    const g = c.createLinearGradient(0, yTop, 0, yBot);
    g.addColorStop(0, `rgba(${WARM}, 0.2)`);
    g.addColorStop(1, `rgba(${WARM}, 0.42)`);
    c.fillStyle = "#16130f";
    c.fillRect(a, yTop, b - a, yBot - yTop);
    c.fillStyle = g;
    c.fillRect(a, yTop, b - a, yBot - yTop);
    // shelves and goods, as quiet shapes
    c.fillStyle = "rgba(20, 16, 10, 0.55)";
    const rr2 = rand(a);
    for (const sy of [600, 652, 698]) {
      c.fillRect(a + 6, sy, b - a - 12, 2);
      for (let x = a + 12; x < b - 24; x += 14 + rr2() * 18) {
        const h = 10 + rr2() * 22;
        c.fillRect(x, sy - h, 8 + rr2() * 8, h);
      }
    }
    hair(c, LINE);
    c.strokeRect(a + 0.5, yTop + 0.5, b - a, yBot - yTop);
    line(c, (a + b) / 2 + 0.5, yTop, (a + b) / 2 + 0.5, yBot);
    // sill
    hair(c, "rgba(150, 162, 186, 0.5)");
    line(c, a - 8, yBot + 6.5, b + 8, yBot + 6.5);
  }

  // the agent door
  const { x, w: dw, top: dt } = DOOR;
  c.fillStyle = "#06080c";
  c.fillRect(x, dt, dw, GROUND - dt);
  if (doorOpen > 0.01) {
    const g = c.createLinearGradient(0, dt, 0, GROUND);
    g.addColorStop(0, `rgba(${WARM}, ${0.55 * doorOpen})`);
    g.addColorStop(1, `rgba(${WARM}, ${0.85 * doorOpen})`);
    c.fillStyle = g;
    c.fillRect(x, dt, dw, GROUND - dt);
  }
  const slide = (dw / 2 - 6) * doorOpen;
  c.fillStyle = "rgba(14, 18, 27, 0.92)";
  c.fillRect(x, dt, dw / 2 - slide, GROUND - dt);
  c.fillRect(x + dw / 2 + slide, dt, dw / 2 - slide, GROUND - dt);
  hair(c, LINE);
  c.strokeRect(x + 0.5, dt + 0.5, dw / 2 - slide, GROUND - dt);
  c.strokeRect(x + dw / 2 + slide + 0.5, dt + 0.5, dw / 2 - slide, GROUND - dt);
  hair(c, "rgba(150, 162, 186, 0.5)");
  c.strokeRect(x - 8.5, dt - 8.5, dw + 16, GROUND - dt + 8);

  // toll slot, a brass plate with its price engraved above it
  c.fillStyle = "#0a0d14";
  c.fillRect(SLOT.x - 20, SLOT.y - 34, 40, 52);
  hair(c, LINE);
  c.strokeRect(SLOT.x - 19.5, SLOT.y - 33.5, 40, 52);
  c.fillStyle = "rgba(236, 232, 223, 0.8)";
  c.font = `500 11px ${FONT.m}`;
  c.textAlign = "center";
  c.fillText(toll, SLOT.x, SLOT.y - 16);
  c.fillStyle = slotFlash > 0 ? `rgba(229, 187, 102, ${0.5 + 0.5 * slotFlash})` : BRASS;
  c.fillRect(SLOT.x - 12, SLOT.y - 2, 24, 4);
  if (slotFlash > 0) {
    const g = c.createRadialGradient(SLOT.x, SLOT.y, 1, SLOT.x, SLOT.y, 40);
    g.addColorStop(0, `rgba(229, 187, 102, ${0.35 * slotFlash})`);
    g.addColorStop(1, "rgba(229, 187, 102, 0)");
    c.fillStyle = g;
    c.fillRect(SLOT.x - 40, SLOT.y - 40, 80, 80);
  }
}

/** The person's home on the right; its window lights up when a listing reaches them. */
export function home(c: C, glow: number, parcel: number) {
  const { x0, x1, top } = HOME;
  c.fillStyle = "#0d1119";
  c.fillRect(x0, top, x1 - x0, GROUND - top);
  hair(c, LINE_2);
  c.strokeRect(x0 + 0.5, top + 0.5, x1 - x0, GROUND - top);
  line(c, x0 - 8, top + 0.5, x1, top + 0.5);

  const wx = WINDOW.x - 46, wy = WINDOW.y - 50, ww = 92, wh = 104;
  if (glow > 0) {
    const g = c.createRadialGradient(WINDOW.x, WINDOW.y, 10, WINDOW.x, WINDOW.y, 170);
    g.addColorStop(0, `rgba(${WARM}, ${0.22 * glow})`);
    g.addColorStop(1, `rgba(${WARM}, 0)`);
    c.fillStyle = g;
    c.fillRect(WINDOW.x - 170, WINDOW.y - 170, 340, 340);
  }
  const g = c.createLinearGradient(0, wy, 0, wy + wh);
  g.addColorStop(0, `rgba(${WARM}, ${0.16 + 0.3 * glow})`);
  g.addColorStop(1, `rgba(${WARM}, ${0.3 + 0.4 * glow})`);
  c.fillStyle = "#14110d";
  c.fillRect(wx, wy, ww, wh);
  c.fillStyle = g;
  c.fillRect(wx, wy, ww, wh);
  // the person, a soft silhouette at a screen
  c.fillStyle = "rgba(10, 9, 8, 0.72)";
  c.beginPath(); c.arc(WINDOW.x - 6, wy + 44, 12, 0, Math.PI * 2); c.fill();
  rr(c, WINDOW.x - 30, wy + 60, 48, 50, 18); c.fill();
  c.fillStyle = `rgba(${IRIS}, ${0.25 + 0.5 * glow})`;
  c.fillRect(WINDOW.x + 18, wy + 66, 14, 10);
  hair(c, LINE);
  c.strokeRect(wx + 0.5, wy + 0.5, ww, wh);
  line(c, WINDOW.x + 0.5, wy, WINDOW.x + 0.5, wy + wh);
  hair(c, "rgba(150, 162, 186, 0.5)");
  line(c, wx - 6, wy + wh + 5.5, wx + ww + 6, wy + wh + 5.5);

  // front door
  c.fillStyle = "#07090e";
  c.fillRect(1530, 610, 44, GROUND - 610);
  hair(c, LINE);
  c.strokeRect(1530.5, 610.5, 44, GROUND - 610);

  if (parcel > 0) {
    const k = Math.min(1, parcel / 0.6);
    const a = parcel > 1.2 ? Math.max(0, 1 - (parcel - 1.2) / 0.4) : 1;
    c.globalAlpha = a;
    c.fillStyle = "#b08a52";
    c.fillRect(1500 - 16, GROUND - 22 * k, 30, 22 * k);
    hair(c, "rgba(20, 16, 10, 0.6)");
    line(c, 1500 - 1, GROUND - 22 * k, 1500 - 1, GROUND);
    c.globalAlpha = 1;
  }
}

/** The lens over the door: an aperture of hairlines that reads each agent. tone 1 = signed, -1 = refused. */
export function eye(c: C, look: { x: number; y: number }, open: number, tone: number, dilate: number, t: number) {
  const { x, y, r } = EYE;
  const h = r * 0.62 * Math.max(0.04, open);
  const col = tone < 0 ? BAD : IRIS;
  const glowA = 0.1 + 0.12 * Math.abs(tone) + 0.03 * Math.sin(t * 1.6);

  const g = c.createRadialGradient(x, y, 4, x, y, r * 2.2);
  g.addColorStop(0, `rgba(${col}, ${glowA})`);
  g.addColorStop(1, `rgba(${col}, 0)`);
  c.fillStyle = g;
  c.fillRect(x - r * 2.2, y - r * 2.2, r * 4.4, r * 4.4);

  // housing: a ring set in the facade
  hair(c, LINE);
  c.beginPath(); c.arc(x, y, r + 14, 0, Math.PI * 2); c.stroke();
  hair(c, LINE_2);
  c.beginPath(); c.arc(x, y, r + 20, 0, Math.PI * 2); c.stroke();
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    line(c, x + Math.cos(a) * (r + 14), y + Math.sin(a) * (r + 14), x + Math.cos(a) * (r + 18), y + Math.sin(a) * (r + 18));
  }

  const lens = () => {
    c.beginPath();
    c.moveTo(x - r, y);
    c.bezierCurveTo(x - r * 0.45, y - h * 1.25, x + r * 0.45, y - h * 1.25, x + r, y);
    c.bezierCurveTo(x + r * 0.45, y + h * 1.25, x - r * 0.45, y + h * 1.25, x - r, y);
    c.closePath();
  };
  c.save();
  lens();
  c.fillStyle = "#05070b";
  c.fill();
  c.clip();
  const ix = x + look.x * 0.7, iy = y + look.y * 0.7;
  const ir = r * 0.46;
  const ig = c.createRadialGradient(ix, iy, ir * 0.2, ix, iy, ir);
  ig.addColorStop(0, `rgba(${col}, 0.5)`);
  ig.addColorStop(1, `rgba(${col}, 0.08)`);
  c.fillStyle = ig;
  c.beginPath(); c.arc(ix, iy, ir, 0, Math.PI * 2); c.fill();
  c.strokeStyle = `rgba(${col}, 0.55)`;
  c.lineWidth = 0.8;
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2 + t * 0.05;
    const r0 = ir * 0.46, r1 = ir * (0.86 + 0.1 * ((i * 7) % 3) / 2);
    line(c, ix + Math.cos(a) * r0, iy + Math.sin(a) * r0, ix + Math.cos(a) * r1, iy + Math.sin(a) * r1);
  }
  c.strokeStyle = `rgba(${col}, 0.9)`;
  c.lineWidth = 1;
  c.beginPath(); c.arc(ix, iy, ir, 0, Math.PI * 2); c.stroke();
  const pr = ir * (0.36 + 0.14 * dilate);
  c.fillStyle = "#020305";
  c.beginPath(); c.arc(ix, iy, pr, 0, Math.PI * 2); c.fill();
  c.strokeStyle = `rgba(${col}, 0.7)`;
  c.beginPath(); c.arc(ix, iy, pr, 0, Math.PI * 2); c.stroke();
  c.fillStyle = "rgba(236, 232, 223, 0.5)";
  c.fillRect(ix + pr * 0.5, iy - pr * 0.7, 2, 2);
  c.restore();

  lens();
  c.strokeStyle = "rgba(236, 232, 223, 0.72)";
  c.lineWidth = 1.2;
  c.stroke();
}

/** The reading: a fine fan of light from the lens to the agent, and a line that passes over it. */
export function beam(c: C, tx: number, ty: number, k: number, tone: number) {
  if (k < 0.01) return;
  const col = tone < 0 ? BAD : IRIS;
  const { x, y } = EYE;
  const g = c.createLinearGradient(x, y, tx, ty);
  g.addColorStop(0, `rgba(${col}, ${0.2 * k})`);
  g.addColorStop(1, `rgba(${col}, ${0.04 * k})`);
  c.fillStyle = g;
  c.beginPath();
  c.moveTo(x - 6, y + 20);
  c.lineTo(tx - 22, ty + 70);
  c.lineTo(tx + 22, ty + 70);
  c.lineTo(x + 6, y + 20);
  c.fill();
  c.strokeStyle = `rgba(${col}, ${0.5 * k})`;
  c.lineWidth = 0.8;
  line(c, x, y + 20, tx - 22, ty + 70);
  line(c, x, y + 20, tx + 22, ty + 70);
  const sy = ty - 10 + ((performance.now() / 9) % 90);
  c.strokeStyle = `rgba(${col}, ${0.8 * k})`;
  c.lineWidth = 1;
  line(c, tx - 20, sy, tx + 20, sy);
}

export type Kind = "lark" | "orbit" | "basil" | "ferry" | "quill" | "unsigned";

/** Each agent's colour and the mark it carries, so they can be told apart without a face. */
export const LOOK: Record<Kind, { hue: string; mark: "circle" | "ring" | "triangle" | "square" | "diamond" | "cross"; name: string }> = {
  lark: { hue: "164, 184, 236", mark: "circle", name: "Lark" },
  orbit: { hue: "140, 200, 232", mark: "ring", name: "Orbit" },
  basil: { hue: "160, 206, 160", mark: "triangle", name: "Basil" },
  ferry: { hue: "222, 188, 140", mark: "square", name: "Ferry" },
  quill: { hue: "196, 170, 226", mark: "diamond", name: "Quill" },
  unsigned: { hue: BAD, mark: "cross", name: "No signature" },
};

function mark(c: C, kind: Kind, x: number, y: number, s: number, color: string) {
  const m = LOOK[kind].mark;
  c.strokeStyle = color;
  c.fillStyle = color;
  c.lineWidth = 1.4;
  c.beginPath();
  if (m === "circle") { c.arc(x, y, s, 0, Math.PI * 2); c.fill(); }
  else if (m === "ring") { c.arc(x, y, s, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.arc(x, y, s * 0.35, 0, Math.PI * 2); c.fill(); }
  else if (m === "triangle") { c.moveTo(x, y - s); c.lineTo(x + s, y + s * 0.8); c.lineTo(x - s, y + s * 0.8); c.closePath(); c.fill(); }
  else if (m === "square") { c.rect(x - s * 0.85, y - s * 0.85, s * 1.7, s * 1.7); c.fill(); }
  else if (m === "diamond") { c.moveTo(x, y - s * 1.15); c.lineTo(x + s, y); c.lineTo(x, y + s * 1.15); c.lineTo(x - s, y); c.closePath(); c.fill(); }
  else { c.moveTo(x - s, y - s); c.lineTo(x + s, y + s); c.moveTo(x + s, y - s); c.lineTo(x - s, y + s); c.stroke(); }
}

/**
 * One agent, standing on (x, y). A slim upright form with a lit visor line and its mark.
 * badge 0..1 = the lens has checked its signature; card = the sponsored listing it carries.
 */
export function agent(c: C, kind: Kind, x: number, y: number, walk: number, alpha: number, badge: number, card: string | null, hover: boolean, t: number) {
  if (alpha <= 0) return;
  const L = LOOK[kind];
  const bob = Math.abs(Math.sin(walk)) * 2;
  const sway = Math.sin(walk) * 0.025;
  c.save();
  c.globalAlpha = alpha;

  // shadow
  c.fillStyle = "rgba(0, 0, 0, 0.45)";
  c.beginPath(); c.ellipse(x, y + 1, 16, 3.5, 0, 0, Math.PI * 2); c.fill();

  c.translate(x, y - bob);
  c.rotate(sway);
  const bw = 24, bh = 74;
  // body
  const g = c.createLinearGradient(0, -bh, 0, 0);
  g.addColorStop(0, "#1a2030");
  g.addColorStop(1, "#10141e");
  c.fillStyle = g;
  rr(c, -bw / 2, -bh, bw, bh, bw / 2);
  c.fill();
  c.strokeStyle = `rgba(${L.hue}, ${hover ? 1 : 0.75})`;
  c.lineWidth = hover ? 1.6 : 1.1;
  if (kind === "unsigned") c.setLineDash([3, 3]);
  c.stroke();
  c.setLineDash([]);
  // visor: a thin lit line near the top
  c.fillStyle = `rgba(${L.hue}, 0.95)`;
  c.fillRect(-7, -bh + 15, 14, 2);
  if (kind !== "unsigned") {
    const g2 = c.createRadialGradient(0, -bh + 16, 1, 0, -bh + 16, 18);
    g2.addColorStop(0, `rgba(${L.hue}, 0.22)`);
    g2.addColorStop(1, `rgba(${L.hue}, 0)`);
    c.fillStyle = g2;
    c.fillRect(-18, -bh - 2, 36, 36);
  }
  // its mark
  mark(c, kind, 0, -bh * 0.45, 4.2, `rgba(${L.hue}, 0.95)`);

  // signature checked: a small mint ring at the shoulder
  if (badge > 0) {
    c.globalAlpha = alpha * Math.min(1, badge);
    c.strokeStyle = `rgba(${IRIS}, 0.95)`;
    c.lineWidth = 1.2;
    c.beginPath(); c.arc(bw / 2 + 3, -bh + 8, 5, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.moveTo(bw / 2 + 0.6, -bh + 8); c.lineTo(bw / 2 + 2.6, -bh + 10); c.lineTo(bw / 2 + 5.6, -bh + 5.6); c.stroke();
    c.globalAlpha = alpha;
  }
  c.restore();

  c.save();
  c.globalAlpha = alpha * (hover ? 1 : 0.62);
  c.fillStyle = PAPER;
  c.font = `500 11px ${FONT.m}`;
  c.textAlign = "center";
  c.fillText(L.name, x, y + 20);
  c.restore();

  if (card) carriedCard(c, x, y - 98 - bob, card, t, 1);
}

/** The sponsored listing an agent carries out, as a small printed label. */
export function carriedCard(c: C, x: number, y: number, text: string, _t: number, scale = 1) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.font = `500 12px ${FONT.t}`;
  const label = text.length > 22 ? text.slice(0, 21) + "…" : text;
  const w = Math.max(96, c.measureText(label).width + 22), h = 36;
  c.fillStyle = "rgba(0, 0, 0, 0.4)";
  c.fillRect(-w / 2 + 2, -h / 2 + 3, w, h);
  c.fillStyle = PAPER;
  c.fillRect(-w / 2, -h / 2, w, h);
  c.fillStyle = BRASS;
  c.fillRect(-w / 2, -h / 2, 2, h);
  c.fillStyle = "#7a5a1e";
  c.font = `500 9px ${FONT.m}`;
  c.textAlign = "left";
  c.fillText("Sponsored", -w / 2 + 10, -h / 2 + 13);
  c.fillStyle = "#151820";
  c.font = `500 12px ${FONT.t}`;
  c.fillText(label, -w / 2 + 10, -h / 2 + 28);
  c.restore();
}

/** A coin, seen edge-on as it turns. */
export function coin(c: C, x: number, y: number, spin: number) {
  const k = Math.abs(Math.cos(spin));
  c.fillStyle = BRASS;
  c.beginPath(); c.ellipse(x, y, 6.5 * Math.max(0.18, k), 6.5, 0, 0, Math.PI * 2); c.fill();
  c.strokeStyle = "rgba(255, 236, 190, 0.7)";
  c.lineWidth = 0.8;
  c.beginPath(); c.ellipse(x, y, 4.4 * Math.max(0.12, k), 4.4, 0, 0, Math.PI * 2); c.stroke();
}

/** A fine point of light that fades. */
export function spark(c: C, x: number, y: number, k: number, color: string) {
  c.globalAlpha = k * 0.8;
  c.fillStyle = color;
  c.fillRect(x - 1, y - 1, 2, 2);
  c.globalAlpha = 1;
}
