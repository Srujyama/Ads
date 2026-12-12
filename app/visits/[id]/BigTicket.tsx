import type { State } from "@/lib/eyeball/sim";
import s from "./ticket.module.css";

const TOP = "M2 1.5h18a1 1 0 0 1 1 1V14a3 3 0 0 0 0 6v4.5H1V20a3 3 0 0 0 0-6V2.5a1 1 0 0 1 1-1z";
const TOP_CLIPPED = "M2 1.5h11l8 8V14a3 3 0 0 0 0 6v4.5H1V20a3 3 0 0 0 0-6V2.5a1 1 0 0 1 1-1z";
const STUB = "M1 24.5h20v7a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1z";
const CORNER = "M13 1.5h7a1 1 0 0 1 1 1v7z";
const TORN_TOP = "M2 1.5h18a1 1 0 0 1 1 1V14l-3 1.6-3.4-1.8-3.6 2-3.4-1.8L4 15.6 1 14V2.5a1 1 0 0 1 1-1z";
const TORN_BOTTOM = "M1 18.4l3-1.6 3.6 2 3.4-1.8 3.6 2 3.4-1.8 3 1.6v13.1a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1z";

/**
 * The visit's ticket, large. It drops onto the counter, takes its punch (a brass hole when it
 * carried listings, the clipped corner for a toll, a tear when it was turned away), and its stub
 * swings open over the printer that feeds out the receipts below.
 */
export function BigTicket({ state, label }: { state: State; label: string }) {
  if (state === "turned") {
    return (
      <svg className={`${s.ticket} ${s.turned}`} viewBox="-3 -4 28 42" role="img" aria-label={label}>
        <g className={s.drop}>
          <path className={s.tornA} d={TORN_TOP} />
          <path className={s.tornB} d={TORN_BOTTOM} />
        </g>
      </svg>
    );
  }
  const solid = state === "bought";
  const punched = state === "carried" || state === "bought";
  return (
    <svg className={`${s.ticket} ${s[state]}`} viewBox="-3 -4 28 42" role="img" aria-label={label}>
      <g className={s.drop}>
        <g className={s.stub}>
          <path d={STUB} className={solid ? s.fillInk : s.fillCard} />
          <path d="M4 28.5h14" className={s.rule} />
        </g>
        <path d={state === "toll" ? TOP_CLIPPED : TOP} className={solid ? s.fillInk : s.fillCard} />
        <path d="M2.5 24.5h17" className={s.perf} />
        <path d="M5 19.5h12M5 21.5h8" className={solid ? s.ruleDark : s.rule} />
        {punched && <circle className={s.hole} cx="11" cy="9" r="3.4" />}
        {state === "toll" && (
          <>
            <path className={s.corner} d={CORNER} />
            <path className={s.cut} d="M13 1.5l8 8" pathLength={1} />
          </>
        )}
      </g>
    </svg>
  );
}
