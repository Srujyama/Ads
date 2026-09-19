import { pct } from "@/lib/format";

export type SeriesDatum = {
  label: string;
  value: number;
  interval: { lo: number; hi: number };
  methodVersion: string;
  methodChange: boolean;
};

const W = 640;
const H = 240;
const PAD_X = 16;
const PAD_Y = 22;

/**
 * Weekly series with its confidence band and method-version markers.
 *
 * The band is the point of the chart. A bare trend line invites readers to interpret every wiggle
 * as movement; drawing the interval makes it obvious when two weeks are indistinguishable. Method
 * changes are marked rather than smoothed over, because docs/02-evaluation-standard.md requires a
 * material method change to start a new series rather than silently rewrite the old one.
 */
export function IntervalSeries({ data, label }: { data: SeriesDatum[]; label: string }) {
  if (data.length < 2) return null;

  const lo = Math.min(...data.map((point) => point.interval.lo));
  const hi = Math.max(...data.map((point) => point.interval.hi));
  const pad = (hi - lo) * 0.18 || 0.02;
  const min = Math.max(0, lo - pad);
  const max = hi + pad;
  const span = max - min || 1;

  const x = (index: number) => PAD_X + (index / (data.length - 1)) * (W - PAD_X * 2);
  const y = (value: number) => H - PAD_Y - ((value - min) / span) * (H - PAD_Y * 2);

  const line = data
    .map((point, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(point.value).toFixed(1)}`)
    .join(" ");

  const band = [
    ...data.map((point, index) => `${index === 0 ? "M" : "L"}${x(index).toFixed(1)},${y(point.interval.hi).toFixed(1)}`),
    ...data
      .slice()
      .reverse()
      .map((point, index) => `L${x(data.length - 1 - index).toFixed(1)},${y(point.interval.lo).toFixed(1)}`),
    "Z",
  ].join(" ");

  const gridValues = [min, min + span / 2, max];
  const current = data[data.length - 1]!;

  return (
    <div>
      <svg className="series" viewBox={`0 0 ${W} ${H}`} role="img">
        <title>{`${label}: pick rate week by week, with the margin of error around each week`}</title>
        <desc>
          {data
            .map((point) => `${point.label}: ${pct(point.value)} (${pct(point.interval.lo)}–${pct(point.interval.hi)})`)
            .join("; ")}
        </desc>

        {gridValues.map((value) => (
          <g key={value}>
            <line className="c-grid" x1={PAD_X} x2={W - PAD_X} y1={y(value)} y2={y(value)} />
            <text className="c-axis" x={0} y={y(value) - 4}>
              {pct(value, 0)}
            </text>
          </g>
        ))}

        <path className="c-band" d={band} />
        <path className="c-line" d={line} />

        {data.map((point, index) =>
          point.methodChange ? (
            <g key={point.label}>
              <line
                className="series__marker"
                x1={x(index)}
                x2={x(index)}
                y1={PAD_Y - 12}
                y2={H - PAD_Y}
              />
              <text className="c-axis" x={x(index) + 4} y={PAD_Y - 6}>
                {point.methodVersion}
              </text>
            </g>
          ) : null,
        )}

        <circle cx={x(data.length - 1)} cy={y(current.value)} r={4} className="c-dot" />
      </svg>

      <div className="series__axis" aria-hidden="true">
        {data.map((point, index) =>
          index === 0 || index === data.length - 1 || index === Math.floor(data.length / 2) ? (
            <span key={point.label}>{point.label}</span>
          ) : null,
        )}
      </div>
    </div>
  );
}
