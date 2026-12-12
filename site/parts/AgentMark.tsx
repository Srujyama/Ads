import { memo } from "react";
import { AERIAL, BAG, css, makeOf, shellOf } from "../home/looks.js";

/**
 * One made-up shopping agent, drawn the way the street draws it: a small robot whose head is the
 * round lens of an agent a person sent (the eye marks' D1), on a body. What it did about the brand
 * is in its ink and its pose, so a row of them reads before a word does:
 *   chose    solid ink: it chose the brand
 *   passed   pale, facing you: it shortlisted the brand, then chose another
 *   out      pale, its back turned: the brand never made its shortlist
 *   working  pale, its lens looking about: still deciding
 * `lost` draws it as an ink outline, emptied: an agent that chose the brand on the plain facts and
 * walked away once they were marked as paid. A page puts the green wash behind the agents the
 * offer won; the figure itself never turns green.
 *
 * It is 7 by 11 squares; `--u` (CSS) is the size of a square in px: 2 by default, 3 in the Lab's
 * wide rows. Ink and pale come from the svg's fill (`.am-ink`, `.am-pale`); the face is white.
 *
 * With `look` it is drawn as that very agent in the street (home/looks.js): built and coloured for
 * what it cares about most (fit lake blue and plain, price brass and squat under a brim, reviews
 * heather and tall), in its own shade, 7 by 14 squares, standing on the same line as the rest.
 * One that chose the brand carries the brand's bag at its side, in full colour; one that chose
 * another is its colour faded; one the paid label lost has its back turned, an empty outline,
 * walking away.
 */
export type AgentState = "working" | "chose" | "passed" | "out";

/** What an agent is like in the street, so its mark is the same agent. */
export interface AgentLook {
  /** What it cares about most in the run (the run's agent.priority). */
  cares: string;
  /** Its shade of its colour (home/looks.js shadeOf, the street's own). */
  tint?: number;
}

export interface AgentMarkProps {
  state: AgentState;
  /** Chose the brand on the plain facts, then left once they were marked as paid: outlined. */
  lost?: boolean;
  /** Draw it as this agent in the street: its build and colours (optional). */
  look?: AgentLook;
  /** Names the figure for screen readers; without it the figure is hidden from them. */
  title?: string;
  className?: string;
}

// k body (the svg's fill), w face (white), l lens (the svg's fill), o line (always ink).
const FRONT = [
  "...k...",
  "..kkk..",
  ".kwwwk.",
  ".kwlwk.",
  ".kwwwk.",
  "..kkk..",
  ".kkkkk.",
  "kkkkkkk",
  "k.kkk.k",
  "..kkk..",
  "..k.k..",
];
// Its back turned: the head is solid, no face, no lens.
const BACK = [
  "...k...",
  "..kkk..",
  ".kkkkk.",
  ".kkkkk.",
  ".kkkkk.",
  "..kkk..",
  ".kkkkk.",
  "kkkkkkk",
  "k.kkk.k",
  "..kkk..",
  "..k.k..",
];
// The same figure as an ink line round a white body.
const EMPTIED = [
  "...o...",
  "..ooo..",
  ".owwwo.",
  ".owowo.",
  ".owwwo.",
  "..ooo..",
  ".ooooo.",
  "owwwwwo",
  "o.owo.o",
  "..owo..",
  "..o.o..",
];
// Still deciding: the face with no lens; the lens is drawn on its own, looking left, ahead, right.
const SEARCHING = FRONT.map((row) => row.replace("l", "w"));
const LENS_ROW = 3;

export const AGENT_W = 7;
export const AGENT_H = 11;

type Paint = "k" | "w" | "l" | "o";
interface Rect {
  x: number;
  y: number;
  w: number;
  paint: Paint;
}

/** Runs of one paint along each row, so a figure is a handful of rects. */
function runs(rows: string[]): Rect[] {
  const out: Rect[] = [];
  rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const paint = row[x];
      if (paint === ".") {
        x += 1;
        continue;
      }
      let w = 1;
      while (x + w < row.length && row[x + w] === paint) w += 1;
      out.push({ x, y, w, paint: paint as Paint });
      x += w;
    }
  });
  return out;
}

const drawn = new Map<string, Rect[]>();
function figure(kind: "front" | "back" | "emptied" | "searching") {
  let out = drawn.get(kind);
  if (!out) {
    out = runs(kind === "front" ? FRONT : kind === "back" ? BACK : kind === "emptied" ? EMPTIED : SEARCHING);
    drawn.set(kind, out);
  }
  return out;
}

const paintClass: Record<Paint, string | undefined> = { k: undefined, l: undefined, w: "am-face", o: "am-line" };

