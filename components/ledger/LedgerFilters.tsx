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
 * The front panel: four controls, no prose.
 *
 * §14 deleted the four paragraphs that used to sit under these — 62 words explaining that the
 * brand filter shows the tests a brand lost as well as the ones it won. The control says `HOKA`;
 * what it does to the set is stated where it is true, in the table's caption. Every control is a
 * `<Link>`, so this whole panel is still zero client JavaScript, and the twelve situations and six
 * brands hide behind a native `<details>` rather than a popover with a runtime.
 */
export function LedgerFilters({
  query,
  platforms,
  clusters,
  brands,
  className,
}: {
  query: DecisionsQuery;
  platforms: PlatformOption[];
  clusters: ClusterOption[];
  brands: BrandOption[];
  className?: string;
}) {
  const activeCluster = clusters.find((cluster) => cluster.id === query.cluster);
  const activeBrand = brands.find((brand) => brand.id === query.brand);

  return (
    <nav
      aria-label="Filter the decisions"
      className={cn("flex flex-wrap items-center gap-x-2 gap-y-2 py-2.5", className)}
    >
      <div role="group" aria-label="Result" className="flex flex-wrap items-center gap-1.5">
        <Control href={decisionsHref({ ...query, outcome: undefined })} active={!query.outcome}>
          All
        </Control>
        {FILTERABLE.map((outcome) => (
          <Control
            key={outcome}
            href={decisionsHref({
              ...query,
              outcome: query.outcome === outcome ? undefined : outcome,
            })}
            active={query.outcome === outcome}
          >
            {OUTCOME_LABEL[outcome]}
          </Control>
        ))}
      </div>

      <span aria-hidden className="h-5 w-px bg-rule-faint" />

      <div role="group" aria-label="AI assistant" className="flex flex-wrap items-center gap-1.5">
        {platforms.map((platform) => (
          <Control
            key={platform.id}
            href={decisionsHref({
              ...query,
              platform: query.platform === platform.id ? undefined : platform.id,
            })}
            active={query.platform === platform.id}
          >
            <PlatformDot id={platform.id} size={5} />
            {platform.name}
          </Control>
        ))}
      </div>

      <Disclosure label="Situation" value={activeCluster?.name}>
        <Control href={decisionsHref({ ...query, cluster: undefined })} active={!query.cluster}>
          All
        </Control>
        {clusters.map((cluster) => (
          <Control
            key={cluster.id}
            href={decisionsHref({
              ...query,
              cluster: query.cluster === cluster.id ? undefined : cluster.id,
            })}
            active={query.cluster === cluster.id}
          >
            {cluster.name}
          </Control>
        ))}
      </Disclosure>

      <Disclosure label="Brand" value={activeBrand?.name}>
        <Control href={decisionsHref({ ...query, brand: undefined })} active={!query.brand}>
          All
        </Control>
        {brands.map((brand) => (
          <Control
            key={brand.id}
            href={decisionsHref({
              ...query,
              brand: query.brand === brand.id ? undefined : brand.id,
            })}
            active={query.brand === brand.id}
          >
            {brand.name}
          </Control>
        ))}
      </Disclosure>
    </nav>
  );
}

/**
 * A long option set behind one control, with no runtime.
 *
 * The links are in the markup either way, so they stay crawlable and work with scripting off, and
 * the browser does the disclosure. The `<summary>` names the option in force so the state is never
 * hidden behind a closed control.
 */
function Disclosure({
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
        <span>{label}</span>
        <span className={value ? "text-accent" : "text-fg"}>{value ?? "All"}</span>
        <ChevronDown aria-hidden className="size-3 shrink-0" />
      </summary>
      <div className="absolute top-[calc(100%+0.375rem)] left-0 z-20 w-max max-w-[min(90vw,34rem)] rounded-md border border-rule bg-panel p-2 shadow-[var(--shadow-pop)]">
        <div className="flex flex-wrap gap-1.5">{children}</div>
      </div>
    </details>
  );
}

/** `ToggleGroupItem`'s resting contract, minus the Radix runtime: 28px, which clears the tap floor. */
const CONTROL =
  "readout interactive inline-flex h-7 items-center gap-1.5 rounded-md border border-edge bg-card px-2.5 text-rd whitespace-nowrap no-underline hover:border-edge-strong hover:bg-hover";

/** Selected is a surface and a rule, never an inversion (§8.3) — a resting border carries no hue. */
const ACTIVE = "bg-hover text-fg shadow-[inset_0_-1px_0_0_var(--accent)]";

function Control({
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
