import type { ReactNode } from "react";
import { Dateline } from "./Dateline";
import { FieldResidue, type ResidueScope } from "./FieldResidue";
import { ReadoutRail } from "./ReadoutRail";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { SmoothScrollAfterLoad } from "./SmoothScrollAfterLoad";

/**
 * The frame every public route runs in. DESIGN-SYSTEM.md §8.1.
 *
 * 52px masthead, 28px dateline, the page, then the fixed 26px readout rail. The provenance split
 * across those two is deliberate: the *edition* — method version, run id, run date, scope, and the
 * `EXAMPLE DATA` mark — sits above the fold where a reader meets it, because a publication of
 * record states its edition where you read it first. The *live gauges* — N_EFF, STABILITY, GATES,
 * AS OF — are instrument state, they change per scope, and they belong on a status line.
 *
 * `tabIndex={-1}` on `<main>`, and without it the skip link does not skip: a fragment link moves
 * the scroll to its target, but focus only follows if the target is focusable, so activating "Skip
 * to content" left focus on `<body>` and the next Tab went straight back to the wordmark — the
 * exact thing the skip link exists to get past. `-1` rather than `0`, because the target must be
 * programmatically focusable and never a tab stop of its own.
 */
export function PageShell({
  children,
  current,
  inSection,
  residue,
}: {
  children: ReactNode;
  current?: string;
  inSection?: string;
  /**
   * This route's slice of the corpus, drawn as the 2px residue strip (§4.5). The default is the
   * whole corpus; `false` removes the strip, which is right on `/` alone, where the full Decision
   * Field is 200px below it.
   */
  residue?: ResidueScope | false;
}) {
  return (
    <>
      {/*
        `--z-skip` inline, and it has to be inline.

        `base.css` gives `.skip` `z-index: calc(var(--z-header) + 1)`, which was one above the
        masthead until the masthead took that value itself to clear the dateline — and then the
        wordmark covered the focused skip link, measured by `tools/ux.mjs --only keyboard`
        ("covered by a.interactive relative"). A Tailwind `z-*` utility cannot fix it: the legacy
        sheets are unlayered, so they outrank every layered rule whatever its specificity. An
        inline style outranks both, and `--z-skip` (5000) is the token that exists for exactly this.
      */}
      <a className="skip" href="#main" style={{ zIndex: "var(--z-skip)" }}>
        Skip to content
      </a>
      <SiteHeader current={current} inSection={inSection} />

      {/*
        One sticky stack for the dateline and the residue strip, positioned from here.

        Both components ask for it themselves — `sticky top-(--header-h)` and
        `sticky top-(--chrome-h)` — and neither got it: `app/styles/base.css` declares a class
        literally named `.sticky` (`position: sticky; top: 0; z-index: var(--z-sticky)`), the
        legacy sheets are unlayered, and an unlayered rule outranks every Tailwind utility whatever
        its specificity. So the dateline was pinned to `top: 0` at `z-index: 10` and disappeared
        behind the masthead the moment the page scrolled — screenshotted at scrollY 600, where the
        edition line is simply not on the page. `[position:sticky]` never matches that class, so
        the stack sticks where §8.1 draws it, and the two components keep their own markup.
        T22 deletes the legacy sheets and this wrapper can go back to being two siblings.
      */}
      <div className="[position:sticky] top-(--header-h) z-(--z-header)">
        <Dateline />
        {residue === false ? null : <FieldResidue scope={residue} sticky={false} />}
      </div>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      {/* The rail is `position: fixed`, so the last thing on the page has to end above it. */}
      <SiteFooter className="pb-[calc(var(--readout-h)+1rem)]" />
      <ReadoutRail />
      <SmoothScrollAfterLoad />
    </>
  );
}
