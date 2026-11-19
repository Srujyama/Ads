import clsx from "clsx";
import type { ReactNode } from "react";

/**
 * One label/value row — the atom the readout rail, the gate panel and every instrument
 * caption are built from (docs/DESIGN-SYSTEM.md §6.2).
 *
 * Markup is a `<div>` wrapping a `<dt>`/`<dd>` pair, so a run of these is a real description
 * list. It must live inside a `<dl>`: the readout rail's own child selectors
 * (`[&>div]:border-r`, §8.1) depend on that wrapper existing.
 *
 * `readout` sits on the WRAPPER, not on the value. Both halves then inherit
 * `--fg-caption` (12.93:1) — one step STRONGER than `--fg-secondary`, which is §2.2's
 * caption inversion — and a tone class on the `<dd>` beats that inheritance with its own
 * declaration rather than having to win a utility-order fight against `@utility readout`.
 */
export type ReadoutTone = "neutral" | "accent" | "flag";

/** Rule 2 of the colour contract: accent means measured / called / live, and nothing else. */
const TONE: Record<ReadoutTone, string> = {
  neutral: "",
  accent: "text-accent",
  flag: "text-flag",
};

export function Readout({
  k,
  v,
  tone = "neutral",
  className,
}: {
  k: string;
  v: ReactNode;
  tone?: ReadoutTone;
  className?: string;
}) {
  return (
    <div className={clsx("readout flex items-center gap-1.5", className)}>
      <dt className="text-rd-xs">{k}</dt>
      <dd className={clsx("text-rd-xs tabular-nums", TONE[tone])}>{v}</dd>
    </div>
  );
}
