import NextLink from "next/link";
import { ChevronDown } from "lucide-react";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { cn } from "@/lib/cn";
import type { BrandId, IntentClusterId, PlatformId } from "@/lib/corpus/types";
import { OUTCOME_LABEL, type LedgerOutcome, type LedgerSort } from "./record";

/** The three outcomes the ledger can be filtered to. A failed run is never in the stream at all. */
export const FILTERABLE: ReadonlyArray<Exclude<LedgerOutcome, "provider-failure">> = [
  "decision",
  "no-decision",
  "invalid",
];

export type DecisionsQuery = {
  outcome?: Exclude<LedgerOutcome, "provider-failure">;
  platform?: PlatformId;
  cluster?: IntentClusterId;
  brand?: BrandId;
  sort: LedgerSort;
};

/**
 * The canonical URL for one view.
 *
 * Params are written in a fixed order and the default sort is omitted, so one view is one URL —
 * which is the whole reason the filter state lives in the URL instead of in component state: a
 * link in a footnote, a crawled link and a bookmark all resolve to the identical table a year
 * later. The four filter keys are UNCHANGED by this rebuild; `/decisions?brand=hoka`,
 * `?platform=chatgpt&outcome=invalid` and `?cluster=daily-trainer` all still resolve.
 */
export function decisionsHref(query: DecisionsQuery): string {
  const params = new URLSearchParams();
  if (query.outcome) params.set("outcome", query.outcome);
  if (query.platform) params.set("platform", query.platform);
  if (query.cluster) params.set("cluster", query.cluster);
  if (query.brand) params.set("brand", query.brand);
  if (query.sort !== "when") params.set("sort", query.sort);
  const search = params.toString();
  return search ? `/decisions?${search}` : "/decisions";
}

export type PlatformOption = { id: PlatformId; name: string };
export type ClusterOption = { id: IntentClusterId; name: string };
export type BrandOption = { id: BrandId; name: string };

/**
 * The four facet controls of the ONE filter region (POLISH, filter-regions).
 *
 * ## What this was, measured
 *
 * `/decisions` shipped TWO filter mechanisms about 150px apart. This component was the first: an
 * eleven-chip row in **three different chip shapes** — four outlined text chips for the result,
 * five dot-and-text chips for the assistant, two label/value/caret disclosures for the long lists
 * — separated by a vertical hairline and wrapped in `border-y`. Under it came a specimen quote
 * behind another hairline, and under that a SECOND, free-text filter box behind two more. Five
 * horizontal hairlines in 209px (381, 431, 455, 536, 590 on the running page at 1440) and two
 * competing mental models for one job.
 *
 * ## What it is now
 *
 * **Two shapes, and they are allowed to differ because they do different things**: a toggle chip
 * commits a filter in one click, a `<Select>` opens a list too long to spell out. Everything that
 * was a toggle chip is a toggle chip of the SAME anatomy (dot, then name), and everything that is
 * a list — result, situation, brand — is the same disclosure. The result row lost its four chips
 * to the `Result` select: the four counts directly above it already name those outcomes, so the
 * chips were a second statement of the tally, and folding them in is what buys the width for the
 * free-text box to move onto the same line.
 *
 * This renders a FRAGMENT, not a landmark. `LedgerBoard` owns the region's single `<nav>`, its one
 * hairline and its layout, because the free-text control has to live in the same row and that one
 * needs state. Every control here is still a `<Link>`, so the panel is zero client JavaScript and
 * the twelve situations and six brands are in the markup whether or not the disclosure is open.
 */
export function LedgerFilters({
  query,
  platforms,
  clusters,
  brands,
}: {
  query: DecisionsQuery;
  platforms: PlatformOption[];
  clusters: ClusterOption[];
  brands: BrandOption[];
}) {
  const activeCluster = clusters.find((cluster) => cluster.id === query.cluster);
  const activeBrand = brands.find((brand) => brand.id === query.brand);

  return (
    <>
      {/* The one toggle group. Five chips, one anatomy, no `All`: pressing the pressed chip
          clears it, which is what `aria-current` announces and what the Clear link restates. */}
      <div role="group" aria-label="AI assistant" className="flex flex-wrap items-center gap-1.5">
        {platforms.map((platform) => (
          <Chip
            key={platform.id}
            href={decisionsHref({
              ...query,
              platform: query.platform === platform.id ? undefined : platform.id,
            })}
            active={query.platform === platform.id}
          >
            <PlatformDot id={platform.id} size={5} />
            {platform.name}
          </Chip>
        ))}
      </div>

      <Select label="Result" value={query.outcome ? OUTCOME_LABEL[query.outcome] : undefined}>
        <Option href={decisionsHref({ ...query, outcome: undefined })} active={!query.outcome}>
          All
        </Option>
        {FILTERABLE.map((outcome) => (
          <Option
            key={outcome}
            href={decisionsHref({ ...query, outcome })}
            active={query.outcome === outcome}
          >
            {OUTCOME_LABEL[outcome]}
          </Option>
        ))}
      </Select>

      <Select label="Situation" value={activeCluster?.name}>
        <Option href={decisionsHref({ ...query, cluster: undefined })} active={!query.cluster}>
          All
        </Option>
        {clusters.map((cluster) => (
          <Option
            key={cluster.id}
            href={decisionsHref({ ...query, cluster: cluster.id })}
            active={query.cluster === cluster.id}
          >
            {cluster.name}
          </Option>
        ))}
      </Select>

      <Select label="Brand" value={activeBrand?.name}>
        <Option href={decisionsHref({ ...query, brand: undefined })} active={!query.brand}>
          All
        </Option>
        {brands.map((brand) => (
          <Option
            key={brand.id}
            href={decisionsHref({ ...query, brand: brand.id })}
            active={query.brand === brand.id}
          >
            {brand.name}
          </Option>
        ))}
      </Select>
    </>
  );
}

