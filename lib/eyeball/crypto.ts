/**
 * Real Ed25519 signatures over canonical JSON, with WebCrypto only, so the same code signs on the
 * server (Node 24) and verifies in the browser. Keys are derived from fixed seeds: every key here is
 * a public demonstration key and must never guard anything real.
 */

export type Signed<T> = { payload: T; kid: string; sig: string };

const PKCS8_PREFIX = "302e020100300506032b657004220420";

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  const out = new Uint8Array(new ArrayBuffer(hex.length / 2));
  for (let i = 0; i < out.length; i++) out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return out;
}

export function b64url(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export function fromB64url(s: string): Uint8Array<ArrayBuffer> {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  const out = new Uint8Array(new ArrayBuffer(bin.length));
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

/** JSON with object keys sorted at every depth: the bytes that get signed. */
export function canonical(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonical(obj[k])}`)
    .join(",")}}`;
}

/** 32 seed bytes from a label, by SHA-256. Deterministic so receipts are reproducible. */
async function seedFor(label: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`eyeball-demo-key:${label}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export type KeyPair = { kid: string; privateKey: CryptoKey; publicJwk: JsonWebKey };

const cache = new Map<string, Promise<KeyPair>>();

export function keyFor(kid: string): Promise<KeyPair> {
  let p = cache.get(kid);
  if (!p) {
    p = (async () => {
      const pkcs8 = hexToBytes(PKCS8_PREFIX + (await seedFor(kid)));
      const privateKey = await crypto.subtle.importKey("pkcs8", pkcs8, { name: "Ed25519" }, true, ["sign"]);
      const jwk = await crypto.subtle.exportKey("jwk", privateKey);
      return { kid, privateKey, publicJwk: { kty: "OKP", crv: "Ed25519", x: jwk.x, kid } as JsonWebKey };
    })();
    cache.set(kid, p);
  }
  return p;
}

export async function sign<T>(kid: string, payload: T): Promise<Signed<T>> {
  const { privateKey } = await keyFor(kid);
  const sig = await crypto.subtle.sign("Ed25519", privateKey, new TextEncoder().encode(canonical(payload)));
  return { payload, kid, sig: b64url(new Uint8Array(sig)) };
}

export async function verify(signed: Signed<unknown>, publicJwk: JsonWebKey): Promise<boolean> {
  try {
    const key = await crypto.subtle.importKey(
      "jwk",
      { kty: "OKP", crv: "Ed25519", x: publicJwk.x },
      { name: "Ed25519" },
      false,
      ["verify"],
    );
    return await crypto.subtle.verify(
      "Ed25519",
      key,
      fromB64url(signed.sig),
      new TextEncoder().encode(canonical(signed.payload)),
    );
  } catch {
    return false;
  }
}
