import clsx from "clsx";
import { pts, signedPts } from "@/lib/format";

/**
 * A delta drawn against its own detection floor (docs/DESIGN-SYSTEM.md §4.8) — the whole `/movers`
 * page in one component, and the replacement for the entire green-up/red-down convention.
 *
 * The floor is a pair of `--graphic-faint` ticks; the delta is a bar from zero. If the bar does
 * not clear the ticks it is `--fg-faint` and labelled `WATCHING`. If it clears, it is
 * `--accent` and labelled `CALLED`. Direction is never coloured (§2.6 rule 3): it is a mono
 * glyph plus a sign, and the accent is earned by clearing the floor, not by pointing up.
 *
 * `signedPts` prints no sign for a delta that rounds to zero, so the glyph follows the printed
 * string rather than the raw value — the two symbols can never contradict each other the way
 * `−0.0 →` once did on /brands/asics.
 */
export function FloorGauge({
  delta,
  floor,
  label,
  scale,
  className,
}: {
  /** Change in share, signed. 0.021 prints as +2.1 points. */
  delta: number;
  /** Smallest change this panel could have called at 95%, in share. */
  floor: number;
  /** What is moving, e.g. "30-day change in choice share". Read by assistive tech only: in a
   *  table the column head already says it. */
  label: string;
  /** Half-width of the track's domain. Pass one value down a column so every gauge shares a
   *  ruler; omitted, each gauge sizes itself to whichever of delta/floor is larger. */
  scale?: number;
  className?: string;
}) {
  const printed = signedPts(delta);
  const directionless = !printed.startsWith("+") && !printed.startsWith("−");
  const glyph = directionless ? "—" : printed.startsWith("+") ? "▲" : "▼";
  const called = !directionless && Math.abs(delta) >= floor;

  const span = Math.max(scale ?? Math.max(Math.abs(delta), floor) * 1.35, 1e-6);
  const half = (n: number) => `${Math.min(50, (n / span) * 50).toFixed(2)}%`;
  const magnitude = half(Math.abs(delta));

  return (
    <div className={clsx("inline-flex items-center gap-2", className)}>
      <span className="num whitespace-nowrap text-n5 text-fg">
        <span aria-hidden className="font-mono text-[0.75em] leading-none">
          {glyph}
        </span>{" "}
        {printed}
      </span>

      <span aria-hidden className="relative block h-[9px] w-20 shrink-0">
        {/* zero */}
        <span className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-rule" />
        {/* the detection floor, both sides */}
        <span
          className="absolute inset-y-0 w-px bg-graphic-faint"
          style={{ left: `calc(50% - ${half(floor)})` }}
        />
        <span
          className="absolute inset-y-0 w-px bg-graphic-faint"
          style={{ left: `calc(50% + ${half(floor)})` }}
        />
        {/* the delta, from zero, accent only once it clears */}
        <span
          data-called={called}
          className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-xs bg-fg-faint data-[called=true]:bg-accent"
          style={
            printed.startsWith("−")
              ? { right: "50%", width: magnitude }
              : { left: "50%", width: magnitude }
          }
        />
      </span>

      <span className="readout text-rd-xs whitespace-nowrap">
        <span className={called ? "text-accent" : undefined}>{called ? "CALLED" : "WATCHING"}</span>
      </span>
      <span className="sr-only">
        {label}. Detection floor ±{pts(floor)} points.{" "}
        {called ? "This change clears the floor." : "This change does not clear the floor."}
      </span>
    </div>
  );
}
