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

  /*
   * The labels are HTML over the chart, not <text> inside it.
   *
   * The svg is `viewBox="0 0 640 240"` stretched to its container, so everything in user units is
   * multiplied by the container width over 640 — in a 1230px dashboard panel that is 1.92x, and a
   * `font-size: 10px` axis label painted at 19px. It looked like someone had set the version marker
   * in display type. data.css already states the rule for the bar figures ("text inside a stretched
   * <svg> scales with the viewBox and goes soft"); this chart was the one place still breaking it.
   *
   * Positions come from the same x()/y() the paths use, converted to percentages, so the labels
   * stay pinned to the geometry at any width while being set in real CSS pixels.
   */
  const pctX = (value: number) => `${(value / W) * 100}%`;
  const pctY = (value: number) => `${(value / H) * 100}%`;

  return (
    <div className="series__wrap">
      <svg className="series" viewBox={`0 0 ${W} ${H}`} role="img">
        <title>{`${label}: pick rate week by week, with the margin of error around each week`}</title>
        <desc>
          {data
            .map((point) => `${point.label}: ${pct(point.value)} (${pct(point.interval.lo)}–${pct(point.interval.hi)})`)
            .join("; ")}
        </desc>

        {gridValues.map((value) => (
          <line
            key={value}
            className="c-grid"
            x1={PAD_X}
            x2={W - PAD_X}
            y1={y(value)}
            y2={y(value)}
          />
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
            </g>
          ) : null,
        )}

        <circle cx={x(data.length - 1)} cy={y(current.value)} r={4} className="c-dot" />
      </svg>

      {gridValues.map((value) => (
        <span className="series__tick" key={value} style={{ top: pctY(y(value)) }} aria-hidden="true">
          {pct(value, 0)}
        </span>
      ))}

      {data.map((point, index) =>
        point.methodChange ? (
          <span
            className="series__version"
            key={point.label}
            style={{ left: pctX(x(index)) }}
            aria-hidden="true"
          >
            {point.methodVersion}
          </span>
        ) : null,
      )}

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
