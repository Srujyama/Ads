import localFont from "next/font/local";

/**
 * Three families, three jobs (docs/DESIGN-SYSTEM.md §3.1).
 *
 * Self-hosted latin subsets through `next/font/local`, which inlines the `@font-face` rules into
 * the critical CSS and emits a preload for each file. The `@fontsource-variable/*` packages this
 * repo used to read from are gone: they declared their faces inside a stylesheet, so no font could
 * be discovered until that CSS had downloaded and parsed, and they shipped every subset — cyrillic,
 * greek, vietnamese, latin-ext — where a latin reader only ever fetches the latin one.
 *
 * Weight ranges are the ranges the files actually declare. `font-synthesis-weight: none` in the
 * base layer means a weight outside a face's range clamps rather than being faked.
 *
 * Read out of the shipped files with fontTools, so this is what is really on the wire:
 *
 *   inter                 wght 100–900   calt ccmp dnom frac kern locl mark mkmk numr pnum tnum
 *   jetbrains-mono        wght 100–800   calt ccmp frac locl mark
 *   newsreader-figures    wght 200–400, opsz 6–72   tnum   (21 codepoints, no letters)
 *
 * Two things worth writing down:
 *
 *   - **JetBrains Mono's coding ligatures live in `calt`, not `liga`.** `font-variant-ligatures:
 *     none` is what disables them, because the `none` keyword implies `no-contextual` as well.
 *     Anything narrower leaves `->` and `=>` turning into arrows inside a run id.
 *   - **The figure subset carries a real `opsz` axis**, unlike the weight-only Newsreader cut this
 *     repo shipped before, against which `font-optical-sizing: auto` resolved to nothing.
 */

/**
 * Inter: every heading (weight 510), every body run, every table cell, every button, and every
 * measured numeral below 40px. Weights 600 and 700 do not exist in this system.
 *
 * Read off the running pages this one is measured against: Linear sets body at Inter 16px/24px and
 * its h1 at 64px weight 510; Mercor sets Inter 16px/24px and its h1 at 64px weight 300. The subset
 * runs 100–900, so those light display weights are real instances rather than the nearest one.
 */
export const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  variable: "--font-inter",
  fallback: ["ui-sans-serif", "system-ui", "sans-serif"],
});

/**
 * JetBrains Mono: the machine's voice. Every identifier, eyebrow, column head, axis label, unit,
 * run id, prompt hash, timestamp, latency, reason code, constraint code, method version and status
 * rail. Never body copy, never a heading.
 */
export const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin-wght-normal.woff2",
  weight: "100 800",
  style: "normal",
  display: "swap",
  variable: "--font-jetbrains-mono",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

/**
 * Digits, sign glyphs and the interval punctuation. Nothing else is in the file,
 * which is how "the serif has exactly one job" is enforced.
 *
 * The one job is the display numeral at ≥40px, weight 300, tabular: the hero readings, the rank
 * numeral on a brand page, the edition figure. A lint rule saying "no serif italic in a headline"
 * can be violated; a font containing no letters cannot. Built by
 * `scripts/build-figure-font.sh`, which is also the file's only documentation of provenance —
 * run it with `--check` to re-assert that no letter has crept back in.
 *
 * `adjustFontFallback: false` because there is no sensible metric override to compute from a face
 * that has no x-height and no lowercase; the declared fallback only ever sets a digit anyway.
 */
export const newsreaderFigures = localFont({
  src: "./fonts/newsreader-figures.woff2",
  weight: "200 400",
  style: "normal",
  display: "swap",
  variable: "--font-newsreader-figures",
  adjustFontFallback: false,
  fallback: ["ui-serif", "Georgia", "serif"],
});

/** Applied to `<html>` so the custom properties are in scope for the whole token system. */
export const fontVariables = [
  inter.variable,
  jetbrainsMono.variable,
  newsreaderFigures.variable,
].join(" ");