// —— the street's own agents, by build (home/looks.js): k its body, c the top of its head, d its
// deep parts (legs, arms, brim, aerial), a the light on its aerial, w its white eye, l the lens in
// it, b the brand's bag. 7 by 14 squares, every build's feet on the bottom row.
export const LOOK_H = 14;
const BUILDS: Record<number, string[]> = {
  // fit: the plain one, an aerial with a light
  0: [
    ".......",
    ".......",
    "...a...",
    "...d...",
    "..ccc..",
    ".kwwwk.",
    ".kwlwk.",
    ".kwwwk.",
    "..kkk..",
    ".kkkkk.",
    "kkkkkkk",
    "d.kkk.d",
    "..kkk..",
    "..d.d..",
  ],
  // price: short and squat, a flat brim where the aerial would be
  1: [
    ".......",
    ".......",
    ".......",
    ".......",
    ".......",
    "ddddddd",
    ".kwwwk.",
    ".kwlwk.",
    ".kwwwk.",
    "kkkkkkk",
    "kkkkkkk",
    "dkkkkkd",
    ".kkkkk.",
    ".d...d.",
  ],
  // reviews: tall, a long aerial
  2: [
    "...a...",
    "...d...",
    "...d...",
    "..ccc..",
    ".kwwwk.",
    ".kwlwk.",
    ".kwwwk.",
    "..kkk..",
    ".kkkkk.",
    "kkkkkkk",
    "d.kkk.d",
    "..kkk..",
    "..d.d..",
    "..d.d..",
  ],
};
/** Where the brand's bag hangs at its side, by build: the two rows it fills, at x 5 and 6. */
const BAG_ROWS: Record<number, number[]> = { 0: [12, 13], 1: [12, 13], 2: [11, 12] };

type LookPaint = "k" | "c" | "d" | "a" | "w" | "l" | "b" | "o";
const lookRuns = new Map<string, { x: number; y: number; w: number; paint: LookPaint }[]>();
/** A build's rows for a pose: its back turned (no eye), emptied to an outline, carrying the bag, or still looking about. */
function lookRows(make: number, pose: "front" | "back" | "emptied" | "searching", bag: boolean): string[] {
  let rows = BUILDS[make] ?? BUILDS[0];
  if (pose === "back" || pose === "emptied") rows = rows.map((r) => r.replace(/[wl]/g, "k"));
  if (pose === "searching") rows = rows.map((r) => r.replace("l", "w"));
  if (bag) rows = rows.map((r, y) => (BAG_ROWS[make].includes(y) ? r.slice(0, 5) + "bb" : r));
  if (pose === "emptied") {
    // the silhouette as a line round an empty inside: whatever it stands on shows through
    const on = (x: number, y: number) => x >= 0 && y >= 0 && x < 7 && y < rows.length && rows[y][x] !== ".";
    rows = rows.map((r, y) => [...r].map((ch, x) => (ch === "." ? "." : [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dy]) => on(x + dx, y + dy)) ? "." : "o")).join(""));
  }
  return rows;
}
function lookFigure(make: number, pose: "front" | "back" | "emptied" | "searching", bag: boolean) {
  const key = `${make}|${pose}|${bag ? 1 : 0}`;
  let out = lookRuns.get(key);
  if (!out) {
    out = runs(lookRows(make, pose, bag)) as { x: number; y: number; w: number; paint: LookPaint }[];
    lookRuns.set(key, out);
  }
  return out;
}

/** The mark drawn as the street's own agent (see `look`). */
function LookMark({ state, lost, look, title, className }: AgentMarkProps & { look: AgentLook }) {
  const make = makeOf(look.cares);
  const [body, top, deep] = shellOf(make, look.tint ?? 0);
  const pose = lost ? "emptied" : state === "out" ? "back" : state === "working" ? "searching" : "front";
  const chose = state === "chose" && !lost;
  const fill: Record<LookPaint, string | undefined> = { k: css(body), c: css(top), d: css(deep), a: css(AERIAL), b: css(BAG.body), w: undefined, l: undefined, o: undefined };
  const cls: Record<LookPaint, string | undefined> = { k: undefined, c: undefined, d: undefined, a: "am-tip", b: "am-bag", w: "am-face", l: "am-lens", o: "am-line" };
  const lensRow = (BUILDS[make] ?? BUILDS[0]).findIndex((r) => r.includes("l"));
  const names = ["am", "has-look", `is-${state}`, chose || lost ? "" : "is-pale", lost ? "is-lost" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <svg
      className={names}
      viewBox={`0 0 ${AGENT_W} ${LOOK_H}`}
      shapeRendering="crispEdges"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {lookFigure(make, pose, chose).map((r) => (
        <rect key={`${r.x}.${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={fill[r.paint]} className={cls[r.paint]} />
      ))}
      {pose === "searching" && (
        <>
          <rect x={2} y={lensRow} width={1} height={1} className="am-look am-look-1" />
          <rect x={3} y={lensRow} width={1} height={1} className="am-look am-look-2" />
          <rect x={4} y={lensRow} width={1} height={1} className="am-look am-look-3" />
        </>
      )}
    </svg>
  );
}

export const AgentMark = memo(function AgentMark({ state, lost = false, look, title, className }: AgentMarkProps) {
  if (look) return <LookMark state={state} lost={lost} look={look} title={title} className={className} />;
  const kind = lost ? "emptied" : state === "out" ? "back" : state === "working" ? "searching" : "front";
  const tone = state === "chose" && !lost ? "am-ink" : "am-pale";
  const cls = ["am", tone, `is-${state}`, lost ? "is-lost" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <svg
      className={cls}
      viewBox={`0 0 ${AGENT_W} ${AGENT_H}`}
      shapeRendering="crispEdges"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {figure(kind).map((r) => (
        <rect key={`${r.x}.${r.y}`} x={r.x} y={r.y} width={r.w} height={1} className={paintClass[r.paint]} />
      ))}
      {kind === "searching" && (
        <>
          <rect x={2} y={LENS_ROW} width={1} height={1} className="am-look am-look-1" />
          <rect x={3} y={LENS_ROW} width={1} height={1} className="am-look am-look-2" />
          <rect x={4} y={LENS_ROW} width={1} height={1} className="am-look am-look-3" />
        </>
      )}
    </svg>
  );
});
