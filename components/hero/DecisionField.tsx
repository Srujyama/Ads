"use client";

import clsx from "clsx";
import { useReducedMotion } from "@/components/motion/reduced-motion";
import { useEffect, useRef } from "react";

export type FieldColumn = {
  id: string;
  label: string;
  /** Decisions this brand won. One point is drawn per decision. */
  count: number;
  /** CSS colour, resolved on the server so the canvas never reads the stylesheet. */
  color: string;
  /**
   * The column, split by who made each decision.
   *
   * A dot is one decision, and every decision was made by one assistant — so the column already
   * had a second dimension in it and was drawing all 2,323 of Brooks's wins in a single grey. The
   * site has five assistant colours and was spending them on five 0.5em dots in a chip. Here they
   * do real work: the height of a column is how often a brand is picked, and the bands inside it
   * are which assistants picked it, which is the argument `/platforms` spends a whole page making.
   *
   * Counts sum to `count`, in the order they are drawn from the floor up.
   */
  segments?: Array<{ id: string; label: string; color: string; count: number }>;
  mark?: boolean;
};

/**
 * The hero asset, drawn from the measurement itself.
 *
 * Every point on this canvas is one decision in the run. They arrive as a drift of fine filaments —
 * a week of answers with nothing done to them yet — and then sort, from the bottom up, into one
 * column per brand, each column exactly as tall as the decisions that brand won. The chart is not a
 * picture of the data. It is the data, one dot per decision, and every column is a count you could
 * stand there and tally.
 *
 * Two states, both composed, and the argument lives in the distance between them: unsorted, the
 * points are a texture nobody can count; sorted, the same points are a ranking you can read across
 * the room. Nothing is added in between.
 *
 * ### Why it settles on its own rather than on scroll
 *
 * It used to resolve under `scrollYProgress`, which sounds participatory and is not: the scroll
 * range only opened once the figure had reached the top of the viewport, so the composed state
 * existed only in the moment the chart was leaving the screen. Nobody ever saw the thing the whole
 * component is for. It now plays once, on arrival, and its resting state is the sorted one — which
 * is also the rule the rest of the site follows: motion eases out from a default that is already
 * correct, never into it. Under `prefers-reduced-motion` it paints sorted and never moves.
 *
 * ### Why the geometry is solved rather than chosen
 *
 * Column width, dot pitch and the gaps between columns all fall out of two decisions — how much of
 * the frame the columns should occupy, and how wide a gap reads as "separate object" — plus the
 * requirement that the tallest column exactly fill the height. Everything else follows, so the
 * figure composes itself identically at 390px and at 1920px instead of being tuned for one width.
 * The solved gutter is published back to CSS as `--field-gap`, which is what puts each brand's name
 * dead under its own column.
 *
 * ### Why the ink accumulates (§7.7)
 *
 * The geometry above was never the complaint. Flat dots were: every point painted at one opacity
 * with `source-over`, so the two-hundredth dot in a cell looked exactly like the second, and 7,766
 * marks came out as grey static that happened to be column-shaped. Density was in the drawing and
 * nowhere in the light. The points are composited additively now — a dense cell sums the light of
 * everything stacked in it and genuinely glows, which is the one property that separates a
 * measurement from a texture. Each point carries a halo at 1.6× its radius so that summing has
 * something to sum: bare discs at a solved pitch barely touch, and light that never overlaps never
 * accumulates.
 */

const TAU = Math.PI * 2;

/** How long the sort takes, and how long the unsorted state is held first so it can be looked at. */
const SETTLE_MS = 2400;
const HOLD_MS = 820;
/** The share of the timeline spent staggering, so columns stack from the floor up. */
const STAGGER = 0.42;

/**
 * Resting opacity, and the whole of §7.7's colour contract.
 *
 * `--graphic` at 55% for every brand, the leader at `--accent` 70%. Under additive compositing
 * these are not the opacities you see — they are the opacity of ONE decision, and what you see is
 * however many of them landed on that pixel. That is the point: the number is per-mark, the
 * brightness is per-crowd.
 */
