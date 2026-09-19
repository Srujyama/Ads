import type { ReactNode } from "react";
import { SignalBar } from "./SignalBar";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

/**
 * Standard public page frame: provenance strip, masthead, content, footer.
 * Every public route uses this so the chrome can never drift between pages.
 */
export function PageShell({
  children,
  current,
  inSection,
  context,
}: {
  children: ReactNode;
  current?: string;
  inSection?: string;
  context?: string;
}) {
  return (
    <>
      {/* Every public page puts a provenance bar, a wordmark, a five-item nav with two mega-menus
          and two masthead actions ahead of the h1. The target already existed and was named. */}
      <a className="skip" href="#main">
        Skip to content
      </a>
      <SignalBar context={context} />
      <SiteHeader current={current} inSection={inSection} />
      <main id="main">{children}</main>
      <SiteFooter />
    </>
  );
}
