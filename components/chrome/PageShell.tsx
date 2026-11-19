import type { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";
import { SmoothScrollAfterLoad } from "./SmoothScrollAfterLoad";

/**
 * The frame every public route runs in. docs/DESIGN-SYSTEM.md §8.1, as amended by POLISH §P1.
 *
 * 52px masthead, the page, the footer. That is the whole frame.
 *
 * IT USED TO BE FOUR BANDS. A 28px dateline sat under the masthead printing
 * `PILOT 0.4 · RUN-2026-09-18-A · SEP 18, 2026 · RUNNING SHOES, UNITED STATES · EXAMPLE DATA`, and
 * a 26px status line was fixed to the bottom of every route printing
 * `N_EFF 821 · STABILITY 72.8% · GATES: HOLD · AS OF SEP 18, 2026`. Both are deleted, and both
 * deletions are the same finding: **they were labels ABOUT the run, not the run's own figures.**
 * The four gauges are already set in display type in the hero readout on `/`; the method version,
 * the run id and the run date are on `/methodology`, in the footer colophon and in the API
 * envelope. Printing them a second time in 9px mono on all thirty routes bought nothing and cost
 * 54px off the top and bottom of every page — which is the air POLISH §P5 needs.
 *
 * The one disclosure left on a public route is `EXAMPLE DATA · NOT REAL BRAND PERFORMANCE`, in the
 * footer, once (§P1.5).
 *
 * ## THE FIELD RESIDUE STRIP IS THE THIRD BAND TO GO, AND THE ARGUMENT IS THE SAME ONE
 *
 * §4.5 put a 2px full-bleed barcode of this route's slice of the corpus under the masthead on 29
 * of 30 routes, in five saturated platform hues, and called it "100% data". Both halves of that
 * were checked on screen rather than in the spec:
 *
 * 1. **It is not readable as data.** 360 bands in a 2px strip is below the resolution at which a
 *    reader can recover a platform, an order or a count from it — and the component's own header
 *    conceded that the whole-corpus slice, which is what 20 of the 29 routes pass, "comes out as a
 *    regular weave, because the run itself is regular". A picture with no variance in it is a
 *    texture, and a texture in the chrome is decoration.
 * 2. **It broke the one rule the chrome has.** §2.6 rule 1: hue means data, the chrome carries
 *    none. Five saturated hues edge-to-edge is the loudest thing in the masthead band — loud
 *    enough that it swallowed the 1px `--accent` underline under the section you are actually in,
 *    which IS information and is the only mark §8.1 allows a hue in up there.
 *
 * The §P3-style alternative was built and screenshot before this was decided: inside
 * `container-page` (x=176..1264 at 1440) and in a single `--graphic` hue, stepped in opacity so it
 * still read as a trace. It fixes rule 1 and it fixes the full-bleed, and looked at honestly at 3x
 * in both themes it becomes a dashed grey hairline sitting 2px under the masthead's own bottom
 * rule — in light mode a blotchy one that reads as a rendering artefact, and it still crosses the
 * accent underline. Neither version earns 29 routes, so the mount is gone and
 * `components/chrome/FieldResidue.tsx` with it. POLISH §P6: remove almost everything.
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
  category,
}: {
  children: ReactNode;
  current?: string;
  inSection?: string;
  /**
   * The category slug the route is showing, for the masthead's category switcher.
   *
   * ONE ROUTE PASSES IT: `/index`, which is the only surface whose corpus `?category=` can change.
   * Everywhere else it is undefined and the switcher names the pilot, which is what those routes
   * are in fact showing. It is drilled rather than read from the URL in the switcher itself
   * because `useSearchParams` in a prerendered tree forces the masthead onto the client behind a
   * `<Suspense>` boundary on all thirty routes (see `CategorySwitch`); a prop keeps the bar
   * server-rendered and correct in the first byte of HTML.
   */
  category?: string;
  /**
   * ACCEPTED AND IGNORED. Twelve route files still name the slice the deleted residue strip drew
   * (`residue={{ kind: "brand", slug }}`), and those files belong to other passes running beside
   * this one — dropping the prop would break their build for a strip that no longer renders. It
   * goes when the routes that pass it are next opened.
   */
  residue?: ResidueScope | false;
}) {
  return (
    <>
      {/*
        Off-canvas until focused. Every public page puts a wordmark, five sections with two
        mega-menus and two masthead actions ahead of the h1, which a keyboard user would otherwise
        tab through on every navigation.

        `z-(--z-skip)` is a plain utility now. It used to be an inline style, because the legacy
        `.skip` rule pinned `z-index: calc(var(--z-header) + 1)` — one above the masthead until the
        masthead took that value itself to clear the dateline, at which point the wordmark covered
        the focused link (`tools/ux.mjs --only keyboard`: "covered by a.interactive relative") — and
        an unlayered legacy rule outranks every Tailwind utility whatever its specificity. With
        the legacy sheets gone there is nothing left to out-rank: --z-skip is 5000 and it wins.

        A pill, not a card: this is a control that hugs its label. It arrives over whatever the page
        is showing and blocks it, so it carries --shadow-pop — without one a pale pill on a scrolled
        page has nothing saying it is in front.
      */}
      <a
        className="absolute start-4 -top-16 z-(--z-skip) rounded-full bg-invert px-4 py-3 text-xs font-[650] text-invert-ink shadow-(--shadow-pop) transition-[top] duration-200 ease-out focus-visible:top-3"
        href="#main"
      >
        Skip to content
      </a>
      <SiteHeader current={current} inSection={inSection} category={category} />

      {/*
        `<main>` carries no container of its own, and that is the deliberate half of POLISH P0.

        The one container is `container-page` (1280px, gutters 96 / 64 / 24). Every route, the
        masthead and the footer below already spell that box as
        `mx-auto w-full max-w-(--container-*) px-5`, and `--container-shell` / `--container-wide`
        are derived in globals.css so that spelling lands on exactly the `container-page` edge.
        Putting the gutter on `<main>` as well would inset every one of them a second time — the
        first heading would sit at 196px instead of 176px, and the `-mx-5` bleeds inside `/`
        would stop paying their margin back. Measured across `/`, `/index`, `/about`,
        `/methodology`, `/brands/*`, `/compare/*` and `/dashboard`: one x-position at every width.
      */}
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      {/*
        `mt-(--space-block)` — 96px, the "inside a section" rung of the one vertical scale, and
        it replaces the footer's own hardcoded `mt-20`. `cn()` runs tailwind-merge, so this
        overrides rather than stacks with it. 96 rather than the 160px section rung on purpose:
        `/index` already ends on a short block and 160px there reads as the page having stopped
        rather than ended.

        The `pb-[calc(var(--readout-h)+1rem)]` that used to be here went with the status line it
        was clearing. Nothing is fixed to the bottom of any route any more, so the footer's own
        `py-6` is the end of the page.
      */}
      <SiteFooter className="mt-(--space-block)" />
      <SmoothScrollAfterLoad />
    </>
  );
}

/**
 * The slice of the corpus a route is about — all that survives of `FieldResidue`.
 *
 * It is still a real description of a route and twelve of them state it, so it stays as a type
 * rather than being widened to `unknown`: whatever draws a per-route slice next should be handed
 * this, not invent a fourth spelling of "which brand is this page".
 */
export type ResidueScope =
  | { kind: "corpus" }
  | { kind: "brand"; slug: string }
  | { kind: "platform"; slug: string }
  | { kind: "cluster"; slug: string };
