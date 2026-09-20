import type { ComponentPropsWithRef, CSSProperties } from "react";
import { cn } from "@/lib/cn";

/**
 * The table set — DESIGN-SYSTEM.md §6.1, §4.9, §2.5.
 *
 * A native `<table>`, always. The ranking is read off a table, not an infographic: the gutter
 * encodes RANK at the row's left edge and the underline-as-bar encodes MAGNITUDE where the eye
 * already is, and both compose inside a 44px row.
 *
 * `--cell-w` is set ONCE, on the table (`cellWidth`), so every row measures against the same scale;
 * the spec puts it on the `<colgroup>`, and on the element is the same inherited value with one
 * fewer element to keep in sync. Row height is `--row-h` from `[data-density]` — nothing here
 * hand-specifies a height.
 */
export interface TableProps extends ComponentPropsWithRef<"table"> {
  /** The shared bar scale for every `NumCell` in the table. Any CSS length. */
  cellWidth?: string;
}

/*
 * `role="table"` on a `<table>` is the implicit role stated out loud, and it is stated because the
 * legacy sheet in `layer(legacy)` still overrides `display` on table elements it matches: a table
 * whose `display` is overridden loses its implicit ARIA semantics silently, and a screen reader
 * then reads the rows as text. `tools/semantics.mjs` checks for it on every route for that reason.
 */
export function Table({ className, cellWidth = "6rem", style, ...props }: TableProps) {
  return (
    <table
      role="table"
      className={cn("w-full border-collapse text-left align-middle", className)}
      style={{ ...style, "--cell-w": cellWidth } as CSSProperties}
      {...props}
    />
  );
}

/**
 * THead — the machine's voice. §4.12 allows the sticky header a `blur(12px)` backdrop, and that is
 * the ONLY shadow-casting content surface in the system: it may cast `--shadow-pop` once it has
 * actually detached, which `sticky` alone cannot know, so `detached` is a caller's decision.
 */
export function THead({
  className,
  sticky = false,
  ...props
}: ComponentPropsWithRef<"thead"> & { sticky?: boolean }) {
  return (
    <thead
      className={cn(
        "border-b border-rule",
        sticky &&
          "sticky top-[var(--chrome-h,0px)] z-[2] bg-panel/85 backdrop-blur-[12px]",
        className,
      )}
      {...props}
    />
  );
}

/** TH — a column head is `readout` mono caps, and `scope` is not optional. */
export function TH({
  className,
  scope = "col",
  numeric = false,
  ...props
}: ComponentPropsWithRef<"th"> & { numeric?: boolean }) {
  return (
    <th
      scope={scope}
      className={cn("readout h-8 px-3 align-middle text-rd-sm", numeric && "text-right", className)}
      {...props}
    />
  );
}

/**
 * TRow — `--row-h` (44px comfortable, 36px compact) and a hover that raises the GROUND, never the
 * row: §5.3 bans `translateY` on hover anywhere. `data-selected` is the one accent state a row gets.
 */
export function TRow({ className, ...props }: ComponentPropsWithRef<"tr">) {
  return (
    <tr
      className={cn(
        "interactive h-[var(--row-h,2.75rem)] border-b border-rule-faint",
        "hover:bg-hover data-[selected=true]:bg-[var(--accent-wash)]",
        className,
      )}
      {...props}
    />
  );
}

export function TCell({ className, ...props }: ComponentPropsWithRef<"td">) {
  return <td className={cn("px-3 align-middle text-sm text-fg-secondary", className)} {...props} />;
}

/** The caption is where n and the method live, so it takes `--fg-caption`, never `--fg-faint`. */
export function TCaption({ className, ...props }: ComponentPropsWithRef<"caption">) {
  return (
    <caption
      className={cn("readout caption-bottom pt-2 text-left text-rd", className)}
      {...props}
    />
  );
}

export interface NumCellProps extends Omit<ComponentPropsWithRef<"td">, "children"> {
  value: number;
  /** The column maximum. Every bar in the column is scaled against this one number. */
  max: number;
  /** `null` is a real reading: the instrument measured no interval. It draws nothing. */
  interval?: { lo: number; hi: number } | null;
  format?: (value: number) => string;
  /** Rank 1 / called / separable — the one place a value column takes the accent. */
  lead?: boolean;
}

/**
 * NumCell — §4.9's underline-as-bar. A 2px rule under the numeral scaled to the value, with the
 * interval as a lighter extension of the same rule. The table stays a table.
 *
 * The interval extension is drawn BEFORE the value bar in DOM order rather than with the spec's
 * `zIndex: -1`: a negative z-index in a `<td>` whose row has no isolation escapes behind the row's
 * own background and disappears. Same paint order, no stacking-context gamble.
 */
export function NumCell({
  value,
  max,
  interval = null,
  format = (n) => n.toFixed(1),
  lead = false,
  className,
  ...props
}: NumCellProps) {
  const width = (n: number) => `calc(var(--cell-w, 6rem) * ${Math.max(0, Math.min(1, n / max))})`;
  return (
    <td className={cn("relative py-0 pr-4 text-right align-middle", className)} {...props}>
      <span className={cn("num text-n4", lead ? "text-fg" : "text-fg-caption")}>
        {format(value)}
      </span>
      {interval ? (
        <span
          aria-hidden
          className="absolute right-4 bottom-[9px] h-[2px] bg-graphic"
          style={{ width: width(interval.hi) }}
        />
      ) : null}
      <span
        aria-hidden
        data-lead={lead}
        className="absolute right-4 bottom-[9px] h-[2px] bg-graphic-faint data-[lead=true]:bg-accent/70"
        style={{ width: width(value) }}
      />
    </td>
  );
}

export interface GutterCellProps extends Omit<ComponentPropsWithRef<"td">, "children"> {
  rank: number;
  /** 0–1. Drives the tick's height: the leftmost column of every dense surface is a ruler. */
  share: number;
}

/** GutterCell — §4.9's measurement gutter. 44px (`--gutter`), a two-digit rank, and a 1px tick. */
export function GutterCell({ rank, share, className, ...props }: GutterCellProps) {
  return (
    <td className={cn("w-[var(--gutter,2.75rem)] pr-0 align-middle", className)} {...props}>
      <div className="flex items-center gap-2.5">
        <span className="ident text-rd text-fg-caption">{String(rank).padStart(2, "0")}</span>
        <span
          aria-hidden
          data-lead={rank === 1}
          className="w-px shrink-0 rounded-full bg-graphic data-[lead=true]:bg-accent"
          style={{ height: `${4 + Math.max(0, Math.min(1, share)) * 52}px` }}
        />
      </div>
    </td>
  );
}
