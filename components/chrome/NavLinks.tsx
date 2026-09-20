import { cn } from "@/lib/cn";

/**
 * The five destinations in the masthead, and the one class string they all wear.
 *
 * §14 cut the labels to one word each. "AI assistants" was the last two-word entry and the only
 * one that needed a line break at 1024px; "Assistants" says the same thing, and on an instrument
 * whose real navigation is ⌘K (§8.1) the masthead's job is to name the sections, not to describe
 * them.
 *
 * `NAV` is exported rather than inlined because three components render it — the desktop menu, the
 * phone drawer and the command palette — and a header that disagrees with its own drawer about
 * what the site contains is two claims about the site.
 */
export type NavEntry = { id: string; label: string; href: string };

export const NAV: NavEntry[] = [
  { id: "index", label: "Index", href: "/index" },
  { id: "platforms", label: "Assistants", href: "/platforms" },
  { id: "decisions", label: "Decisions", href: "/decisions" },
  { id: "methodology", label: "Method", href: "/methodology" },
  { id: "research", label: "Research", href: "/research" },
];

/**
 * `current` names the route the reader is actually on; `inSection` names a section a route belongs
 * to without claiming to be it.
 *
 * They were one prop once, and six routes — movers, compare, the compare record, intents, the
 * intent record and the brand record — passed `current="index"`, which made the Index link
 * announce `aria-current="page"` while the reader was somewhere else. The underline is a section
 * cue; the ARIA state is a claim about identity, and only one of them may be approximate.
 */
export type NavState = {
  "aria-current"?: "page";
  "data-section"?: "true";
};

export function navState(id: string, current?: string, inSection?: string): NavState {
  return {
    "aria-current": current === id ? "page" : undefined,
    "data-section": inSection === id || current === id ? "true" : undefined,
  };
}

/**
 * One masthead item: full header height so the hit area is 52px rather than a 17px line of text,
 * and so the section underline can land on the masthead's own bottom rule at `-1px`.
 *
 * §0.1 refuses a pill here. The resting state carries no border and no fill at all — colour alone
 * separates the current section from the rest, and the only chromatic mark in the bar is the 1px
 * accent rule under the section you are in.
 */
export const NAV_LINK = cn(
  "interactive relative inline-flex h-(--header-h) items-center px-2.5 text-sm",
  "text-fg-secondary hover:text-fg data-[section=true]:text-fg",
  "after:pointer-events-none after:absolute after:inset-x-2.5 after:-bottom-px after:h-px",
  "after:bg-transparent data-[section=true]:after:bg-accent",
);
