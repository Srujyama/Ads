/**
 * The live store endpoint: what Halden Goods' door does with a real request from any agent.
 * The same rules as the made-up day (sim.decide), with real signature checks on the way in.
 */
import { sign, verify, type Signed } from "./crypto";
import { hash, PROTOCOL, type Report, type Slate, type VisitRequest, agentKid } from "./protocol";
import { decide } from "./sim";
import { AGENTS, CATALOGUE, ERRANDS, EYEBALL_FEE, STORE, TERMS_DEFAULT, type Agent, type Task } from "./world";
import { keyFor } from "./crypto";

export type Problem = { status: number; error: string };

async function keyForRequest(kid: string, presented?: JsonWebKey): Promise<JsonWebKey | null> {
  const known = AGENTS.find((a) => a.signed && agentKid(a.id) === kid);
  if (known) return (await keyFor(kid)).publicJwk;
  // An agent the store has not met may present its own key. The signature still has to check out.
  if (presented && presented.kty === "OKP" && presented.crv === "Ed25519" && typeof presented.x === "string") return presented;
  return null;
}

function validTask(t: unknown): t is Task {
  if (!t || typeof t !== "object") return false;
  const x = t as Record<string, unknown>;
  return (
    ERRANDS.some((e) => e.category === x.category) &&
    typeof x.maxPrice === "number" && x.maxPrice > 0 && x.maxPrice < 100000 &&
    (x.size === undefined || (typeof x.size === "number" && x.size > 0 && x.size < 20)) &&
    Array.isArray(x.mustHave) && x.mustHave.every((f) => typeof f === "string") && x.mustHave.length <= 6 &&
    typeof x.text === "string" && x.text.length <= 200
  );
}

let counter = 0;

export async function admit(body: unknown): Promise<{ slate: Signed<Slate> } | Problem> {
  const b = body as { request?: Signed<VisitRequest>; key?: JsonWebKey } | null;
  const req = b?.request;
  if (!req || typeof req !== "object" || !req.payload) return { status: 400, error: "Send { request: { payload, kid, sig } }." };
  const p = req.payload;
  if (p.protocol !== PROTOCOL) return { status: 400, error: `This door speaks ${PROTOCOL}.` };
  if (p.store !== STORE.id) return { status: 400, error: `This is ${STORE.id}.` };
  if (!validTask(p.task)) return { status: 400, error: "The task needs a category, a maxPrice, mustHave and text." };
  if (p.offer !== "carry" && p.offer !== "toll") return { status: 400, error: "offer is carry or toll." };

  const minute = new Date().getUTCHours() * 60 + new Date().getUTCMinutes();
  const visitId = `live-${Date.now().toString(36)}-${(counter++).toString(36)}`;

  const pub = req.sig && req.kid ? await keyForRequest(req.kid, b?.key) : null;
  const signedOk = pub ? await verify(req, pub) : false;

  const known = AGENTS.find((a) => agentKid(a.id) === req.kid);
  const profile: Agent = {
    ...(known ?? AGENTS[0]),
    id: known?.id ?? (p.agent || "new-agent"),
    name: known?.name ?? (p.agent || "new agent"),
    signed: signedOk,
    mode: p.offer,
    maxToll: p.offer === "toll" ? 1 : 0,
    overLimit: "carry",
    priceTolerance: known?.priceTolerance ?? 9,
  };
  const v = decide(0, minute, profile, p.task, TERMS_DEFAULT, 1);

  const slate: Slate = {
    protocol: PROTOCOL,
    visit: visitId,
    request: await hash(req),
    store: STORE.id,
    kid: STORE.kid,
    outcome: v.state === "turned" ? "refused" : "admitted",
    reason: v.state === "turned" ? (req.sig ? "the signature does not match the key" : "request carries no agent signature") : undefined,
    basis: v.state === "turned" ? undefined : v.paidBy === "toll" ? "toll" : "carry",
    toll: v.paidBy === "toll" ? TERMS_DEFAULT.toll : undefined,
    plain: v.state === "turned" ? [] : v.organic.filter((id) => !v.sponsored.includes(id)).slice(0, 3).map(item),
    sponsored: v.paidBy === "toll" ? [] : v.sponsored.map((id) => ({ ...item(id), label: "Sponsored", advertiser: CATALOGUE.find((x) => x.id === id)!.brand })),
    at: new Date().toISOString(),
  };
  return { slate: await sign(STORE.kid, slate) };
}

function item(id: string) {
  const p = CATALOGUE.find((x) => x.id === id)!;
  return { id: p.id, name: `${p.brand} ${p.name}`, price: p.price, features: p.features };
}

export type Settlement = {
  protocol: string;
  visit: string;
  report: string;
  basis: "carry" | "toll";
  charges: { id: string; advertiser: string; amount: number }[];
  total: number;
  store_keeps: number;
  eyeball_fee: number;
  at: string;
};

/** Check both signatures and that the report only claims listings the slate offered, then settle. */
export async function settle(body: unknown): Promise<{ settlement: Signed<Settlement> } | Problem> {
  const b = body as { slate?: Signed<Slate>; report?: Signed<Report>; key?: JsonWebKey } | null;
  if (!b?.slate?.payload || !b?.report?.payload) return { status: 400, error: "Send { slate, report }, both signed." };
  if (!(await verify(b.slate, (await keyFor(STORE.kid)).publicJwk))) return { status: 422, error: "That slate was not signed by this store." };
  const r = b.report.payload;
  const pub = await keyForRequest(b.report.kid, b.key);
  if (!pub || !(await verify(b.report, pub))) return { status: 422, error: "The report's signature does not check out." };
  if (r.visit !== b.slate.payload.visit) return { status: 422, error: "The report is for a different visit." };
  if (r.slate !== (await hash(b.slate))) return { status: 422, error: "The report names a different slate." };
  const offered = new Set(b.slate.payload.sponsored.map((s) => s.id));
  const extra = r.shown.find((id) => !offered.has(id));
  if (extra) return { status: 422, error: `${extra} was not in this slate's sponsored listings.` };

  const basis = b.slate.payload.basis ?? "carry";
  const sponsoredIds = b.slate.payload.sponsored.map((s) => s.id);
  const charges = r.shown.map((id) => {
    const p = CATALOGUE.find((x) => x.id === id)!;
    const next = CATALOGUE.filter((x) => sponsoredIds.includes(x.id) && x.bid! < p.bid!).sort((x, y) => y.bid! - x.bid!)[0];
    const amount = Math.round(Math.min(p.bid!, Math.max(TERMS_DEFAULT.floor, (next?.bid ?? 0) + 0.01)) * 100) / 100;
    return { id, advertiser: p.brand, amount };
  });
  const total = basis === "toll" ? (b.slate.payload.toll ?? 0) : Math.round(charges.reduce((s, c) => s + c.amount, 0) * 100) / 100;
  const settlement: Settlement = {
    protocol: PROTOCOL,
    visit: r.visit,
    report: await hash(b.report),
    basis,
    charges: basis === "toll" ? [] : charges,
    total,
    store_keeps: Math.round(total * (1 - EYEBALL_FEE) * 100) / 100,
    eyeball_fee: Math.round(total * EYEBALL_FEE * 100) / 100,
    at: new Date().toISOString(),
  };
  return { settlement: await sign(STORE.kid, settlement) };
}
