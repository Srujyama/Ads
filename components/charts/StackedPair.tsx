import Link from "next/link";
import { count, pct } from "@/lib/format";

/**
 * `<StackedPair>` — one stacked bar for a head-to-head (DESIGN-SYSTEM.md §7.4).
 *
 * THE POINT OF THIS COMPONENT IS THE THIRD SEGMENT. A pair page is the easiest place on the site
 * to manufacture a win: show two bars, let the reader assume they add to the whole, and a brand
 * that took 44% of contested decisions looks like it took a clear majority of them. It did not —
 * for Nike against Hoka, 377 of 1,188 contested decisions went to a third brand entirely. That is
 * a third of the bar, and here it is a third of the bar. `otherShare` is never rolled into the
 * pair, never cropped and never drawn smaller than it is.
 *
 * Colour follows §7.2: the subject is `--accent`, the rival is `--fg-faint`, and "someone else
 * won" is `--graphic`. Hue is never spent on rank. The 1px gaps between segments are the page
 * colour, so adjacent neutrals stay separable without a second hue.
 *
 * The bar is `aria-hidden` and the legend beneath it is real text carrying every name, share and
 * count — so there is no hidden equivalent table here, because the equivalent is on the page.
 *
 * CSS rather than svg, for the reason set out at length in `ReasonProfile`: a fluid `viewBox`
 * scales a bar's height with its width, and this bar has to be the same height in a 390px phone
 * column and a 900px panel. Percentages are exact and cost no client JS.
 */

export type PairSide = {
  /** The brand as it is printed. */
  name: string;
  /** Share of the contested decisions this side took, 0…1. */
  share: number;
  /** The decisions themselves, so the share is auditable against a count. */
  count: number;
  href?: string;
};

export function StackedPair({
  a,
  b,
  other,
  className,
}: {
  a: PairSide;
  b: PairSide;
  /** The decisions a THIRD brand took. Required — see above. */
  other: { share: number; count: number; label?: string };
  className?: string;
}) {
  const otherLabel = other.label ?? "Another brand entirely";
  const total = a.count + b.count + other.count;

  /* Empty is a state, not an absence (§7.2): the figure keeps its track and says the question was
     asked. A pair that never met is a real finding about the panel. */
  if (total === 0) {
    return (
      <div className={className}>
        <div className="unmeasured flex h-10 items-center justify-center rounded-xs border border-rule-faint">
          <span className="readout text-rd-xs">NO DATA AT THIS GRANULARITY</span>
        </div>
        <p className="readout mt-2 text-rd-xs">THESE TWO WERE NEVER ON THE SAME SHORTLIST</p>
      </div>
    );
  }

  const segments: Array<PairSide & { key: string; fill: string }> = [
    { key: "a", ...a, fill: "var(--accent)" },
    { key: "b", ...b, fill: "var(--fg-faint)" },
    {
      key: "other",
      name: otherLabel,
      share: other.share,
      count: other.count,
      fill: "var(--graphic)",
    },
  ];

  return (
    <div className={className}>
      <div aria-hidden="true" className="flex h-5 w-full gap-px overflow-hidden rounded-xs">
        {segments.map((segment) => (
          <span
            key={segment.key}
            className="block h-full"
            style={{
              /* `0 1 x%` — the segments shrink by the two 1px gaps and by nothing else, so each
                 one stays within a pixel of its true share at every width. */
              flex: `0 1 ${Math.max(0, segment.share) * 100}%`,
              minInlineSize: segment.count > 0 ? "2px" : 0,
              background: segment.fill,
            }}
          />
        ))}
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2">
        {segments.map((segment) => (
          <li key={segment.key} className="flex items-baseline gap-2">
            <span
              aria-hidden="true"
              className="relative top-px inline-block size-2 shrink-0 rounded-xs"
              style={{ background: segment.fill }}
            />
            <span className="text-sm text-fg">
              {segment.href ? (
                <Link href={segment.href} className="link-quiet">
                  {segment.name}
                </Link>
              ) : (
                segment.name
              )}
            </span>
            <span className="num text-n5 text-fg">{pct(segment.share)}</span>
            <span className="readout text-rd-xs">{count(segment.count)} DECISIONS</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
