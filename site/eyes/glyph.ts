import type { ActorClass, OutcomeStatus } from "../shared/types";

/**
 * One visit is one mark, drawn on a grid of squares.
 *
 * An eye is for a person: open when the page also saw real activity, half-lidded
 * when it saw little. A shut lid means nothing was shown, so nothing is claimed.
 * A machine has a lens, not an eye: round for an assistant, square for a bot;
 * its centre is solid only when somebody signed for it.
 *
 * A mark's cell is 11 by 11 squares: two rows for a dispute flag, seven for the
 * glyph, a gap, and one row for what happened next.
 */
export const GLYPH_W = 11;
export const GLYPH_H = 7;
export const CELL_W = 11;
export const CELL_H = 11;
export const GLYPH_TOP = 2;
export const RESULT_ROW = 10;

export const Paint = {
  None: 0,
  Ink: 1,
  White: 2,
  Iris: 3,
  Pupil: 4,
  Pale: 5,
  Flag: 6,
} as const;

export const inks = {
  ink: "#11161a",
  white: "#fbfcfa",
  iris: "#12a873",
  pale: "#98a19c",
  flag: "#e5532d",
} as const;

export const paintColor: Record<number, string> = {
  [Paint.Ink]: inks.ink,
  [Paint.White]: inks.white,
  [Paint.Iris]: inks.iris,
  [Paint.Pupil]: inks.ink,
  [Paint.Pale]: inks.pale,
  [Paint.Flag]: inks.flag,
};

const OPEN = [
  "....###....",
  "..##www##..",
  ".#wwwwwww#.",
  "#wwwwwwwww#",
  ".#wwwwwww#.",
  "..##www##..",
  "....###....",
];
const HALF = [
  "...........",
  "...........",
  ".#########.",
  "#wwwwwwwww#",
  ".#wwwwwww#.",
  "..##www##..",
  "....###....",
];
const SHUT = [
  "...........",
  "...........",
  "...........",
  "#.........#",
  ".##.....##.",
  "...#####...",
  "...........",
];
const ASLEEP = [
  "...........",
  "...........",
  "#.........#",
  ".##.....##.",
  "...#####...",
  "..#..#..#..",
  "...........",
];
const ROUND = [
  "....###....",
  "...#...#...",
  "..#.....#..",
  "..#.....#..",
  "..#.....#..",
  "...#...#...",
  "....###....",
];
const SQUARE = [
  "..#######..",
  "..#.....#..",
  "..#.....#..",
  "..#.....#..",
  "..#.....#..",
  "..#.....#..",
  "..#######..",
];

function base(rows: string[], line: number): Uint8Array {
  const out = new Uint8Array(GLYPH_W * GLYPH_H);
  for (let y = 0; y < GLYPH_H; y++)
    for (let x = 0; x < GLYPH_W; x++) {
      const c = rows[y][x];
      out[y * GLYPH_W + x] =
        c === "#" ? line : c === "w" ? Paint.White : Paint.None;
    }
  return out;
}

export type Lid = 0 | 1 | 2;
export interface Look {
  /** Where the iris sits: -2..2 across, -1..1 down. People only. */
  gx?: number;
  gy?: number;
  /** A blink in progress: 0 as drawn, 1 closing, 2 closed. People only. */
  lid?: Lid;
}

/** The seven-row glyph for one kind of visit. */
export function glyph(kind: ActorClass, look: Look = {}): Uint8Array {
  if (kind === "U") return base(ASLEEP, Paint.Pale);
  if (kind === "H1" || kind === "H2") {
    const stage = (kind === "H1" ? 0 : 1) + (look.lid ?? 0);
    if (stage >= 2) return base(SHUT, Paint.Ink);
    const out = base(stage === 0 ? OPEN : HALF, Paint.Ink);
    const cx = 5 + Math.max(-2, Math.min(2, Math.round(look.gx ?? 0)));
    const cy = 3 + Math.max(-1, Math.min(1, Math.round(look.gy ?? 0)));
    for (let y = cy - 1; y <= cy + 1; y++)
      for (let x = cx - 1; x <= cx + 1; x++) {
        if (x < 0 || y < 0 || x >= GLYPH_W || y >= GLYPH_H) continue;
        const i = y * GLYPH_W + x;
        if (out[i] !== Paint.White) continue;
        out[i] = x === cx && y === cy ? Paint.Pupil : Paint.Iris;
      }
    return out;
  }
  const out = base(kind === "D1" || kind === "D2" ? ROUND : SQUARE, Paint.Ink);
  const solid = kind === "D1" || kind === "A1";
  for (let y = 2; y <= 4; y++)
    for (let x = 4; x <= 6; x++)
      if (solid || x !== 5 || y !== 3) out[y * GLYPH_W + x] = Paint.Ink;
  return out;
}

export interface MarkState extends Look {
  outcome?: OutcomeStatus;
  disputed?: boolean;
}

/** The whole 11 by 11 cell: flag, glyph and the result row. */
export function cell(kind: ActorClass, state: MarkState = {}): Uint8Array {
  const out = new Uint8Array(CELL_W * CELL_H);
  out.set(glyph(kind, state), GLYPH_TOP * CELL_W);
  if (state.disputed) {
    out[9] = out[10] = Paint.Flag;
    out[CELL_W + 9] = out[CELL_W + 10] = Paint.Flag;
  }
  const row = RESULT_ROW * CELL_W;
  if (state.outcome === "converted")
    out[row + 4] = out[row + 5] = out[row + 6] = Paint.Ink;
  else if (state.outcome === "rejected" || state.outcome === "chargeback")
    out[row + 4] = out[row + 6] = Paint.Ink;
  return out;
}

export interface Run {
  x: number;
  y: number;
  w: number;
  paint: number;
}

/** Horizontal runs of one paint, so a mark is a few rectangles and not 121. */
export function runs(pixels: Uint8Array, width: number): Run[] {
  const out: Run[] = [];
  const height = pixels.length / width;
  for (let y = 0; y < height; y++) {
    let x = 0;
    while (x < width) {
      const paint = pixels[y * width + x];
      if (!paint) {
        x++;
        continue;
      }
      let w = 1;
      while (x + w < width && pixels[y * width + x + w] === paint) w++;
      out.push({ x, y, w, paint });
      x += w;
    }
  }
  return out;
}

export const kinds: ActorClass[] = ["H1", "H2", "D1", "D2", "A1", "A0", "U"];
export const isPerson = (kind: ActorClass) => kind === "H1" || kind === "H2";
