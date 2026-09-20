import clsx from "clsx";
import { count, pct, shortDate } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";
import { Readout } from "./Readout";

/**
 * One field of the rail.
 *
 * The spec draws these with `[&>div]:flex [&>div]:border-r` on the `<dl>`, but that compiles to
 * `.…​ > div` at specificity (0,1,1), which a child's own `hidden` (0,1,0) cannot beat — so the two
 * gauges that are supposed to drop on a phone would stay visible forever, and the rail would grow
 * the second line it is forbidden to grow. Same rules, applied per child, where `hidden sm:flex`
 * behaves the way everyone expects.
 */
const FIELD = "border-r border-rule-faint px-3";
/** `<Readout>` brings its own flex row; a hand-written field has to say so. */
const ROW = "flex items-center gap-1.5";

/**
 * The status line (DESIGN-SYSTEM.md §8.1): a 26px bar fixed to the bottom of every public route
 * carrying the LIVE GAUGES — `N_EFF 821 · STABILITY 72.8% · ⏺ GATES: HOLD · AS OF 18 SEP 2026`.
 *
 * The edition lives in the `<Dateline>` above the fold; these four update per scope and belong on
 * an instrument's status line. **It must never grow a second line** — below `sm` the rail keeps
 * `N_EFF` and `GATES` and the other two move behind a `⌄`, which is a `<details>` rather than a
 * drawer so the whole component stays a Server Component with zero client JS. Nothing in this file
 * renders a digit that needed JavaScript to arrive.
 *
 * `GATES` is derived, not asserted: `docs/05-failure-gates.md` is a set of publication gates, and a
 * pilot method version has not cleared them, so the rail says `HOLD` in `--flag` — the one thing
 * `--flag` ever means is that the instrument caught a failure (§2.6 rule 4) — and the single `⏺`
 * ticks at 1.1s `step-end`, a caret blink rather than a pulse. Pass `gatesPassed` to state it
 * explicitly once a run is gated for real.
 */
export function ReadoutRail({
  gatesPassed,
  className,
}: {
  gatesPassed?: boolean;
  className?: string;
}) {
  const { meta, overall } = getBenchmark();
  const passed = gatesPassed ?? !/^pilot/i.test(meta.version);

  const stability = pct(overall.stability);
  const asOf = shortDate(meta.runDate);

  return (
    <div
      className={clsx(
        "readout-rail fixed inset-x-0 bottom-0 z-(--z-footer) h-(--readout-h) border-t border-rule-faint bg-page/80 backdrop-blur-[10px]",
        className,
      )}
    >
      <dl className="readout mx-auto flex h-full max-w-(--container-wide) items-center px-5 text-rd-xs whitespace-nowrap">
        <Readout k="N_EFF" v={count(meta.effectiveN)} className={clsx(FIELD, "pl-0")} />
        <Readout k="STABILITY" v={stability} className={clsx(FIELD, "hidden sm:flex")} />

        <div className={clsx(ROW, FIELD)}>
          <dt className="sr-only">Publication gates</dt>
          <dd className="flex items-center gap-1.5">
            <span
              aria-hidden
              className={clsx(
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
          v={asOf}
          className={clsx(FIELD, "ml-auto hidden border-r-0 tabular-nums sm:flex")}
        />

        {/* The phone form: the two dropped gauges, still one tap away, still zero client JS. */}
        <div className={clsx(ROW, FIELD, "ml-auto border-r-0 sm:hidden")}>
          <dt className="sr-only">More instrument state</dt>
          <dd>
            <details className="relative">
              <summary className="interactive cursor-pointer list-none px-1 [&::-webkit-details-marker]:hidden">
                <span className="sr-only">Show stability and run date</span>
                <span aria-hidden>{"⌄"}</span>
              </summary>
              <dl className="absolute right-0 bottom-full mb-2 w-max rounded-md border border-rule bg-panel px-3 py-2 shadow-[var(--shadow-pop)]">
                <Readout k="STABILITY" v={stability} />
                <Readout k="AS OF" v={asOf} className="mt-1 tabular-nums" />
              </dl>
            </details>
          </dd>
        </div>
      </dl>
    </div>
  );
}
