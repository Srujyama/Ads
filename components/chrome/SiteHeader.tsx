import NextLink from "next/link";
import { count, pct } from "@/lib/format";
import { getBenchmark, isPilotCategory, liveCategories, pairSlug } from "@/lib/metrics";
import { indexHref } from "@/components/index-view/IndexFilters";
import { PLANNED_CATEGORIES } from "@/components/index-view/categories";
import { getReports } from "@/lib/reports";
import { articles } from "@/lib/research";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/Button";
import { CategorySwitch, type CategoryOption } from "./CategorySwitch";
import { CommandPalette, type PaletteItem } from "./CommandPalette";
import { MobileNav, type NavGroup } from "./MobileNav";
import { NAV, navState } from "./NavLinks";
import { NavMenu, NavMenuLink, NavMenuPanel, NavMenuRow, NavMenuSeparator } from "./NavMenu";
import { ThemeToggle } from "./ThemeToggle";

/**
 * The wordmark, and the site's only logo mark: `CHOSEN` at 15px, Inter 590, `-0.02em`, with a 4px
 * accent square after it. The square is punctuation, not an icon — it is the one place in the
 * masthead a hue is allowed to rest.
 */
export function Wordmark({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <NextLink
      href={href}
      aria-label="CHOSEN home"
      className={cn(
        /* `h-6`, because 15px of Inter is a 23px line box and WCAG 2.5.8's minimum is 24 — the
           wordmark is the first tap target on every route and `tools/ux.mjs --mobile --only
           targets` counted it twice per page, in the masthead and in the footer. */
        "interactive relative inline-flex h-6 shrink-0 items-center pr-3 text-[15px] tracking-[-0.02em] text-fg",
        "[font-weight:590]",
        className,
      )}
    >
      CHOSEN
      <span aria-hidden className="absolute right-1 bottom-[3px] size-1 bg-accent" />
    </NextLink>
  );
}

/**
 * The 52px masthead. docs/DESIGN-SYSTEM.md §8.1.
 *
 * Left to right: the wordmark, the category switcher, five one-word sections (§14), and then the
 * actions — the ⌘K trigger, the edition switch, the dashboard and the one filled control.
 *
 * THE CATEGORY SWITCHER REPLACED THE 1px DIVIDER, and that is the whole of its node budget. The
 * bar's budget is counted in destinations and it gains none: `NAV` is still five, both panels keep
 * their rows, and what arrives is a control — a bordered 28px button whose own left edge separates
 * the wordmark from the nav better than a hairline did. Its menu is a Radix portal and exists only
 * while open. `components/chrome/CategorySwitch.tsx` has the argument for why it is in the chrome
 * at all rather than on `/index`: it is the only claim on this site that the instrument is
 * category-agnostic which a stranger can falsify in one click.
 *
 * It is 52px because ⌘K is the navigation: the palette below indexes every brand, assistant,
 * cluster, pair, edition and article, so the bar does not have to carry them. Two of the five
 * sections keep a panel for the things a reader browses rather than addresses.
 *
 * The bottom rule is `border-transparent` until `<html data-scrolled>` is set at 40px by
 * `SmoothScrollAfterLoad` — a masthead welded to the page until the page has moved under it.
 */
