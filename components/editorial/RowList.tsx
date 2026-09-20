import Link from "next/link";
import type { ReactNode } from "react";

/**
 * STATUS AFTER §14 (T19): superseded on the rebuilt routes, kept for the barrel.
 *
 * The argument in this file — an onward link is not an object, so it is a hairline row and not a
 * card — is exactly what `/research` and the article footer now do, but they draw it with Tailwind
 * utilities (`border-b border-rule-faint`, `readout`, the whole row as the link) instead of with
 * `.stack`/`.rule`/`.lead`/`.body--note` from `app/styles/base.css` and `editorial.css`. §14 also
 * removed the `note` line from those listings: a standfirst printed in a listing is printed again
 * at the top of the piece it belongs to.
 *
 * T22 deletes the legacy sheets this is built on, and this file with them.
 */
export type Row = {
  /** The thing itself. One line, sentence case, no trailing punctuation. */
  title: ReactNode;
  /** One line about it. Not a paragraph — if it needs two, this is the wrong component. */
  note?: ReactNode;
  href: string;
  /** A figure, a count, a date: the one fact worth carrying on the row. Optional. */
  meta?: ReactNode;
};

/**
 * A list of places you can go, separated by hairlines.
 *
 * ## Why this exists
 *
 * The site's default way of offering three or four onward links is `<Grid as="cards" cols={3}>`
 * with three `.card`s inside it: a filled `--bg-raised` panel, 20px corners, 32px of inset, a
 * title, two lines of body and a footer. Eleven sections across the site are built that way, and
 * `docs/18-anti-slop.md` names the pattern in as many words — *"same-size cards of heading + text
 * as the page's structure… cards are the lazy container"*.
 *
 * Mercor's equivalent, measured on mercor.com at 1440px, is the alternative and it is not a
 * smaller card. It is a row:
 *
 * ```
 *   <li> 470 x 82,  no background, no border, no radius
 *     <a>  padding-bottom 24px
 *       <span>  "Find work"            24px / 32,  weight 400, near-black,  flex, gap 8px
 *         <svg> chevron                19 x 19,    rgb(209,213,219) — two steps quieter than the text
 *       <span>  one line of description 14px / 20,  rgb(107,114,128)
 *   ──────────────────────────────────── hairline
 * ```
 *
 * Four of those stack in the right half of their hero and carry the whole of the site's primary
 * navigation. No box, no fill, no equal heights, and the eye reads them as a list of four things
 * rather than as four containers that happen to contain things. That is the point: a card says
 * *"here is an object"*, and an onward link is not an object. The same figure appears again on
 * their research section, where three columns of content are divided by vertical hairlines with no
 * panel around any of them.
 *
 * ## What is drawing this
 *
 * Nothing new. `.stack` is the column, `.rule` is the site's 1px `--hairline` divider, `.lead` is
 * the 20px title, `.body--note` is the 13px muted line and `.link-quiet` is the underline-on-hover
 * that every in-text link on this site already uses. There is no `.rowlist` class to write and
 * nothing here paints a surface, which is the whole argument — the reason the card version looks
 * generated is that it is six declarations of decoration around content that needed none.
 *
 * A row is a link, so the whole row is the target and the note is inside the anchor: on Mercor the
 * description is inside the `<a>`, not beside it, and a 470x82 target is a great deal easier to
 * hit than a title.
 */
export function RowList({ rows, label }: { rows: Row[]; label?: string }) {
  return (
    <ul className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties} aria-label={label}>
      {rows.map((row, index) => (
        <li
          className="stack"
          key={row.href}
          style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}
        >
          {/* The divider belongs to the row below it, so the list has no lid and no floor — the
              two edges that would turn it back into a box. */}
          {index > 0 && <div className="rule" role="presentation" />}
          <Link
            className="link-quiet stack"
            href={row.href}
            style={{ "--stack-gap": "var(--space-2)" } as React.CSSProperties}
          >
            <span className="row" style={{ "--row-gap": "var(--space-2)" } as React.CSSProperties}>
              <span className="lead">{row.title}</span>
              {/* Two steps quieter than the title it follows, like Mercor's. An arrow at the
                  title's own weight reads as punctuation the author meant; at this weight it
                  reads as an affordance. */}
              <span className="micro" aria-hidden="true">
                →
              </span>
              {row.meta && (
                <span className="micro" style={{ marginInlineStart: "auto" }}>
                  {row.meta}
                </span>
              )}
            </span>
            {row.note && <span className="body body--note">{row.note}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
