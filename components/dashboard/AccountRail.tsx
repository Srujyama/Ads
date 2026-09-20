import { cn } from "@/lib/cn";
import { Readout } from "@/components/instrument/Readout";
import { count, pct, shortDate } from "@/lib/format";
import { getBenchmark, getBrandRecord } from "@/lib/metrics";

/**
 * The dashboard's 26px status line (DESIGN-SYSTEM.md §8.5).
 *
 * §8.5 draws it as the public `<ReadoutRail>` **plus** `ACCOUNT: ON · SCOPE: 1,284 DECISIONS`. The
 * public rail takes no children and lives in `components/instrument/`, so rather than widen a
 * component eighteen public routes depend on, the dashboard states its own line here — same 26px,
 * same `--z-footer`, same `blur(10px)` from §4.12's complete inventory, same `<Readout>` atom, and
 * the same four live gauges in the same order. Nothing here is a second design; it is the same
 * rail with the account's two fields in front of it.
 *
 * `GATES` is derived, exactly as the public rail derives it: a pilot method version has not cleared
 * `docs/05-failure-gates.md`, so the rail says HOLD in `--flag` — the one thing `--flag` ever means
 * is that the instrument caught a failure (§2.6 rule 4).
 *
 * Zero client JavaScript: nothing on this line needed JS to arrive.
 */
const FIELD = "border-r border-rule-faint px-3";

export function AccountRail({
  accountSlug,
  className,
}: {
  accountSlug: string;
  className?: string;
}) {
  const { meta, overall } = getBenchmark();
  const account = getBrandRecord(accountSlug);
  const passed = !/^pilot/i.test(meta.version);

  return (
    <div
      className={cn(
        "fixed inset-x-0 bottom-0 z-(--z-footer) h-(--readout-h) border-t border-rule-faint",
        "bg-page/80 backdrop-blur-[10px]",
        className,
      )}
    >
      <dl className="readout mx-auto flex h-full max-w-(--container-wide) items-center px-5 text-rd-xs whitespace-nowrap">
        <Readout
          k="ACCOUNT"
          v={(account?.brand.name ?? accountSlug).toUpperCase()}
          className={cn(FIELD, "pl-0")}
        />
        <Readout
          k="SCOPE"
          v={`${count(meta.validDecisionCount)} DECISIONS`}
          className={cn(FIELD, "hidden sm:flex")}
        />
        <Readout k="N_EFF" v={count(meta.effectiveN)} className={FIELD} />
        <Readout
          k="STABILITY"
          v={pct(overall.stability)}
          className={cn(FIELD, "hidden md:flex")}
        />

        <div className={cn("flex items-center gap-1.5", FIELD)}>
          <dt className="sr-only">Publication gates</dt>
          <dd className="flex items-center gap-1.5">
            <span
              aria-hidden
              className={cn(
                "animate-tick motion-reduce:animate-none",
                passed ? "text-accent" : "text-flag",
              )}
            >
              {"⏺"}
            </span>
            <span>GATES:</span>
            <span className={passed ? "text-accent" : "text-flag"}>{passed ? "PASS" : "HOLD"}</span>
          </dd>
        </div>

        <Readout
          k="AS OF"
          v={shortDate(meta.runDate)}
          className={cn(FIELD, "ml-auto hidden border-r-0 tabular-nums sm:flex")}
        />
      </dl>
    </div>
  );
}
