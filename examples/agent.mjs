#!/usr/bin/env node
// A whole Eyeball visit from an agent's side, in two calls. Node 24, no dependencies.
//
//   node examples/agent.mjs http://127.0.0.1:3100
//
// 1. Read the store's terms and its public key from /.well-known/eyeball.json.
// 2. Sign a visit for a boots errand and POST it to /api/v1/visit. The store answers with a signed slate.
// 3. Show the person the first sponsored listing, sign a report of that, and POST it to /api/v1/report.
// 4. Check the store's signature on the settlement against the key from step 1.

const base = (process.argv[2] ?? "http://127.0.0.1:3100").replace(/\/+$/, "");
const PROTOCOL = "eyeball/0.1";
const enc = new TextEncoder();

// The bytes that get signed: JSON with object keys sorted at every depth, undefined dropped.
// This must match lib/eyeball/crypto.ts canonical() exactly.
function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  return `{${Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`)
    .join(",")}}`;
}

const b64url = (bytes) => Buffer.from(bytes).toString("base64url");

async function hash(value) {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(canonical(value)));
  return Buffer.from(d).toString("hex");
}

async function signWith(privateKey, kid, payload) {
  const sig = await crypto.subtle.sign("Ed25519", privateKey, enc.encode(canonical(payload)));
  return { payload, kid, sig: b64url(new Uint8Array(sig)) };
}

async function verifyWith(jwk, signed) {
  const key = await crypto.subtle.importKey("jwk", { kty: "OKP", crv: "Ed25519", x: jwk.x }, { name: "Ed25519" }, false, ["verify"]);
  return crypto.subtle.verify("Ed25519", key, Buffer.from(signed.sig, "base64url"), enc.encode(canonical(signed.payload)));
}

async function call(path, body) {
  let res;
  try {
    res = await fetch(base + path, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined);
  } catch {
    throw new Error(`Couldn't reach the store at ${base}. Is it running?`);
  }
  const json = await res.json().catch(() => ({}));
  return { status: res.status, json };
}

const money = (n) => (n < 1 ? `${Math.round(n * 100)}¢` : `$${n.toFixed(2)}`);

async function main() {
  // Your agent's key. The private half never leaves this process; the store gets the public half.
  const { privateKey, publicKey } = await crypto.subtle.generateKey({ name: "Ed25519" }, false, ["sign", "verify"]);
  const kid = `example-agent-${b64url(crypto.getRandomValues(new Uint8Array(4)))}`;
  const key = { ...(await crypto.subtle.exportKey("jwk", publicKey)), kid };
  console.log(`Made a key for your agent: ${kid}.`);

  const terms = await call("/.well-known/eyeball.json");
  if (terms.status !== 200) throw new Error(`The store's terms came back ${terms.status}.`);
  const t = terms.json;
  const storeKey = t.keys.find((k) => k.kid === t.kid);
  if (!storeKey) throw new Error("The store's terms do not include its own key.");
  console.log(`${t.store} lets agents in for a toll of ${money(t.toll)}, or for carrying up to ${t.maxSponsored} sponsored listings.`);

  // Call 1: the visit.
  const request = await signWith(privateKey, kid, {
    protocol: PROTOCOL,
    visit: "",
    agent: "example-agent",
    kid,
    store: t.store,
    task: { category: "boots", text: "waterproof hiking boots", maxPrice: 150, size: 11, mustHave: ["waterproof"] },
    offer: "carry",
    at: new Date().toISOString(),
  });
  const visit = await call(t.visit, { request, key });
  if (!visit.json.slate) throw new Error(`The store refused this visit: ${visit.json.error ?? visit.status}.`);
  const slate = visit.json.slate;
  if (!(await verifyWith(storeKey, slate))) throw new Error("The slate's signature does not check out.");
  const s = slate.payload;
  if (s.outcome !== "admitted") throw new Error(`The store refused this visit: ${s.reason}.`);
  console.log(`Admitted as visit ${s.visit}. ${s.plain.length} plain results, ${s.sponsored.length} sponsored.`);

  const first = s.sponsored[0];
  if (first) console.log(`Showing your person: ${first.name}, $${first.price} (${first.label}, from ${first.advertiser}).`);
  else console.log("Nothing sponsored fit this errand. Showing plain results only.");

  // Call 2: the report of what you showed.
  const report = await signWith(privateKey, kid, {
    protocol: PROTOCOL,
    visit: s.visit,
    slate: await hash(slate),
    agent: "example-agent",
    kid,
    shown: first ? [first.id] : [],
    left_out: s.sponsored.slice(1).map((x) => ({ id: x.id, reason: "only one listing shown" })),
    bought: null,
    at: new Date().toISOString(),
  });
  const settled = await call(t.report, { slate, report, key });
  if (!settled.json.settlement) throw new Error(`The store would not settle: ${settled.json.error ?? settled.status}.`);
  const st = settled.json.settlement;
  const ok = await verifyWith(storeKey, st);
  if (!ok) throw new Error("The settlement's signature does not check out.");
  const p = st.payload;
  for (const c of p.charges) console.log(`  ${c.advertiser} paid ${money(c.amount)} for ${c.id}.`);
  console.log(`The store keeps ${money(p.store_keeps)}. Eyeball takes ${money(p.eyeball_fee)}.`);
  console.log(`Visit ${p.visit} settled for ${money(p.total)}. The store's signature checks out.`);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
