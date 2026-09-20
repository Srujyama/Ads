import type { ReactNode } from "react";

/**
 * STATUS AFTER §14 (T19): no call sites left; `components/ui/Accordion.tsx` is the supported one.
 *
 * `/developers` and `/methodology` were the two consumers, and both of those pages stopped needing
 * a disclosure when the reference material inside them stopped being prose: fourteen record fields
 * and eleven envelope fields are `ident` cells in a box grid, which is smaller on the page than
 * the closed `<summary>` rows that used to hide the paragraphs about them.
 *
 * Kept because `components/index.ts` (outside T19's scope) re-exports it; it draws `.disclosure`
 * from `app/styles/editorial.css`, so T22 removes both together.
 */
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
