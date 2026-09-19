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
 * Weight ranges are the ranges the variable fonts actually declare. Note that Instrument Sans tops
 * out at 700: `base.css` sets `font-synthesis-weight: none`, so a heavier declared weight clamps
 * rather than being faked, which is the intended behaviour.
 */

export const instrumentSans = localFont({
  src: "./fonts/instrument-sans-latin-wght-normal.woff2",
  weight: "400 700",
  style: "normal",
  display: "swap",
  variable: "--font-instrument-sans",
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
  instrumentSans.variable,
  newsreader.variable,
  jetbrainsMono.variable,
].join(" ");
