import type { ReactNode } from "react";

/**
 * A row you can open.
 *
 * Reference material does not have to be *visible* to be *available* — it has to be findable.
 * `/developers` ran to 22.5 screens because every endpoint's full envelope, error table and field
 * list was on the page at once; behind these rows it is 6.4, and nothing was deleted.
 *
 * Built on `<details>` rather than on state, so it works before hydration, is findable by the
 * browser's own in-page search, and needs no JavaScript at all.
 *
 * One trap worth knowing, because it cost an agent a round: **do not set `display` on the
 * `<summary>`.** Overriding it drops the element's `list-item` display and takes the native
 * disclosure triangle with it, which leaves a row that looks like dim body text and gives no hint
 * it can be opened. Lay the summary out with its children, never with its own `display`.
 */
export function Disclosure({
  summary,
  note,
  children,
}: {
  summary: ReactNode;
  /** A short aside on the summary line — a count, a path, a status. */
  note?: string;
  children: ReactNode;
}) {
  return (
    <details className="disclosure">
      <summary className="disclosure__summary">
        {summary}
        {note && <span className="disclosure__note">{note}</span>}
      </summary>
      <div className="disclosure__body">{children}</div>
    </details>
  );
}
