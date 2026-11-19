import Link from "next/link";
import type { ReactNode } from "react";
import {
  Bell,
  FlaskConical,
  Gauge,
  Grid2x2,
  PlugZap,
  ScrollText,
  Sparkles,
  Swords,
  TrendingDown,
} from "lucide-react";
import { SiteHeader } from "@/components/chrome/SiteHeader";
import { DensityToggle } from "@/components/instrument/DensityToggle";
import { RailNav, type RailGroup } from "./RailNav";

/**
 * The account this demonstration is scoped to.
 *
 * A dashboard demo built around the category leader is uninteresting — nothing is wrong, so there
 * is nothing to diagnose. The value of the private product is visible only on an account with a
 * real problem, so the demo runs on the brand that is losing.
 */
export const DEMO_BRAND_SLUG = "on";

/**
 * Archetype C — the dashboard frame (docs/DESIGN-SYSTEM.md §8.5).
 *
 * ```
 * ┌ 52px masthead                                                               ┐
 * ├──────────┬──────────────────────────────────────────────────────────────────┤
 * │ 232px    │ content · pl-8 to the container's right gutter · pt-(--band-y)   │
 * │ RailNav  │                                                                  │
 * └──────────┴──────────────────────────────────────────────────────────────────┘
 * ```
 *
 * ## THE STATUS BAR IS GONE, AND SO IS THE RESIDUE STRIP
 *
 * §8.5 drew a 26px line fixed to the bottom of the viewport printing
 * `ACCOUNT ON · SCOPE 7,766 DECISIONS · N_EFF 821 · STABILITY 72.8% · GATES: HOLD · AS OF …`.
 * POLISH §P1.4 deleted the public one and this one argued its way out of that on the grounds that
 * an account and a scope are not restatements. They are restatements: `/dashboard` prints the
 * account in its own `h1` block and every route under it states the slice it is about in display
 * type. What the bar actually did was take 26px off the bottom of nine routes, hold a `⏺` blinking
 * at the reader forever, and put a second, tinier copy of four figures under the ones they belong
 * to. `AccountRail.tsx` is deleted, and `--readout-h` no longer appears in this file.
 *
 * ## THE WHOLE DASHBOARD THEME IS ONE ATTRIBUTE
 *
 * `data-density="compact"` on this div, and that is it. `--row-h` 36px, `--pad` 10px, `--band-y`
 * 48px, `--lux-i` 0.55 — four custom-property overrides from §2.5, which every primitive already
 * reads. **The legacy terminal sheet was 1,488 lines and this replaces all of them**: nothing below
 * emits `.term`, `.term__rail`, `.panel`, `.score`, `.alert` or `.rail-link`, so not one selector
 * in that sheet matches a dashboard route any more. The old shell also set
 * `data-surface="terminal"`, which re-pointed the semantic colour tokens and made the dashboard a
 * second theme; it is gone. The dashboard is the same instrument at a tighter row height.
 *
 * ## The masthead is the site's masthead
 *
 * §8.5 sketches a `variant="app"` header with an account chip. It is `<SiteHeader>` unchanged
 * instead, for the reason the rail exists: the acceptance test on this surface is *compact density
 * is the only difference from public*, and a second masthead is a second difference.
 *
 * §8.5 put the account identity on a 28px line directly beneath, where an account-scoped dateline
 * printed `ON · 4TH OF 6 · 12.4% ± 1.9`. POLISH §P1.1 deletes that component, here too: the rank,
 * the share and the ±1.9 are not lost with it — `/dashboard` prints all three as its own figures
 * (`POSITION`, the share `Measure`, and `N_EFF 1,284 · ±1.9 PTS 95%` under it), in display type
 * rather than in a 9px chrome strip, and every other dashboard route carries the intervals for the
 * figures it is actually about. What is gone is the restatement, not the measurement.
 *
 * The 2px field residue strip under the masthead went the same way, for the argument written out
 * in full in `PageShell`: five saturated platform hues, full-bleed, in a band §2.6 rule 1 says
 * carries no hue at all, drawing 360 bands nobody can read one of. The single-hue, in-container
 * version §P3 would imply was built and screenshot before it was dropped. So the chrome above
 * this rail is the 52px masthead and nothing else.
 *
 * ## Geometry
 *
 * The rail is `--rail-w` (232px) as the first column of `container-page` — the ONE container
 * (POLISH P0), 1280px centred with 96/64/24 gutters, which every public route now resolves to as
 * well. So the rail's left edge and a public route's `h1` are the same pixel, and the content
 * column is that pixel plus 232px of rail and a 32px gap. Below `--rail-min` (1200px) the rail
 * reflows inline above the content and the two edges collapse into one, which is §2.5's own rule
 * for that column.
 */
