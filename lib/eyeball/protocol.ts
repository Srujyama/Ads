/**
 * The four Eyeball messages. A store publishes its terms; an agent sends a signed visit; the store
 * answers with a signed slate (plain results and labelled sponsored listings); the agent signs a
 * report of what it showed its person. The two signatures are the receipt both sides keep.
 */
import { canonical, keyFor, sign, type Signed } from "./crypto";
import { CATALOGUE, EYEBALL_FEE, STORE, agent as agentById, type Task, type Terms, TERMS_DEFAULT } from "./world";
import type { Visit } from "./sim";

export const PROTOCOL = "eyeball/0.1";
const DAY = "2026-12-05";

export type TermsDoc = {
  protocol: string;
  store: string;
  kid: string;
  toll: number;
  floor: number;
  maxSponsored: number;
  labels: "required";
  fee: number;
};

export type VisitRequest = {
  protocol: string;
  visit: string;
  agent: string;
  kid: string;
  store: string;
  task: Task;
  offer: "carry" | "toll";
  at: string;
};

export type SlateItem = { id: string; name: string; price: number; features: string[] };
export type Slate = {
  protocol: string;
  visit: string;
  request: string; // sha-256 of the signed request's canonical bytes
  store: string;
  kid: string;
  outcome: "admitted" | "refused";
  reason?: string;
  basis?: "carry" | "toll";
  toll?: number;
  plain: SlateItem[];
  sponsored: (SlateItem & { label: string; advertiser: string })[];
  at: string;
};

export type Report = {
  protocol: string;
  visit: string;
  slate: string; // sha-256 of the signed slate
  agent: string;
  kid: string;
  shown: string[];
  left_out: { id: string; reason: string }[];
  bought: string | null;
  at: string;
};

export function termsDoc(terms: Terms = TERMS_DEFAULT): TermsDoc {
  return { protocol: PROTOCOL, store: STORE.id, kid: STORE.kid, toll: terms.toll, floor: terms.floor, maxSponsored: terms.maxSponsored, labels: "required", fee: EYEBALL_FEE };
}

export function agentKid(agentId: string) {
  return `${agentId}-agent-2026`;
}

export async function hash(value: unknown): Promise<string> {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical(value)));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function item(id: string): SlateItem {
  const p = CATALOGUE.find((x) => x.id === id)!;
  return { id: p.id, name: `${p.brand} ${p.name}`, price: p.price, features: p.features };
}

function stamp(minute: number, plusSeconds = 0) {
  const total = minute * 60 + plusSeconds;
  const h = String(Math.floor(total / 3600)).padStart(2, "0");
  const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
  const s = String(total % 60).padStart(2, "0");
  return `${DAY}T${h}:${m}:${s}Z`;
}

export type ReceiptSet = {
  request: Signed<VisitRequest> | { payload: VisitRequest; kid: null; sig: null };
  slate: Signed<Slate>;
  report: Signed<Report> | null;
  keys: Record<string, JsonWebKey>;
};

/** Every signed message for one visit of the made-up day. An unsigned bot's request carries no signature. */
export async function receiptsFor(v: Visit, terms: Terms = TERMS_DEFAULT): Promise<ReceiptSet> {
  const a = agentById(v.agentId);
  const offer: "carry" | "toll" = v.paidBy === "toll" || (a.mode === "toll" && v.state === "turned") ? "toll" : "carry";
  const req: VisitRequest = { protocol: PROTOCOL, visit: v.id, agent: a.id, kid: a.signed ? agentKid(a.id) : "", store: STORE.id, task: v.task, offer, at: stamp(v.minute) };
  const request = a.signed ? await sign(agentKid(a.id), req) : { payload: req, kid: null, sig: null };

  const refused = v.state === "turned";
  const slatePayload: Slate = {
    protocol: PROTOCOL,
    visit: v.id,
    request: await hash(request),
    store: STORE.id,
    kid: STORE.kid,
    outcome: refused ? "refused" : "admitted",
    reason: refused ? (v.turnedFor === "unsigned" ? "request carries no agent signature" : `toll is ${terms.toll}, over the agent's limit`) : undefined,
    basis: refused ? undefined : v.paidBy === "toll" ? "toll" : "carry",
    toll: v.paidBy === "toll" ? terms.toll : undefined,
    plain: refused ? [] : v.organic.filter((id) => !v.sponsored.includes(id)).slice(0, 3).map(item),
    sponsored: refused || v.paidBy === "toll" ? [] : v.sponsored.map((id) => {
      const p = CATALOGUE.find((x) => x.id === id)!;
      return { ...item(id), label: "Sponsored", advertiser: p.brand };
    }),
    at: stamp(v.minute, 1),
  };
  const slate = await sign(STORE.kid, slatePayload);

  let report: Signed<Report> | null = null;
  if (!refused) {
    report = await sign(agentKid(a.id), {
      protocol: PROTOCOL,
      visit: v.id,
      slate: await hash(slate),
      agent: a.id,
      kid: agentKid(a.id),
      shown: v.shown,
      left_out: v.dropped.map((d) => ({ id: d.productId, reason: d.reason })),
      bought: v.bought,
      at: stamp(v.minute, 40),
    });
  }

  const keys: Record<string, JsonWebKey> = { [STORE.kid]: (await keyFor(STORE.kid)).publicJwk };
  if (a.signed) keys[agentKid(a.id)] = (await keyFor(agentKid(a.id))).publicJwk;
  return { request, slate, report, keys };
}

export async function allPublicKeys(): Promise<JsonWebKey[]> {
  const kids = [STORE.kid, ...["lark", "orbit", "basil", "ferry", "quill"].map(agentKid)];
  return Promise.all(kids.map(async (k) => (await keyFor(k)).publicJwk));
}
