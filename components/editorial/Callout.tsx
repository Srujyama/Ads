import clsx from "clsx";
import type { ReactNode } from "react";

/**
 * A limit, stated where the reader meets it.
 *
 * ## Why this is no longer a panel
 *
 * It rendered `.callout` from the legacy editorial sheet: a filled, rimmed box on `--bg-hover`.
 * T4's audit found it was by then *"the only opaque surface left on a public page"* and read out of
 * family, and §8.6 bans a filled surface on the editorial routes outright — **no bezels, hairline
 * rules and whitespace**. A caveat is not an object; it is a sentence that must not be skipped.
 *
 * So the shape is Isomorphic's: a rule above it, the label in the measurement grammar the rest of
 * the instrument uses (`readout`, `--fg-caption`), and the text at the running measure. The three
 * tones differ by the colour of the label and of the rule, not by a fill:
 *
 *   · `limit` — what the measurement cannot do. `--fg-caption` label on a `--rule` hairline.
 *   · `warn`  — the instrument caught something, or the data is not real. `--flag`, which is the
 *               ONLY thing `--flag` ever means (§2.6 rule 4).
 *   · `default` — an aside.
 *
 * ## What §14 does and does not cut here
 *
 * The copy budget never cuts an uncertainty statement, and this component exists to carry them —
 * so the component survives the cut while most of its call sites did not. `/about`'s three
 * callouts, `/methodology`'s seven and `/partners`' two were restated as readouts, limits or
 * deleted outright; what is left is the one on a research article ("what this doesn't prove"),
 * which is the piece's own limitations section and the reason the article is credible.
 *
 * The label is `<p>` rather than a heading: a caveat is not a section of the document, and putting
 * eight of them in the heading outline made the article's structure unreadable to a screen reader.
 */
export function Callout({
  label,
  tone = "default",
  className,
  children,
}: {
  label: string;
  tone?: "default" | "limit" | "warn";
  children: ReactNode;
  className?: string;
}) {
  return (
    <aside
      className={clsx(
        "border-t pt-4",
        tone === "warn" ? "border-flag/50" : "border-rule",
        className,
      )}
    >
      <p
        className={clsx(
          "readout text-rd-sm",
          tone === "warn" ? "text-flag" : "text-fg-caption",
        )}
      >
        {label}
      </p>
      <div className="prose-measure mt-3 text-md text-fg-secondary">{children}</div>
    </aside>
  );
}