export function SiteHeader({
  current,
  inSection,
  category,
}: {
  current?: string;
  inSection?: string;
  /** The category slug the route is showing. Undefined means the pilot — see `PageShell`. */
  category?: string;
}) {
  /*
   * The panels, the palette and the drawer stay on the PILOT's benchmark deliberately. They index
   * brand pages, pair pages and platform pages, and those are built from the pilot's corpus; a
   * masthead that re-pointed its whole contents at whatever the current route shows would offer
   * six destinations that answer 404. The one thing in the bar that follows the route is the
   * switcher, which is a control rather than an index.
   */
  const { brands, clusters, meta } = getBenchmark();
  const state = (id: string) => navState(id, current, inSection);
  const categories = categoryOptions();
  const activeCategory = findCategorySlug(categories, category);

  return (
    <header
      className={cn(
        /*
         * `sticky`, and it took a demolition to be able to write it. The legacy base sheet
         * declared a class literally named `.sticky` — `position: sticky; top: 0; z-index:
         * var(--z-sticky)` — unlayered and imported last, so it outranked every Tailwind utility
         * no matter how specific: writing `sticky` here put the masthead on `z-index: 10` under a
         * dateline the token system says is 40, and nothing in these class lists could have said
         * otherwise. This read `[position:sticky] top-0` until T22 deleted that sheet.
         */
        "sticky top-0 h-(--header-h) border-b border-transparent",
        /* One above the dateline: the masthead is the top layer, and its panels have to be able
           to paint over the 28px strip directly under it. Same DOM order, same stacking context,
           so without the +1 the later sibling wins and a panel opens *behind* the dateline. */
        "z-[calc(var(--z-header)+1)]",
        "bg-page/72 backdrop-blur-[14px] saturate-[1.6]",
        "[html[data-scrolled]_&]:border-rule-faint",
      )}
    >
      <div className="mx-auto flex h-full max-w-(--container-wide) items-center gap-3 px-5">
        <Wordmark />
        {/*
          `min-[1180px]`, and the number is measured rather than chosen. The bar's fixed contents —
          wordmark 74, nav 317, the four actions 432, four 12px gaps — come to 859px, and the
          container's content box is `min(viewport − 88, 1128) − 40`. So the switcher has
          `content − 859` to live in: 229px at 1280 and above, 193 at 1180, 113 at 1100 and 37 at
          1024, against the 175 that `Wireless headphones` needs. Below 1180 this control could
          only be drawn as `Running ...`, which is a control that has been allowed to be the wrong
          size — the thing `CommandPalette` was just fixed for. It is hidden instead, and the two
          live names stay switchable at every width in `/index`'s own `What we measure` row, which
          is inside the page container and has the room.
        */}
        <CategorySwitch
          categories={categories}
          active={activeCategory}
          planned={PLANNED_CATEGORIES}
          className="hidden min-[1180px]:inline-flex"
        />

        <NavMenu className="hidden lg:block">
          <NavMenuPanel label="Index" state={state("index")}>
            {/* No figure on this row: the index's own number is a valid-decision RATE, and a bare
                "80.6%" beside the word Index reads as a share of something else. §14 promotes a
                number over a sentence, not a number over its meaning. */}
            <NavMenuRow href="/index" label="Index" />
            <NavMenuRow href="/platforms" label="Assistants" />
            <NavMenuRow href="/movers" label="Movers" />
            <NavMenuRow href="/compare" label="Compare" />
            {/*
                `clusters.length`, not `meta.scenarioCount`. This row points at `/intents`, which
                is the twelve SITUATIONS the category splits into — the page says "twelve contests"
                in display type. `scenarioCount` is 321, the questions those situations are made
                of, and printing it here put a 321 beside a link to a page about 12.
                `NavMenuRow`'s contract is "the number that destination is about", and
                `tools/semantics.mjs --only counts` exists for exactly this drift.
            */}
            <NavMenuRow href="/intents" label="Scenarios" figure={String(clusters.length)} />
            {/* Moved off the top level to pay for the category switcher, and moved HERE rather
                than deleted: the ledger is the evidence behind this ranking. `NavLinks` has the
                measurement that forced the trade and the section alias that keeps `/decisions`
                underlining Index. The figure is the count of decisions the panel actually holds —
                valid picks, the number `/decisions` itself is about. */}
            <NavMenuRow
              href="/decisions"
              label="Decisions"
              figure={count(meta.validDecisionCount)}
            />
            <NavMenuRow href="/reports" label="Reports" />
            <NavMenuSeparator />
            {brands.map((record) => (
              <NavMenuRow
                key={record.brand.id}
                href={`/brands/${record.brand.slug}`}
                label={record.brand.name}
                figure={pct(record.choice.share)}
              />
            ))}
          </NavMenuPanel>

          {/* The Assistants PANEL is gone with the Assistants nav word: /platforms is a cut of the
              same corpus as /index, so it is a row inside the Index panel now, and the five
              per-assistant pages are one click further on the page that lists them. ⌘K still
              indexes every assistant by name, which is how anyone who knows what they want gets
              there fastest anyway. */}

          {/* Named, not sliced: the two sections above are the ones with panels, and an ordering
              change in `NAV` must not silently turn Decisions into a dropdown. */}
          {NAV.filter((entry) => !PANELLED.includes(entry.id)).map((entry) => (
            <NavMenuLink key={entry.id} href={entry.href} label={entry.label} state={state(entry.id)} />
          ))}
        </NavMenu>

        <div className="ml-auto flex items-center gap-2">
          <CommandPalette items={paletteIndex()} />
          <ThemeToggle />
          <Button asChild variant="ghost" size="sm" className="hidden sm:inline-flex">
            <NextLink href="/dashboard">Dashboard</NextLink>
          </Button>
          <Button asChild variant="invert" size="md" className="hidden md:inline-flex">
            <NextLink href="/partners">
              {/* Not "Book a demo". We sell measurement, not seats — the ask is for a category
                  to be measured, and the CTA should name the thing being bought. */}
              Request a category study <span aria-hidden>→</span>
            </NextLink>
          </Button>
          <MobileNav className="lg:hidden" groups={mobileGroups()} />
        </div>
      </div>

      {/*
        THE PHONE'S NAVIGATION WITHOUT JAVASCRIPT.

        Below 62rem the desktop nav is `display: none` and every remaining route out of the
        masthead is inside `MobileNav`, a Radix drawer that opens on a click handler. With
        scripting off that button does nothing, so the header offered exactly one destination —
        the wordmark — on a phone. `tools/semantics.mjs --only nojs` measures it as a ratio
        against the desktop header for that reason: it is not a hypothetical, it is what a
        locked-down browser, a failed bundle or a bot actually gets.

        `<noscript>` is the whole fix and it costs nothing: the parser drops the contents when
        scripting is on, so this ships as inert text to every real reader and as a real list of
        links to the one who needs it. `lg:hidden` keeps it out of the way in the one case where
        scripting is off AND the viewport is wide enough that the desktop nav is already painted.
      */}
      <noscript>
        <nav aria-label="Sections" className="lg:hidden">
          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-rule-faint px-5 py-2">
            {NAV.map((entry) => (
              <li key={entry.id}>
                <NextLink href={entry.href} className="text-sm text-fg-secondary">
                  {entry.label}
                </NextLink>
              </li>
            ))}
            <li>
              <NextLink href="/dashboard" className="text-sm text-fg-secondary">Dashboard</NextLink>
            </li>
          </ul>
        </nav>
      </noscript>
    </header>
  );
}

