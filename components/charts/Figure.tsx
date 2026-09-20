import type { ReactNode } from "react";
import clsx from "clsx";
import { count } from "@/lib/format";

/**
 * `<Figure>` — the contract (DESIGN-SYSTEM.md §7.3).
 *
 * `ChartFrame`'s required caption is the single best rule in the current codebase. It survives
 * here, and it carries more: `n` is the effective sample size and `uncertainty` carries **the
 * method**, not a bare adjective — "95% interval, cluster bootstrap over scenarios (480 draws)".
 * That is what makes a figure citable rather than merely annotated.
 *
 * The caption is a required, typed prop so the type checker enforces it rather than review. It was
 * optional once, and the two pages every other page was told to copy were the two that quietly
 * skipped it.
 *
 * §14 (the copy budget) cuts this page's prose to ~5% and leaves this line alone on purpose:
 * **the budget never cuts an uncertainty statement.** `n` and `uncertainty` are figures, not prose.
 * `note` is the part that is prose, which is why it is the only optional field.
 *
 * NUMBERING IS PURE CSS COUNTERS — zero JS, and correct under RSC streaming, where a figure can
 * arrive after the one that follows it. The number renders in the measurement gutter at ≥1200px
 * (`--rail-min`) and inline in the caption below that width. `<FigureRegister>` prints the same
 * counter for its list, which is how a page is cited.
 */

export type Caption = {
  /** Effective sample size. Cannot be omitted — a figure without n is not citable. */
  n: number;
  /**
   * THE METHOD: "95% interval, cluster bootstrap over scenarios (480 draws)". Where there is
   * genuinely no interval, say so — "no interval: a mean over cells, not a ratio estimate" is a
   * valid value and a far better one than silence.
   */
  uncertainty: string;
  /** The one sentence a reader cannot infer from the picture. Everything else goes (§14.2). */
  note?: string;
};

export function Figure({
  title,
  aside,
  caption,
  id,
  children,
  className,
}: {
  title: string;
  aside?: ReactNode;
  caption: Caption;
  /** The anchor is `#fig-${id}`, and `<FigureRegister>` links to it. */
  id: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <>
      <FigureNumberingStyle />
      <figure
        id={`fig-${id}`}
        aria-labelledby={`fig-${id}-title`}
        className={clsx("relative", className)}
      >
        {/* The gutter number. One counter, two mounts: exactly one is displayed at any width, so
            it is never announced twice. */}
        <span className="fig-no fig-no--rail readout text-rd-sm" />

        <div className="flex items-baseline justify-between gap-4">
          <span id={`fig-${id}-title`} className="text-sm font-medium text-fg">
            {title}
          </span>
          {aside}
        </div>

        <div className="mt-2">{children}</div>

        <figcaption className="mt-3 border-t border-rule-faint pt-2.5">
          <span className="fig-no fig-no--inline readout text-rd-sm" />
          <p className="readout mt-1 text-rd-xs">
            N_EFF {count(caption.n)} · {caption.uncertainty.toUpperCase()}
          </p>
          {caption.note && (
            <p className="mt-1.5 text-sm text-fg-caption">{caption.note}</p>
          )}
        </figcaption>
      </figure>
    </>
  );
}

/**
 * The counters. Hoisted into `<head>` by React (`precedence`) and deduped by `href`, so a page
 * with six figures emits one stylesheet and the rules are in place before the first figure paints.
 *
 * It is here rather than in app/globals.css because the numbering is the figure's own grammar —
 * `.fig-no` has no meaning outside this component and `<FigureRegister>`, which prints the same
 * sequence into the page's citation list.
 */
export function FigureNumberingStyle() {
  return (
    <style href="chosen-figure-numbering" precedence="medium">
      {FIGURE_CSS}
    </style>
  );
}

const FIGURE_CSS = `
main { counter-reset: figure; }
figure { counter-increment: figure; }
figure .fig-no::before { content: "Fig. " counter(figure); }
.fig-register { counter-reset: figure-reg; }
.fig-register li { counter-increment: figure-reg; }
.fig-register li::before { content: "Fig. " counter(figure-reg) " — "; font-family: var(--font-mono); }
figure[id^="fig-"] { scroll-margin-top: calc(var(--chrome-h, 80px) + 1rem); }
.fig-no--rail { display: none; }
@media (min-width: 75rem) {
  .fig-no--rail { display: block; position: absolute; top: 0.125rem;
    inset-inline-start: calc(-1 * (var(--gutter, 2.75rem) + 0.25rem));
    inline-size: var(--gutter, 2.75rem); text-align: end; white-space: nowrap; }
  .fig-no--inline { display: none; }
}
`;
