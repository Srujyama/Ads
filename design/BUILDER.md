# Brief for every page builder (polish pass, 2026-12-06)

The owner, on the animated night version: "make it the design less cartoonish, make the partions
better, make it feel more put together, there is a lot of polish needed and some changes".

The lead has already rebuilt the shared system and the home page in the new look. Your job: bring
your pages up to it. Keep every working behaviour (real checks, real POSTs, real numbers, the motion
that explains something). Change how it looks, how it is divided, and how carefully it is finished.

## Read first

1. `~/Downloads/Coding/claude-tools/craft/HOUSE.md` (whole).
2. `design/CONCEPT.md` section 5 (the new look, in words), section 7 (your page's object), section 8.
3. Open http://127.0.0.1:3100/ and look at it (desktop and phone): that is the bar now. Read
   `app/globals.css` (tokens; `.chapter`, `.split`, `.sec`, `.pagehead`, `.facts`, `.receipt`,
   `.btn`, `.btn.quiet`, `.grid`), `components/street/art.ts` (the drawing style: hairlines, the lens,
   faceless agents with marks; `LOOK` gives each agent's hue and mark; reuse `art.agent`, `art.eye`-style
   drawing instead of drawing your own figures), `components/street/street.module.css` (the ruled
   instrument strip under the scene is the model for partitioned controls).
4. Your page's current files.

## What to fix

- **Less cartoonish.** Remove every robot face, antenna, key-with-face, googly eye, cream speech bubble
  with a tail, bouncy overshoot, sparkle burst, oversized coin, glossy gradient, and the old hex colours
  (#f3ecdb #0b0f1c #f0b13c #f7c766 #6ff2c8 #ff6b5e #9aa0b8 #ffe1dd): use the tokens (`var(--ink)`,
  `--paper`, `--card`, `--line`, `--line-strong`, `--brass`, `--brass-ink`, `--iris`, `--bad`,
  `--muted`, `--warm`) or, in canvas/SVG, the values in `art.ts`. Agents in any scene are the
  faceless figure from `art.ts` (canvas) or an SVG of the same shape: a slim rounded upright form
  with a 1px outline in its hue, a thin visor line, and its mark. The store is a hairline elevation.
  A seal is a hairline ring with a fine inner lens, not a rubber stamp cartoon.
- **Display type** is Instrument Serif, weight 400 only (`font-synthesis` is off, so `800` on it does
  nothing: remove those weights from `var(--f-d)` rules and set sizes deliberately). Numbers in the
  serif look best large. Labels: Geist 13–14px `var(--muted)`, sentence case, no capitals, no mono
  labels over headlines.
- **Partitions.** One 12-column grid. Page head (`.pagehead`, ruled below). Then ruled sections
  (`.sec`) each laid out as `.chapter` (heading + one sentence in the left 4 columns, sticky on desktop;
  the working object in the right 8) unless the object needs the full width. Controls in ruled cells
  like the home's strip, not floating pills or rounded glass boxes. No card grids. No dashed boxes
  inside boxes. Align everything to the grid edges; equal gutters; consistent vertical rhythm
  (section padding from `.sec`, 24/32/48px inside).
- **Polish.** Every edge aligned, every gap from the same scale, no text touching a border, no
  orphaned single words in headlines (`text-wrap: balance`), focus rings visible, hover states quiet
  (a border or colour change, no jumps), motion ease-out and short (200–700ms), no overshoot.
  Phone at 390px laid out on purpose, not just stacked.
- Keep copy from CONCEPT section 8. Plain words, "you". The made-up caveat at most once per page
  (the footer now says it on every page, so a page only repeats it if the page's numbers need it).

## Rules

- Edit only your route folders. Do not edit `app/globals.css`, `components/`, `lib/`, `design/`, or
  other routes. If the shared base is wrong, say so in your report.
- Dev server: http://127.0.0.1:3100. Do not start or stop it.
- `npx tsc --noEmit` and `npx eslint app/<route>` clean. Run your acceptance through `pad verify`.

## Look (required)

`~/Downloads/Coding/claude-tools/craft/bin/craft look http://127.0.0.1:3100/<route> --out /private/tmp/claude-501/s/268078447786/scratchpad/polish-<route>`
and a `craft drive` script that screenshots the object mid-motion and after an interaction, desktop
and phone. Read every PNG. Compare it side by side with the home page; if yours looks like a
different product, it is not done. `craft words app/<route>`.

## Report

What you changed and why, what you looked at, what you changed after looking, what is not done,
anything wrong in the shared base, final screenshot paths.