/** The two sections deep enough to be worth a panel. Everything else is one link. */
const PANELLED = ["index"];

/**
 * Every category with a run, with the URL that points the instrument at it.
 *
 * `indexHref` is imported rather than re-spelled: `/index?category=…` is public URL grammar, and
 * the switcher agreeing with the filter chips about how to write it is what keeps a category
 * selection alive when a reader then picks an assistant. The pilot's entry comes out as a bare
 * `/index`, because `indexHref` omits a default and the pilot is the default.
 */
function categoryOptions(): CategoryOption[] {
  return liveCategories().map((category) => ({
    slug: category.slug,
    name: category.name,
    effectiveN: category.effectiveN,
    href: indexHref({
      category: isPilotCategory(category.id) ? undefined : category.slug,
      sort: "rank",
    }),
  }));
}

/** The slug the switcher should show: what the route passed, or the pilot. */
function findCategorySlug(options: CategoryOption[], slug: string | undefined): string {
  return options.some((option) => option.slug === slug) ? slug! : (options[0]?.slug ?? "");
}

/**
 * Everything the palette can address, resolved on the server so the corpus never reaches the
 * client — what ships is a flat array of labels and hrefs.
 *
 * Six brands, five assistants, twelve clusters, fifteen pairs, every report edition, four articles
 * and the fixed pages. The keywords carry what the label does not: the slug you would type, and
 * the verb you would reach for ("compare", "open", "go").
 */
