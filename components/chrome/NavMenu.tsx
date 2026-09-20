"use client";

import type { ReactNode } from "react";
import NextLink from "next/link";
import * as Nav from "@radix-ui/react-navigation-menu";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { POP_FIGURE, POP_ITEM, POP_PAD, POP_RULE, POP_SURFACE } from "@/components/ui/surfaces";
import { NAV_LINK, type NavState } from "./NavLinks";

/**
 * The masthead menu, on `@radix-ui/react-navigation-menu`.
 *
 * What this replaces was 270 lines that re-derived a mega-menu from `:hover`: a pointer-intent
 * triangle, a module-level set of open panels so two triggers could not both claim the pointer,
 * `flushSync` plus two `requestAnimationFrame`s to get focus into a panel whose `visibility` was
 * still transitioning, and a hand-rolled Escape. Every one of those is a real problem and Radix
 * solves all of them the same way: the panel is a child of its item, so the pointer never leaves
 * the open menu's subtree on the way down, and focus, Escape, `aria-expanded` and the roving tab
 * order come from the primitive.
 *
 * **There is no `Nav.Viewport`.** With a viewport, every panel renders in one shared box at the
 * end of the list and has to be positioned back under its own trigger; without one, Radix renders
 * `Content` inside its `Item`, which is `relative`, so "under the trigger" is `left-1/2` and the
 * hover path is continuous by construction. The 8px gap between the bar and the panel is padding
 * *inside* `Content` rather than a margin outside it — the gap is visible but it is still the
 * panel, so crossing it cannot close what you are reaching for.
 *
 * §14: no subtitles in here. A row is a destination and, where there is one, the number that
 * destination is about.
 */
export function NavMenu({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Nav.Root
      // 120ms is long enough that crossing the bar to reach the wordmark opens nothing, and short
      // enough that a deliberate hover does not feel like a wait. `skipDelayDuration` keeps the
      // menu live while you move between two triggers.
      delayDuration={120}
      skipDelayDuration={280}
      className={cn("relative", className)}
      aria-label="Primary"
    >
      <Nav.List className="flex items-center">{children}</Nav.List>
    </Nav.Root>
  );
}

/**
 * The 1px section rule, as a real element rather than `NAV_LINK`'s `::after`.
 *
 * `NAV_LINK` draws it as `after:absolute after:inset-x-2.5 after:-bottom-px after:h-px`, so its
 * `top` is `auto` — but Chrome reports the USED value for the insets of a positioned box, and
 * `getComputedStyle(el, "::after").top` on a 52px trigger comes back "52px", not "auto". Every
 * tool that asks whether a pseudo-element fills its element therefore concludes that this
 * hairline is the ground under the label, and `tools/contrast.mjs` asks exactly that on purpose
 * (the masthead's own light is a `::before`). The current section's trigger scored #f2f3f5 on
 * #5ef58b — 1.27:1, the worst pair on the site, for a rule that never touches a glyph.
 *
 * A real span answers with its geometry instead of its computed style: 1px tall at the bottom of
 * a 52px box, nowhere near the label, and `pointer-events-none` so it stays out of the hit test.
 * Recolouring was never an option — §2.6 makes this the one chromatic mark in the bar, and
 * nothing on the signal ramp clears 4.5:1 against `--fg` anyway (signal-400 is 1.27:1).
 */
function SectionRule({ state }: { state?: NavState }) {
  if (state?.["data-section"] !== "true") return null;
  return (
    <span aria-hidden className="pointer-events-none absolute inset-x-2.5 -bottom-px h-px bg-accent" />
  );
}

/** A section with nothing behind it: the trigger is the destination. */
export function NavMenuLink({
  href,
  label,
  state,
}: {
  href: string;
  label: string;
  state?: NavState;
}) {
  return (
    <Nav.Item data-nav-item className="relative">
      <Nav.Link asChild active={state?.["aria-current"] === "page"}>
        {/* `after:hidden` retires NAV_LINK's pseudo rule; `<SectionRule>` paints it for real. */}
        <NextLink href={href} className={cn(NAV_LINK, "after:hidden")} {...state}>
          {label}
          <SectionRule state={state} />
        </NextLink>
      </Nav.Link>
    </Nav.Item>
  );
}

