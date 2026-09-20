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
import { Dateline } from "@/components/chrome/Dateline";
import { FieldResidue } from "@/components/chrome/FieldResidue";
import { SiteHeader } from "@/components/chrome/SiteHeader";
import { DensityToggle } from "@/components/instrument/DensityToggle";
import { AccountRail } from "./AccountRail";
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
 * Archetype C — the dashboard frame (DESIGN-SYSTEM.md §8.5).
 *
 * ```
 * ┌ 52px masthead                                                               ┐
 * ├ 28px dateline (ON · 4TH OF 6 · 12.4% ± 1.9)                                 │
 * ├ 2px  field residue (this account's decisions)                               │
 * ├──────────┬──────────────────────────────────────────────────────────────────┤
 * │ 232px    │ content · max-w-[1120px] · px-8 · py-7                           │
 * │ RailNav  │                                                                  │
 * ├──────────┴──────────────────────────────────────────────────────────────────┤
 * └ 26px readout rail (+ ACCOUNT · SCOPE)                                       ┘
 * ```
 *
 * ## THE WHOLE DASHBOARD THEME IS ONE ATTRIBUTE
 *
 * `data-density="compact"` on this div, and that is it. `--row-h` 36px, `--pad` 10px, `--band-y`
 * 48px, `--lux-i` 0.55 — four custom-property overrides from §2.5, which every primitive already
 * reads. **`app/styles/terminal.css` is 1,488 lines and this replaces all of them**: nothing below
 * emits `.term`, `.term__rail`, `.panel`, `.score`, `.alert` or `.rail-link`, so not one selector
 * in that sheet matches a dashboard route any more. The old shell also set
 * `data-surface="terminal"`, which re-pointed the semantic colour tokens and made the dashboard a
 * second theme; it is gone. The dashboard is the same instrument at a tighter row height.
 *
 * ## The masthead is the site's masthead
 *
 * §8.5 sketches a `variant="app"` header with an account chip. It is `<SiteHeader>` unchanged
 * instead, for the reason the rail exists: the acceptance test on this surface is *compact density
 * is the only difference from public*, and a second masthead is a second difference. The account
 * identity is not lost — §8.5 puts it on the line directly beneath, where `<Dateline scope="account">`
 * prints `ON · 4TH OF 6 · 12.4% ± 1.9`, and the 2px residue under that is this account's own
 * decisions rather than the whole corpus.
 *
 * ## Geometry
 *
 * The rail is `--rail-w` (232px) as the first column of the same `max-w-(--container-wide) px-5`
 * container every public route lays out in, so it occupies the same x-position as the public
 * marginalia column. Below `--rail-min` (1200px) it reflows inline above the content, which is
 * §2.5's own rule for that column.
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
  children,
}: {
  current: string;
  title: string;
  /** The page's own control, beside the `h1`. A `<Select>`, a `<ToggleGroup>`, or links. */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div data-density="compact">
      {/* `--z-skip` inline: `base.css` gives `.skip` `calc(var(--z-header) + 1)`, which the
          masthead now takes itself, and an inline style is the only thing that outranks both. */}
      <a className="skip" href="#main" style={{ zIndex: "var(--z-skip)" }}>
        Skip to content
      </a>

      <SiteHeader current="dashboard" />

      {/* One sticky stack for the dateline and the residue strip, positioned from here — the same
          arrangement `PageShell` uses, so the two shells cannot drift on where the chrome ends. */}
      <div className="sticky top-(--header-h) z-(--z-header)">
        <Dateline scope="account" accountSlug={DEMO_BRAND_SLUG} />
        <FieldResidue scope={{ kind: "brand", slug: DEMO_BRAND_SLUG }} sticky={false} />
      </div>

      {/* `px-5` and `max-w-(--container-wide)`: the SAME box every public route lays out in, so the
          rail is not app chrome bolted to the viewport edge — it is the first 232px column of the
          page, landing exactly where a public marginalia column does. */}
      <div className="mx-auto grid w-full max-w-(--container-wide) grid-cols-1 px-5 min-[75rem]:grid-cols-[var(--rail-w)_minmax(0,1fr)]">
        <aside
          aria-label="Dashboard"
          className={[
            "bg-band border-b border-rule-faint",
            "min-[75rem]:sticky min-[75rem]:top-(--chrome-h) min-[75rem]:border-b-0 min-[75rem]:border-r",
            /* Minus `--readout-h`: the status line is `position: fixed`, so a rail sized to the whole
               viewport puts its own foot — the density toggle and the public-page link — behind it. */
            "min-[75rem]:h-[calc(100svh-var(--chrome-h)-var(--readout-h))] min-[75rem]:overflow-y-auto min-[75rem]:scroll-aware-y",
            "min-[75rem]:flex min-[75rem]:flex-col",
          ].join(" ")}
        >
          <RailNav groups={GROUPS} current={current} />

          {/* The rail foot, and it is outside `<main>` on purpose: §14 budgets the words a reader
              has to read, and a control's own label is not one of them. Density is one attribute
              and this is the control that writes it — the toggle finds the nearest
              `[data-density]`, which is this shell, so it moves the dashboard and nothing else. */}
          <div className="mt-auto hidden flex-col gap-2 border-t border-rule-faint p-3 min-[75rem]:flex">
            <DensityToggle defaultDensity="compact" />
            <Link
              href={`/brands/${DEMO_BRAND_SLUG}`}
              className="interactive flex h-8 items-center gap-2.5 rounded-md px-2.5 text-sm text-fg-secondary hover:bg-hover hover:text-fg"
            >
              Public page <span aria-hidden>↗</span>
            </Link>
          </div>
        </aside>

        <main id="main" tabIndex={-1} className="min-w-0 py-7 min-[75rem]:px-8">
          {/* The rail is `position: fixed`, so the last panel on the page has to end above it. */}
          <div className="mx-auto w-full max-w-[1120px] pb-[calc(var(--readout-h)+2rem)]">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h1 className="text-d5 font-medium text-fg">{title}</h1>
              {action}
            </div>

            {/* `--band-y` is 48px at compact and it is the section rhythm; panels inside a section
                sit at `--pad`. Nothing here hand-specifies a height (§2.5). */}
            <div className="mt-5 flex flex-col gap-3">{children}</div>
          </div>
        </main>
      </div>

      <AccountRail accountSlug={DEMO_BRAND_SLUG} />
    </div>
  );
}
