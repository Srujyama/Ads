import Link from "next/link";
import type { ReactNode } from "react";

/**
 * STATUS AFTER §14 (T19): no call sites left on the editorial routes, and none may return.
 *
 * §8.6 and §14.3 are explicit for `/about`, `/methodology`, `/developers`, `/partners`, `/badges`
 * and `/research`: **no bezels — hairline rules and whitespace, never a card.** What replaced the
 * card grids on those six routes is the §14.3 hairline box grid (1px-outlined cells butted edge to
 * edge on a shared grid, no fill, no shadow, no radius), which carries the same set in a third of
 * the vertical space and without asking the reader to parse eleven identical rectangles.
 *
 * Kept because `components/index.ts` (outside T19's scope) re-exports it; it draws `.card` from
 * `app/styles/editorial.css`, so T22 removes both together. `components/ui/Card.tsx` is the
 * supported panel for the routes that legitimately have one.
 */
/**
 * A filled panel holding one whole idea.
 *
 * ## When this is right, and when `RowList` is right instead
 *
 * A card is an **object**: something with a surface, which you could pick up and put somewhere
 * else. A conflict of interest with its mitigation, a report with its finding and its byline, a
 * research piece with its standfirst — those are objects, and a panel around one is honest.
 *
 * An **onward link is not an object**. "See the decisions · every number opens to the tests behind
 * it · 9,630 questions asked" is a signpost, and three signposts side by side in three identical
 * filled boxes is the pattern `docs/18-anti-slop.md` names outright: *"same-size cards of heading +
 * text as the page's structure. Cards are the lazy container."* Mercor puts exactly that content
 * in a hairline-separated row list with a chevron and no box — measured on the running site, and
 * written up in `RowList`, which is the component to reach for there.
 *
 * The test, in one line: **if the reader is choosing where to go next, use `RowList`; if they are
 * reading a set of things, use `Card`.**
 *
 * ## What this changes
 *
 * Nothing, visually. It renders the `.card` markup that eleven sections currently hand-roll as a
 * `<div className="card">` with four `<span>`s inside it — same classes, same order, same output —
 * so that the markup has one definition instead of eleven, `card__foot` cannot go missing, and a
 * link card cannot be built out of a `<div>` by accident. The grid above it still owns the equal
 * heights (`.cards > * { block-size: 100% }`); the card owns nothing but itself.
 */
export function Card({
  title,
  body,
  foot,
  href,
}: {
  title: ReactNode;
  body?: ReactNode;
  /** A byline, a date, a count. The line that sits at the bottom whatever the card's height. */
  foot?: ReactNode;
  /** Set it and the whole card is the target, which is the only reason a card ever gets a hover. */
  href?: string;
}) {
  const inner = (
    <>
      <span className="card__title">{title}</span>
      {body && <span className="card__body">{body}</span>}
      {foot && <span className="card__foot">{foot}</span>}
    </>
  );

  if (href) {
    return (
      <Link className="card" href={href}>
        {inner}
      </Link>
    );
  }

  return <div className="card">{inner}</div>;
}