const ALPHA_BRAND = 0.55;
const ALPHA_LEADER = 0.7;
/** Split between the core disc and its halo. The halo is wider, so it is also fainter. */
const CORE_SHARE = 0.66;
const GLOW_SHARE = 0.26;
const GLOW_SCALE = 1.6;

/**
 * How much of the assistant's hue survives inside a band.
 *
 * All five platform hues at full chroma turn the field into confetti and the ranking — the thing
 * the figure exists to state — comes second to a colour key. At roughly a third of the way from
 * the column's own ink to the platform hue the striations are legible as striations and the column
 * still reads as one object. This only works against the re-spaced hues in §2.2; at the old
 * 16°/ΔL 0.05 spacing a third of the chroma is a third of nothing.
 */
const PLATFORM_CHROMA = 0.35;

type Ink = [number, number, number];

/** Fallbacks, used only if a token is missing or the browser rejects its colour syntax. */
const INK_GRAPHIC: Ink = [134, 134, 139];
const INK_ACCENT: Ink = [41, 151, 255];
const INK_PAGE: Ink = [0, 0, 0];

/**
 * Read CSS colours as numbers.
 *
 * A canvas cannot resolve `var(--graphic)`, and `getComputedStyle` hands back whatever the token was
 * authored in — these are authored in `oklch()`, which is a string this component has to be able to
 * mix, not just hand to `fillStyle`. So the browser does the parsing: paint the value into a single
 * pixel and read that pixel back. Anything the platform can render, this can read, including the
 * colour spaces that did not exist when the last hero was written — and a value the platform
 * rejects leaves the sentinel in place, which is how we detect it and fall back to the colour the
 * server sent down as a prop.
 */
function makeInkReader(): (value: string, fallback: Ink) => Ink {
  const SENTINEL = "#04070b";
  let probe: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null = null;

  if (typeof OffscreenCanvas !== "undefined") {
    probe = new OffscreenCanvas(1, 1).getContext("2d", { willReadFrequently: true });
  }
  if (!probe) {
    const element = document.createElement("canvas");
    element.width = 1;
    element.height = 1;
    probe = element.getContext("2d", { willReadFrequently: true });
  }

  return (value, fallback) => {
    const text = value.trim();
    if (!probe || text === "") return fallback;
    probe.fillStyle = SENTINEL;
    try {
      probe.fillStyle = text;
    } catch {
      return fallback;
    }
    if (probe.fillStyle === SENTINEL && text.toLowerCase() !== SENTINEL) return fallback;
    probe.clearRect(0, 0, 1, 1);
    probe.fillRect(0, 0, 1, 1);
    const pixel = probe.getImageData(0, 0, 1, 1).data;
    if (pixel[3] === 0) return fallback;
    return [pixel[0]!, pixel[1]!, pixel[2]!];
  };
}

function mixInk(from: Ink, to: Ink, amount: number): Ink {
  return [
    Math.round(from[0] + (to[0] - from[0]) * amount),
    Math.round(from[1] + (to[1] - from[1]) * amount),
    Math.round(from[2] + (to[2] - from[2]) * amount),
  ];
}

function rgb(ink: Ink): string {
  return `rgb(${ink[0]} ${ink[1]} ${ink[2]})`;
}

/** Relative luminance, only ever used to answer one question: is the ground dark or light? */
function luminance(ink: Ink): number {
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(ink[0]) + 0.7152 * channel(ink[1]) + 0.0722 * channel(ink[2]);
}

type Band = { id: string; count: number };

function bandsOf(column: FieldColumn): Band[] {
  return column.segments?.length
    ? column.segments.map((segment) => ({ id: segment.id, count: segment.count }))
    : [{ id: column.id, count: column.count }];
}