const GROUPS: RailGroup[] = [
  {
    title: "Position",
    items: [
      { id: "overview", label: "Overview", href: "/dashboard", icon: Gauge },
      { id: "why", label: "Why we lose", href: "/dashboard/why", icon: TrendingDown },
      { id: "alerts", label: "Alerts", href: "/dashboard/alerts", icon: Bell },
    ],
  },
  {
    title: "Explore",
    items: [
      { id: "intents", label: "Scenarios", href: "/dashboard/intents", icon: Grid2x2 },
      { id: "competitors", label: "Competitors", href: "/dashboard/competitors", icon: Swords },
      { id: "models", label: "Assistants", href: "/dashboard/models", icon: Sparkles },
      { id: "decisions", label: "Decisions", href: "/dashboard/decisions", icon: ScrollText },
    ],
  },
  {
    title: "Act",
    items: [
      { id: "lab", label: "Lab", href: "/dashboard/lab", icon: FlaskConical },
      { id: "calibration", label: "Sales link", href: "/dashboard/calibration", icon: PlugZap },
    ],
  },
];

export function DashboardShell({
  current,
  title,
  action,
  note,
  children,
}: {
  current: string;
  title: string;
  /** The page's own control, beside the `h1`. A `<Select>`, a `<ToggleGroup>`, or links. */
  action?: ReactNode;
  /**
   * ONE `readout` line under the `h1`, for a method statement that is true of every panel below.
   *
   * It exists so a route does not have to print the same sentence once per panel. `/dashboard/lab`
   * ran four experiments and repeated `N_EFF 821 · 95% PAIRED INTERVAL ON THE DIFFERENCE · SAME
   * SCENARIOS IN BOTH ARMS` above each one — 48 words of verbatim restatement on a route §14
   * budgets at 50 in total. Stated once here it is still stated, in full, in the same `readout`
   * voice, before anything it governs (§14.2b: what no figure can say about itself survives the
   * budget; saying it four times is not what makes it survive).
   */
  note?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div data-density="compact">
      {/* Off-canvas until focused, and the same pill `PageShell` draws. `z-(--z-skip)` is a plain
          utility now: it used to be an inline style, because legacy `.skip` pinned
          `calc(var(--z-header) + 1)` — the value the masthead itself took to clear the dateline —
          and an unlayered rule beat every Tailwind `z-*`. T22 deleted the sheet. */}
      <a
        className="absolute start-4 -top-16 z-(--z-skip) rounded-full bg-invert px-4 py-3 text-xs font-[650] text-invert-ink shadow-(--shadow-pop) transition-[top] duration-200 ease-out focus-visible:top-3"
        href="#main"
      >
        Skip to content
      </a>

      <SiteHeader current="dashboard" />

      {/* `container-page`: THE SAME BOX every public route lays out in, spelled with the utility
          rather than with `max-w-(--container-wide) px-5`. The rail is not app chrome bolted to
          the viewport edge — it is the first 232px column of the page, and its left edge is the
          page's left edge, the same pixel a public route's `h1` starts on (176px at 1440, 96 at
          1280, 64 at 1100, 24 on a phone). The content column is that edge plus the rail and its
          32px gap; below `--rail-min` the rail reflows inline and the two edges become one. */}
      <div className="container-page grid grid-cols-1 min-[75rem]:grid-cols-[var(--rail-w)_minmax(0,1fr)]">
        {/*
          THE RAIL IS A HAIRLINE AND AIR — NOT A FILLED COLUMN (POLISH P0.4, P5).

          Two rounds of this. Round one moved the fixed height off the `<aside>` and into the
          sticky box inside it, so the RAIL stopped deciding the document height. That fixed the
          bottom of the page and left the middle: the sticky box still took
          `min(100svh - header, 100%)` and still held its foot down with `mt-auto`, so on a
          1440x1000 window it was 948px of `bg-band` around 417px of nav — **442px of tinted,
          empty rail between the last nav item and the density toggle**, measured on eight of the
          nine routes, and 335px on the ninth.

          Round two is the one that reads. `bg-band` is gone: the rail is now the 1px `--rule-faint`
          on its right edge and nothing else, which is exactly what the public marginalia column is
          and is why crossing `/` → `/dashboard` stops looking like crossing into another product.
          A hairline column with air under it is not dead space; a 442px tinted slab is. The sticky
          box takes `max-h` instead of `h` and the foot sits directly under the nav, so the rail is
          as tall as what is in it and the cap only ever binds on a window too short for the nav.
        */}
        <aside
          aria-label="Dashboard"
          className="border-b border-rule-faint min-[75rem]:border-b-0 min-[75rem]:border-r"
        >
          <div
            className={[
              /* `--chrome-h` is `--header-h + --dateline-h` and POLISH §P1.1 deleted the
                 dateline, so that token still reserves 28px of a band nothing paints. The chrome
                 above this rail is the 52px masthead and nothing else now that the 2px residue
                 strip has gone, so it is spelled as `--header-h` and cannot drift with either
                 dead token.

                 IT IS `max-h`, NOT `h`, AND THE FOOT IS NOT PINNED (POLISH P0.4, second pass).
                 This box used to take `h: min(100svh - header, 100%)` and hold the foot down with
                 `mt-auto`, which on a 1440x1000 window made it 948px tall around 417px of nav —
                 **442px of empty rail measured between the last nav item and the density toggle**,
                 on eight of the nine routes, with `bg-band` painting every pixel of it. Two fixes,
                 both here: the fill is gone from the `<aside>` above, so the rail is a hairline and
                 air like the public marginalia column, and this box is now as tall as what is in
                 it. `max-h` keeps the nav scrollable inside its own viewport on a short window,
                 which is the only thing the fixed height was ever needed for. */
              "min-[75rem]:sticky min-[75rem]:top-(--header-h)",
              "min-[75rem]:max-h-[calc(100svh-var(--header-h))]",
              "min-[75rem]:overflow-y-auto min-[75rem]:scroll-aware-y",
            ].join(" ")}
          >
            <RailNav groups={GROUPS} current={current} />

            {/* The rail foot, and it is outside `<main>` on purpose: §14 budgets the words a reader
                has to read, and a control's own label is not one of them. Density is one attribute
                and this is the control that writes it — the toggle finds the nearest
                `[data-density]`, which is this shell, so it moves the dashboard and nothing else. */}
            <div className="mx-3 mb-4 hidden flex-col gap-2 border-t border-rule-faint pt-3 min-[75rem]:flex">
              <DensityToggle defaultDensity="compact" />
              <Link
                href={`/brands/${DEMO_BRAND_SLUG}`}
                className="interactive flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm text-fg-secondary hover:bg-hover hover:text-fg"
              >
                Public page <span aria-hidden>↗</span>
              </Link>
            </div>
          </div>
        </aside>

        {/* `pl-8` and no `pr`: the content column runs to the container's right gutter, so the
            dashboard is inset by the same 96px on the right as every public route. It used to be
            `px-8`, which put a second, narrower right edge inside the first.

            `pt-(--band-y)` rather than `py-7`: the shell's vertical air comes off the one scale
            (48px at this density, 96 comfortable), and the bottom is not padded here at all —
            padding both here AND on the block below is where 86px of dead space came from. */}
        <main id="main" tabIndex={-1} className="min-w-0 pt-(--band-y) min-[75rem]:pl-8">
          {/*
            `pb-(--band-y)` — the shell's own vertical rung, and it is the end of the document.
            It used to be `calc(var(--readout-h) + 1rem)`, clearance for a status bar fixed across
            the bottom of the viewport; that bar is deleted, so what is left is ordinary bottom
            air off the one scale rather than a number that only made sense as an obstruction.
            The `max-w-[1120px]` that used to sit here went earlier: the column is 824px at 1440
            now that it starts at the page edge, so a 1120px cap was a third container that could
            never bind.
          */}
          <div className="w-full pb-(--band-y)">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h1 className="text-d5 font-medium text-fg">{title}</h1>
              {action}
            </div>
            {note ? <p className="readout mt-2 text-rd">{note}</p> : null}

            {/* 24px between panels, not 12, and 32px under the `h1`, not 20.
                A `bezel` separated itself from its neighbour with a fill and a shadow; a hairline
                box has only the gap, so the gap is what has to do the work — and POLISH P6's
                instruction for this pass is "delete it, or double its size and its margins". Both
                numbers are the comfortable `--band-y` (96px) halved and quartered, i.e. the one
                spacing scale, and nothing here hand-specifies a height (§2.5). */}
            <div className="mt-8 flex flex-col gap-6">{children}</div>
          </div>
        </main>
      </div>
    </div>
  );
}
