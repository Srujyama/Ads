import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard — CHOSEN Intelligence",
  description:
    "A demo of the private CHOSEN Intelligence workspace: why a brand loses, in which shopping scenarios, on which AI assistants, and what to test next. Example data.",
  robots: { index: false, follow: false },
};

/**
 * The dashboard inverts the ground for everything beneath it. No component underneath knows which
 * surface it is on — `[data-surface="terminal"]` (a token hook, not a route name) re-points the
 * semantic colour tokens and the whole
 * design system follows.
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-surface="terminal" style={{ background: "var(--bg)", minHeight: "100vh" }}>
      {children}
    </div>
  );
}
