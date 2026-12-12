# Brief for the three go-to-market pages (2026-12-09)

You are building ONE new page of Eyeball, an existing product with a finished look. Your page must
look like it has always been part of this site. The lead has already written the concept, every
string, the data and the library code. You build the page and make it excellent.

## Read first (in this order, about 8 minutes)

1. `~/Downloads/Coding/claude-tools/craft/HOUSE.md`, whole. It is the owner's design rulebook.
2. `design/CONCEPT.md`: sections 5 and 6 (the look and the ticket mark), then section 11, which is
   yours: your page's row in the table, its mark, **every string your page may show** and what the
   visitor can do. Use those strings. Where a string has `{braces}`, compute the value.
3. `app/globals.css` (tokens and shared classes: `.wrap`, `.pagehead`, `.display` with `.beat`,
   `.lead`, `.sec`, `.chapter`, `.split`, `.head`, `.facts`, `.btn`, `.btn.quiet`, `.link`, `.acts`,
   `.field`, `.input`, `.small`, `.num`, `.paid`, `.seen`, `.receipt`, `.code`).
4. One finished page as your model for structure and finish: `app/pricing/page.tsx`,
   `app/pricing/Till.tsx`, `app/pricing/page.module.css`. Also `components/Ticket.tsx` (the mark)
   and `components/Odometer.tsx` (rolling digits for a number that changes).
5. Open http://127.0.0.1:3100/pricing and http://127.0.0.1:3100/terms and LOOK at them
   (`craft look`, below). That is the bar.

## The look, in short

Night ink ground, cream ink, hairlines. Instrument Serif (weight 400 only) for headlines and big
numbers; Geist for reading; Geist Mono only for file contents and code. One 12-column grid. Page
head (`.pagehead`), then ruled sections (`.sec`), each usually a `.chapter` (heading and one
sentence in the left 4 columns, the working object in the right 8) unless the object needs the full
width. Controls sit in ruled cells, not floating pills. Flat surfaces with a 1px line, radius 4px.
Brass (`--brass`, `.paid`) means only "money changed hands". Mint (`--iris`) means only "a
signature checked out". Red (`--bad`) means refused or broken. Warm (`--warm`) is light from a door
or window. No cards in a grid, no badges or pills as content, no small grey capitals or mono labels
over headlines, no legends (put the words beside the mark), no icons for decoration, no glossy
gradients, no em dashes in copy. Labels are Geist 13 to 14px `var(--muted)`, sentence case.
Motion is short (200 to 700ms), ease-out, and only where it explains something. Under
`prefers-reduced-motion` things change in place.

## Rules

- Create and edit files only inside your own route folder (`app/<your-route>/`). Do not edit
  `app/globals.css`, `app/layout.tsx`, `components/`, `lib/`, `data/`, `design/`, `package.json`
  or any other route. The lead adds your page to the nav. If the shared base is wrong or missing
  something, say so in your report; work around it inside your folder.
- The dev server is already running at http://127.0.0.1:3100. Do not start, stop or restart it.
  Do not run `npm run build` or `next build` (it would fight the dev server). No new dependencies.
- Every number on your page is computed: from the survey file, from the log the reader opens, from
  the made-up day (`lib/eyeball/sim.ts`), or from the reader's own input. Type no numbers.
- Real companies appear only on Doors, and only as what their own robots.txt says, with a link.
- It must work: every control, the keyboard, a phone at 390px wide laid out on purpose (not just
  stacked), reduced motion, and the empty / loading / failed states where your page has them.
- Server component for the page, client components only where there is interaction. TypeScript
  strict. `export const metadata` with a title and a one-sentence description in the site's voice.

## Checks you must run and pass

```
npx tsc --noEmit
npx eslint app/<your-route>
curl -sf http://127.0.0.1:3100/<your-route> | grep -q "<h1"
~/Downloads/Coding/claude-tools/craft/bin/craft words app/<your-route>
~/Downloads/Coding/claude-tools/craft/bin/craft look http://127.0.0.1:3100/<your-route> --out /private/tmp/claude-501/s/457528142351/scratchpad/look-<your-route>
```

READ every PNG `craft look` writes (desktop sheet, first screen, phone bands). Compare with the
pictures of /pricing. Fix what you see: misaligned edges, cramped or empty areas, text touching a
border, a headline that wraps badly, a phone layout that is only a stack, anything that looks like
a different product. Look again after fixing. Do at least two rounds of look-and-fix, and use the
page in a real browser state (after an interaction) at least once via a small `craft drive` script
or `craft look` of the changed state if you can reach it by URL.

## Report

Your four report lines, and in NOTES: what you built, what you saw in the pictures and changed, the
screenshot paths, what is not done, and anything wrong in the shared base.
