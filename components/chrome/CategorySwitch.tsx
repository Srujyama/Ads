"use client";

import NextLink from "next/link";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { count } from "@/lib/format";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { POP_FIGURE, POP_ITEM } from "@/components/ui/surfaces";

/**
 * The category the instrument is pointed at, as a control in the masthead.
 *
 * ## Why this is the most load-bearing control on the site
 *
 * `docs/26-ai-commerce-measurement.md`: *"The product is the arrow, not the first box"* — and the
 * owner's objection underneath it, *"too specific on just shoes"*. Every prose fix for that
 * objection is an assertion: a sentence claiming the instrument is category-agnostic, printed on a
 * page that then shows six shoe brands. **This control is the only version of that claim a
 * stranger can falsify in one click**, because the standings, the intervals, the sample size, the
 * scenario names and the `n` in the caption all come back different and all come back real.
 * `docs/26`'s closing requirement is exactly this: *"A category switcher in the UI, so the demo
 * can move between them live."*
 *
 * So it sits in the chrome rather than on `/index`, ahead of the section links, where the
 * masthead's own reading order makes it a statement about the whole instrument: *CHOSEN, measuring
 * `<this>`* — and where it answers the "is this a footwear site?" question before a reader has
 * scrolled to a table that might imply otherwise.
 *
 * It is not the only way to change category. `SiteHeader` only mounts it at 1180 and up, where the
 * bar measurably has the room, and `/index`'s own "What we measure" row carries the same switch at
 * every width — which is also where the planned roster and the gate rule are stated in full.
 *
 * ## It is a control, and it was paid for
 *
 * The masthead's budget is stated in destinations, and this is not one — but it takes real width,
 * so a destination came out anyway: `Decisions` moved from the top level into the Index panel,
 * where the ledger belongs (`NavLinks.tsx` has the measurement that decided it). The decorative
 * `w-px` divider after the wordmark went too, because a bordered control separates the wordmark
 * from the nav with its own left edge. What arrives at rest is one button — its label and its
 * caret. The menu is a Radix portal and exists only while it is open.
 *
 * ## State arrives as a prop, deliberately
 *
 * `active` is passed down from the route (`PageShell` → `SiteHeader`), not read here with
 * `useSearchParams`. Reading the URL from the client would force every one of the thirty routes
 * that render this masthead into a `<Suspense>` boundary and a client-side render of the bar
 * (`next/dist/docs/01-app/03-api-reference/04-functions/use-search-params.md`: a prerendered route
 * that calls it renders the tree up to the nearest boundary on the client). The category is known
 * on the server on the one route that can change it, so it is handed down instead: the masthead
 * ships as correct HTML, with no bailout and no flash of the wrong category name.
 *
 * `planned` carries names and nothing else. `components/index-view/categories.tsx` owns that rule
 * and the reason for it — a category with no run has a name and an opening rule, never a figure —
 * and this menu imports the list rather than restating it.
 */
export type CategoryOption = {
  slug: string;
  name: string;
  /** This category's own effective sample size. Only a category with a real run has one. */
  effectiveN: number;
  /** The canonical index URL for this category, built by `indexHref` on the server. */
  href: string;
};

/**
 * The trigger. A 28px bordered control, the same shape `/index`'s own filter chips wear, so a
 * reader who has seen one has seen the other.
 *
 * Sentence case and `text-sm`, NOT the `readout` voice: POLISH's mono budget is a page-level count
 * and the masthead is the one band that ships on all thirty routes, so `RUNNING SHOES` in 9px caps
 * would be the loudest thing in a bar whose entire job is to be quiet. The meaning the caps would
 * have carried — that this is a measured category, not a page — is supplied on open by the menu's
 * own `Measuring now` label, which costs nothing at rest.
 */
const TRIGGER = cn(
  "group interactive inline-flex h-7 min-w-0 items-center gap-1.5 rounded-md",
  "border border-edge bg-card px-2.5 text-sm whitespace-nowrap text-fg",
  "hover:border-edge-strong hover:bg-hover",
  "data-[state=open]:border-edge-strong data-[state=open]:bg-hover",
);

/** A row that is a link. `POP_ITEM` is built for a Radix item, so the anchor re-states the cursor. */
const ROW = cn(POP_ITEM, "cursor-pointer justify-between no-underline hover:bg-hover hover:text-fg");

