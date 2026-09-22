import NextLink from "next/link";
import { ChevronDown, X } from "lucide-react";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { Link } from "@/components/ui/Link";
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
  /**
   * Category slug, and the outermost scope of the view: it decides which corpus the table is even
   * computed from, which is why it is written first and why changing it clears nothing else by
   * hand — a platform survives a category change (the five assistants are the same), a scenario
   * does not (`daily-trainer` means nothing on a headphone shelf), and `/index` re-validates both
   * against the new corpus rather than trusting the URL.
   *
   * OMITTED FOR THE PILOT, always. `/index?sort=movement` is a published, crawled URL and
   * `?category=running-shoes&sort=movement` would be a second address for the identical table.
   */
  category?: string;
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
  if (query.category) params.set("category", query.category);
  if (query.platform) params.set("platform", query.platform);
  if (query.cluster) params.set("cluster", query.cluster);
  if (query.sort !== "rank") params.set("sort", query.sort);
  const search = params.toString();
  return search ? `/index?${search}` : "/index";
}

export type PlatformOption = { id: PlatformId; slug: string; name: string };
export type ClusterOption = { slug: string; name: string };

/**
 * The instrument's front panel — one region, two controls, no prose.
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
 *    the page and none of them was a control. The roster still lives in `categories.tsx` for `/`
 *    and `/about`, which are the two pages whose question it answers.
 *  - **The assistant hints are gone.** The chips are named `CHATGPT`, `GEMINI`, `CLAUDE` — pressing
 *    one is self-evident, and what it does to the numbers is stated where it is true: the caption
 *    under the table names the scope and the sample size for whatever view is on screen.
 *  - **The mutual exclusion is now mechanical rather than explained.** Choosing an assistant clears
 *    the scenario and vice versa, in `indexHref`, which is what the sentence was describing.
 *  - **The sort hints are gone with the sort row**, into the `<thead>`.
 *
 * ## ONE VOCABULARY, ONE HAIRLINE (POLISH, filter-regions)
 *
 * `/decisions` was the route the review named, but this panel held the same two defects in
 * miniature and they are fixed the same way, so the two routes now read as one system:
 *
 *  - **The chip and the disclosure are the same object at rest**, and the platform chips carry the
 *    platform's dot the way every other platform mark on the site does — the chip that opens a
 *    list is a chip with a caret, not a different animal. The options behind it are a 32px menu
 *    (POLISH §P3), not the chip row drawn a second time inside a popover.
 *  - **`border-y` became `border-t`.** The region drew a rule above itself and a rule below
 *    itself, 44px apart, and then the table drew a third under its own heads. One rule.
 *  - **The `All` chip is gone and a `Clear` took its place**, shown only when something is
 *    filtered — the same control `/decisions` carries, in the same place. A pressed chip clears
 *    itself when pressed again, which `aria-current` already announces.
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
  const filtered = Boolean(query.platform ?? query.cluster);

  return (
    <nav
      aria-label="Filter the index"
      className={cn(
        "flex flex-wrap items-center gap-x-2 gap-y-2 border-t border-rule-faint pt-3",
        className,
      )}
    >
      <div role="group" aria-label="AI assistant" className="flex flex-wrap items-center gap-1.5">
        {platforms.map((platform) => (
          <Chip
            key={platform.slug}
            href={
              query.platform === platform.slug
                ? indexHref({ category: query.category, sort: query.sort })
                : indexHref({
                    category: query.category,
                    platform: platform.slug,
                    sort: query.sort,
                  })
            }
            active={query.platform === platform.slug}
          >
            <PlatformDot id={platform.id} size={5} />
            {platform.name}
          </Chip>
        ))}
      </div>

      <Select label="Scenario" value={activeCluster?.name}>
        <Option
          href={indexHref({
            category: query.category,
            platform: query.platform,
            sort: query.sort,
          })}
          active={!query.cluster}
        >
          All
        </Option>
        {clusters.map((cluster) => (
          <Option
            key={cluster.slug}
            href={indexHref({
              category: query.category,
              cluster: cluster.slug,
              sort: query.sort,
            })}
            active={query.cluster === cluster.slug}
          >
            {cluster.name}
          </Option>
        ))}
      </Select>

      {filtered && (
        <Link
          href={indexHref({ category: query.category, sort: query.sort })}
          className="readout text-rd whitespace-nowrap"
        >
          <X aria-hidden className="mr-1 inline-block size-3 align-[-1px]" />
          Clear
        </Link>
      )}
    </nav>
  );
}

/**
 * `ToggleGroupItem`'s resting contract, verbatim, minus the Radix runtime — a segmented control at
 * 28px, which clears the 24px tap minimum `tools/ux.mjs` enforces on a phone. One string, worn by
 * the chip and by the closed select, because they are one shape.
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
 * A list of options behind one control, and the overlay recipe of POLISH §P3: radius 8px, a 1px
 * `--rule` border over `--surface-panel` plus `--shadow-pop` — never a flat fill — 32px items with
 * 10px of inline padding and a 4px hover tint, and a 120ms opacity-and-4px-rise on `--ease-out`.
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
        <ul aria-label="Shopping scenario" className="flex flex-col">
          {children}
        </ul>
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
