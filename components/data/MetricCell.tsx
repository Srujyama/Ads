import type { ReactNode } from "react";

/**
 * A labelled figure.
 *
 * `value` takes a node rather than a string so a `<Counter>` can be passed in — the figure is the
 * one thing on the page worth animating, and typing this as `string` made that impossible at
 * every call site. `label` stays a string: it is never anything but words.
 */
export function MetricCell({
  label,
  value,
  note,
  interval,
}: {
  label: string;
  value: ReactNode;
  note?: string;
  interval?: string;
}) {
  return (
    <div className="metric">
      <span className="metric__label">{label}</span>
      <span className="metric__value">{value}</span>
      {note && <span className="metric__note">{note}</span>}
      {interval && <span className="metric__interval">{interval}</span>}
    </div>
  );
}
