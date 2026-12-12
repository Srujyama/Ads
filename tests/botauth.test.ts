import { describe, expect, test } from "vitest";
import { keysFromDirectory, parseSignature, parseSignatureInput, signRequest, signatureBase, signatureMatches, thumbprint, verifyBot, type BotRequest, type Jwk } from "@/lib/botauth/verify";

/* The example Ed25519 key from RFC 9421, appendix B.1.4. It is public, printed in the RFC, and guards nothing. */
const KEY: Jwk = { kty: "OKP", crv: "Ed25519", kid: "test-key-ed25519", x: "JrQLj5P_89iXES9-vFgrIy29clF9CC_oPPsw3c5D0bs" };
const PRIVATE: Jwk = { ...KEY, d: "n4Ni-HpISpVObnQMW0wOhCKROaIKqKtW_2ZYb2p9KcU" };
const KEYID = "poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U";

describe("RFC 9421, appendix B.2.6", () => {
  const req: BotRequest = {
    method: "POST", authority: "example.com", path: "/foo?param=Value&Pet=dog",
    headers: { Host: "example.com", Date: "Tue, 20 Apr 2021 02:07:55 GMT", "Content-Type": "application/json", "Content-Length": "18" },
  };
  const inputHeader = 'sig-b26=("date" "@method" "@path" "@authority" "content-type" "content-length");created=1618884473;keyid="test-key-ed25519"';
  const signatureHeader = "sig-b26=:wqcAqbmYJ2ji2glfAMaRy4gruYYnx2nEFN2HN6jrnDnQCK1u02Gb04v9EDgwUPiu4A0w6vuQv5lIp5WPpBKRCw==:";
  const [input] = parseSignatureInput(inputHeader);

  test("builds the RFC's signature base, line for line", () => {
    expect(signatureBase(req, input)).toBe([
      '"date": Tue, 20 Apr 2021 02:07:55 GMT',
      '"@method": POST',
      '"@path": /foo',
      '"@authority": example.com',
      '"content-type": application/json',
      '"content-length": 18',
      '"@signature-params": ("date" "@method" "@path" "@authority" "content-type" "content-length");created=1618884473;keyid="test-key-ed25519"',
    ].join("\n"));
  });
  test("accepts the RFC's signature, and refuses it on a changed request", () => {
    const signature = parseSignature(signatureHeader).get("sig-b26")!;
    expect(signatureMatches(req, input, signature, KEY)).toBe(true);
    expect(signatureMatches({ ...req, method: "GET" }, input, signature, KEY)).toBe(false);
    expect(signatureMatches({ ...req, path: "/bar" }, input, signature, KEY)).toBe(false);
  });
});

/* The three Ed25519 examples in draft-meunier-web-bot-auth-architecture-05, appendix A.2. */
const NOW = 1735689700;
const plain: BotRequest = {
  method: "GET", authority: "example.com", path: "/path/to/resource",
  headers: {
    "Signature-Input": 'sig1=("@authority");created=1735689600;keyid="poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U";alg="ed25519";expires=4889289600;nonce="g0iqFa9e1ffijlyOScDkXpfSmTbYpRNSGPJrQ1It20ahwgzB3jOUcdgLgFxUg7RMtW4V8IILaKKtA+YuSyIgJQ==";tag="web-bot-auth"',
    Signature: "sig1=:FFASViSdcgsyaqqYiCnkHreeZzbNKcTzDvZC5uVlP/dn9IbWj8j0o4wKFTH3rBnUiSUBduwm1Gp5VlIPCp01Ag==:",
  },
};
const named: BotRequest = {
  method: "GET", authority: "example.com", path: "/path/to/resource",
  headers: {
    "Signature-Agent": 'agent2="https://signature-agent.test"',
    "Signature-Input": 'sig2=("@authority" "signature-agent";key="agent2");created=1735689600;keyid="poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U";alg="ed25519";expires=4889289600;nonce="XeP72svPKNiGEg3aDE7WJuTpN69H08oMFqC8NLFy1MptpENAT3WZTYwK+MYdsFMlaqHCJGo9ZAhqer1NWY9Epg==";tag="web-bot-auth"',
    Signature: "sig2=:DGiW2ErlQh0hc8wY2FQdbnFd6CEmonyY8nlvECIJFaUSYYNvNvSsGyP99BUGtq51gA4ouXlkUwjnta084bpjCg==:",
  },
};

const legacy: BotRequest = {
  method: "GET", authority: "example.com", path: "/path/to/resource",
  headers: {
    "Signature-Agent": '"https://signature-agent.test"',
    "Signature-Input": 'sig2=("@authority" "signature-agent");created=1735689600;keyid="poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U";alg="ed25519";expires=1735693200;nonce="e8N7S2MFd/qrd6T2R3tdfAuuANngKI7LFtKYI/vowzk4lAZYadIX6wW25MwG7DCT9RUKAJ0qVkU0mEeLElW1qg==";tag="web-bot-auth"',
    Signature: "sig2=:jdq0SqOwHdyHr9+r5jw3iYZH6aNGKijYp/EstF4RQTQdi5N5YYKrD+mCT1HA1nZDsi6nJKuHxUi/5Syp3rLWBA==:",
  },
};

