import type { ReactNode } from "react";
import clsx from "clsx";
import { count } from "@/lib/format";

/**
 * `<Figure>` — the contract (docs/DESIGN-SYSTEM.md §7.3).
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
 * ## THE CAPTION STANDS 48px OFF THE FIGURE (POLISH §P5)
 *
 * It was `mt-3` — measured at 12px on every figure on the site, with the rule welded to the
 * figure's bottom edge, so the caption read as part of the chart rather than as the line that
 * qualifies it. The scale has exactly one rung for this (`--space-figure`, 48px, "a figure and
 * its caption"), and the rule now sits at the top of the CAPTION BLOCK — 48px of air, then the
 * hairline, then 12px, then the readout. The figure's own bottom edge is left alone.
 *
 * NUMBERING IS PURE CSS COUNTERS — zero JS, and correct under RSC streaming, where a figure can
 * arrive after the one that follows it. The number renders in the measurement gutter at ≥1200px
 * (`--rail-min`) and inline in the caption below that width. `<FigureRegister>` prints the same
 * counter for its list, which is how a page is cited.
 *
 * **It is off unless the page can actually be cited** (POLISH §P1.6). `Fig. 1` on a page with one
 * figure is a label about the data with nothing to disambiguate — the owner read it as slop on `/`
 * ("FIG. 1 One dot, one decision"). Numbering exists for citation, so it now paints only where a
 * `<FigureRegister>` is on the page, which is the component that turns a number into a reference.
 * That is one `:has()` in the sheet below rather than a prop on every call site, so a page cannot
 * drift into numbering figures it never cites: today `/brands/[slug]` (7 figures), `/research/[slug]`
 * (up to 9) and `/reports/[period]` (4) carry a register and number their figures; the fourteen
 * routes with one or two figures print none.
 */

export type Caption = {
  /** Effective sample size. Cannot be omitted — a figure without n is not citable. */
  n: number;
  /**
   * WHAT `n` COUNTS, when it is not the effective sample size.
   *
   * The caption used to hardcode `N_EFF`, and the spine passes the EVALUATION COUNT — so `/`
   * printed `N_EFF 9,630` four lines under `DECISIONS 7,766`, an effective sample larger than the
   * sample it is drawn from. That is impossible, and on a site whose subject is measurement it is
   * the kind of error a reader is right to generalise from. Effective N for this corpus is 821.
   *
   * Figures citing a clustered estimate keep the default. A figure citing a raw count names it.
   */
  nLabel?: string;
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
  captionRestated,
  id,
  children,
  className,
}: {
  /**
   * Optional, and it is the ONE thing on a figure that is allowed to be missing.
   *
   * A title earns its line when it says what the reader could not get from the picture — `Standings`,
   * `Five assistants`, a brand's name. It does not when it narrates the chart type: the Decision
   * Field's was `One dot, one decision`, which is a caption explaining that a dot chart has dots,
   * and POLISH §P1.2 deletes it. Where there is no title there is no `aria-labelledby` either; the
   * figure's own content carries its accessible name (the field's canvas states the whole reading
   * in its `aria-label`), and an empty heading row would be worse than none.
   */
  title?: string;
  aside?: ReactNode;
  caption: Caption;
  /**
   * The caption's `n` and its uncertainty statement are ALREADY printed on this page, above this
   * figure, in type a reader meets first. The mono strip is not painted a second time — the
   * figcaption stays in the accessibility tree so the figure is still self-describing and still
   * citable, and rule 6 of the polish pass ("never cut an uncertainty statement, an `n`, or
   * screen-reader text") is kept: nothing is removed from the document, one restatement stops
   * being drawn.
   *
   * There is exactly one of these today. POLISH §P1.3 deletes `N_EFF 7,766 · A COUNT, NOT AN
   * ESTIMATE` from under the Decision Field on `/`, where the hero readout four lines above it
   * already sets `DECISIONS 7,766` at 28px — and "a count, not an estimate" is the ABSENCE of an
   * interval, not an interval.
   */
  captionRestated?: boolean;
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
        aria-labelledby={title ? `fig-${id}-title` : undefined}
        className={clsx("relative", className)}
      >
        {/* The gutter number. One counter, two mounts: exactly one is displayed at any width, so
            it is never announced twice — and on a page with no register, neither is. */}
        <span className="fig-no fig-no--rail readout text-rd-sm" />

        {(title || aside) && (
          <div className="flex items-baseline justify-between gap-4">
            {title ? (
              <span id={`fig-${id}-title`} className="text-sm font-medium text-fg">
                {title}
              </span>
            ) : (
              <span />
            )}
            {aside}
          </div>
        )}

        <div className={clsx(title || aside ? "mt-2" : undefined)}>{children}</div>

        <figcaption
          className={clsx(
            captionRestated
              ? "sr-only"
              : "mt-(--space-figure) border-t border-rule-faint pt-3",
          )}
        >
          <span className="fig-no fig-no--inline readout text-rd-sm" />
          <p className="readout mt-1 text-rd-xs">
            {(caption.nLabel ?? "N_EFF").toUpperCase()} {count(caption.n)} · {caption.uncertainty.toUpperCase()}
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

/* POLISH §P1.6. The counter always runs — it costs nothing and it keeps the register and the
   figures in step — but the number is only PAINTED on a page that carries a register to cite it
   from. Both mounts are off by default; the register turns on whichever one the width wants. */
.fig-no { display: none; }
main:has(.fig-register) .fig-no--inline { display: block; }
@media (min-width: 75rem) {
  main:has(.fig-register) .fig-no--inline { display: none; }
  main:has(.fig-register) .fig-no--rail { display: block; position: absolute; top: 0.125rem;
    inset-inline-start: calc(-1 * (var(--gutter, 2.75rem) + 0.25rem));
    inline-size: var(--gutter, 2.75rem); text-align: end; white-space: nowrap; }
}
`;
