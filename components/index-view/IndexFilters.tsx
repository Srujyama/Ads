import Link from "next/link";
import type { PlatformId } from "@/lib/corpus/types";
import { PLATFORM_VAR } from "@/lib/format";

export type SortKey =
  | "rank"
  | "movement"
  | "consideration"
  | "conversion"
  | "stability"
  | "constraint";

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
  /** Platform slug. Mutually exclusive with `cluster` — see the buyer-situation row. */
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
 */
export function indexHref(query: IndexQuery): string {
  const params = new URLSearchParams();
  if (query.platform) params.set("platform", query.platform);
  if (query.cluster) params.set("cluster", query.cluster);
  if (query.sort !== "rank") params.set("sort", query.sort);
  const search = params.toString();
  return search ? `/index?${search}` : "/index";
}

/**
 * Categories the instrument does not measure yet.
 *
 * docs/01-strategy.md is explicit that category two does not open until the running instrument
 * clears the demand, differentiation and reliability gates, and docs/05-failure-gates.md makes it
 * a kill rule. They are listed with no figure of any kind — a greyed-out row carrying an invented
 * number is precisely how a benchmark loses the standing it is being built for.
 */
const PLANNED_CATEGORIES = [
  "Trail and hiking footwear",
  "Cycling helmets",
  "Home espresso machines",
  "Office seating",
];

export type PlatformOption = { id: PlatformId; slug: string; name: string };
export type ClusterOption = { slug: string; name: string };

/**
 * The instrument's front panel: category, platform, buyer situation and sort order.
 *
 * Every control is a link, not a client-side control, so the route ships zero JavaScript and every
 * combination of filters is a real, linkable, crawlable URL.
 */
export function IndexFilters({
  query,
  liveCategory,
  platforms,
  clusters,
}: {
  query: IndexQuery;
  liveCategory: string;
  platforms: PlatformOption[];
  clusters: ClusterOption[];
}) {
  const filtered = Boolean(query.platform || query.cluster);

  return (
    <nav
      aria-label="Filter the index"
      style={{ border: "1px solid var(--hairline-strong)", background: "var(--bg-raised)" }}
    >
      <FilterRow
        label="Category"
        hint="One category at a time. We will not open a second one until this one is reliable enough, and we never estimate a number for a category we have not actually run."
      >
        <span
          className="chip chip--plain"
          aria-current="true"
          style={{
            ...CHIP_SIZE,
            background: "var(--fg)",
            borderColor: "var(--fg)",
            color: "var(--bg)",
            fontWeight: 700,
          }}
        >
          {liveCategory}
        </span>
        {PLANNED_CATEGORIES.map((name) => (
          <span
            className="flag flag--watch"
            key={name}
            style={{ display: "inline-flex", alignItems: "center", padding: "0.35rem 0.7rem" }}
          >
            {name} · not yet measured
          </span>
        ))}
      </FilterRow>

      <FilterRow
        label="AI assistant"
        hint="Pick one assistant and the table re-ranks using only its decisions, with its own margin of error. That is a ranking for that assistant, not the overall one."
      >
        <FilterChip
          href={indexHref({ cluster: query.cluster, sort: query.sort })}
          label="All assistants"
          active={!query.platform}
        />
        {platforms.map((platform) => (
          <FilterChip
            key={platform.slug}
            href={
              query.platform === platform.slug
                ? indexHref({ sort: query.sort })
                : indexHref({ platform: platform.slug, sort: query.sort })
            }
            label={platform.name}
            color={PLATFORM_VAR[platform.id]}
            active={query.platform === platform.slug}
            clears
          />
        ))}
      </FilterRow>

      <FilterRow
        label="Shopping scenario"
        hint="You can filter by assistant or by scenario, not both. One assistant in one scenario covers too few shopping scenarios to carry a margin of error, and we do not publish a number we cannot put one on."
      >
        <FilterChip
          href={indexHref({ platform: query.platform, sort: query.sort })}
          label="All scenarios"
          active={!query.cluster}
        />
        {clusters.map((cluster) => (
          <FilterChip
            key={cluster.slug}
            href={
              query.cluster === cluster.slug
                ? indexHref({ sort: query.sort })
                : indexHref({ cluster: cluster.slug, sort: query.sort })
            }
            label={cluster.name}
            active={query.cluster === cluster.slug}
            clears
          />
        ))}
      </FilterRow>

      <FilterRow
        label="Sort"
        hint="We only flag pairs that are too close to call when the table is in rank order, because that flag compares neighbouring ranks."
        last
      >
        {SORT_KEYS.map((key) => (
          <FilterChip
            key={key}
            href={indexHref({ ...query, sort: key })}
            label={SORT_LABEL[key]}
            active={query.sort === key}
          />
        ))}
      </FilterRow>

      {filtered && (
        <div
          className="row row--between row--wrap"
          style={{
            padding: "var(--space-3) var(--space-4)",
            borderBlockStart: "1px solid var(--hairline)",
            background: "var(--bg-sunken)",
          }}
        >
          <span className="mono" style={{ color: "var(--fg-subtle)" }}>
            This is a filtered view · the main ranking is the unfiltered one
          </span>
          <Link className="link" href={indexHref({ sort: query.sort })}>
            Clear filters
          </Link>
        </div>
      )}
    </nav>
  );
}

/** Chips are links, so they need a touch target rather than the inline label size. */
const CHIP_SIZE = { minBlockSize: "2.5rem", padding: "0.35rem 0.7rem" } as const;

function FilterRow({
  label,
  hint,
  last,
  children,
}: {
  label: string;
  hint: string;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        gap: "var(--space-4)",
        padding: "var(--space-4)",
        borderBlockEnd: last ? undefined : "1px solid var(--hairline)",
      }}
    >
      <span className="micro" style={{ flex: "0 0 8rem", paddingBlockStart: "0.85em" }}>
        {label}
      </span>
      <div style={{ flex: "1 1 20rem", minInlineSize: 0 }}>
        <div className="chip-group">{children}</div>
        <p
          className="mono"
          style={{ color: "var(--fg-subtle)", lineHeight: 1.6, marginBlockStart: "var(--space-3)" }}
        >
          {hint}
        </p>
      </div>
    </div>
  );
}

/**
 * The active chip inverts to ink rather than taking the accent. Under Apple's palette blue means
 * "you can act on this", so filling the chip that is already active would say the opposite of what
 * is true — the inactive chips are the ones you can act on.
 */
function FilterChip({
  href,
  label,
  active,
  color,
  clears,
}: {
  href: string;
  label: string;
  active: boolean;
  color?: string;
  clears?: boolean;
}) {
  return (
    <Link
      // `link-quiet` is the site's existing hover affordance; the chip itself has none, and a
      // control with no hover state reads as decoration.
      className={`chip link-quiet${color ? "" : " chip--plain"}`}
      href={href}
      aria-current={active ? "true" : undefined}
      style={
        {
          ...CHIP_SIZE,
          "--chip-color": color,
          background: active ? "var(--fg)" : undefined,
          borderColor: active ? "var(--fg)" : undefined,
          color: active ? "var(--bg)" : undefined,
          fontWeight: active ? 700 : undefined,
        } as React.CSSProperties
      }
    >
      {label}
      {active && clears && (
        <>
          <span aria-hidden="true">×</span>
          <span className="visually-hidden">— clear this filter</span>
        </>
      )}
    </Link>
  );
}