describe("the Web Bot Auth draft's examples", () => {
  test("a key goes by its thumbprint", () => {
    expect(thumbprint(KEY)).toBe(KEYID);
  });
  test("a signed request with no agent named", () => {
    expect(verifyBot(plain, [KEY], { now: NOW })).toMatchObject({ ok: true, keyid: KEYID, agent: null, created: 1735689600, covered: ['"@authority"'] });
  });
  test("a signed request that names its agent", () => {
    // The draft's signature for this example is over the address with its quotes taken off; see lib/botauth/verify.ts.
    const v = verifyBot(named, [KEY], { now: NOW });
    expect(v).toMatchObject({ ok: true, agent: "https://signature-agent.test", bare: true });
    expect(v.ok && v.nonce).toMatch(/^XeP72svPKNi/);
  });
  test("the older way of naming the agent, still sent by some", () => {
    expect(verifyBot(legacy, [KEY], { now: NOW })).toMatchObject({ ok: true, agent: "https://signature-agent.test", bare: false, expires: 1735693200 });
    expect(verifyBot(legacy, [KEY], { now: 1735693200 + 61 })).toMatchObject({ ok: false, reason: "The signature has expired." });
  });
  test("signing the same request gives the draft's signature, byte for byte", () => {
    const made = signRequest({ method: "GET", authority: "example.com", path: "/path/to/resource", headers: {} }, PRIVATE, {
      created: 1735689600, expires: 4889289600, label: "sig2", agentKey: "agent2", agent: "https://signature-agent.test", bare: true,
      nonce: "XeP72svPKNiGEg3aDE7WJuTpN69H08oMFqC8NLFy1MptpENAT3WZTYwK+MYdsFMlaqHCJGo9ZAhqer1NWY9Epg==",
    });
    expect(made).toEqual(named.headers);
  });
});

describe("what gets refused, and why", () => {
  const reason = (req: BotRequest, keys: Jwk[] = [KEY], opts = { now: NOW }) => { const v = verifyBot(req, keys, opts); return v.ok ? "accepted" : v.reason; };
  const withInput = (req: BotRequest, change: (s: string) => string): BotRequest => ({ ...req, headers: { ...req.headers, "Signature-Input": change(req.headers["Signature-Input"]!) } });

  test("a request with no signature", () => {
    expect(reason({ ...plain, headers: {} })).toMatch(/not signed/);
  });
  test("the same signature sent to another site", () => {
    expect(reason({ ...plain, authority: "example.org" })).toBe("The signature does not match the request.");
  });
  test("an agent address swapped after signing", () => {
    expect(reason({ ...named, headers: { ...named.headers, "Signature-Agent": 'agent2="https://someone-else.test"' } })).toBe("The signature does not match the request.");
  });
  test("an agent address the signature does not cover", () => {
    expect(reason({ ...plain, headers: { ...plain.headers, "Signature-Agent": 'a="https://signature-agent.test"' } })).toMatch(/does not cover that header/);
  });
  test("a signature that has expired, or is dated in the future", () => {
    expect(reason(plain, [KEY], { now: 4889289600 + 61 })).toBe("The signature has expired.");
    expect(reason(plain, [KEY], { now: 1735689600 - 61 })).toBe("The signature is dated in the future.");
  });
  test("a signature valid for longer than the site accepts", () => {
    expect(verifyBot(plain, [KEY], { now: NOW, maxWindow: 86400 })).toMatchObject({ ok: false, reason: "The signature is valid for longer than this site accepts." });
  });
  test("a signature with another tag, or none", () => {
    expect(reason(withInput(plain, (s) => s.replace('tag="web-bot-auth"', 'tag="something-else"')))).toMatch(/tagged "web-bot-auth"/);
    expect(reason(withInput(plain, (s) => s.replace(';tag="web-bot-auth"', "")))).toMatch(/tagged "web-bot-auth"/);
  });
  test("a signature that does not cover the site", () => {
    expect(reason(withInput(plain, (s) => s.replace('("@authority")', '("@method")')))).toMatch(/replayed on another site/);
  });
  test("a key the agent's directory does not hold", () => {
    expect(reason(plain, [])).toMatch(/no Ed25519 key/);
    expect(reason(plain, [{ kty: "OKP", crv: "Ed25519", x: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA" }])).toMatch(/no Ed25519 key/);
  });
  test("a signature in an algorithm this check cannot read", () => {
    expect(reason(withInput(plain, (s) => s.replace('alg="ed25519"', 'alg="rsa-pss-sha512"')))).toMatch(/Ed25519 signatures only/);
  });
  test("a component this check cannot read is refused, never guessed", () => {
    expect(reason(withInput(plain, (s) => s.replace('("@authority")', '("@authority" "content-digest";sf)')))).toBe("The signature does not match the request.");
  });
});

describe("our own agent", () => {
  test("signs a visit that the check accepts, once the key directory is read", () => {
    const req: BotRequest = { method: "GET", authority: "Shop.Example:443", path: "/c/tents?sort=price", headers: { Accept: "application/json" } };
    const headers = signRequest(req, PRIVATE, { created: NOW - 5, expires: NOW + 300, nonce: "bm9uY2U", agent: "https://agent.example" });
    const keys = keysFromDirectory({ keys: [{ kty: "RSA", n: "x", e: "AQAB" }, KEY] });
    expect(keys).toHaveLength(1);
    expect(verifyBot({ ...req, headers: { ...req.headers, ...headers } }, keys, { now: NOW, maxWindow: 600 })).toMatchObject({ ok: true, agent: "https://agent.example", nonce: "bm9uY2U", bare: false });
    expect(verifyBot({ ...req, authority: "other.example", headers: { ...req.headers, ...headers } }, keys, { now: NOW })).toMatchObject({ ok: false });
  });
});
