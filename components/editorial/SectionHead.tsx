import type { ReactNode } from "react";

/**
 * STATUS AFTER §14 (T19): no call sites left on any route.
 *
 * The deck is the thing the copy budget deletes. §14.2: *"§07, §08: standfirsts deleted"*, and
 * *"every explanatory paragraph under a control is deleted"* — a section head whose second half is
 * a 25-word deck and a note is two paragraphs of scaffolding per section, and the site carried 88
 * of them. The rebuilt routes set a bare `<h2 className="text-d4 font-medium text-fg">` and let the
 * figures underneath make the claim.
 *
 * It is kept rather than deleted because `components/index.ts` (outside T19's scope) re-exports it
 * and other routes are being rebuilt concurrently. It is still built on `.section-head` from
 * `app/styles/editorial.css`, which T22 deletes — so T22 deletes this file with it.
 */
/**
 * A section's heading.
 *
 * There is no kicker. An eyebrow above a heading is the single most reliable tell of a generated
 * page — the craft floor bans it outright ("no brief earns it back") — and this component was
 * putting one on all 88 section heads on the site. The heading carries its own weight.
 *
 * ## The deck is secondary, and now says so
 *
 * The head is a heading on the left and a deck on the right. The deck was rendering in the page's
 * primary ink at `--step-1`, which on a 1440px screen is two or three lines of near-white 20px
 * type standing beside one line of 38px heading — more ink, more area, and read first. The
 * hierarchy was inverted on all 88 of them.
 *
 * Linear sets the same relationship the other way round and it is measurable: on linear.app the
 * section h2 is 48px/510 in `rgb(138,143,152)` — *muted* — and the supporting line under it is
 * smaller again. Mercor's row descriptions are 14px in `rgb(107,114,128)` under a 24px title in
 * near-black. In both, the large thing is the loud thing and the small thing is quiet.
 *
 * `.body` is the class this system already has for exactly that: secondary prose at `--fg-muted`.
 * It is added here rather than at the 88 call sites, and it does not fight the size the aside
 * already sets — `.section-head__aside p` wins on specificity for `font-size`, and only declares
 * size and leading, so the colour is the one thing `.body` contributes.
 */
export function SectionHead({
  title,
  deck,
  note,
  level = 2,
  aside,
}: {
  title: ReactNode;
  deck?: ReactNode;
  note?: string;
  level?: 1 | 2 | 3;
  aside?: ReactNode;
}) {
  const Heading = (level === 1 ? "h1" : level === 3 ? "h3" : "h2") as "h1" | "h2" | "h3";

  return (
    <div className="section-head">
      <Heading className={`${level === 1 ? "display-2" : "display-3"} section-head__title`}>
        {title}
      </Heading>
      <div className="section-head__aside">
        {deck && <p className="body">{deck}</p>}
        {note && <span className="micro">{note}</span>}
        {aside}
      </div>
    </div>
  );
}
