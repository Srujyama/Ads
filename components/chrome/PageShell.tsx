import type { ReactNode } from "react";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/**
 * Standard public page frame: masthead, content, footer.
 * Every public route uses this so the chrome can never drift between pages.
 *
 * It used to open with a provenance ticker — ten mono readings strung across the full width,
 * above the masthead, before the headline. It was the loudest thing on the site and it was
 * arguing with the h1 for the first thing a reader sees. Every reading it carried already has a
 * home next to the figure it qualifies: a `ChartFrame` caption states n, the interval and the
 * method version under each chart, `ProvenanceStamp` carries the example-data mark on every page,
 * and the footer colophon names the version, the run and the date.
 */
export function PageShell({
  children,
  current,
  inSection,
}: {
  children: ReactNode;
  current?: string;
  inSection?: string;
}) {
  return (
    <>
      {/* A wordmark, a five-item nav with two mega-menus and two masthead actions still sit ahead
          of the h1. The target already existed and was named. */}
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SiteHeader current={current} inSection={inSection} />
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}
