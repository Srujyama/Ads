import type { ReactNode } from "react";

export type ChartCaption = {
  /** Effective sample size behind the figure. */
  n?: number;
  /**
   * The uncertainty statement. **Required**, because the honest answer is sometimes that there
   * isn't one — "no interval: a mean over cells, not a ratio estimate" is a valid value and a far
   * better one than silence. A figure that simply omits this reads as though it has no uncertainty.
   */
  interval: string;
  /** e.g. "Pilot 0.4" */
  method?: string;
  /** Anything else worth stating, such as the window or the platform mix. */
  extra?: string[];
};

/**
 * Every published figure carries its sample size, its uncertainty and its method version.
 *
 * This is a hard contract, not decoration: docs/11-design-system.md treats a chart without those
 * three as unshippable, because a point estimate presented without them is precisely the practice
 * this benchmark exists to argue against.
 *
 * `caption` is a required prop so the contract is enforced by the type checker rather than by
 * review. It was optional once, and the two pages every other page was told to copy were the two
 * that quietly skipped it.
 */
export function ChartFrame({
  title,
  aside,
  caption,
  children,
}: {
  title?: string;
  aside?: ReactNode;
  caption: ChartCaption;
  children: ReactNode;
}) {
  const parts: string[] = [];
  if (caption.n !== undefined) parts.push(`sample size ${caption.n.toLocaleString("en-US")}`);
  parts.push(caption.interval);
  if (caption.method) parts.push(`version ${caption.method}`);
  if (caption.extra) parts.push(...caption.extra);

  return (
    <figure className="chart__frame">
      {/*
        `figcaption` has to be a direct child of `figure` — wrapped in a div it is invalid markup
        and the figure gets no accessible name, which silently un-labelled every chart on the site.
        The flex row is the caption element itself rather than a wrapper inside it.
      */}
      {(title || aside) && (
        <figcaption className="chart__head">
          {title ? <span className="chart__title">{title}</span> : <span />}
          {aside}
        </figcaption>
      )}
      {children}
      <p className="chart__caption">
        {parts.map((part) => (
          <b key={part}>{part}</b>
        ))}
      </p>
    </figure>
  );
}
