import localFont from "next/font/local";

/**
 * Self-hosted latin subsets, loaded through `next/font/local`.
 *
 * The site previously imported the `@fontsource-variable` stylesheets, which works but has two
 * costs that matter for first paint:
 *
 *   1. Those packages declare `@font-face` inside a stylesheet, so no font can be discovered until
 *      the CSS has downloaded and parsed. Nothing preloaded them, which puts the font fetch a full
 *      round trip behind where it needs to be for a text-heavy page.
 *   2. They ship every subset — cyrillic, greek, vietnamese, latin-ext — 14 files and ~360 KB
 *      emitted, where a latin reader only ever fetches four of them.
 *
 * `next/font/local` inlines the `@font-face` rules into the critical CSS and emits a preload link
 * for each file, and naming the four files explicitly means only those four are emitted at all.
 *
 * This does not meaningfully reduce what a latin visitor downloads — they were already fetching
 * these four subsets via `unicode-range`. The win is discovery time and deploy weight, not bytes on
 * the wire, and it is worth stating plainly rather than claiming a saving that is not there.
 *
 * Weight ranges are the ranges the variable fonts actually declare. `base.css` sets
 * `font-synthesis-weight: none`, so a weight outside a face's range clamps rather than being faked.
 *
 * Read out of the subsetted files with fontTools, so this is what actually ships rather than what
 * the upstream families offer:
 *
 *   inter             wght 100–900    calt ccmp dnom frac kern locl mark mkmk numr pnum tnum
 *   newsreader        wght 200–800    kern liga mark mkmk pnum rvrn tnum   (normal and italic)
 *   jetbrains-mono    wght 100–800    calt ccmp frac locl mark
 *
 * Two consequences worth writing down:
 *
 *   - **There is no `opsz` axis in any of them.** Newsreader ships one upstream, but the subset
 *     here is weight-only, so `font-optical-sizing: auto` in `base.css` resolves to nothing. It is
 *     harmless and it is not buying anything; do not cite it as a reason the display type is
 *     drawn differently from the body.
 *   - **JetBrains Mono's coding ligatures live in `calt`, not `liga`.** `font-variant-ligatures:
 *     none` on `.mono` is what disables them, because the `none` keyword implies `no-contextual`
 *     as well. Anything narrower would leave `->` and `=>` turning into arrows inside a run id.
 */

/**
 * Inter, which is what the interfaces this site is measured against actually use.
 *
 * Read off the running pages: Linear sets body at Inter 16px/24px and its h1 at 64px weight 510;
 * Mercor sets Inter 16px/24px and its h1 at 64px weight 300. It replaced Instrument Sans, whose
 * subset topped out at 700 — Inter's runs 100–900, so the light display weights those two rely on
 * are real instances here rather than the nearest available one.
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
 * Newsreader carries every numeral on the site and the italic clause in every display line, so both
 * styles are genuinely load-bearing and both are preloaded.
 */
export const newsreader = localFont({
  src: [
    {
      path: "./fonts/newsreader-latin-wght-normal.woff2",
      weight: "200 800",
      style: "normal",
    },
    {
      path: "./fonts/newsreader-latin-wght-italic.woff2",
      weight: "200 800",
      style: "italic",
    },
  ],
  display: "swap",
  variable: "--font-newsreader",
  fallback: ["ui-serif", "Georgia", "Times New Roman", "serif"],
});

export const jetbrainsMono = localFont({
  src: "./fonts/jetbrains-mono-latin-wght-normal.woff2",
  weight: "100 800",
  style: "normal",
  display: "swap",
  variable: "--font-jetbrains-mono",
  fallback: ["ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
});

/** Applied to `<html>` so the custom properties are in scope for the whole token system. */
export const fontVariables = [
  inter.variable,
  newsreader.variable,
  jetbrainsMono.variable,
].join(" ");
