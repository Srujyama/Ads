import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Dashboard — CHOSEN Intelligence",
  description:
    "A demo of the private CHOSEN Intelligence workspace: why a brand loses, in which shopping scenarios, on which AI assistants, and what to test next. Example data.",
  robots: { index: false, follow: false },
};

/**
 * The dashboard layout carries METADATA AND NOTHING ELSE.
 *
 * It used to wrap all nine routes in `data-surface="terminal"` with a hand-set background and a
 * `100vh` minimum — a second theme, re-pointing the semantic colour tokens under every component
 * beneath it, plus a `vh` unit the system forbids outright (§2.5: every viewport unit is `svh`).
 *
 * There is no second theme. `DashboardShell` sets `data-density="compact"` and that is the entire
 * difference between this surface and the public one (§8.5). The frame lives in the shell rather
 * than here because the shell is what knows which rail item is current, and a layout does not.
 */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return children;
}
