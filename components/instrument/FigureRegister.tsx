import clsx from "clsx";
import { count } from "@/lib/format";
import { TAP_SELF } from "@/components/ui/tapTarget";

/**
 * The figure register (docs/DESIGN-SYSTEM.md §7.3): a compact list of this page's figures with their
 * number and their n, each anchor-linked to `#fig-<id>`. `/brands/[slug]` carries six.
 *
 * **The register is how you cite a page**, and it is the cheapest authority signal available.
 *
 * Numbering is pure CSS counters (`.fig-register li::before` → `"Fig. " counter(figure-reg)`),
 * so it stays correct under RSC streaming and costs zero JS. The `<li>` is therefore the flex
 * row — the generated number is its first flex item and the link is the second.
 *
 * The entries are passed in rather than discovered: there is no safe cross-component registry
 * under streaming RSC, so the page that renders the figures is the thing that knows them. `<Figure>`
 * (§7.3) owns the same `{id, title, caption.n}` triple, so a page builds this array from the
 * same objects it renders.
 */
export type FigureRegisterEntry = {
  /** Matches the `<Figure id>`; the anchor is `#fig-<id>`. */
  id: string;
  title: string;
  /** Effective sample size behind the figure. Never optional — a figure without n is not citable. */
  n: number;
};

export function FigureRegister({
  figures,
  id = "figure-register",
  className,
}: {
  figures: FigureRegisterEntry[];
  id?: string;
  className?: string;
}) {
  if (figures.length === 0) return null;

  return (
    <nav aria-labelledby={`${id}-heading`} className={clsx("border-t border-rule pt-3", className)}>
      <h2 id={`${id}-heading`} className="readout text-rd-sm">
        FIGURES ON THIS PAGE
      </h2>
      <ol className="fig-register mt-1.5">
        {figures.map((figure) => (
          <li
            key={figure.id}
            /* `readout` and `text-rd-xs` sit on the <li> so the CSS-counter `::before` is set in
               mono at readout size. The title then has to opt back out of the inherited mono and
               the inherited 600 — Inter at 600 does not exist in this system (§3.1). */
            className="readout flex items-baseline gap-2 border-b border-rule-faint py-2 text-rd-xs last:border-b-0"
          >
            {/* `TAP_SELF` — the register's rows are 20px of baseline-aligned text and the anchor
                is the row, so at 390px it measured 281×20 against WCAG 2.2's 24px floor. The
                padding is given back by an equal negative margin on a flex item, so the `<li>`'s
                own `py-2` and its rule are untouched; only the hit box grows. */}
            <a
              href={`#fig-${figure.id}`}
              className={clsx(
                "interactive group flex flex-1 items-baseline justify-between gap-4",
                TAP_SELF,
              )}
            >
              <span className="font-sans text-sm font-normal normal-case text-fg-secondary group-hover:text-fg">
                {figure.title}
              </span>
              <span className="whitespace-nowrap tabular-nums">N_EFF {count(figure.n)}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
