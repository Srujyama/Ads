import { arrow, intervalNote, signedPts } from "@/lib/format";

/**
 * A change with its significance state.
 *
 * Direction is carried by the arrow and the sign as well as by colour, and an insignificant change
 * is labelled as such rather than quietly styled the same as a real one. Showing a movement we are
 * declining to call is the restraint that makes the movements we do call credible.
 */
export function DeltaFlag({
  value,
  significant,
  halfWidth,
  window: windowLabel = "30d",
}: {
  value: number;
  significant?: boolean;
  halfWidth?: number;
  window?: string;
}) {
  const direction = value > 0.0005 ? "up" : value < -0.0005 ? "down" : "flat";
  const tone = significant === false ? "flat" : direction;

  return (
    <span className={`delta delta--${tone}`}>
      {/* Arrow and figure are one unit, so a dense table can stack the caveat beneath them without
          orphaning the arrow on a line of its own. */}
      <span className="delta__main">
        <span className="delta__arrow" aria-hidden="true">
          {arrow(value)}
        </span>
        {signedPts(value)}
      </span>
      <span className="delta__note">
        {windowLabel}
        {halfWidth !== undefined ? ` ${intervalNote(halfWidth)}` : ""}
        {significant === false ? " · too small to call" : ""}
      </span>
    </span>
  );
}
