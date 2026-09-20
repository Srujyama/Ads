export { PageShell } from "./chrome/PageShell";
export { SiteHeader, Wordmark } from "./chrome/SiteHeader";
export { SiteFooter } from "./chrome/SiteFooter";
export { Breadcrumb, type Crumb } from "./chrome/Breadcrumb";
export { CommandPalette, openCommandPalette, type PaletteItem } from "./chrome/CommandPalette";
export { MobileNav, type NavGroup } from "./chrome/MobileNav";
export { ThemeToggle } from "./chrome/ThemeToggle";
export { SmoothScrollAfterLoad } from "./chrome/SmoothScrollAfterLoad";
export { NAV, NAV_LINK, navState, type NavEntry, type NavState } from "./chrome/NavLinks";

export { DeltaFlag } from "./data/DeltaFlag";
export { MetricCell } from "./data/MetricCell";
export { PlatformChip } from "./data/PlatformChip";
export { ReasonCodeTag } from "./data/ReasonCodeTag";

export { SectionHead } from "./editorial/SectionHead";
export { Callout } from "./editorial/Callout";
/**
 * The two ways to offer a set of things, and the choice between them is the point.
 *
 * `Card` is the filled panel the site already draws, given one definition instead of eleven
 * hand-rolled copies. `RowList` is the hairline-separated row Mercor uses for the same job —
 * a title, a chevron and one line — and is the right answer whenever the reader is choosing
 * where to go next rather than reading a set of objects. Each component's own doc comment
 * carries the measurements the choice is made from.
 */
export { Card } from "./editorial/Card";
export { RowList, type Row } from "./editorial/RowList";
export { Disclosure } from "./editorial/Disclosure";

export * from "./charts";
