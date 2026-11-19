import NextLink from "next/link";
import { Badge } from "@/components/ui/Badge";
import { count } from "@/lib/format";

/**
 * The categories the instrument is pointed at, and the ones it is not.
 *
 * This list used to live inside `IndexFilters`, where it read as a detail of one filter panel.
 * It is not a detail: which categories are open, and what decides when the next one opens, is the
 * scope of the whole site. `docs/history/23-general-not-shoes.md` puts it on the homepage and on `/about`,
 * so the names have one definition rather than three that drift apart.
 *
 * ## Why it is back on `/index`, and what is different this time
 *
 * §14 deleted "the category roster" from `/index` — five badges above a paragraph explaining what
 * the filter did — and that deletion was right: the roster was standing in the answer's way, at
 * the top of the page, as a caption on a control. What `/index` was left with is the defect
 * `docs/26-ai-commerce-measurement.md` is about: the route renders six shoe brands and a ranking
 * and **never names the category anywhere a reader can see it**. `meta.category` reaches the
 * `<title>`, the description and the OG card; a stranger looking at the page is told nothing, and
 * concludes the obvious wrong thing — that a shoe index is what this company is.
 *
 * So the roster returns *below the table*, as the scope of the figure above it rather than as a
 * preamble to one, and it arrives with the rule (`CATEGORY_GATE`) that the badge row alone could
 * never carry. `docs/history/23` §3: *"where a page says 'the index', it means the running-shoes index.
 * Say so, so that a second index is obviously possible."* This is that page.
 *
 * ## WHAT THE SECOND CORPUS CHANGED HERE, AND WHAT IT DID NOT
 *
 * `docs/26`'s amendment opened a second category with a full run (`lib/corpus/headphones/`), so
 * this file no longer describes one live name and four hypotheticals. It describes **two
 * populations that must not be drawn the same way**, and the rule that separates them is
 * unchanged and absolute:
 *
 * > A category with a run behind it carries its figures. A category without one carries a name
 * > and the rule that would open it, and **never a number**.
 *
 * `docs/01-strategy.md:47` — *"Do not expand categories until the running instrument demonstrates
 * demand, repeatability, and useful intervention findings"* — and `docs/05-failure-gates.md` makes
 * it a kill rule. A greyed-out row with an invented figure in it, or a "coming soon" with a number
 * beside it, is precisely how a benchmark loses the standing it is being built for. That has not
 * been relaxed by the demo build: the amendment's own restatement is *"fabricated data is fine;
 * fabricated data presented as real is not"*, and an unrun category's number would be a figure
 * with nothing behind it at all — not modelled, just made up.
 *
 * So `PLANNED_CATEGORIES` is still a bare list of strings, and it is still the one thing in this
 * file that may never grow a second column.
 */

/**
 * Named, in no particular order, and never with a figure attached.
 *
 * **These five are chosen to disprove a reading, not to fill a row.** The list they replace —
 * trail footwear, cycling helmets, espresso machines, office seating — was four physical goods,
 * and the first of them was more footwear; a roster like that answers *"which object next?"* and
 * leaves the owner's objection (*"too specific on just shoes"*) standing, because it still implies
 * the instrument measures things you can hold. `docs/26` names the design's own axis — *"footwear,
 * beauty, electronics, hotels, and anything else a person asks an assistant to choose for them"*
 * — so the roster runs a cosmetic, a device, a stay, a contract and a financial product. **Three
 * of the five are not objects at all**, which is the part that says what the instrument is: it
 * measures a decision, and a decision has no shelf.
 *
 * Kept short on purpose. Each name ships inside a `readout` badge — mono, uppercased — and a
 * four-word category name sets as 26 characters of capitals that wrap mid-phrase.
 */
export const PLANNED_CATEGORIES = [
  "Skincare",
  "Laptops",
  "Hotels",
  "Mobile plans",
  "Credit cards",
] as const;

/**
 * The rule that opens the next category, in the words a reader can hold us to.
 *
 * Exported as one string because two surfaces state it — this section and the masthead switcher's
 * last row, which links here rather than paraphrasing — and a gate rule that is paraphrased twice
 * is two different promises. The first sentence is `docs/26`'s *"the instrument does not care
 * which"*, which is the whole generalisation in nine words. The second is
 * `docs/01-strategy.md:47` with nothing softened.
 *
 * IT NO LONGER SAYS "A SECOND CATEGORY", and the edit is a correction rather than a softening.
 * The old wording was *"a second category opens only when the first has shown demand,
 * repeatability, and findings worth acting on"* — written when one category was running. A second
 * category is running now, so that sentence printed under a row containing two live names would
 * have been read as the bar being waived. The bar is not waived; it is restated as what it always
 * was, a test each category passes for itself. It says demand, repeatability and findings. It does
 * not say when, and it never says how many.
 */
export const CATEGORY_GATE =
  "The instrument does not care what is being chosen. A category opens when there is demand for " +
  "it, when a run repeats, and when the findings are worth acting on — not before.";

/** A category with a real run behind it. The `n` is what makes it different from a planned name. */
export type LiveCategory = {
  slug: string;
  name: string;
  /** Effective sample size — the same `n` the index caption prints for this category. */
  effectiveN: number;
  /**
   * That category's index, when the caller has one to give.
   *
   * WITH IT, THIS SECTION IS A SECOND SWITCHER, and that is why it is here. The masthead's
   * `CategorySwitch` needs about 175px it does not have between 1024 and 1280, so it truncates
   * there and it is hidden below 640 entirely; this row is inside the page's own container and
   * has the width, at every size, on the one route where changing category changes something a
   * reader is looking at. A roster whose live names are the way to reach them is also simply
   * better than a roster that names two indexes and links to neither.
   */
  href?: string;
};

