# Hard avoids — what AI-generated design looks like

This document exists because this site was one. Not badly engineered — the corpus, the scoring and
the verification are sound — but visually it was a textbook AI build, and the user said so.

Two sources agree, and they name choices made here on purpose:

- **Impeccable's craft floor** (`~/.claude/skills/impeccable/reference/craft-floor.md`), whose
  "Refuse" list is the category's default moves.
- **Designers writing about spotting AI output** (UX Planet, 925 Studios, and others, 2025–26).

## The bans. These are not preferences.

| Tell | Where we had it |
|---|---|
| **A kicker / eyebrow above a heading.** The craft floor is explicit: *"This one is a ban, not a default: no brief earns it back."* | `.kicker` on essentially every section on every page |
| **The same generic fade-in on every element as you scroll.** Named by both sources. | ~400 `Reveal` wrappers across 30 pages. Built deliberately, described in `docs/16-motion.md` as "one gesture repeated with discipline" |
| **A progress line that follows you down the page for no discernible reason.** Named verbatim. | `ScrollProgress`, mounted in the root layout |
| **Section numbers (01 / 02 / 03)** where the sequence carries no information | `.card__index` on every card grid |
| **Same-size cards of heading + text as the page's structure.** *"Cards are the lazy container."* | `.cards` grid, the default section on most pages |
| **The hero-metric template**: big number, small label, supporting stats, accent | the scorecard and most page heroes |
| **Identical padding, identical radius, identical card heights everywhere.** Real systems vary on purpose. | a single `--radius` applied uniformly |
| **Monospace as a costume for "technical"** rather than for code, data or measurement | breadcrumbs, nav labels, chips |
| **Hover states that fade** instead of responding | `.button:hover { opacity: .88 }` |
| **The same skeleton on every page** — kicker, headline, deck, cards, repeat | every route |

## The positive rules

1. **One authored moment per page, not one entrance on every section.** The craft floor: *"one
   authored moment, not scattered effects and not one identical entrance on every section."* Pick
   the single thing on a page worth animating. Everything else is simply *present* on arrival.
2. **Vary the structure.** If two consecutive sections have the same shape, one of them is wrong.
   A page is an argument, not a list of identical containers.
3. **The heading carries its own weight.** Delete the label above it.
4. **Theme the surfaces you did not draw.** Selection, caret, scrollbars, focus ring, underline
   offset, tabular numerals. The craft floor calls this *"the cheapest signal that a page was built
   rather than assembled, and the one models skip most reliably."*
5. **Motion eases out from an already-visible default.** Never animate *into* visibility — that is
   how content ends up permanently invisible when a timeline does not run, which has already
   happened twice on this site.

## How we check now

`node tools/audit.mjs [--mobile]` loads every route in real Chromium, scrolls it the way a reader
does, and fails on: non-200s, a dev overlay showing an error, pages with almost no text, elements
still invisible after a full scroll, horizontal overflow, and console/hydration errors.

This exists because `tsc`, `eslint` and `next build` all passed green while the running site was
throwing on every request. **A build that compiles and a page that works are different claims.**
Only the browser can check the second one.
