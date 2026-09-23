import { cn } from "@/lib/cn";

/**
 * The destinations in the masthead, and the one class string they all wear.
 *
 * §14 cut the labels to one word each. "AI assistants" was the last two-word entry and the only
 * one that needed a line break at 1024px; "Assistants" says the same thing, and on an instrument
 * whose real navigation is ⌘K (§8.1) the masthead's job is to name the sections, not to describe
 * them.
 *
 * `NAV` is exported rather than inlined because three components render it — the desktop menu, the
 * phone drawer and the command palette — and a header that disagrees with its own drawer about
 * what the site contains is two claims about the site.
 *
 * ## IT IS FOUR NOW, AND DECISIONS IS THE ONE THAT MOVED
 *
 * The bar gained a category switcher (`CategorySwitch`), which is the control that makes the
 * instrument's one real claim — that it is not a footwear site — checkable rather than asserted.
 * The masthead's budget is paid in destinations, so one came out, and the measurement decided
 * which: at 1440 the bar's inner box is 1128px and its contents were already 1115 of it, so
 * `Wireless headphones` in the switcher (175px against `Running shoes`' 133) pushed the ⌘K
 * trigger below its own content width and wrapped "Search the index" onto three lines. That is
 * not a thing to tune; it is a bar carrying one item too many.
 *
 * `Decisions` is the one that moves, and it moves INTO the Index panel rather than off the
 * masthead: `/decisions` is the ledger of individual evaluations behind the ranking — the index's
 * evidence, not a sibling of it — so a row under Index is where it belonged before it was a
 * top-level word. It stays one hop away on the desktop, and it is unchanged in ⌘K, in the phone
 * drawer's "Evidence" group and in the `<noscript>` list, all three of which read `NAV` or name it
 * directly.
 */
export type NavEntry = { id: string; label: string; href: string };

/*
 * THE BAR RANKS THE COMPANY, NOT THE SURFACES.
 *
 * `Assistants` came out and `Independence` went in, and the swap is the positioning argument in
 * four words. /platforms is a measurement surface — a cut of the same corpus as /index — and it
 * moves into the Index panel beside Decisions, Movers and Scenarios, which is where the other
 * cuts already live. /independence is not a surface; it is the claim that the measurement can be
 * trusted, which is the one thing a competitor selling optimisation cannot put in its own bar.
 *
 * Research moves to second. The moat is published work nobody else has measured correctly, and a
 * bar that lists Research level with everything else says the opposite.
 *
 * The count is unchanged at four, deliberately: the bar's budget is destinations, and the
 * category switcher already spends the slack (see the note above about `Wireless headphones`
 * wrapping the ⌘K trigger at 1440).
 */
export const NAV: NavEntry[] = [
  { id: "index", label: "Index", href: "/index" },
  { id: "research", label: "Research", href: "/research" },
  { id: "methodology", label: "Method", href: "/methodology" },
  { id: "independence", label: "Independence", href: "/independence" },
];

/**
 * Sections that are not their own top-level word.
 *
 * `/decisions` and `/decisions/[id]` pass `current="decisions"` / `inSection="decisions"`, and
 * there is no longer a `decisions` entry for that to light up. Rather than edit three route files
 * to say `index` — which would also make them lie about `aria-current` — the alias lives here,
 * where the bar's contents are defined. The underline is a SECTION cue and may be approximate;
 * `aria-current` is a claim about identity and stays exact, which is the distinction `NavState`
 * below exists to keep.
 */
const SECTION_ALIAS: Record<string, string> = { decisions: "index" };

const sectionOf = (id: string | undefined) => (id ? (SECTION_ALIAS[id] ?? id) : undefined);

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
  const section = sectionOf(inSection) ?? sectionOf(current);
  return {
    "aria-current": current === id ? "page" : undefined,
    "data-section": section === id ? "true" : undefined,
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
