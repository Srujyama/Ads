/**
 * Web Bot Auth: check that a request was signed by the agent it says it is.
 *
 * The rules are other people's, on purpose. The signature is an HTTP Message Signature (RFC 9421).
 * What an agent must sign and say comes from draft-meunier-web-bot-auth-architecture-05 (read
 * 2026-12-10): the signature covers the site it was sent to, says when it was made and when it
 * expires, names its key by JWK thumbprint, and is tagged "web-bot-auth". The agent's keys are
 * published at /.well-known/http-message-signatures-directory on the address in Signature-Agent.
 *
 * What this does not do: fetch that directory (the caller does, and should cache it), remember
 * nonces to stop a replay (the caller does), or read any signature other than Ed25519.
 * It is tested against the RFC's Ed25519 example and the draft's three Ed25519 examples.
 *
 * One thing the draft leaves unsettled. When a signature covers one member of Signature-Agent
 * ("signature-agent";key="sig1"), RFC 9421 says to sign the member as a structured field writes it,
 * quotes included. The draft prints that text, but its own example signature only verifies over
 * the address with the quotes taken off. So this check accepts either and says which it saw (`bare`),
 * and the signer can write either. Which one live agents send is still to be read off real traffic.
 */
import { createHash, createPrivateKey, createPublicKey, sign as edSign, verify as edVerify } from "node:crypto";

export type BotRequest = {
  method: string;
  /** The host the request was sent to, with a port only when it is not the default one. */
  authority: string;
  /** Path and query as sent, for example /search?q=tents. */
  path: string;
  scheme?: string;
  headers: Record<string, string | undefined>;
};
export type Jwk = { kty: string; crv?: string; x?: string; d?: string; kid?: string };
export type SignatureInput = {
  label: string;
  /** Each covered component as written, for example "@authority" or "signature-agent";key="sig1". */
  components: string[];
  params: Record<string, string | number | boolean>;
  /** The inner list and its parameters exactly as sent. This is the value of @signature-params. */
  raw: string;
};

export const BOT_TAG = "web-bot-auth";

/** Cut a structured field at the top level, leaving quoted strings and inner lists whole. */
function splitTop(s: string, at: string): string[] {
  const out: string[] = [];
  let cur = "", quoted = false, depth = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      cur += ch;
      if (ch === "\\" && i + 1 < s.length) cur += s[++i];
      else if (ch === '"') quoted = false;
      continue;
    }
    if (ch === '"') quoted = true;
    else if (ch === "(") depth++;
    else if (ch === ")") depth--;
    else if (ch === at && depth === 0) { out.push(cur); cur = ""; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter((x) => x.length > 0);
}

/** The members of a dictionary field, each value kept as written. A bare key is true. */
function members(header: string): Map<string, string> {
  const out = new Map<string, string>();
  for (const part of splitTop(header, ",")) {
    const eq = part.indexOf("=");
    const semi = part.indexOf(";");
    if (eq < 0 || (semi >= 0 && semi < eq)) out.set((semi >= 0 ? part.slice(0, semi) : part).trim(), `?1${semi >= 0 ? part.slice(semi) : ""}`);
    else out.set(part.slice(0, eq).trim(), part.slice(eq + 1).trim());
  }
  return out;
}

