import type { Crumb } from "@/components/chrome/Breadcrumb";
import { getBenchmark } from "@/lib/metrics";

/**
 * The crumb that every index-scoped page roots at.
 *
 * It names the category, because the site's claim is that it measures one at a time and a reader
 * who arrives on a brand page from a search result has no other way to learn which one they are
 * looking at.
 *
 * It is a single crumb for a reason. This started as two — "Index" and "Running shoes" — sitting
 * side by side and both pointing at `/index`: two links to one destination under two names, which
 * a screen reader reads out as two places and a reader cannot tell apart. A breadcrumb is a path
 * through distinct pages, and the running shoes index and the index are not distinct pages. They
 * are one page, so they get one crumb that says what it is.
 *
 * Defined once rather than written out at each of the nine call sites, so that the day a second
 * category opens, the trail changes in one place instead of nine.
 */
export function indexCrumb(): Crumb {
  return { label: `${getBenchmark().meta.category} index`, href: "/index" };
}
