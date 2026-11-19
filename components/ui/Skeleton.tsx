import { cn } from "@/lib/cn";

/**
 * Skeleton — docs/DESIGN-SYSTEM.md §6.1, §5.5. THE ONLY SKELETON THAT EXISTS: a table that appears to
 * FILL ITSELF IN rather than shimmer. `cell-fill` staggers per cell by
 * `calc(var(--col) * 24ms + var(--row) * 40ms)`, which is why each cell carries its coordinates as
 * custom properties instead of a hand-written delay class.
 *
 * It is the loading state for every table and every heatmap on the site. There is no pulsing bar
 * and no gradient sweep anywhere in this system.
 */
export interface SkeletonProps extends React.ComponentPropsWithRef<"div"> {
  rows?: number;
  cols?: number;
}

export function Skeleton({ rows = 5, cols = 4, className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden
      data-loading
      className={cn("grid gap-px", className)}
      style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
      {...props}
    >
      {Array.from({ length: rows * cols }, (_, i) => {
        const row = Math.floor(i / cols);
        const col = i % cols;
        return (
          <span
            key={i}
            className="animate-fill h-[var(--row-h,2.75rem)] rounded-xs bg-graphic"
            style={
              {
                "--row": row,
                "--col": col,
                animationDelay: `calc(${col} * 24ms + ${row} * 40ms)`,
              } as React.CSSProperties
            }
          />
        );
      })}
    </div>
  );
}
