/** Small pixel drawings on the eye marks' grid: a tick, a cross, and a seal drawn from a signature.
 * They draw in currentColor, so the text colour around them decides their ink. */

function Grid({ rows, u, title, className }: { rows: string[]; u: number; title?: string; className?: string }) {
  const w = rows[0].length;
  const h = rows.length;
  const cells: { x: number; y: number }[] = [];
  rows.forEach((row, y) => [...row].forEach((c, x) => c === "#" && cells.push({ x, y })));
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
      {cells.map(({ x, y }) => (
        <rect key={`${x}.${y}`} x={x} y={y} width={1} height={1} fill="currentColor" />
      ))}
    </svg>
  );
}

const TICK = [
  ".......",
  "......#",
  ".....##",
  "#...##.",
  "##.##..",
  ".###...",
  "..#....",
];
const CROSS = [
  ".......",
  "#....#.",
  ".#..#..",
  "..##...",
  "..##...",
  ".#..#..",
  "#....#.",
];

export const Tick = ({ u = 2, className, title }: { u?: number; className?: string; title?: string }) => (
  <Grid rows={TICK} u={u} className={className} title={title} />
);
export const Cross = ({ u = 2, className, title }: { u?: number; className?: string; title?: string }) => (
  <Grid rows={CROSS} u={u} className={className} title={title} />
);

/** A 9 by 9 seal: a frame around a mirrored 5 by 5 pattern read from the signature's bytes. */
export function Seal({ bytes, u = 3, title }: { bytes: Uint8Array; u?: number; title?: string }) {
  const bit = (n: number) => ((bytes[Math.floor(n / 8) % Math.max(1, bytes.length)] ?? 0) >> n % 8) & 1;
  const rows: string[] = [];
  for (let y = 0; y < 9; y++) {
    let row = "";
    for (let x = 0; x < 9; x++) {
      if (y === 0 || y === 8 || x === 0 || x === 8) row += "#";
      else if (y === 1 || y === 7 || x === 1 || x === 7) row += ".";
      else {
        const cx = x - 2 < 3 ? x - 2 : 6 - x; // mirror across the middle column
        row += bit((y - 2) * 3 + cx) ? "#" : ".";
      }
    }
    rows.push(row);
  }
  return <Grid rows={rows} u={u} title={title} />;
}
