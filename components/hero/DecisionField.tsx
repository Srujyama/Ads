"use client";

import { useScroll, useReducedMotion } from "motion/react";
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
 * The hero, drawn from the measurement itself.
 *
 * Every point on this canvas is one decision in the run. They begin scattered — which is what an
 * unaggregated pile of AI answers actually is — and settle into one column per brand, each column
 * exactly as tall as the decisions that brand won. The bar chart is not a picture of the data. It
 * is the data, one dot per decision, and the height of each column is a count you could stand there
 * and tally.
 *
 * That is also the argument the page is making, in the only form that does not require the reader
 * to take it on faith: noise on the left, a measurement on the right, and nothing added in between.
 *
 * Driven by scroll rather than a timer, so the reader controls the resolve and can hold it halfway.
 * Under `prefers-reduced-motion` it paints the settled state once and never animates.
 */
export function DecisionField({
  columns,
  className,
}: {
  columns: FieldColumn[];
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: hostRef,
    offset: ["start start", "end start"],
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = hostRef.current;
    if (!canvas || !host) return;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context) return;

    const total = columns.reduce((sum, column) => sum + column.count, 0);
    if (total === 0) return;

    // Typed arrays: at this point count, per-point objects would allocate megabytes and stutter
    // the first scroll while the collector catches up.
    const scatterX = new Float32Array(total);
    const scatterY = new Float32Array(total);
    const settledX = new Float32Array(total);
    const settledY = new Float32Array(total);
    const drift = new Float32Array(total);
    const tint = new Uint8Array(total);

    let width = 0;
    let height = 0;
    let dpr = 1;
    let dotRadius = 2;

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

      const columnCount = columns.length;
      // Inset so the outer columns do not bleed off the canvas edge.
      const inset = Math.max(12, width * 0.02);
      const usable = width - inset * 2;
      const gutter = Math.max(8, usable * 0.02);
      const columnWidth = (usable - gutter * (columnCount - 1)) / columnCount;
      const floor = height * 0.92;
      const ceiling = height * 0.08;
      const available = floor - ceiling;
      const tallest = Math.max(...columns.map((column) => column.count));

      /*
       * Solve the dot spacing so the tallest column exactly fills the height available.
       *
       * With a square packing at spacing `s`, a column holds (columnWidth / s) per row and
       * (available / s) rows, so it holds columnWidth * available / s² points. Setting that equal
       * to the largest count and solving for s makes the leading column reach the ceiling and
       * every other column scale honestly beneath it. Picking a fixed dot size instead leaves the
       * chart floating in the bottom third, which is what it did before.
       */
      const solved = Math.sqrt((columnWidth * available) / Math.max(1, tallest));
      const step = Math.min(9, Math.max(3, solved));
      const dot = Math.min(3, Math.max(1.05, step / 2.25));
      const perRow = Math.max(1, Math.floor(columnWidth / step));
      const rowStep = Math.min(step, available / Math.max(1, Math.ceil(tallest / perRow)));

      dotRadius = dot;

      let index = 0;
      columns.forEach((column, columnIndex) => {
        // Every column shares the one vertical scale solved for above, so heights compare directly.
        const left = inset + columnIndex * (columnWidth + gutter);

        for (let n = 0; n < column.count; n += 1) {
          const row = Math.floor(n / perRow);
          const slot = n % perRow;
          // Jitter inside the cell so the packing reads as a crowd, not a printed grid.
          settledX[index] = left + slot * step + step / 2 + (random() - 0.5) * step * 0.35;
          settledY[index] = floor - row * rowStep - rowStep / 2 + (random() - 0.5) * rowStep * 0.3;

          scatterX[index] = random() * width;
          scatterY[index] = ceiling + random() * (floor - ceiling);
          drift[index] = random() * Math.PI * 2;
          tint[index] = columnIndex;
          index += 1;
        }
      });
    }

    function paint(progress: number, time: number) {
      context!.clearRect(0, 0, width, height);

      // Ease the resolve so the last stretch settles rather than arriving linearly.
      const t = progress <= 0 ? 0 : progress >= 1 ? 1 : 1 - Math.pow(1 - progress, 3);
      const dot = dotRadius;

      let cursor = 0;
      for (let columnIndex = 0; columnIndex < columns.length; columnIndex += 1) {
        const column = columns[columnIndex]!;
        context!.fillStyle = column.color;
        context!.beginPath();

        for (let n = 0; n < column.count; n += 1) {
          const i = cursor + n;
          // Points travel at slightly different rates so the field resolves as a wave.
          const lead = 1 + (tint[i]! % 3) * 0.12;
          const local = Math.min(1, t * lead);
          const breathe = Math.sin(time / 1400 + drift[i]!) * (1 - local) * 5;

          const x = scatterX[i]! + (settledX[i]! - scatterX[i]!) * local + breathe;
          const y = scatterY[i]! + (settledY[i]! - scatterY[i]!) * local + breathe * 0.6;

          context!.moveTo(x, y);
          context!.arc(x, y, dot, 0, Math.PI * 2);
        }

        context!.globalAlpha = 0.55 + 0.45 * t;
        context!.fill();
        context!.globalAlpha = 1;
        cursor += column.count;
      }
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

    let frame = 0;
    let running = true;
    const loop = (time: number) => {
      if (running) paint(scrollYProgress.get(), time);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);

    // Stop drawing once the hero has left the viewport; there is nothing to see and it costs a
    // frame budget the rest of the page would rather have.
    const observer = new IntersectionObserver(
      ([entry]) => {
        running = entry?.isIntersecting ?? false;
      },
      { rootMargin: "120px" },
    );
    observer.observe(host);

    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(layout, 120);
    };
    window.addEventListener("resize", onResize);

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", onResize);
      window.clearTimeout(resizeTimer);
    };
  }, [columns, reduced, scrollYProgress]);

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
            style={{ "--h": `${(column.count / tallest) * 78}%` } as React.CSSProperties}
          />
        ))}
      </div>
      <canvas
        ref={canvasRef}
        className="field__canvas"
        role="img"
        aria-label={`${total.toLocaleString("en-US")} decisions, one dot each, stacked into a column per brand: ${columns
          .map((column) => `${column.label} ${column.count.toLocaleString("en-US")}`)
          .join(", ")}.`}
      />
      <div className="field__axis" aria-hidden="true">
        {columns.map((column) => (
          <span key={column.id} data-mark={column.mark ? "true" : undefined}>
            {column.label}
          </span>
        ))}
      </div>
    </div>
  );
}
