import { LOOK, type Kind } from "@/components/street/art";
import { agentPixels } from "@/components/street/pixel";

/**
 * The street's pixel agent as SVG: the same pixels the street draws, one square per art pixel.
 * Standing on (0, 0), about 74 units tall, like the old vector figure, so scenes can place it the same way.
 */
export function Figure({ kind, lit = true, step = 1 }: { kind: Kind; lit?: boolean; step?: number }) {
  const k = (kind in LOOK ? kind : "lark") as Kind;
  const u = 3.3;
  return (
    <g transform={`translate(${-4.5 * u} 0) scale(${u})`} shapeRendering="crispEdges">
      <rect x="1" y="0" width="7" height="1" fill="rgba(0,0,0,0.5)" />
      {agentPixels(k, step, { lit }).map(([x, y, c], i) => <rect key={i} x={x} y={y} width="1.02" height="1.02" fill={c} />)}
    </g>
  );
}

/** The figure on its own, for a line of text. */
export function FigureIcon({ kind, height = 40, className }: { kind: string; height?: number; className?: string }) {
  const k = (kind in LOOK ? kind : "lark") as Kind;
  return (
    <svg className={className} viewBox="-18 -82 40 86" width={(height * 40) / 86} height={height} aria-hidden="true">
      <Figure kind={k} />
    </svg>
  );
}
