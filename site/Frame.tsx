"use client";
// The frame every page sits in, as isokra.ai draws it (src/site/Site.tsx at 08ac86b): the skip
// link, the header with the current page marked, the page, and the footer. Next renders it on the
// server and hydrates it, as the old prerender did.
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { Footer, Header } from "./Shell";

/** The pages this site has. Anything else is drawn as the missing page. */
const PAGES = new Set([
  "/",
  "/lab",
  "/brands",
  "/retailers",
  "/publishers",
  "/agents",
  "/how-it-works",
  "/developers",
  "/security",
  "/faq",
  "/company",
  "/privacy",
  "/sources",
  "/pricing",
  "/changelog",
  "/audit",
  "/doors",
  "/pilot",
]);

export default function Frame({ children }: { children: ReactNode }) {
  const path = (usePathname() || "/").replace(/\/$/, "") || "/";
  const page = PAGES.has(path) ? path.slice(1) || "home" : "missing";
  return (
    <div className="site" data-page={page}>
      <a className="site-skip" href="#site-main">
        Skip to the page
      </a>
      <Header path={path} />
      <main id="site-main">{children}</main>
      <Footer />
    </div>
  );
}
