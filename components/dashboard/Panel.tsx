import type { ComponentPropsWithRef, ReactNode } from "react";
import { cn } from "@/lib/cn";

/**
 * The dashboard panel — POLISH §P5, and it replaces `components/ui/Panel` on all nine
 * `/dashboard/*` routes.
 *
 * ## Why this file exists at all
 *
 * The owner's review says the dashboard "feels as though it was just placed there haphazardly",
 * and measured against the public surface the cause is one line of CSS. Every public route draws a
 * readout as `rounded-lg border border-rule` — **a hairline outline with no background** (§P5: "the
 * readout panel: hairline outline, no fill (the Isomorphic move), 8px radius"). `/dashboard/*` drew
 * its panels as `bezel`, which in the dark edition is `--surface-card` (ink-150) under a 3% white
 * veil, an 8-stop interior wash and `--shadow-panel`. Measured off the rendered page that is a fill
 * four steps lighter than the page it sits on: **0 filled panels on `/`, `/decisions` and
 * `/brands/on`; three to six on every dashboard route.** Two visual systems in one product, which
 * is the defect, not a preference.
 *
 * §8.5 does say "panels are `bezel rounded-lg p-4`". POLISH overrides §8 where they disagree and
 * this is one of the places they disagree.
 *
 * ## What it is
 *
 * `rounded-lg border border-rule`, no background, no shadow, no rim, no pool — the same object
 * `/brands/[slug]`, `/platforms/[slug]`, `/compare/[pair]`, `/intents/[slug]` and the homepage
 * readout resolve to. The head divider is `--rule-faint` rather than `--rule`, so the box outline
 * stays the strongest line on the object instead of competing with a full-strength rule across its
 * middle.
 *
 * None of the `bezel` pseudo-element machinery is here, so the `relative z-[3]` that `ui/Panel`
 * needed on every child — content would otherwise paint *under* the rim and the wash — is gone
 * with it. A hairline box has no layers to escape.
 *
 * Padding is still `--pad` from `[data-density]` (§2.5): the dashboard is the same system at a
 * denser setting, and `data-density="compact"` on the shell remains the only difference from the
 * public surface. The `1rem` fallback in each `var()` is what a panel outside any `[data-density]`
 * would otherwise have — which is no padding at all.
 *
 * `components/ui/Panel` is now imported by nothing. It is outside this task's file scope, so it is
 * left in the tree rather than deleted mid-flight; whoever owns `components/ui/**` should remove it.
 */
export interface PanelHeadProps extends Omit<ComponentPropsWithRef<"header">, "title" | "children"> {
  title: ReactNode;
  /** The machine line: n, interval, as-of. `readout`, and never fainter than `--fg-caption` (§0 #1). */
  meta?: ReactNode;
  action?: ReactNode;
}

export function PanelHead({ title, meta, action, className, ...props }: PanelHeadProps) {
  return (
    <header
      className={cn(
        /* `flex-wrap`: at 390 a title and a `<Badge>` action fought over 342px and the title lost
           — `Does wording change the answer` clipped to `Does wording change the answ…` with its
           badge intact. Wrapped, the action drops to its own line and the title reads whole. */
        "flex min-h-10 flex-wrap items-start justify-between gap-x-4 gap-y-1 border-b border-rule-faint",
        "px-[var(--pad,1rem)] py-2.5",
        className,
      )}
      {...props}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <h3 className="truncate text-d7 font-medium text-fg">{title}</h3>
        {meta ? <p className="readout text-rd">{meta}</p> : null}
      </div>
      {action ? <div className="flex shrink-0 items-center gap-2">{action}</div> : null}
    </header>
  );
}

export interface PanelProps extends Omit<ComponentPropsWithRef<"section">, "title"> {
  title?: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  /** Overrides the shell's density for this panel only. */
  density?: "comfortable" | "compact";
  /** Drop the body padding — for a panel whose whole body is one table. */
  flush?: boolean;
}

export function Panel({
  title,
  meta,
  action,
  density,
  flush = false,
  className,
  children,
  ...props
}: PanelProps) {
  return (
    <section
      data-density={density}
      className={cn("rounded-lg border border-rule", className)}
      {...props}
    >
      {title ? <PanelHead title={title} meta={meta} action={action} /> : null}
      <div className={cn(!flush && "p-[var(--pad,1rem)]")}>{children}</div>
    </section>
  );
}