const unquote = (v: string) => (v.startsWith('"') && v.endsWith('"') && v.length >= 2 ? v.slice(1, -1).replace(/\\(["\\])/g, "$1") : v);

/** Where the inner list that opens at the first character closes. */
function closing(raw: string): number {
  let quoted = false;
  for (let i = 1; i < raw.length; i++) {
    const ch = raw[i];
    if (quoted) { if (ch === "\\") i++; else if (ch === '"') quoted = false; }
    else if (ch === '"') quoted = true;
    else if (ch === ")") return i;
  }
  return -1;
}

export function parseSignatureInput(header: string): SignatureInput[] {
  const out: SignatureInput[] = [];
  for (const [label, raw] of members(header)) {
    if (!raw.startsWith("(")) continue;
    const close = closing(raw);
    if (close < 0) continue;
    const params: SignatureInput["params"] = {};
    for (const p of splitTop(raw.slice(close + 1), ";")) {
      const eq = p.indexOf("=");
      if (eq < 0) { params[p] = true; continue; }
      const v = p.slice(eq + 1);
      params[p.slice(0, eq)] = v.startsWith('"') ? unquote(v) : /^-?\d+$/.test(v) ? Number(v) : v;
    }
    out.push({ label, components: splitTop(raw.slice(1, close), " "), params, raw });
  }
  return out;
}

export function parseSignature(header: string): Map<string, Buffer> {
  const out = new Map<string, Buffer>();
  for (const [label, raw] of members(header)) {
    const m = /^:([A-Za-z0-9+/=]*):$/.exec(raw);
    if (m) out.set(label, Buffer.from(m[1], "base64"));
  }
  return out;
}

function lower(headers: BotRequest["headers"]): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(headers)) if (v !== undefined) out.set(k.toLowerCase(), v.trim());
  return out;
}

function authorityOf(req: BotRequest): string {
  const scheme = (req.scheme ?? "https").toLowerCase();
  return req.authority.toLowerCase().replace(scheme === "http" ? /:80$/ : /:443$/, "");
}

/** The value of one covered component, or null when the request lacks it or this check cannot read it. */
function componentValue(id: string, req: BotRequest, headers: Map<string, string>, bare = false): string | null {
  const m = /^"([^"]+)"(.*)$/.exec(id);
  if (!m) return null;
  const [, name, params] = m;
  if (name.startsWith("@")) {
    if (params) return null;
    const cut = req.path.indexOf("?");
    const scheme = (req.scheme ?? "https").toLowerCase();
    switch (name) {
      case "@method": return req.method.toUpperCase();
      case "@authority": return authorityOf(req);
      case "@scheme": return scheme;
      case "@path": return (cut >= 0 ? req.path.slice(0, cut) : req.path) || "/";
      case "@query": return cut >= 0 ? req.path.slice(cut) : "?";
      case "@request-target": return req.path || "/";
      case "@target-uri": return `${scheme}://${authorityOf(req)}${req.path || "/"}`;
      default: return null;
    }
  }
  const value = headers.get(name);
  if (value === undefined) return null;
  if (!params) return value;
  // One member of a dictionary field, as the draft signs Signature-Agent. Any other parameter is refused.
  const key = /^;key="([^"]+)"$/.exec(params);
  const member = key ? members(value).get(key[1]) ?? null : null;
  return member !== null && bare ? unquote(member) : member;
}

/** The exact text that was signed (RFC 9421, section 2.5), or null when a covered component cannot be read. */
export function signatureBase(req: BotRequest, input: Pick<SignatureInput, "components" | "raw">, bare = false): string | null {
  const headers = lower(req.headers);
  const lines: string[] = [];
  for (const id of input.components) {
    const value = componentValue(id, req, headers, bare);
    if (value === null) return null;
    lines.push(`${id}: ${value}`);
  }
  lines.push(`"@signature-params": ${input.raw}`);
  return lines.join("\n");
}

/** The name a key goes by: its JWK thumbprint (RFC 7638, and RFC 8037 appendix A.3 for Ed25519). */
export function thumbprint(jwk: Jwk): string {
  return createHash("sha256").update(`{"crv":"${jwk.crv}","kty":"${jwk.kty}","x":"${jwk.x}"}`).digest("base64url");
}

const isEd25519 = (k: Jwk) => k.kty === "OKP" && k.crv === "Ed25519" && typeof k.x === "string";

/** The Ed25519 keys in an agent's published key directory. */
export function keysFromDirectory(directory: unknown): Jwk[] {
  const keys = (directory as { keys?: unknown } | null)?.keys;
  return Array.isArray(keys) ? (keys as Jwk[]).filter((k) => k && isEd25519(k)) : [];
}

/** Which way of writing the signed text this signature matches: the RFC's, the draft example's, or neither. */
function matchForm(req: BotRequest, input: Pick<SignatureInput, "components" | "raw">, signature: Buffer, key: Jwk): "strict" | "bare" | null {
  if (!isEd25519(key)) return null;
  const strict = signatureBase(req, input);
  if (strict === null) return null;
  try {
    const publicKey = createPublicKey({ key: { kty: "OKP", crv: "Ed25519", x: key.x }, format: "jwk" });
    if (edVerify(null, Buffer.from(strict, "utf8"), publicKey, signature)) return "strict";
    const bare = signatureBase(req, input, true);
    return bare !== null && bare !== strict && edVerify(null, Buffer.from(bare, "utf8"), publicKey, signature) ? "bare" : null;
  } catch {
    return null;
  }
}

/** Does this signature match this request under this key? RFC 9421 only, with none of the bot rules. */
export function signatureMatches(req: BotRequest, input: Pick<SignatureInput, "components" | "raw">, signature: Buffer, key: Jwk): boolean {
  return matchForm(req, input, signature, key) !== null;
}

export type BotVerdict =
  | { ok: true; keyid: string; /** The address in Signature-Agent, when the signature covers it. */ agent: string | null; created: number; expires: number; /** For the caller to remember, so the same signature is not taken twice. */ nonce: string | null; covered: string[]; /** True when it only matched with the Signature-Agent address unquoted, as the draft's example is signed. */ bare: boolean }
  | { ok: false; reason: string };

