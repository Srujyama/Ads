import type { ReactNode } from "react";

/**
 * A section's heading.
 *
 * There is no kicker. An eyebrow above a heading is the single most reliable tell of a generated
 * page — the craft floor bans it outright ("no brief earns it back") — and this component was
 * putting one on all 88 section heads on the site. The heading carries its own weight.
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
        {deck && <p>{deck}</p>}
        {note && <span className="micro">{note}</span>}
        {aside}
      </div>
    </div>
  );
}
