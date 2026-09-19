import Link from "next/link";
import { pct } from "@/lib/format";

export type ShareRow = {
  key: string;
  label: string;
  href?: string;
  value: number;
  interval?: { lo: number; hi: number };
  /** The measured quantity being highlighted. At most one row per figure. */
  mark?: boolean;
  note?: string;
};

/**
 * Horizontal share bars with the confidence interval drawn on the bar itself.
 *
 * Rendered as HTML rather than SVG so the labels stay crisp at any width and the figure is
 * natively readable rather than needing a parallel text equivalent.
 */
export function ShareBar({
  rows,
  max,
  labelWidth,
  height,
  digits = 1,
}: {
  rows: ShareRow[];
  /** Scale ceiling. Defaults to the largest value, padded, so small differences stay legible. */
  max?: number;
  labelWidth?: string;
  height?: string;
  digits?: number;
}) {
  const ceiling =
    max ??
    Math.max(
      0.0001,
      ...rows.map((row) => (row.interval ? row.interval.hi : row.value)),
    ) * 1.06;

  const scale = (value: number) => `${Math.min(100, Math.max(0, (value / ceiling) * 100))}%`;

  return (
    <div
      className="bars"
      style={
        {
          "--bar-label": labelWidth,
          "--bar-height": height,
        } as React.CSSProperties
      }
    >
      {rows.map((row) => (
        <div className="bar-row" key={row.key}>
          <div className="bar-row__label">
            {row.href ? <Link href={row.href}>{row.label}</Link> : row.label}
          </div>
          <div className="bar-track">
            <div
              className="bar-fill"
              data-mark={row.mark ? "true" : undefined}
              style={{ "--v": scale(row.value) } as React.CSSProperties}
            />
            {row.interval && (
              <div
                className="bar-ci"
                style={
                  {
                    "--lo": scale(row.interval.lo),
                    "--hi": scale(row.interval.hi),
                  } as React.CSSProperties
                }
                aria-hidden="true"
              />
            )}
          </div>
          <div className="bar-row__value">
            {pct(row.value, digits)}
            {row.note && <small>{row.note}</small>}
          </div>
        </div>
      ))}
    </div>
  );
}
