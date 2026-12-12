import type { ReactNode } from "react";

export type Fact = readonly [name: ReactNode, value: ReactNode, note?: ReactNode];

/** Facts as rows: a name on a dotted leader, its value beside it, a note under the value. */
export function Rows({
  rows,
  major,
}: {
  rows: readonly Fact[];
  major?: boolean;
}) {
  return (
    <dl className={`doc-rows${major ? " is-major" : ""}`}>
      {rows.map(([name, value, note], n) => (
        <div className="doc-row" key={n}>
          <dt>
            <span>{name}</span>
            <span className="e-lead-dots" aria-hidden="true" />
          </dt>
          <dd>
            {value}
            {note && <span className="doc-note">{note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** One plain sentence to a row. */
export function Lines({ items }: { items: readonly ReactNode[] }) {
  return (
    <ul className="doc-lines">
      {items.map((item, n) => (
        <li key={n}>{item}</li>
      ))}
    </ul>
  );
}
