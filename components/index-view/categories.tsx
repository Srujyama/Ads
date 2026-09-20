/**
 * The categories the instrument is pointed at, and the ones it is not.
 *
 * This list used to live inside `IndexFilters`, where it read as a detail of one filter panel.
 * It is not a detail: which categories are open, and what decides when the next one opens, is the
 * scope of the whole site. `docs/23-general-not-shoes.md` puts it on the homepage and on `/about`,
 * so the names have one definition rather than three that drift apart.
 *
 * **It is no longer rendered on `/index`.** The §14 copy budget (binding, overrides §8) names that
 * row as its first example — five badges, four of them saying `NOT YET MEASURED`, above a paragraph
 * explaining what the filter does — and `/index` answers one question, which is what AI picks in
 * the category that is running. `<Dateline>` states that category on every route. The roster stays
 * here, exported, because the two pages whose question it *is* still ask it.
 *
 * ## The one thing that must never be added to this file
 *
 * A number. `docs/01-strategy.md:47` — *"Do not expand categories until the running instrument
 * demonstrates demand, repeatability, and useful intervention findings"* — and
 * `docs/05-failure-gates.md` makes it a kill rule: never expand to category two before category
 * one passes F1–F3. So a planned category carries a name and the rule that decides when it opens,
 * and nothing else. A greyed-out row with an invented figure in it, or a "coming soon" with a
 * number beside it, is precisely how a benchmark loses the standing it is being built for.
 */

/** Named, in the order they would open. No figure of any kind is ever attached to one. */
export const PLANNED_CATEGORIES = [
  "Trail and hiking footwear",
  "Cycling helmets",
  "Home espresso machines",
  "Office seating",
];

/**
 * The live category and the planned ones, as badges.
 *
 * Returned as a fragment rather than wrapped, because the two call sites that need a flex wrapper
 * already draw one: `IndexFilters` puts its controls inside `.chip-group`, and so does every other
 * surface that shows the roster.
 *
 * `.flag--sig` is the system's "this is the one" outline and `.flag--watch` is its dashed variant,
 * so the live and the planned differ in border style — and, because border style alone is not a
 * legible difference at 13px, each badge also says in words which it is. That suffix is the part
 * that has to survive a screenshot crop.
 */
export function CategoryFlags({ live }: { live: string }) {
  return (
    <>
      <span className="flag flag--sig" aria-current="true">
        {live} · measuring now
      </span>
      {PLANNED_CATEGORIES.map((name) => (
        <span className="flag flag--watch" key={name}>
          {name} · not yet measured
        </span>
      ))}
    </>
  );
}
