import clsx from "clsx";

/**
 * What a published cell actually rests on (docs/DESIGN-SYSTEM.md §6.2, §4.7).
 *
 *   measured — estimated from this run's own decisions. The one thing the accent may mean.
 *   implied  — derived from measured quantities, not observed directly.
 *   carried  — carried forward from an earlier run and not remeasured, so it gets the HATCH:
 *              the instrument cannot see this at this run's granularity.
 *
 * A report table's `basis: carried` cells hatch for the same reason the funnel's *Bought* stage
 * does, and that is the point of having one pattern with five uses.
 */
export type Basis = "measured" | "implied" | "carried";

const BASIS: Record<Basis, { label: string; tone?: string; title: string; hatched?: boolean }> = {
  measured: {
    label: "MEASURED",
    tone: "text-accent",
    title: "Estimated from this run's own decisions.",
  },
  implied: {
    label: "IMPLIED",
    title: "Derived from measured quantities rather than observed directly.",
  },
  carried: {
    label: "CARRIED",
    hatched: true,
    title: "Carried forward from an earlier run and not remeasured in this one.",
  },
};

export function BasisBadge({ basis, className }: { basis: Basis; className?: string }) {
  const spec = BASIS[basis];
  return (
    <span
      title={spec.title}
      className={clsx(
        "readout relative isolate inline-flex items-center rounded-xs border border-rule px-1.5 py-px text-rd-xs",
        spec.hatched && "unmeasured",
        className,
      )}
    >
      <span className={spec.tone}>{spec.label}</span>
    </span>
  );
}
