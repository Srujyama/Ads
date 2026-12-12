import { describe, expect, test } from "vitest";
import { sign, verify, keyFor } from "@/lib/eyeball/crypto";
import { receiptsFor, agentKid, hash, PROTOCOL } from "@/lib/eyeball/protocol";
import { admit, settle } from "@/lib/eyeball/live";
import { simulateDay, summarise, today, fits } from "@/lib/eyeball/sim";
import { STORE, product, TERMS_DEFAULT } from "@/lib/eyeball/world";

describe("the day", () => {
  test("is the same every time", () => {
    expect(summarise(simulateDay())).toEqual(summarise(today()));
  });
  test("counts add up", () => {
    const s = summarise(today());
    expect(s.carried + s.toll + s.dropped + s.turned).toBe(s.visits);
    expect(s.paid).toBe(s.carried + s.toll);
    expect(s.fromListings + s.fromTolls).toBeCloseTo(s.earned, 2);
  });
  test("an agent never shows a listing that breaks its person's limits", () => {
    for (const v of today()) for (const id of v.shown) expect(fits(product(id), v.task)).toBeNull();
  });
  test("filling slots by bid alone leaves more listings out", () => {
    const byFit = summarise(simulateDay());
    const byBid = summarise(simulateDay({ ...TERMS_DEFAULT, fill: "bid" }));
    expect(byBid.carried).toBeLessThan(byFit.carried);
  });
  test("a higher toll sends the toll-only agent away", () => {
    expect(summarise(simulateDay({ ...TERMS_DEFAULT, toll: 0.5 })).turnedToll).toBeGreaterThan(0);
  });
});

describe("receipts", () => {
  test("verify, and break when a word changes", async () => {
    const v = today().find((x) => x.state === "carried")!;
    const r = await receiptsFor(v);
    expect(await verify(r.slate, r.keys[STORE.kid])).toBe(true);
    expect(await verify(r.report!, r.keys[agentKid(v.agentId)])).toBe(true);
    const forged = { ...r.slate, payload: { ...r.slate.payload, sponsored: [] } };
    expect(await verify(forged, r.keys[STORE.kid])).toBe(false);
    expect(r.report!.payload.slate).toBe(await hash(r.slate));
  });
});

describe("the live door", () => {
  const task = { category: "boots" as const, text: "waterproof hiking boots", maxPrice: 150, size: 10, mustHave: ["waterproof"] };
  const req = (kid: string) => ({ protocol: PROTOCOL, visit: "x", agent: "lark", kid, store: STORE.id, task, offer: "carry" as const, at: "2026-12-05T10:00:00Z" });

  test("refuses an unsigned request", async () => {
    const out = await admit({ request: { payload: req(""), kid: null, sig: null } });
    expect("slate" in out && out.slate.payload.outcome).toBe("refused");
  });

  test("admits, then settles what was shown", async () => {
    const kid = agentKid("lark");
    const out = await admit({ request: await sign(kid, req(kid)) });
    if (!("slate" in out)) throw new Error(out.error);
    expect(out.slate.payload.outcome).toBe("admitted");
    const shown = out.slate.payload.sponsored.slice(0, 1).map((s) => s.id);
    expect(shown.length).toBe(1);
    const report = await sign(kid, { protocol: PROTOCOL, visit: out.slate.payload.visit, slate: await hash(out.slate), agent: "lark", kid, shown, left_out: [], bought: null, at: "now" });
    const s = await settle({ slate: out.slate, report });
    if (!("settlement" in s)) throw new Error(s.error);
    expect(s.settlement.payload.total).toBeGreaterThan(0);
    expect(await verify(s.settlement, (await keyFor(STORE.kid)).publicJwk)).toBe(true);
  });

  test("will not pay for a listing the slate never offered", async () => {
    const kid = agentKid("lark");
    const out = await admit({ request: await sign(kid, req(kid)) });
    if (!("slate" in out)) throw new Error(out.error);
    const report = await sign(kid, { protocol: PROTOCOL, visit: out.slate.payload.visit, slate: await hash(out.slate), agent: "lark", kid, shown: ["cairn-family"], left_out: [], bought: null, at: "now" });
    const s = await settle({ slate: out.slate, report });
    expect("error" in s && s.status).toBe(422);
  });
});
