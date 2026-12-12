import type { Metadata, Viewport } from "next";
import "./globals.css";
import { display, mono, text } from "./fonts";
import Link from "next/link";
import { Top } from "@/components/Top";
import { NAV } from "@/components/nav";

export const metadata: Metadata = {
  title: { default: "Eyeball: let AI agents shop your store, and pay their way", template: "%s · Eyeball" },
  description:
    "Agents skip your sponsored listings, so stores shut them out. Eyeball lets them in on fair terms: carry your listings to the person, or pay a toll. Both sides sign the receipt.",
};

export const viewport: Viewport = { themeColor: "#0a0d14" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${text.variable} ${mono.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to the page</a>
        <Top />
        <main id="main">{children}</main>
        <footer className="foot">
          <div className="wrap foot-in">
            <div>
              <p className="foot-brand">Eyeball</p>
              <p>Halden Goods, its agents and its advertisers are made up. The rules and the signatures are real, and so is every robots.txt on Doors.</p>
            </div>
            <nav aria-label="All pages">
              {NAV.map((n) => <Link key={n.href} href={n.href}>{n.label}</Link>)}
            </nav>
          </div>
        </footer>
      </body>
    </html>
  );
}
