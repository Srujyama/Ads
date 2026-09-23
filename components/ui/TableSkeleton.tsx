/**
 * The shape of a table, drawn while the server renders the real one.
 *
 * `/index` and `/decisions` are `force-dynamic` — every query string is a different reading, so
 * there is nothing to prerender and the browser waits on the server. Without a `loading.tsx` the
 * App Router leaves the OLD page on screen for that whole wait, which reads as a click that did
 * nothing: the reason to have this is the same reason the buttons felt broken.
 *
 * It is a skeleton, not a spinner. A spinner says "something is happening somewhere"; a skeleton
 * says "a table with this many columns is arriving here", so the layout does not jump when it
 * lands. Rows are sized from `--row-h`, the same token the real table uses, and the head keeps the
 * one `--rule-faint` hairline, so the swap moves text and nothing else.
 *
 * `--animate-fill` is the one skeleton animation the system has (§5.5's `cell-fill`): it blinks
 * step-wise rather than pulsing, because an instrument blinks. Under `prefers-reduced-motion` it
 * is not applied at all and the bars render at a flat low opacity, per §5.9.
 */
export function TableSkeleton({
  rows = 6,
  cols = 6,
  label = "Loading",
}: {
  rows?: number;
  cols?: number;
  label?: string;
}) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="w-full">
      <span className="sr-only">{label}</span>
      <div className="border-b border-rule-faint" aria-hidden="true">
        <div className="flex h-8 items-end gap-6 pb-1.5">
          {Array.from({ length: cols }).map((_, i) => (
            <div
              key={i}
              className="h-2 rounded-xs bg-graphic opacity-30 motion-safe:animate-(--animate-fill)"
              style={{ width: i === 0 ? "9rem" : "3.5rem", animationDelay: `${i * 60}ms` }}
            />
          ))}
        </div>
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div
          key={r}
          aria-hidden="true"
          className="flex items-center gap-6 border-b border-rule-faint/60 h-(--row-h)"
        >
          {Array.from({ length: cols }).map((_, c) => (
            <div
              key={c}
              className="h-2.5 rounded-xs bg-graphic opacity-25 motion-safe:animate-(--animate-fill)"
              style={{
                width: c === 0 ? "9rem" : "3.5rem",
                animationDelay: `${(r * cols + c) * 28}ms`,
              }}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
