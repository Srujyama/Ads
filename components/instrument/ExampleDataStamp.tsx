import clsx from "clsx";

/**
 * The ILLUSTRATIVE mark (docs/DESIGN-SYSTEM.md §8.1, §8.2 §06).
 *
 * `docs/05-failure-gates.md` lists "illustrative UI data escaping into a public claim" as a
 * cross-cutting kill rule, so this is ethical copy, not chrome: it rides in the dateline above
 * the fold, and a reader must never have to scroll to find it.
 *
 * The hatch sits behind the block at 6% — the instrument saying *this is not something I
 * measured* in the same pattern the funnel's unmeasured stage and a `carried` report cell use
 * (§4.7). It stays at 6% because the words are the message and must keep their contrast.
 */
export const EXAMPLE_DATA_MARK = "EXAMPLE DATA";
export const EXAMPLE_DATA_LINE = "EXAMPLE DATA · NOT REAL BRAND PERFORMANCE";

/** The plain-language sentence the rest of the site already uses (docs/15-plain-language.md).
 *  `DISCLAIMER` in lib/api.ts is the machine-readable twin of this, for API responses. */
export const EXAMPLE_DATA_SENTENCE =
  "Example data: made up to show how this works, not real brand performance. " +
  "It must not be published, cited or read as a measurement of any real brand.";

export function ExampleDataStamp({
  size = "sm",
  className,
}: {
  size?: "xs" | "sm" | "md";
  className?: string;
}) {
  return (
    <span
      className={clsx(
        "relative isolate inline-flex flex-col overflow-hidden border border-rule",
        size === "xs" ? "rounded-xs px-1.5 py-px" : "rounded-md px-3 py-2",
        className,
      )}
    >
      <span aria-hidden className="unmeasured absolute inset-0 -z-1 opacity-[0.06]" />
      <span className={clsx("readout", size === "md" ? "text-rd-sm" : "text-rd-xs")}>
        {size === "xs" ? EXAMPLE_DATA_MARK : EXAMPLE_DATA_LINE}
      </span>
      {size === "md" && (
        <span className="mt-1.5 max-w-[62ch] text-sm text-fg-caption">
          {EXAMPLE_DATA_SENTENCE}
        </span>
      )}
    </span>
  );
}
