import NextLink from "next/link";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import type { PlatformId } from "@/lib/corpus/types";

export type SortKey =
  | "rank"
  | "movement"
  | "consideration"
  | "conversion"
  | "stability"
  | "constraint";

/**
 * The sort vocabulary. **These six keys are the public URL grammar** — `?sort=movement` is a
 * shareable, crawlable view and `generateMetadata` canonicalises against it — so the keys, the
 * labels and `indexHref`'s parameter order are unchanged by the §14 copy cut. What changed is
 * where the control lives: the six sort links are now the table's own `<thead>` (§8.3), not a
 * chip row under a paragraph explaining them.
 */
export const SORT_LABEL: Record<SortKey, string> = {
  rank: "Pick rate",
  movement: "30-day change",
  consideration: "Shortlisted",
  conversion: "Wins when shortlisted",
  stability: "Consistency",
  constraint: "Valid picks",
};

export const SORT_KEYS = Object.keys(SORT_LABEL) as SortKey[];

export function isSortKey(value: string | undefined): value is SortKey {
  return value !== undefined && Object.hasOwn(SORT_LABEL, value);
}

export type IndexQuery = {
  /** Platform slug. Mutually exclusive with `cluster` — the cell is too thin for an interval. */
  platform?: string;
  /** Intent-cluster slug. */
  cluster?: string;
  sort: SortKey;
};

/**
 * The canonical URL for a view.
 *
 * Params are written in a fixed order and defaults are omitted, so one view always produces one
 * URL. That is the whole reason the filters live in the URL rather than in component state: a
 * shared link, a crawled link and a bookmarked link all resolve to the identical table.
 *
 * UNCHANGED, DELIBERATELY. Every existing `/index?platform=…&cluster=…&sort=…` still resolves to
 * the same table it did before the rebuild.
 */
export function indexHref(query: IndexQuery): string {
  const params = new URLSearchParams();
  if (query.platform) params.set("platform", query.platform);
  if (query.cluster) params.set("cluster", query.cluster);
  if (query.sort !== "rank") params.set("sort", query.sort);
  const search = params.toString();
  return search ? `/index?${search}` : "/index";
}

export type PlatformOption = { id: PlatformId; slug: string; name: string };
export type ClusterOption = { slug: string; name: string };

/**
 * The instrument's front panel — two controls, no prose.
 *
 * ## What §14 deleted here, and why nothing was lost
 *
 * This component was 315 lines and carried **four paragraphs of guidance, 137 words**, one under
 * each control: what the category row means, what filtering by assistant does to the estimate, why
 * assistant and scenario are mutually exclusive, why ties are only flagged in rank order. The
 * §14 amendment (binding, overrides §8) cuts the route to 70 words, and its first named example is
 * this file — *"the current `/index` spends 62 words explaining what the category filter does. The
 * filter explains itself."*
 *
 * So each sentence was tested against what the control already shows:
 *
 *  - **The category row is gone.** Five badges saying `NOT YET MEASURED` were the loudest thing on
 *    the page and none of them was a control. `<Dateline>` carries the live field on every route,
 *    and the roster still lives in `categories.tsx` for `/` and `/about`, which are the two pages
 *    whose question it answers.
 *  - **The assistant hints are gone.** The chips are named `CHATGPT`, `GEMINI`, `CLAUDE` — pressing
 *    one is self-evident, and what it does to the numbers is stated where it is true: the caption
 *    under the table names the scope and the sample size for whatever view is on screen.
 *  - **The mutual exclusion is now mechanical rather than explained.** Choosing an assistant clears
 *    the scenario and vice versa, in `indexHref`, which is what the sentence was describing.
 *  - **The sort hints are gone with the sort row**, into the `<thead>`.
 *
 * Still zero client JavaScript: every control is a `<Link>`, every combination is a real URL, and
 * the scenario list is a native `<details>` so the long tail of twelve scenarios costs one tap and
 * no script. The `<summary>` names the scenario in force, so the state is never hidden.
 */