/**
 * A section with a panel: the trigger is a button, and the section's own page is the first row of
 * the panel.
 *
 * A trigger that is both a link and a disclosure has to guess which one a click meant, and the
 * old one guessed by pointer type. A button says what it does, and the destination it used to
 * carry is one row below it where it can be read.
 */
export function NavMenuPanel({
  label,
  state,
  children,
}: {
  label: string;
  state?: NavState;
  children: ReactNode;
}) {
  return (
    <Nav.Item data-nav-item className="relative">
      <Nav.Trigger className={cn(NAV_LINK, "gap-1 group after:hidden")} {...state}>
        {label}
        <SectionRule state={state} />
        <ChevronDown
          aria-hidden
          size={12}
          strokeWidth={1.75}
          className="text-graphic transition-transform duration-[120ms] ease-out group-data-[state=open]:rotate-180 motion-reduce:transition-none"
        />
      </Nav.Trigger>
      <Nav.Content
        className={cn(
          /*
           * Start-aligned, not centred. A 288px panel centred on a 70px trigger hangs 109px past
           * the trigger on each side, and for the first item in the bar that put its left edge at
           * -22px — off the screen, measured by `tools/ux.mjs --only menu`. Aligned to the item
           * and pulled 4px left, the panel's first row of text sits EXACTLY under the trigger's
           * label: -4px of offset + 4px of `POP_PAD` + 10px of row inset = the trigger's own 10px
           * of `NAV_LINK` padding. Change `POP_PAD` and this `-left-1` has to move with it.
           *
           * The padding IS the gap: `pt-2` keeps the 8px between bar and panel hit-testable, so
           * the pointer never crosses dead space on its way down.
           */
          "absolute top-full -left-1 z-(--z-header) pt-2",
          /* The overlay language's entrance, POLISH §P3: 120ms, opacity and a 4px RISE (the panel
             comes UP into place, it does not drop), `--ease-out`, no scale. Same three values as
             the dropdown, the palette and the tooltip — a masthead panel that arrived differently
             from a menu was one of the five languages this pass collapses. */
          "data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-bottom-1",
          "data-[state=closed]:animate-out data-[state=closed]:fade-out-0",
          /* `!`: the `data-[state=open]` selector outspecifies a bare media query, so a plain
             `motion-reduce:animate-none` loses and reduce-motion still animates. See surfaces.ts. */
          "duration-[120ms] ease-out motion-reduce:animate-none!",
        )}
      >
        {/*
          `data-nav-panel` rather than a class, and never the legacy `.nav__panel`: that class name
          carries 30 lines of unlayered CSS from the hand-rolled menu — `inset-inline-start: 50%`,
          a 22rem min-width, `visibility: hidden` and a transform — which outranks every utility
          here and put the panel 180px left of its own trigger. The audit hooks onto the attribute.
        */}
        <div data-nav-panel className={cn("w-72", POP_SURFACE, POP_PAD)}>{children}</div>
      </Nav.Content>
    </Nav.Item>
  );
}

/**
 * One row in a panel: a destination on the left, its figure on the right.
 *
 * The figure is right-aligned and tabular so the column of them reads as a column — §14.3's "a
 * number is not text". A row without one is just a destination, and neither gets a sentence.
 */
export function NavMenuRow({
  href,
  label,
  figure,
}: {
  href: string;
  label: string;
  figure?: string;
}) {
  return (
    <Nav.Link asChild>
      <NextLink
        href={href}
        /* A row here is a real anchor, not a Radix menu item, so it keeps the link cursor and
           takes its highlight from `:hover`/`:focus-visible` rather than `data-highlighted`. */
        className={cn(
          POP_ITEM,
          "cursor-pointer justify-between hover:bg-hover hover:text-fg focus-visible:bg-hover",
        )}
      >
        <span className="truncate">{label}</span>
        {figure ? <span className={POP_FIGURE}>{figure}</span> : null}
      </NextLink>
    </Nav.Link>
  );
}

/** A hairline between two runs of rows. Never a heading: the masthead has no sections. */
export function NavMenuSeparator() {
  return <div role="separator" className={POP_RULE} />;
}