/**
 * A named category with no run behind it: the geometry of a row, none of the behaviour.
 *
 * NOT `DropdownMenuItem disabled`. Radix would keep it out of the roving tab order, which is
 * right, but `POP_ITEM`'s disabled branch paints `--fg-disabled` — measured at 2.12:1 in the light
 * edition (`components/ui/surfaces.ts`), which is legible as "a row exists" and not as "Skincare".
 * These five names are the argument that the instrument is category-agnostic; they have to be
 * readable. So the row is drawn here instead, at `--fg-caption`, and carries `role="menuitem"`
 * plus `aria-disabled` so the menu still announces it.
 */
const PLANNED_ROW = "flex h-8 items-center rounded-sm px-2.5 text-sm text-fg-caption";

export function CategorySwitch({
  categories,
  active,
  planned,
  className,
}: {
  categories: CategoryOption[];
  /** The slug currently being measured. Always one of `categories`. */
  active: string;
  planned: readonly string[];
  className?: string;
}) {
  const current = categories.find((category) => category.slug === active) ?? categories[0];
  if (!current) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={cn(TRIGGER, className)}>
        {/*
          The visible label is the category name alone, which does not say what pressing it does.
          A `aria-label` would fix the announcement and break WCAG 2.5.3 — the accessible name must
          CONTAIN the visible one — so the missing words are a visually-hidden prefix instead, and
          the accessible name comes out "Measured category: Running shoes".
        */}
        <span className="sr-only">Measured category: </span>
        {/*
          `min-w-0` + `truncate` is the last line of defence, not the plan. `SiteHeader` only
          mounts this control where the bar has been measured to fit it, so at every width it is
          drawn at this name is whole; if a third category arrives with a longer name than
          `Wireless headphones`, this clips it rather than pushing the nav or wrapping the ⌘K
          field, both of which are unrecoverable. A clipped name is: the menu below spells it out.
        */}
        <span className="truncate">{current.name}</span>
        <ChevronDown
          aria-hidden
          size={12}
          strokeWidth={1.75}
          className="shrink-0 text-graphic transition-transform duration-[120ms] ease-out group-data-[state=open]:rotate-180 motion-reduce:transition-none"
        />
      </DropdownMenuTrigger>

      {/* `align="start"`: the panel's first row of text lands under the trigger's own label, the
          same alignment the two nav panels use. 15rem so the longest live name and its `n` sit on
          one line without the figure column moving between rows. */}
      <DropdownMenuContent align="start" className="min-w-60">
        <DropdownMenuLabel id="category-switch-live">Measuring now</DropdownMenuLabel>
        <DropdownMenuGroup aria-labelledby="category-switch-live">
          {categories.map((category) => {
            const isCurrent = category.slug === current.slug;
            return (
              <DropdownMenuItem key={category.slug} asChild>
                <NextLink
                  href={category.href}
                  aria-current={isCurrent ? "true" : undefined}
                  className={ROW}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    {/* The mark is a glyph, held in place whether or not it is drawn, so the two
                        names stay on one left edge. §2.6: state is drawn, never only hued. */}
                    <Check
                      aria-hidden
                      className={cn("size-3 shrink-0 text-accent", !isCurrent && "invisible")}
                    />
                    <span className="truncate">{category.name}</span>
                  </span>
                  {/* A live category has a run behind it, so it carries the one number that says
                      so: its effective sample size, the same `n` the index caption prints. */}
                  <span className={POP_FIGURE}>n {count(category.effectiveN)}</span>
                </NextLink>
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />
        <DropdownMenuLabel id="category-switch-planned">Not yet measured</DropdownMenuLabel>
        {/*
          A GROUP OF `menuitem`s, NOT A RUN OF LOOSE DIVS, and the reason is that the panel is a
          `role="menu"`. A screen reader in menu mode walks that container's menu items; plain text
          between them is routinely skipped, so five names drawn for sighted readers would simply
          not exist for anyone using AT — and these five names ARE the argument that this
          instrument is not a footwear site. `aria-disabled` says they are not actionable, which
          is exactly true: they are named and not yet run.
        */}
        <DropdownMenuGroup aria-labelledby="category-switch-planned">
          {planned.map((name) => (
            /* `pl-7` puts these on the same left edge as the live names, past the check well. */
            <div
              key={name}
              role="menuitem"
              aria-disabled="true"
              className={cn(PLANNED_ROW, "pl-7")}
            >
              {name}
            </div>
          ))}
        </DropdownMenuGroup>

        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <NextLink href="/index#what-we-measure" className={ROW}>
            <span>What opens the next one</span>
            <span aria-hidden className="text-fg-faint">
              →
            </span>
          </NextLink>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
