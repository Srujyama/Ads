import clsx from "clsx";
import Link from "next/link";
import { count, pts } from "@/lib/format";
import type { Interval } from "@/lib/metrics";
import { Measure, type MeasureTone } from "./Measure";

/**
 * A labelled `<Measure>` on a hairline-ruled row — the shape a panel of related figures takes
 * outside a table (docs/DESIGN-SYSTEM.md §6.2).
 *
 * The `±1.4 PTS · N_EFF 764` line is the whole point of the component, so it is drawn at
 * `--fg-caption` via `readout` and is never the faintest thing in the row (§2.2, §4.9).
 * When the interval is genuinely null this line drops the `±` rather than inventing one —
 * `<Measure>` itself prints `NO INTERVAL AT THIS GRANULARITY`, so the two never repeat.
 */
export function MeasureRow({
  label,
  value,
  interval,
  href,
  n,
  scale,
  tone = "neutral",
  className,
}: {
  label: string;
  value: number;
  interval: Interval | null;
  href?: string;
  /** Effective sample size behind this figure. Printed beside the interval when given. */
  n?: number;
  scale?: number;
  tone?: MeasureTone;
  className?: string;
}) {
  const parts = [
    interval ? `±${pts(interval.halfWidth)} PTS` : null,
    n === undefined ? null : `N_EFF ${count(n)}`,
  ].filter(Boolean) as string[];

  return (
    <div
      className={clsx(
        "flex items-end justify-between gap-6 border-b border-rule-faint py-2.5 last:border-b-0",
        className,
      )}
    >
      <div className="min-w-0">
        {href ? (
          <Link
            href={href}
            className="interactive text-sm text-fg-secondary hover:text-fg"
          >
            {label}
          </Link>
        ) : (
          <span className="text-sm text-fg-secondary">{label}</span>
        )}
        {parts.length > 0 && (
          <span className="readout mt-1 block text-rd-xs">{parts.join(" · ")}</span>
        )}
      </div>
      <Measure
        value={value}
        interval={interval}
        scale={scale}
        tone={tone}
        className="w-28 shrink-0"
      />
    </div>
  );
}