export type BotOptions = {
  /** Seconds since 1970. Defaults to the clock. */
  now?: number;
  /** Seconds of clock difference to forgive. Defaults to 60. */
  skew?: number;
  /** Refuse a signature valid for longer than this many seconds. Off unless given. */
  maxWindow?: number;
};

const no = (reason: string): BotVerdict => ({ ok: false, reason });

/** Check a request against the Web Bot Auth rules, with the agent's published keys in hand. */
export function verifyBot(req: BotRequest, keys: Jwk[], opts: BotOptions = {}): BotVerdict {
  const headers = lower(req.headers);
  const inputHeader = headers.get("signature-input");
  const signatureHeader = headers.get("signature");
  if (!inputHeader || !signatureHeader) return no("The request is not signed: it has no Signature-Input and Signature headers.");
  const signatures = parseSignature(signatureHeader);
  const input = parseSignatureInput(inputHeader).find((i) => i.params.tag === BOT_TAG && signatures.has(i.label));
  if (!input) return no(`No signature on the request is tagged "${BOT_TAG}".`);
  const { created, expires, keyid, alg, nonce } = input.params;
  if (typeof created !== "number" || typeof expires !== "number" || typeof keyid !== "string") return no("The signature must say when it was made, when it expires and which key made it.");
  const names = input.components.map((c) => /^"([^"]+)"/.exec(c)?.[1] ?? "");
  if (!names.includes("@authority") && !names.includes("@target-uri")) return no("The signature does not cover the site it was sent to, so it could be replayed on another site.");
  if (headers.has("signature-agent") && !names.includes("signature-agent")) return no("The request names its agent in Signature-Agent, but the signature does not cover that header.");
  const now = opts.now ?? Math.floor(Date.now() / 1000);
  const skew = opts.skew ?? 60;
  if (created > now + skew) return no("The signature is dated in the future.");
  if (expires <= now - skew) return no("The signature has expired.");
  if (expires <= created) return no("The signature expires before it was made.");
  if (opts.maxWindow !== undefined && expires - created > opts.maxWindow) return no("The signature is valid for longer than this site accepts.");
  if (alg !== undefined && alg !== "ed25519") return no(`This check reads Ed25519 signatures only. This one says ${String(alg)}.`);
  const key = keys.find((k) => isEd25519(k) && thumbprint(k) === keyid);
  if (!key) return no("The agent's key directory has no Ed25519 key with this signature's key id.");
  const form = matchForm(req, input, signatures.get(input.label)!, key);
  if (form === null) return no("The signature does not match the request.");
  const agentId = input.components.find((c) => c.startsWith('"signature-agent"'));
  const agent = agentId ? componentValue(agentId, req, headers) : null;
  return { ok: true, keyid, agent: agent === null ? null : unquote(agent), created, expires, nonce: typeof nonce === "string" ? nonce : null, covered: input.components, bare: form === "bare" };
}

export type SignOptions = { created: number; expires: number; nonce?: string; label?: string; /** The address where the agent's key directory lives. */ agent?: string; agentKey?: string; /** Sign the agent's address unquoted, as the draft's example does. Off by default: the RFC's way. */ bare?: boolean };

/** Sign a request the way the draft's examples do. Returns the headers to add. For our own reference agent, and for tests. */
export function signRequest(req: BotRequest, privateKey: Jwk, opts: SignOptions): Record<string, string> {
  const label = opts.label ?? "sig1";
  const added: Record<string, string> = {};
  const components = ['"@authority"'];
  if (opts.agent) {
    const key = opts.agentKey ?? label;
    added["Signature-Agent"] = `${key}="${opts.agent}"`;
    components.push(`"signature-agent";key="${key}"`);
  }
  const raw = `(${components.join(" ")});created=${opts.created};keyid="${thumbprint(privateKey)}";alg="ed25519";expires=${opts.expires}${opts.nonce ? `;nonce="${opts.nonce}"` : ""};tag="${BOT_TAG}"`;
  const base = signatureBase({ ...req, headers: { ...req.headers, ...added } }, { components, raw }, opts.bare ?? false);
  if (base === null) throw new Error("The request has nothing to sign.");
  const signature = edSign(null, Buffer.from(base, "utf8"), createPrivateKey({ key: { kty: "OKP", crv: "Ed25519", x: privateKey.x, d: privateKey.d }, format: "jwk" }));
  return { ...added, "Signature-Input": `${label}=${raw}`, Signature: `${label}=:${signature.toString("base64")}:` };
}
