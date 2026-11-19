import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

/**
 * The dashboard rail (docs/DESIGN-SYSTEM.md §8.5).
 *
 * `--rail-w` is 232px and it is the SAME 232px, in the same place inside the same
 * `--container-wide` gutter, as the public marginalia column. Crossing `/` → `/dashboard` the eye
 * never re-learns the page — which is §8.5's structural answer to "one site must serve a marketing
 * surface and a dense data surface".
 *
 * Three groups, `readout text-rd-xs` heads: POSITION / EXPLORE / ACT. An item is
 * `h-8 rounded-md px-2.5 text-sm gap-2.5` with a 14px `lucide` icon at `stroke-width: 1.5`. Active
 * is `bg-hover text-fg` plus a 2px `--accent` bar inset-left at `-left-px` — **the only accent in
 * the chrome**, because §2.6 rule 2 spends the hue on one family of things and "the page you are
 * on" is the chrome's single member of it.
 *
 * `h-11` below `--rail-min` and `h-8` above it, and that is not a second density: the reflowed
 * strip is the phone form of this control and WCAG 2.5.5 wants 44px under a finger. `--row-h` is
 * for rows of data; a nav item is not one.
 *
 * Driven by a `current` prop rather than `usePathname`, so the rail ships **zero client
 * JavaScript** and all nine dashboard routes stay statically prerenderable.
 */
export type RailItem = { id: string; label: string; href: string; icon: LucideIcon };

export type RailGroup = { title: string; items: RailItem[] };

export function RailNav({ groups, current }: { groups: RailGroup[]; current: string }) {
  return (
    <nav
      aria-label="Workspace"
      /* Below `--rail-min` (75rem, §2.5) the rail reflows inline: one horizontal, scroll-aware
         strip under the dateline. `scroll-aware-x` is the system's own scroll frame (§4.6) and
         costs no listener — and the group heads go, because a horizontal strip cannot carry
         them without becoming two lines. */
      className={cn(
        "scroll-aware-x flex gap-1 overflow-x-auto px-4 py-2",
        "min-[75rem]:flex-col min-[75rem]:gap-5 min-[75rem]:overflow-x-visible min-[75rem]:px-3 min-[75rem]:py-4",
      )}
    >
      {groups.map((group) => (
        <div
          key={group.title}
          className="flex shrink-0 gap-1 min-[75rem]:flex-col min-[75rem]:gap-px"
        >
          {/* A nav group label, not a document section — so it is a `<p>`, and it is invisible
              in the reflowed strip rather than being removed from the accessibility tree. */}
          <p className="readout hidden px-2.5 pb-1 text-rd-xs min-[75rem]:block">{group.title}</p>

          {group.items.map((item) => {
            const active = item.id === current;
            const Icon = item.icon;
            return (
              <Link
                key={item.id}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "interactive relative flex h-11 items-center gap-2.5 rounded-md px-2.5 text-sm whitespace-nowrap min-[75rem]:h-8",
                  active
                    ? "bg-hover text-fg"
                    : "text-fg-secondary hover:bg-hover hover:text-fg",
                )}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute inset-y-1 -left-px w-0.5 rounded-xs bg-accent"
                  />
                )}
                <Icon size={14} strokeWidth={1.5} aria-hidden className="shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