export function IndexFilters({
  query,
  platforms,
  clusters,
  className,
}: {
  query: IndexQuery;
  platforms: PlatformOption[];
  clusters: ClusterOption[];
  className?: string;
}) {
  const activeCluster = clusters.find((cluster) => cluster.slug === query.cluster);

  return (
    <nav
      aria-label="Filter the index"
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-2 border-y border-rule-faint py-2.5",
        className,
      )}
    >
      <div role="group" aria-label="AI assistant" className="flex flex-wrap items-center gap-1.5">
        <Control
          href={indexHref({ cluster: query.cluster, sort: query.sort })}
          active={!query.platform}
        >
          All
        </Control>
        {platforms.map((platform) => (
          <Control
            key={platform.slug}
            href={
              query.platform === platform.slug
                ? indexHref({ sort: query.sort })
                : indexHref({ platform: platform.slug, sort: query.sort })
            }
            active={query.platform === platform.slug}
          >
            {platform.name}
          </Control>
        ))}
      </div>

      {/*
        Twelve scenarios behind one control.

        A `<details>` and not a `Drawer`/`Select`: the twelve links are in the markup either way, so
        they stay crawlable and work with JavaScript off, and the browser does the disclosure. §8.3
        asks for a Radix `ToggleGroup` here; that would make this whole panel a client component for
        roving focus alone, and it takes Tab reachability away from twelve links to do it. The
        visual contract — `h-7 rounded-md text-rd`, selected as `bg-hover text-fg` over a 1px accent
        rule — is `ToggleGroupItem`'s, held here without the runtime.
      */}
      <details className="relative">
        <summary
          className={cn(
            CONTROL,
            "cursor-pointer list-none [&::-webkit-details-marker]:hidden",
            activeCluster && ACTIVE,
          )}
        >
          <span>Scenario</span>
          <span className={activeCluster ? "text-accent" : "text-fg"}>
            {activeCluster ? activeCluster.name : "All"}
          </span>
          <ChevronDown aria-hidden className="size-3 shrink-0" />
        </summary>
        <div className="absolute top-[calc(100%+0.375rem)] left-0 z-20 w-max max-w-[min(90vw,34rem)] rounded-md border border-rule bg-panel p-2 shadow-[var(--shadow-pop)]">
          <div role="group" aria-label="Shopping scenario" className="flex flex-wrap gap-1.5">
            <Control href={indexHref({ platform: query.platform, sort: query.sort })} active={!query.cluster}>
              All
            </Control>
            {clusters.map((cluster) => (
              <Control
                key={cluster.slug}
                href={
                  query.cluster === cluster.slug
                    ? indexHref({ sort: query.sort })
                    : indexHref({ cluster: cluster.slug, sort: query.sort })
                }
                active={query.cluster === cluster.slug}
              >
                {cluster.name}
              </Control>
            ))}
          </div>
        </div>
      </details>
    </nav>
  );
}

/**
 * `ToggleGroupItem`'s resting contract, verbatim, minus the Radix runtime — a segmented control at
 * 28px, which clears the 24px tap minimum `tools/ux.mjs` enforces on a phone.
 */
const CONTROL =
  "readout interactive inline-flex h-7 items-center gap-1.5 rounded-md border border-edge bg-card px-2.5 text-rd whitespace-nowrap no-underline hover:border-edge-strong hover:bg-hover";

/**
 * Selected is a surface and a rule, never an inversion (§8.3).
 *
 * The accent is legal here — §2.6 rule 2 gives it "currently selected" — but as a 1px bottom rule
 * drawn with an inset shadow rather than as a fill: six filled chips read as six primary buttons,
 * and a resting border may not carry a hue (§0.1).
 */
const ACTIVE = "bg-hover text-fg border-edge-strong shadow-[inset_0_-1px_0_0_var(--accent)]";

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
