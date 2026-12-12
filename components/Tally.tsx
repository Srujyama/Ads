"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Ticket, STATE_WORDS } from "./Ticket";
import type { State } from "@/lib/eyeball/sim";

export type TallyVisit = { id: string; state: State; label: string };

export function Tally({ visits, follow = true }: { visits: TallyVisit[]; follow?: boolean }) {
  const [now, setNow] = useState<string | null>(null);
  useEffect(() => {
    if (!follow) return;
    const on = (e: Event) => setNow((e as CustomEvent<string>).detail);
    window.addEventListener("eyeball:now", on);
    return () => window.removeEventListener("eyeball:now", on);
  }, [follow]);
  return (
    <div className="tally" role="list" aria-label={`${visits.length} visits`}>
      {visits.map((v) => (
        <Link key={v.id} role="listitem" href={`/visits/${v.id}`} className={v.id === now ? "is-now" : undefined} aria-label={v.label} title={v.label}>
          <Ticket state={v.state} size={24} />
        </Link>
      ))}
    </div>
  );
}

export function Key({ counts }: { counts: Record<State, number> }) {
  const order: State[] = ["bought", "carried", "toll", "dropped", "turned"];
  return (
    <ul className="key">
      {order.map((s) => (
        <li key={s}>
          <Ticket state={s} size={20} />
          <b className={s === "turned" || s === "dropped" ? "" : "paid"}>{counts[s]}</b>
          <span>{STATE_WORDS[s]}</span>
        </li>
      ))}
    </ul>
  );
}