/**
 * `ToggleGroupItem`'s resting contract, minus the Radix runtime: 28px, which clears the tap floor.
 * One string, worn by both shapes, so a chip and a closed select are the same object at rest.
 */
const CONTROL =
  "readout interactive inline-flex h-7 items-center gap-1.5 rounded-md border border-edge bg-card px-2.5 text-rd whitespace-nowrap no-underline hover:border-edge-strong hover:bg-hover";

/** Selected is a surface and a rule, never an inversion (§8.3) — a resting border carries no hue. */
const ACTIVE = "bg-hover text-fg border-edge-strong shadow-[inset_0_-1px_0_0_var(--accent)]";

function Chip({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <NextLink
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(CONTROL, active && ACTIVE)}
    >
      {children}
    </NextLink>
  );
}

/**
 * A list of options behind one control, with no runtime — and the overlay recipe of POLISH §P3.
 *
 * Radius **8px** (it was 6), a 1px `--rule` border over `--surface-panel` plus `--shadow-pop`
 * rather than a flat fill, items at **32px** with **10px** of inline padding and a **4px** hover
 * tint, and a 120ms opacity-and-4px-rise entrance on `--ease-out`. What it used to be was the
 * chip row again, wrapped inside a popover — the third shape, drawn twice.
 *
 * Still a native `<details>`: the links are in the markup either way, so they stay crawlable and
 * work with scripting off, and the browser does the disclosure. The `<summary>` names the option
 * in force, so the state is never hidden behind a closed control.
 */
function Select({
  label,
  value,
  children,
}: {
  label: string;
  value?: string;
  children: React.ReactNode;
}) {
  return (
    <details className="relative">
      <summary
        className={cn(
          CONTROL,
          "cursor-pointer list-none [&::-webkit-details-marker]:hidden",
          value && ACTIVE,
        )}
      >
        <span className="text-fg-caption">{label}</span>
        <span className={value ? "text-accent" : "text-fg"}>{value ?? "All"}</span>
        <ChevronDown aria-hidden className="size-3 shrink-0 text-fg-faint" />
      </summary>
      <div
        className={cn(
          "absolute top-[calc(100%+0.375rem)] left-0 z-20 max-h-[60vh] min-w-44 overflow-y-auto",
          "rounded-lg border border-rule bg-panel p-1 shadow-[var(--shadow-pop)]",
          /* The entrance is scoped to `[open]`, and that is not a tidy-up: `animate-in` sets
             `animation-fill-mode: both`, so an unscoped `fade-in-0` holds the 0% keyframe —
             `opacity: 0` — for as long as the animation has not run. A closed `<details>` is
             `content-visibility: hidden`, where it never runs, so `tools/audit.mjs` read the
             panel as "still invisible after scrolling the whole page" on every route carrying
             one. Measured, not inferred: 28/30 with the class unscoped, 30/30 with it here. */
          "[[open]>&]:animate-in [[open]>&]:fade-in-0 [[open]>&]:slide-in-from-top-1",
          "[[open]>&]:duration-[120ms] [[open]>&]:ease-out",
        )}
      >
        <ul className="flex flex-col">{children}</ul>
      </div>
    </details>
  );
}

/** One row of a `<Select>`: 32px tall, 10px of inline padding, a 4px hover tint (POLISH §P3). */
function Option({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <li>
      <NextLink
        href={href}
        aria-current={active ? "true" : undefined}
        className={cn(
          "readout interactive flex h-8 items-center rounded-[4px] px-2.5 text-rd whitespace-nowrap no-underline hover:bg-hover",
          active ? "text-accent" : "text-fg",
        )}
      >
        {children}
      </NextLink>
    </li>
  );
}
