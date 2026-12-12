/** Shapes the day for the components. Pure functions: safe on the server and in the browser. */
import { clock, type Visit, type State } from "./sim";
import { agent, CATALOGUE } from "./world";

/** One visit as a row of the day: its id, what happened, and the words for it. */
export type TallyVisit = { id: string; state: State; label: string };

const STATE_LABEL: Record<State, string> = {
  bought: "bought a sponsored listing",
  carried: "carried a sponsored listing",
  toll: "paid the toll",
  dropped: "came free",
  turned: "turned away",
};

export function errandLine(v: Visit) {
  return `${v.task.text}${v.task.size ? `, size ${v.task.size}` : ""}, up to $${v.task.maxPrice}`;
}

export function toTally(v: Visit): TallyVisit {
  return { id: v.id, state: v.state, label: `${clock(v.minute)}, ${agent(v.agentId).name}, ${STATE_LABEL[v.state]}` };
}

export function counts(day: Visit[]): Record<State, number> {
  const c: Record<State, number> = { bought: 0, carried: 0, toll: 0, dropped: 0, turned: 0 };
  for (const v of day) c[v.state]++;
  return c;
}

export function productLabel(id: string) {
  const p = CATALOGUE.find((x) => x.id === id)!;
  return `${p.brand} ${p.name}`;
}

export function dollars(n: number) {
  return n < 1 ? `${Math.round(n * 100)}¢` : `$${n.toFixed(2)}`;
}