/**
 * The live categories and the planned ones, as badges.
 *
 * Returned as a fragment rather than wrapped, because every call site that needs a flex wrapper
 * already draws one.
 *
 * Three tones, three meanings, no opacity. §2.6 gives `accent` "currently selected", so it marks
 * the one category the table above is actually showing; the other live category takes `neutral`,
 * which claims nothing and — unlike the 70%-opacity accent this replaced — stays at full contrast
 * and does not read as disabled, which matters because it is the link that switches to it. The
 * planned names take `outline` with a dashed rim.
 *
 * The words that distinguish live from planned are NOT on the badges: `WhatWeMeasure` labels the
 * two rows, so the distinction is stated once instead of seven times.
 *
 * ## THE PER-BADGE SUFFIX IS GONE, AND THE WORDS IT CARRIED ARE NOT
 *
 * Every badge used to end `· measuring now` or `· not yet measured`, because tone alone is not a
 * legible difference at badge size and the distinction has to survive a screenshot crop. With two
 * live names and five planned ones that suffix is seven repetitions of two phrases — 14 words of
 * mono capitals to say something the row's own heading can say once. `WhatWeMeasure` now labels
 * the two rows instead, so the words survive the crop (the label is inside the section) and the
 * badges get their width back for the thing only they can carry: the live category's `n`.
 */
export function CategoryFlags({ live, active }: { live: LiveCategory[]; active?: string }) {
  return (
    <>
      <LiveCategoryBadges live={live} active={active} />
      {live.length > 0 && <span aria-hidden className="w-full" />}
      <PlannedCategoryBadges />
    </>
  );
}

/**
 * The live row. One badge per category with a run, each carrying its own `n`.
 *
 * The category the page is currently showing takes `aria-current` and full opacity; a live
 * category the reader is not looking at is drawn at 70% so the accent still means "measured"
 * without two badges competing to mean "this one". Opacity rather than a second tone, because
 * §2.6 gives `accent` exactly one job and a third badge colour would start inventing meanings.
 */
export function LiveCategoryBadges({ live, active }: { live: LiveCategory[]; active?: string }) {
  return (
    <>
      {live.map((category) => {
        const isActive = category.slug === active;
        const badge = (
          <Badge tone={isActive ? "accent" : "neutral"} aria-current={isActive ? "true" : undefined}>
            {category.name} · n {count(category.effectiveN)}
          </Badge>
        );

        /* The category on screen is not a link to itself; the other one is. A badge that navigates
           nowhere and a badge that changes the whole page must not be the same object — and the
           one that does gets the hover rim every other control on this route uses to say so. */
        return category.href && !isActive ? (
          <NextLink
            key={category.slug}
            href={category.href}
            className="interactive rounded-xs no-underline [&>span]:hover:border-edge-strong [&>span]:hover:text-fg"
          >
            {badge}
          </NextLink>
        ) : (
          <span key={category.slug}>{badge}</span>
        );
      })}
    </>
  );
}

/** The planned row. Names only — see the file header; it is the one rule in this module. */
export function PlannedCategoryBadges() {
  return (
    <>
      {PLANNED_CATEGORIES.map((name) => (
        <Badge tone="outline" className="border-dashed" key={name}>
          {name}
        </Badge>
      ))}
    </>
  );
}

/**
 * The whole "what we measure" surface: the live categories, the planned ones, and the gate.
 *
 * One component rather than a pattern each page re-assembles, because the roster and the rule are
 * one claim — a list of names with no rule attached is a roadmap, which is the thing this project
 * refuses to publish. `live` is always read from the corpus registry; no route hardcodes a noun.
 *
 * The two rows are a real `<dl>`: `Measuring now` and `Not yet measured` are not decoration, they
 * are the terms the badges are defined against, and the one difference between the rows that a
 * reader must not miss is that only the first carries figures. A description list says that to a
 * screen reader in the same breath it says it on screen.
 *
 * The heading is the page's own `h2` rung (`d4`), and the `id` is a real anchor: the masthead's
 * category switcher ends on a row addressing `#what-we-measure`, so the rule that opens the next
 * category is one click from every route without the site growing one for it.
 */
export function WhatWeMeasure({
  live,
  active,
  id = "what-we-measure",
  className,
}: {
  live: LiveCategory[];
  active?: string;
  id?: string;
  className?: string;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={className}>
      <h2 id={`${id}-title`} className="text-d4 font-medium text-fg">
        What we measure
      </h2>

      <dl className="mt-6 grid gap-6">
        <div>
          <dt className="readout text-rd-sm text-fg-faint">Measuring now</dt>
          <dd className="mt-2 flex flex-wrap items-center gap-2">
            <LiveCategoryBadges live={live} active={active} />
          </dd>
        </div>

        <div>
          <dt className="readout text-rd-sm text-fg-faint">Not yet measured</dt>
          {/* No figure of any kind on this row. See the file header — it is the one rule here. */}
          <dd className="mt-2 flex flex-wrap items-center gap-2">
            <PlannedCategoryBadges />
          </dd>
        </div>
      </dl>

      <p className="mt-6 max-w-[62ch] text-md text-fg-secondary">{CATEGORY_GATE}</p>
    </section>
  );
}
