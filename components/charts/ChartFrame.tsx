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
};

/**
 * Every published figure carries its sample size and its uncertainty.
 *
 * `caption` is a required prop so the contract is enforced by the type checker rather than by
 * review. It was optional once, and the two pages every other page was told to copy were the two
 * that quietly skipped it.
 *
 * It used to carry the method version and a free list of extras too, and on a page with six charts
 * that printed "version Pilot 0.4 · 9,630 tests · 321 questions · 5 AI assistants · 2 wordings ×
 * 3 repeats" six times. Repeating a constant under every figure does not make the figure more
 * credible; it trains the reader to skip the line that carries the sample size. The version, the
 * run and the date are in the footer of every page, once.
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
