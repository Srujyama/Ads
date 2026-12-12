import type { State } from "@/lib/eyeball/sim";

/** One agent visit. The punch says how it paid; brass means money changed hands. */
export function Ticket({ state, size = 22, title, className }: { state: State; size?: number; title?: string; className?: string }) {
  const h = (size * 34) / 22;
  const outline = "M2 1.5h18a1 1 0 0 1 1 1V14a3 3 0 0 0 0 6v11.5a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V20a3 3 0 0 0 0-6V2.5a1 1 0 0 1 1-1z";
  const clipped = "M2 1.5h11l8 8V14a3 3 0 0 0 0 6v11.5a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V20a3 3 0 0 0 0-6V2.5a1 1 0 0 1 1-1z";
  const sw = size < 40 ? 1.4 : 1.2;
  return (
    <svg className={`ticket t-${state} ${className ?? ""}`} width={size} height={h} viewBox="0 0 22 34" role={title ? "img" : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      {state === "turned" ? (
        <g stroke="var(--bad)" strokeWidth={sw} fill="var(--paper)" strokeLinejoin="round">
          <path d="M2 1.5h18a1 1 0 0 1 1 1V14l-3 1.6-3.4-1.8-3.6 2-3.4-1.8L4 15.6 1 14V2.5a1 1 0 0 1 1-1z" transform="translate(-0.6 -1.6) rotate(-6 11 9)" />
          <path d="M1 18.4l3-1.6 3.6 2 3.4-1.8 3.6 2 3.4-1.8 3 1.6v13.1a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1z" transform="translate(0.6 1.4) rotate(5 11 25)" />
        </g>
      ) : (
        <>
          <path d={state === "toll" ? clipped : outline} fill={state === "bought" ? "var(--ink)" : "var(--paper)"} stroke={state === "dropped" ? "var(--muted)" : "var(--ink)"} strokeWidth={sw} strokeLinejoin="round" />
          <path d="M5 24.5h12" stroke={state === "bought" ? "var(--paper)" : "var(--line-strong)"} strokeWidth="1" strokeDasharray="1.5 1.5" />
          {state === "toll" && <path d="M13 1.5l8 8" stroke="var(--brass)" strokeWidth="1.8" strokeLinecap="round" />}
          {(state === "carried" || state === "bought") && <circle cx="11" cy="9" r="3.4" fill="var(--hole)" stroke="var(--brass)" strokeWidth="1.3" />}
        </>
      )}
    </svg>
  );
}

export const STATE_WORDS: Record<State, string> = {
  bought: "Bought it",
  carried: "Carried your listing",
  toll: "Paid the toll",
  dropped: "Came free",
  turned: "Turned away",
};
