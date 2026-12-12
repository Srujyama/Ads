import type { ActorClass, OutcomeStatus } from "../shared/types";
import { cell, CELL_H, CELL_W, glyph, GLYPH_H, GLYPH_W, paintColor, runs } from "./glyph";

interface Props {
  kind: ActorClass;
  /** Screen pixels per square. */
  u?: number;
  outcome?: OutcomeStatus;
  disputed?: boolean;
  gx?: number;
  gy?: number;
  /** Draw the whole cell, with its result row and dispute flag. */
  whole?: boolean;
  title?: string;
  className?: string;
}

/** One mark as crisp squares, for rows, legends and slips. */
export default function EyeMark({
  kind,
  u = 2,
  outcome,
  disputed,
  gx,
  gy,
  whole,
  title,
  className,
}: Props) {
  const w = whole ? CELL_W : GLYPH_W,
    h = whole ? CELL_H : GLYPH_H;
  const pixels = whole
    ? cell(kind, { gx, gy, outcome, disputed })
    : glyph(kind, { gx, gy });
  return (
    <svg
      className={className}
      width={w * u}
      height={h * u}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
      focusable="false"
    >
      {runs(pixels, w).map((run, i) => (
        <rect
          key={i}
          x={run.x}
          y={run.y}
          width={run.w}
          height={1}
          fill={paintColor[run.paint]}
        />
      ))}
    </svg>
  );
}
