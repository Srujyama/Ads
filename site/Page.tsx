import type { ReactNode } from "react";

/**
 * The top of a page: the answer as the headline, then a quieter second beat on its own line,
 * then one or two sentences. `beat` is the grey line; a title may also carry its own
 * <span className="e-quiet"> instead.
 */
export function PageHead({
  title,
  beat,
  lead,
  children,
}: {
  /** The answer, in ink. */
  title: ReactNode;
  /** The second beat, in quiet grey, on a line of its own. */
  beat?: ReactNode;
  lead?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="wrap page-head">
      <h1 className="e-display">
        {title}
        {beat && (
          <>
            {" "}
            <span className="e-quiet page-beat">{beat}</span>
          </>
        )}
      </h1>
      {lead && <p className="e-lead">{lead}</p>}
      {children}
    </header>
  );
}

/**
 * One part of a page: a plain sentence as its heading, then the thing itself. `name` only
 * names a section that has no heading, for screen readers; nothing shows it.
 */
export function Sec({
  title,
  children,
  id,
  name,
}: {
  title?: ReactNode;
  children: ReactNode;
  id?: string;
  name?: string;
}) {
  const headId = title && id ? `${id}-title` : undefined;
  return (
    <section
      className="wrap page-sec"
      id={id}
      aria-labelledby={headId}
      aria-label={headId ? undefined : name}
    >
      {title && (
        <h2 className="page-sec-title" id={headId}>
          {title}
        </h2>
      )}
      <div className="page-sec-body">{children}</div>
    </section>
  );
}

/** The last thing on a page: one sentence and the one thing to do next. */
export function Closing({
  title,
  href = "/pilot",
  action = "Start a pilot",
  note,
}: {
  title: ReactNode;
  href?: string;
  action?: string;
  /** A short plain line under the action, when one is owed (what isn't live yet). */
  note?: ReactNode;
}) {
  return (
    <section className="wrap close" aria-label={action}>
      <h2 className="close-say">{title}</h2>
      <div className="close-act">
        <a className="e-btn is-large" href={href}>
          {action}
        </a>
        {note && <p className="close-note">{note}</p>}
      </div>
    </section>
  );
}
