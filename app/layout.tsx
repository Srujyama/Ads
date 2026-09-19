import type { Metadata, Viewport } from "next";
import { fontVariables } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://chosen.ai"),
  title: {
    default: "CHOSEN—the benchmark for AI purchase decisions",
    template: "%s · CHOSEN",
  },
  description:
    "CHOSEN independently measures which products AI systems select in realistic buying decisions, why the decision changes, and how reliably it repeats.",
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
 * The root layout ships no client component.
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
 * instead of the magic 80px the interceptor used, and `html { scroll-behavior: smooth }` in
 * `base.css` already gives the anchor its easing natively.
 *
 * The `<noscript>` block went with it. It force-showed `.m-anim` and the funnel bars because
 * entrance animations started from hidden, so without JavaScript the page rendered blank. Nothing
 * starts from hidden any more — docs/18-anti-slop.md made that a rule after it shipped broken
 * twice — and neither selector matches anything the site still renders.
 */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    /* `data-scroll-behavior="smooth"` is not decoration: base.css sets `scroll-behavior: smooth`
       on <html>, and without this attribute Next's router cannot tell an intentional smooth scroll
       from the scroll-to-top it performs on navigation. It animates instead of jumping, the router
       measures mid-animation, and you land at an arbitrary offset on the new page. Clicking a brand
       in the index landed somewhere in the middle of the brand page because of this. */
    <html lang="en" className={fontVariables} data-scroll-behavior="smooth">
      <body>{children}</body>
    </html>
  );
}