function paletteIndex(): PaletteItem[] {
  const { brands, platforms, clusters } = getBenchmark();
  const items: PaletteItem[] = [];

  for (const record of brands) {
    items.push({
      id: `brand-${record.brand.id}`,
      group: "Brands",
      label: record.brand.name,
      href: `/brands/${record.brand.slug}`,
      figure: pct(record.choice.share),
      keywords: [record.brand.slug, "brand", `rank ${record.rank}`],
    });
  }

  for (const record of platforms) {
    items.push({
      id: `platform-${record.platform.id}`,
      group: "Assistants",
      label: record.platform.name,
      href: `/platforms/${record.platform.slug}`,
      keywords: [record.platform.slug, "assistant", "platform", "model"],
    });
  }

  for (const record of clusters) {
    items.push({
      id: `cluster-${record.cluster.id}`,
      group: "Scenarios",
      label: record.cluster.name,
      href: `/intents/${record.cluster.slug}`,
      figure: String(record.scenarioCount),
      keywords: [record.cluster.slug, "scenario", "intent", "cluster"],
    });
  }

  for (let left = 0; left < brands.length; left += 1) {
    for (let right = left + 1; right < brands.length; right += 1) {
      const a = brands[left]!.brand;
      const b = brands[right]!.brand;
      items.push({
        id: `pair-${a.id}-${b.id}`,
        group: "Compare",
        label: `${a.name} vs ${b.name}`,
        href: `/compare/${pairSlug(a.slug, b.slug)}`,
        keywords: ["compare", "head to head", a.slug, b.slug],
      });
    }
  }

  for (const report of getReports()) {
    items.push({
      id: `report-${report.period}`,
      group: "Editions",
      label: report.label,
      href: `/reports/${report.period}`,
      keywords: [report.period, "report", "edition", "weekly", report.dates],
    });
  }

  for (const article of articles) {
    items.push({
      id: `article-${article.slug}`,
      group: "Research",
      label: article.title,
      href: `/research/${article.slug}`,
      keywords: [article.slug, "research", "article"],
    });
  }

  for (const [label, href, ...keywords] of PAGES) {
    items.push({ id: `page-${href}`, group: "Pages", label, href, keywords });
  }

  return items;
}

/** The fixed routes, with the words someone would actually type for them. */
const PAGES: Array<[string, string, ...string[]]> = [
  ["Home", "/", "go home", "front"],
  ["Index", "/index", "table", "standings", "rankings"],
  ["Movers", "/movers", "changes", "week"],
  ["Compare", "/compare", "head to head", "versus"],
  ["Scenarios", "/intents", "clusters", "questions"],
  ["Assistants", "/platforms", "models", "chatgpt", "claude", "gemini"],
  ["Decisions", "/decisions", "ledger", "record", "evaluations"],
  ["Method", "/methodology", "how we measure", "gates", "limitations"],
  ["Research", "/research", "articles", "notes"],
  ["Reports", "/reports", "editions", "weekly"],
  ["Dashboard", "/dashboard", "account", "terminal", "go dashboard"],
  ["About", "/about", "who we are", "independence"],
  ["Badges", "/badges", "rules", "licence"],
  ["Developers", "/developers", "api", "data"],
  ["Partners", "/partners", "founding study"],
];

/** The phone drawer's contents: the same destinations, grouped the way a list has to be. */
function mobileGroups(): NavGroup[] {
  const { brands, platforms } = getBenchmark();

  return [
    {
      title: "This week",
      links: [
        { label: "Index", href: "/index" },
        { label: "Movers", href: "/movers" },
        { label: "Compare", href: "/compare" },
        { label: "Reports", href: "/reports" },
      ],
    },
    {
      title: "Brands",
      links: brands.map((record) => ({
        label: record.brand.name,
        href: `/brands/${record.brand.slug}`,
        note: pct(record.choice.share),
      })),
    },
    {
      title: "Assistants",
      links: platforms.map((record) => ({
        label: record.platform.name,
        href: `/platforms/${record.platform.slug}`,
      })),
    },
    {
      title: "Evidence",
      links: [
        { label: "Decisions", href: "/decisions" },
        { label: "Scenarios", href: "/intents" },
        { label: "Method", href: "/methodology" },
        { label: "Research", href: "/research" },
      ],
    },
    {
      title: "More",
      links: [
        { label: "Dashboard", href: "/dashboard" },
        { label: "About", href: "/about" },
        { label: "Badges", href: "/badges" },
        { label: "Partners", href: "/partners" },
      ],
    },
  ];
}
