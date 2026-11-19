import type { Metadata, Viewport } from "next";
import { ThemeProvider } from "next-themes";
import { fontVariables } from "./fonts";
import "./globals.css";
import { HatchDefs } from "@/components/charts/HatchDefs";
import { DemoBanner } from "@/components/chrome/DemoBanner";

export const metadata: Metadata = {
  metadataBase: new URL("https://chosen.ai"),
  title: {
    default: "CHOSEN—the benchmark for AI purchase decisions",
    template: "%s · CHOSEN",
  },
  /* Plain language, and the scope stated: one category at a time is the rule the whole site runs
     on, and a description that leaves it out promises more breadth than we measure. It names no
     category, because the category is data on the corpus and this file is not. */
  description:
    "CHOSEN counts which products AI assistants pick when someone asks what to buy. One category at a time, with the sample size, the margin of error and the decisions behind every number.",
  applicationName: "CHOSEN",
  openGraph: {
    type: "website",
    siteName: "CHOSEN",
    title: "CHOSEN—the benchmark for AI purchase decisions",
    description:
      "Visibility tells you who appeared. Choice tells you who won. An independent benchmark of explicit AI purchase decisions.",
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#000000",
  /*
   * Dark, which is what `tokens.css` has always declared on `:root`. This said `light`, and the
   * disagreement is paid before any stylesheet arrives: the user agent paints its own white page
   * under a site whose theme colour on the line above is #000.
   */
  colorScheme: "dark",
};

/*
 * The root layout ships exactly one client component, and it is `ThemeProvider`.
 *
 * docs/DESIGN-SYSTEM.md §1.5. It writes `data-theme` on `<html>` — not a class — because the whole
 * token system re-points off that one attribute (`[data-theme="light"]` in globals.css), which is
 * how a component can write `bg-panel text-fg` and never write a `dark:` variant.
 *
 * `enableSystem={false}` is deliberate and is not an oversight: dark is the instrument's resting
 * state and light is an *edition*, not a preference echo. The toggle is explicit. That also means
 * this file's `viewport.colorScheme = "dark"` below stays correct — there is no system-following
 * state for it to disagree with.
 *
 * `suppressHydrationWarning` on `<html>` is required by `next-themes` and by nothing else: the
 * provider's inline script sets the attribute before first paint, so the server's `<html>` and the
 * client's differ by design. That pre-paint script is the entire reason the light edition does not
 * flash. `disableTransitionOnChange` pins every transition to none for one frame while the
 * attribute flips, so switching editions does not animate 40 colours at once.
 *
 * Everything below is still true of the rest of the layout:
 *
 * It used to mount `MotionProvider`, which ran Lenis — an interpolation layer over native scroll,
 * plus a `requestAnimationFrame` loop, on every route including the dashboard. It was justified by
 * scroll being "a material on this site", and that justification has expired: `ScrollProgress` is
 * gone, every `Reveal` is gone, `TextReveal` is static, `FunnelScene` is a plain server-rendered
 * figure, and `DecisionField` now settles on arrival under an IntersectionObserver rather than
 * under `scrollYProgress`. Nothing on any route is driven by scroll position, so nothing was left
 * for the smoothing to drive — it was only making the page slower to read, which is the same
 * objection that removed the reveals. It is worst on `/dashboard/*`, which is a tool someone uses
 * to do a job and where taking the scroll wheel away is simply wrong.
 *
 * What Lenis also did was intercept in-page anchors to offset them past the sticky masthead. That
 * is now `scroll-padding-block-start` in `chrome.css`, declared against the masthead's own token
 * instead of the magic 80px the interceptor used. The easing went with it: the only in-page
 * anchors left are the two skip links, which have to land instantly.
 *
 * The `<noscript>` block went with it. It force-showed `.m-anim` and the funnel bars because
 * entrance animations started from hidden, so without JavaScript the page rendered blank. Nothing
 * starts from hidden any more — docs/18-anti-slop.md made that a rule after it shipped broken
 * twice — and neither selector matches anything the site still renders.
 */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    /* No `data-scroll-behavior` in the server HTML, and that is deliberate rather than an
       oversight: whether this document scrolls smoothly is a post-hydration decision
       (`prefers-reduced-motion`, and `/dashboard/*` opting out), so `SmoothScrollAfterLoad` owns
       the attribute and the matching inline style together — and pins that style back to `auto`
       for the two frames in which the browser restores a history scroll offset, which is the
       whole reason Back no longer animates you in from the top of the page. Declaring `smooth`
       statically here would put that bug back on every route before a line of JS ran. The
       attribute still has to exist once JS is up: it is how Next's router tells our animation
       from its own scroll-to-top, and without it the router measured mid-animation and left you
       halfway down a brand page. Measurements are in that component. */
    <html lang="en" className={fontVariables} suppressHydrationWarning>
      <body>
        <DemoBanner />
        {/* One paint server for the whole document: a chart that draws a null value
            needs url(#hatch-*) to resolve on EVERY route, not only the six that mounted
            their own copy. §4.7. */}
        <HatchDefs />
        <ThemeProvider
          attribute="data-theme"
          defaultTheme="dark"
          enableSystem={false}
          disableTransitionOnChange
        >
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
