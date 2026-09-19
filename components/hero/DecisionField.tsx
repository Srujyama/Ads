"use client";

import { useReducedMotion } from "motion/react";
import { useEffect, useRef } from "react";

export type FieldColumn = {
  id: string;
  label: string;
  /** Decisions this brand won. One point is drawn per decision. */
  count: number;
  /** CSS colour, resolved on the server so the canvas never reads the stylesheet. */
  color: string;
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
 */

const TAU = Math.PI * 2;

/** How long the sort takes, and how long the unsorted state is held first so it can be looked at. */
const SETTLE_MS = 2400;
const HOLD_MS = 820;
/** The share of the timeline spent staggering, so columns stack from the floor up. */
const STAGGER = 0.42;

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
  const reduced = useReducedMotion();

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

    function paint(progress: number, time: number) {
      context!.clearRect(0, 0, width, height);

      const t = progress <= 0 ? 0 : progress >= 1 ? 1 : progress;
      const span = 1 - STAGGER;

      let base = 0;
      for (let columnIndex = 0; columnIndex < columns.length; columnIndex += 1) {
        const column = columns[columnIndex]!;
        context!.fillStyle = column.color;
        context!.globalAlpha = Math.min(1, (column.mark ? 0.68 : 0.6) + 0.35 * t);
        context!.beginPath();

        for (let n = 0; n < column.count; n += 1) {
          const i = base + n;
          const local = Math.min(1, Math.max(0, (t - delay[i]!) / span));
          const e = local >= 1 ? 1 : 1 - Math.pow(1 - local, 3);
          // The drift breathes while it is still a drift, and stops the moment it is a count.
          const breathe = e >= 1 ? 0 : Math.sin(time / 1600 + phase[i]!) * (1 - e) * 4;

          const x = driftX[i]! + (settledX[i]! - driftX[i]!) * e + breathe;
          const y = driftY[i]! + (settledY[i]! - driftY[i]!) * e + breathe * 0.5;
          const r = driftR[i]! + (settledR - driftR[i]!) * e;

          context!.moveTo(x + r, y);
          context!.arc(x, y, r, 0, TAU);
        }

        context!.fill();
        base += column.count;
      }
      context!.globalAlpha = 1;
    }

    layout();
    // Hand over from the server-rendered columns. A DOM flag rather than React state: this
    // is a presentational handover, and a state flip here would re-render the subtree for nothing.
    host.dataset.ready = "true";

    if (reduced) {
      paint(1, 0);
      const onResizeStatic = () => {
        layout();
        paint(1, 0);
      };
      window.addEventListener("resize", onResizeStatic);
      return () => window.removeEventListener("resize", onResizeStatic);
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
    // that is immediate; anywhere below the fold it is the moment the reader arrives.
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting || started !== 0 || frame !== 0) return;
        frame = requestAnimationFrame(loop);
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    observer.observe(host);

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
      window.removeEventListener("resize", onResize);
      window.clearTimeout(resizeTimer);
    };
  }, [columns, reduced]);

  const total = columns.reduce((sum, column) => sum + column.count, 0);
  const tallest = Math.max(...columns.map((column) => column.count), 1);

  return (
    <div className={`field ${className ?? ""}`} ref={hostRef}>
      {/* Plain columns, server-rendered, replaced by the canvas as soon as it has laid out. */}
      <div className="field__fallback" aria-hidden="true">
        {columns.map((column) => (
          <span
            key={column.id}
            data-mark={column.mark ? "true" : undefined}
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
      <div className="field__axis" aria-hidden="true" ref={axisRef}>
        {columns.map((column) => (
          <span key={column.id} data-mark={column.mark ? "true" : undefined}>
            <span className="field__brand">{column.label}</span>
            <span className="field__count">{column.count.toLocaleString("en-US")}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
