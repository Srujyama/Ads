import type { ReactNode } from "react";
import type { Basis } from "@/components/instrument/BasisBadge";
import { cn } from "@/lib/cn";
import type { Report, ReadingBasis } from "@/lib/reports";

/**
 * WHERE A PUBLISHED NUMBER CAME FROM, DRAWN RATHER THAN ASSERTED (docs/DESIGN-SYSTEM.md §4.7, §6.2).
 *
 * `lib/reports.ts` opens with the reason this file exists: only the live cycle is a capture, every
 * earlier edition is generated backwards from it, and `basis` is a first-class field precisely so
 * that fact can never be lost between the module and the page. A `carried` reading is one the
 * instrument did not see at this cycle's granularity, which is the same claim the funnel's *Bought*
 * stage and the substitution-matrix diagonal make — so it takes the same hatch, and it takes it on
 * the CELL, not only on a badge beside it. A reader who ignores the badge still cannot read a
 * hatched number as a measurement.
 *
 * The numeral is punched out of the diagonals in `--surface-band`, the colour the hatch is painted
 * on. That is the HTML twin of the halo `<Unmeasured>` paints under its own label in SVG, and it is
 * what keeps 1px lines from running through the counters of a tabular figure.
 */

/**
 * An edition's own basis in the three words every other surface uses.
 *
 * `Report["basis"]` is `captured | reconstructed` — a fact about the CYCLE — and `BasisBadge` takes
 * `measured | implied | carried`, a fact about a READING. They are the same distinction at two
 * scales, and `instrumentAt()` in lib/reports.ts already maps it this way for the readings inside a
 * reconstructed edition (`isCurrent ? "measured" : "carried"`). Mapping it once, here, is what stops
 * the archive and the edition disagreeing about what a rebuilt week is.
 */
export const EDITION_BASIS: Record<Report["basis"], Basis> = {
  captured: "measured",
  reconstructed: "carried",
};

/**
 * A published reading. Hatched when its basis is `carried`, plain otherwise.
 *
 * `className` lands on the numeral in both branches, so a caller sets the rung (`text-n4` in a
 * panel, `text-n5` in a row) once and the hatch follows it.
 */
export function Reading({
  basis,
  className,
  children,
}: {
  basis: ReadingBasis;
  className?: string;
  children: ReactNode;
}) {
  const numeral = <span className={cn("num text-n5 text-fg", className)}>{children}</span>;
  if (basis !== "carried") return numeral;

  return (
    <span className="unmeasured inline-flex items-center rounded-xs p-0.5 align-middle">
      <span className="bg-band px-1">{numeral}</span>
    </span>
  );
}