export function DecisionField({
  columns,
  className,
}: {
  columns: FieldColumn[];
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const axisRef = useRef<HTMLDivElement>(null);
  const stateLabelRef = useRef<HTMLSpanElement>(null);
  const stateValueRef = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();

  const total = columns.reduce((sum, column) => sum + column.count, 0);
  const tallest = Math.max(...columns.map((column) => column.count), 1);
  const assistants = new Set(
    columns.flatMap((column) => column.segments ?? []).map((segment) => segment.id),
  );
  assistants.delete("other");

  /*
   * The state line, in both of its states.
   *
   * Every figure on this site states its own n, and this one was the exception: it animated for
   * three seconds and told you nothing about what it was doing or what it had finished doing. The
   * readout above the field ticks the count of decisions already placed while the sort runs, then
   * resolves to the design of the run itself — so the animation is a readout of its own progress
   * rather than an effect, and what it leaves behind when it stops is the sample size.
   *
   * Rendered settled on the server. Nothing here is ever a spinner: the honest resting state is
   * "this is the whole run", and only a browser that is actually going to animate replaces it.
   */
  const totalText = total.toLocaleString("en-US");
  const settledDetail = assistants.size
    ? `N=${totalText} · ${columns.length} BRANDS × ${assistants.size} ASSISTANTS`
    : `N=${totalText} · ${columns.length} BRANDS`;

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!canvas || !host) return;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return;

    const total = columns.reduce((sum, column) => sum + column.count, 0);
    if (total === 0) return;

    // Typed arrays: at this point count, per-point objects would allocate megabytes and stutter
    // the first frames while the collector catches up.
    const driftX = new Float32Array(total);
    const driftY = new Float32Array(total);
    const settledX = new Float32Array(total);
    const settledY = new Float32Array(total);
    const driftR = new Float32Array(total);
    const phase = new Float32Array(total);
    const delay = new Float32Array(total);
    const strandOf = new Uint8Array(total);

    let width = 0;
    let height = 0;
    let dpr = 1;
    let settledR = 1.4;

    /*
     * Ink, resolved once per theme rather than per frame.
     *
     * `blend` is the part that has to be decided rather than assumed. Additive compositing is what
     * makes a dense column glow, and it is also what would turn the light theme into a white
     * rectangle — light added to light is light. On paper the same idea runs the other way: the
     * marks multiply, so a dense cell gets darker than a sparse one, and density still reads.
     */
    const readInk = makeInkReader();
    let blend: GlobalCompositeOperation = "lighter";
    let bandInk: string[][] = [];

    function resolveInk() {
      const style = getComputedStyle(host!);
      const token = (name: string, fallback: Ink) =>
        readInk(style.getPropertyValue(name), fallback);

      const graphic = token("--graphic", INK_GRAPHIC);
      const accent = token("--accent", INK_ACCENT);
      const page = token("--surface-page", INK_PAGE);
      blend = luminance(page) > 0.35 ? "multiply" : "lighter";

      bandInk = columns.map((column) => {
        const base = column.mark ? accent : graphic;
        return bandsOf(column).map((band) => {
          // A decision from a platform outside the published five carries no hue of its own; it
          // stays the column's ink rather than inventing a sixth assistant colour.
          if (band.id === "other" || band.id === column.id) return rgb(base);
          const supplied = column.segments?.find((segment) => segment.id === band.id)?.color;
          const hue = token(`--pf-${band.id}`, supplied ? readInk(supplied, base) : base);
          return rgb(mixInk(base, hue, PLATFORM_CHROMA));
        });
      });
    }

    // Deterministic, so the field is identical on every load and between server and client.
    let seed = 0x43484f53;
    const random = () => {
      seed = (seed + 0x6d2b79f5) >>> 0;
      let t = seed;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    function layout() {
      const box = host!.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = box.width;
      height = box.height;
      canvas!.width = Math.floor(width * dpr);
      canvas!.height = Math.floor(height * dpr);
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      context!.setTransform(dpr, 0, 0, dpr, 0, 0);

      seed = 0x43484f53;

      /*
       * The plot box. The floor is measured off the real axis rather than guessed at a percentage:
       * the labels wrap to two lines on narrow screens, and a guessed percentage put the shortest
       * columns underneath them.
       */
      const axisHeight = axisRef.current?.getBoundingClientRect().height ?? 30;
      const ceiling = height * 0.04;
      const floor = Math.max(ceiling + 40, height - axisHeight - height * 0.035);
      const available = floor - ceiling;

      const columnCount = columns.length;
      /*
       * One decision, made once: a gap of about two fifths of a column. Below roughly a third the
       * columns read as a single striped mass; above a half they stop reading as a set. Many
       * columns need the tighter end simply to stay wider than the dots inside them.
       */
      const gutterRatio = columnCount > 8 ? 0.26 : 0.42;
      const columnWidth = width / (columnCount + gutterRatio * (columnCount - 1));
      const gutter = columnWidth * gutterRatio;

      const tallest = Math.max(...columns.map((column) => column.count));

      /*
       * Solve the dot pitch so the tallest column exactly fills the height.
       *
       * At pitch `p` a column holds `columnWidth / p` per row and `available / p` rows, so
       * `columnWidth * available / p²` points. Set that equal to the largest count and the pitch
       * falls out. Every other column then scales honestly beneath it, on the one vertical scale.
       */
      const solved = Math.sqrt((columnWidth * available) / Math.max(1, tallest));
      /*
       * The floor here used to be 3px, and on a phone that was the whole figure.
       *
       * At 390px the solved pitch is about 2.3. Forcing it to 3 cut the dots per row from eighteen
       * to fourteen, which needed a third more rows, which squeezed the row step to 1.8 — narrower
       * than the dots — and every column came out as a set of solid vertical stripes. One dot per
       * decision was still true and completely invisible. Two pixels is the real floor: below that
       * a dot and its gap cannot both survive a device pixel even at 2x.
       */
      const pitch = Math.min(9, Math.max(2, solved));
      const perRow = Math.max(1, Math.floor(columnWidth / pitch));
      const rowCount = Math.max(1, Math.ceil(tallest / perRow));
      // Distribute across the whole column rather than leaving the remainder as a ragged margin.
      const colStep = columnWidth / perRow;
      const rowStep = Math.min(pitch, available / rowCount);
      /*
       * Ink, not hex, is what decides whether the grey columns are legible.
       *
       * A column of dots reads at roughly `π r² / (colStep · rowStep)` of its own colour — at a
       * radius of three tenths of the pitch that is a quarter, which took a grey with 6:1 contrast
       * down to something you had to hunt for while the marked column sailed through on chroma. At
       * 0.36 the coverage is nearer a half and the ranking reads across the room. The fraction is
       * what guarantees the dots never touch; the floor is a hard minimum for a visible mark, and
       * it has to stay under half the tightest pitch this can solve to or the packing welds shut.
       *
       * The halo drawn at 1.6× this radius DOES touch, deliberately. The discs still cannot weld,
       * so the count survives; the light between them is what carries the density.
       */
      settledR = Math.min(2.6, Math.max(0.55, Math.min(colStep, rowStep) * 0.36));

      // Publish the solved gutter so the axis labels sit under their own columns. Identical
      // geometry, stated once: an equal-fraction grid with this gap has the same cell centres.
      host!.style.setProperty("--field-gap", `${gutter.toFixed(2)}px`);

      /*
       * The unsorted state: fine filaments, not a rectangle of noise.
       *
       * Uniform random points across a box are the one arrangement that carries no authorship at
       * all — it is the default a canvas falls into, it reads as television static, and it says
       * nothing about the data. These are drifting strands instead: each one a smooth path of two
       * sine components, given its own amplitude, wavelength, phase and horizontal extent, so the
       * set has ragged ends and crossings rather than four hard edges. One shared shallow bow runs
       * through all of them, which is what makes the group read as one drawn object.
       *
       * Points are dealt to strands at random, so each brand's colour is dispersed through the
       * whole drift. Unsorted, the run genuinely is unreadable — you cannot tell who is winning by
       * looking, which is the honest depiction of an unaggregated pile of answers, and the reason
       * the sorted state is worth anything.
       */
      const strandCount = Math.min(18, Math.max(8, Math.round(available / 26)));
      const base = new Float32Array(strandCount);
      const x0 = new Float32Array(strandCount);
      const x1 = new Float32Array(strandCount);
      const amp1 = new Float32Array(strandCount);
      const amp2 = new Float32Array(strandCount);
      const freq1 = new Float32Array(strandCount);
      const freq2 = new Float32Array(strandCount);
      const ph1 = new Float32Array(strandCount);
      const ph2 = new Float32Array(strandCount);
      const tilt = new Float32Array(strandCount);

      for (let s = 0; s < strandCount; s += 1) {
        const at = (s + 0.5) / strandCount;
        base[s] = ceiling + available * at + (random() - 0.5) * (available / strandCount) * 0.7;
        x0[s] = random() * width * 0.2;
        x1[s] = width - random() * width * 0.2;
        amp1[s] = available * (0.02 + random() * 0.06);
        amp2[s] = available * (0.006 + random() * 0.024);
        freq1[s] = 0.85 + random() * 1.45;
        freq2[s] = 2.3 + random() * 2.9;
        ph1[s] = random() * TAU;
        ph2[s] = random() * TAU;
        /* Its own slope, so the set fans and crosses instead of reading as ruled lines — but only
           about half the spacing between neighbours. Past that the strands pile into each other in
           the middle and the drawing goes from quiet to crowded. */
        tilt[s] = (random() - 0.5) * (available / strandCount) * 1.1;
      }

      /*
       * Deal every point a strand and a position along it, over a shuffled order.
       *
       * The shuffle is the whole trick. Points are generated in column order, so handing out
       * positions along each strand in that order laid the leading brand's dots across the
       * left third of every filament: the drift came out blue on the left and grey on the right,
       * which is a ranking — the one thing this state is supposed to be unable to show. Dealt over
       * a permutation, each brand's colour is spread through the whole drawing and the unsorted
       * state is honestly unreadable. Stratifying the position rather than drawing it at random is
       * what keeps the filaments evenly beaded instead of clumped.
       */
      const order = new Int32Array(total);
      for (let i = 0; i < total; i += 1) order[i] = i;
      for (let i = total - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        const swap = order[i]!;
        order[i] = order[j]!;
        order[j] = swap;
      }

      const population = new Int32Array(strandCount);
      const slotOf = new Int32Array(total);
      for (let k = 0; k < total; k += 1) {
        const i = order[k]!;
        const s = Math.min(strandCount - 1, Math.floor(random() * strandCount));
        strandOf[i] = s;
        slotOf[i] = population[s]!;
        population[s]! += 1;
      }

      let index = 0;
      columns.forEach((column, columnIndex) => {
        const left = columnIndex * (columnWidth + gutter);

        for (let n = 0; n < column.count; n += 1) {
          const row = Math.floor(n / perRow);
          const slot = n % perRow;
          // Jitter inside the cell so the packing reads as a crowd, not a printed grid.
          settledX[index] = left + slot * colStep + colStep / 2 + (random() - 0.5) * colStep * 0.34;
          settledY[index] =
            floor - row * rowStep - rowStep / 2 + (random() - 0.5) * rowStep * 0.32;

          const s = strandOf[index]!;
          const u = (slotOf[index]! + 0.5 + (random() - 0.5) * 0.7) / Math.max(1, population[s]!);
          const x = x0[s]! + (x1[s]! - x0[s]!) * u;
          const bow = -available * 0.05 * Math.sin(Math.PI * (x / Math.max(1, width)));

          driftX[index] = x;
          driftY[index] =
            base[s]! +
            bow +
            tilt[s]! * (u - 0.5) +
            amp1[s]! * Math.sin(freq1[s]! * TAU * u + ph1[s]!) +
            amp2[s]! * Math.sin(freq2[s]! * TAU * u + ph2[s]!) +
            (random() - 0.5) * 3;
          // Varied weight, the way a drawn line varies. It converges to one radius once sorted,
          // because an even count needs an even dot.
          driftR[index] = 0.6 + random() * 1.2;
          phase[index] = random() * TAU;
          // Lower rows leave first, so the columns stack up from the floor rather than blinking on.
          delay[index] = Math.min(1, row / rowCount) * STAGGER;
          index += 1;
        }
      });
    }

    /** The line above the field, written straight to the DOM. */
    let announced = "";
    function announce(placed: number) {
      const label = stateLabelRef.current;
      const value = stateValueRef.current;
      if (!label || !value) return;
      const settled = placed >= total;
      const next = settled
        ? settledDetail
        : `${placed.toLocaleString("en-US")} / ${total.toLocaleString("en-US")}`;
      if (next === announced) return;
      announced = next;
      label.textContent = settled ? "SETTLED" : "SETTLING…";
      value.textContent = next;
    }

    function paint(progress: number, time: number) {
      context!.globalCompositeOperation = "source-over";
      context!.clearRect(0, 0, width, height);
      /*
       * Additive from here (§7.7), and the single most consequential line in the file.
       *
       * Under `source-over` the two-hundredth dot in a cell paints over the second and the cell is
       * exactly as bright as one dot. Under `lighter` every dot contributes its own light, so the
       * brightness of a patch of this figure IS the number of decisions in it — the encoding stops
       * being "how tall" alone and becomes "how tall and how concentrated". Nothing else was added
       * to the drawing to get that; it is the same 7,766 marks, composited honestly.
       */
      context!.globalCompositeOperation = blend;

      const t = progress <= 0 ? 0 : progress >= 1 ? 1 : progress;
      const span = 1 - STAGGER;
      let placed = 0;

      let base = 0;
      for (let columnIndex = 0; columnIndex < columns.length; columnIndex += 1) {
        const column = columns[columnIndex]!;
        /* The drift is the whole population overlapping at once; at the settled opacity it would
           blow out to a white haze before a single column existed. It comes up to full as the
           points find their cells and stop sharing pixels. */
        const alpha = (column.mark ? ALPHA_LEADER : ALPHA_BRAND) * (0.72 + 0.28 * t);
        /* One batch per colour rather than one per column: the points of a column are laid out in
           order, so a segment is a contiguous slice of them and the bands stack from the floor. */
        const bands = bandsOf(column);
        const inks = bandInk[columnIndex] ?? [];

        let from = 0;
        for (let bandIndex = 0; bandIndex < bands.length; bandIndex += 1) {
          const band = bands[bandIndex]!;
          /* Two paths, one pass over the points: the halo and the core are the same 7,766
             positions, and solving each position twice to draw it twice is the one avoidable cost
             in this loop. */
          const core = new Path2D();
          const glow = new Path2D();

          for (let n = from; n < from + band.count; n += 1) {
            const i = base + n;
            const local = Math.min(1, Math.max(0, (t - delay[i]!) / span));
            const e = local >= 1 ? 1 : 1 - Math.pow(1 - local, 3);
            if (e >= 1) placed += 1;
            // The drift breathes while it is still a drift, and stops the moment it is a count.
            const breathe = e >= 1 ? 0 : Math.sin(time / 1600 + phase[i]!) * (1 - e) * 4;

            const x = driftX[i]! + (settledX[i]! - driftX[i]!) * e + breathe;
            const y = driftY[i]! + (settledY[i]! - driftY[i]!) * e + breathe * 0.5;
            const r = driftR[i]! + (settledR - driftR[i]!) * e;

            core.moveTo(x + r, y);
            core.arc(x, y, r, 0, TAU);
            const g = r * GLOW_SCALE;
            glow.moveTo(x + g, y);
            glow.arc(x, y, g, 0, TAU);
          }

          context!.fillStyle = inks[bandIndex] ?? "#86868b";
          context!.globalAlpha = alpha * GLOW_SHARE;
          context!.fill(glow);
          context!.globalAlpha = alpha * CORE_SHARE;
          context!.fill(core);

          from += band.count;
        }
        base += column.count;
      }
      context!.globalAlpha = 1;
      context!.globalCompositeOperation = "source-over";
      announce(placed);
    }

    resolveInk();
    layout();
    // Hand over from the server-rendered columns. A DOM flag rather than React state: this
    // is a presentational handover, and a state flip here would re-render the subtree for nothing.
    host.dataset.ready = "true";

    /*
     * The theme can change under a canvas, and a canvas is the one thing on the page that will not
     * notice. Re-resolving on the attribute that carries the theme keeps the field on the same
     * token set as everything around it — and the repaint is only ever of a finished frame, so it
     * cannot collide with a sort in progress.
     */
    let themeWatcher: MutationObserver | null = null;

    /*
     * Data Saver is a stated preference for less, the same as reduced motion is. Both get the
     * resting state — which is not a degraded version of this figure, it is the one the figure is
     * arguing for.
     */
    const saveData =
      (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData ===
      true;

    if (reduced || saveData) {
      paint(1, 0);
      const repaintStatic = () => {
        resolveInk();
        layout();
        paint(1, 0);
      };
      const onResizeStatic = () => repaintStatic();
      window.addEventListener("resize", onResizeStatic);
      themeWatcher = new MutationObserver(() => {
        resolveInk();
        paint(1, 0);
      });
      themeWatcher.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ["data-theme", "class", "style"],
      });
      return () => {
        window.removeEventListener("resize", onResizeStatic);
        themeWatcher?.disconnect();
      };
    }

    paint(0, 0);

    let frame = 0;
    let started = 0;
    let done = false;

    const loop = (time: number) => {
      if (started === 0) started = time;
      const elapsed = time - started - HOLD_MS;
      const progress = Math.min(1, Math.max(0, elapsed / SETTLE_MS));
      paint(progress, time);
      if (progress >= 1) {
        done = true;
        return;
      }
      frame = requestAnimationFrame(loop);
    };

    // Wait for the figure to be on screen before spending the one gesture it gets. On the homepage
    // that is immediate; anywhere below the fold it is the moment the reader arrives. Nothing is
    // suspended once it is over: the loop returns rather than idling, so an off-screen field costs
    // no frames at all.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || started !== 0 || frame !== 0) return;
        frame = requestAnimationFrame(loop);
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    observer.observe(host);

    themeWatcher = new MutationObserver(() => {
      resolveInk();
      if (done || started === 0) paint(done ? 1 : 0, 0);
    });
    themeWatcher.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme", "class", "style"],
    });

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        layout();
        // A resize mid-sort would re-solve the geometry under the points; re-running the sort from
        // where it stands is worse than simply finishing it.
        if (done || started === 0) paint(done ? 1 : 0, 0);
      }, 120);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      themeWatcher?.disconnect();
      window.removeEventListener("resize", onResize);
      window.clearTimeout(resizeTimer);
    };
  }, [columns, reduced, settledDetail]);

  return (
    <div className={clsx("flex flex-col gap-2.5", className)}>
      {/* The readout the animation writes into. Settled on the server, because settled is the
          claim; a browser that is going to animate overwrites it on the first frame. */}
      <p className="readout flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-rd-xs">
        <span ref={stateLabelRef}>SETTLED</span>
        <span ref={stateValueRef} className="text-fg tabular-nums">
          {settledDetail}
        </span>
      </p>

      <div className="field" ref={hostRef}>
        {/* Plain columns, server-rendered, replaced by the canvas as soon as it has laid out. */}
        <div className="field__fallback" aria-hidden="true">
          {columns.map((column) => (
            <span
              key={column.id}
              data-mark={column.mark ? "true" : undefined}
              className="bg-graphic/55 data-[mark=true]:bg-accent/70"
              style={{ "--h": `${(column.count / tallest) * 100}%` } as React.CSSProperties}
            />
          ))}
        </div>
        <canvas
          ref={canvasRef}
          className="field__canvas"
          role="img"
          aria-label={`${total.toLocaleString("en-US")} decisions, one dot each, sorted into a column per brand: ${columns
            .map((column) => `${column.label} ${column.count.toLocaleString("en-US")}`)
            .join(", ")}.`}
        />
        {/*
          The axis, which is what makes the columns a measurement rather than a texture.

          A 1px `--rule` under the plot and two mono ticks per column — the brand, then the count it
          is made of. Set as a readout rather than as a label in the text face: these are the tick
          marks of the one figure on the page that is drawn from raw decisions, and a tick mark that
          is styled like a caption invites you to read it instead of the chart.
        */}
        <div className="field__axis border-t border-rule" aria-hidden="true" ref={axisRef}>
          {columns.map((column) => (
            <span key={column.id} data-mark={column.mark ? "true" : undefined}>
              <span
                className={clsx(
                  "field__brand readout text-rd-xs",
                  column.mark ? "text-fg" : "text-fg-caption",
                )}
              >
                {column.label}
              </span>
              <span
                className={clsx(
                  "field__count text-rd tabular-nums",
                  column.mark ? "text-accent" : "text-fg-caption",
                )}
              >
                {column.count.toLocaleString("en-US")}
              </span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
