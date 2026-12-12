import type { ActorClass } from "../shared/types";
import { actorClasses } from "../shared/types";
import { canonicalJson, sha256, generateSigningKeyPair, signCompactProof, verifyCompactProof, inspectCompactProof, base64url, type ProofClaims, ProofError } from "../borrowed/crypto";

export const DEMO_RECEIPT_TYPE = "eyeball-demo-receipt+jwt";
export const DEMO_ISSUER = "urn:eyeball:local-demo";
const MAX_LIFETIME = 300;
export interface DemoReceiptContext {
  origin: string;
  action: string;
  sessionId: string;
  nonce: string;
  payloadHash: string;
}
export interface DemoReceiptClaims extends ProofClaims {
  actorClass: ActorClass;
  synthetic: true;
  evidenceSource: "synthetic-browser-demonstration";
  policyVersion: "evidence-policy-1.0";
}
export interface DemoReceipt {
  compact: string;
  publicKey: JsonWebKey;
  keyId: string;
  context: DemoReceiptContext;
  claims: DemoReceiptClaims;
  synthetic: true;
  productionTrusted: false;
  assurance: "local-signature-only";
}
export interface DemoReceiptVerification {
  valid: boolean;
  code: string;
  message: string;
  synthetic: true;
  productionTrusted: false;
  assurance: "local-signature-only";
  claims: DemoReceiptClaims | null;
}
function isDemoClaims(claims: ProofClaims): claims is DemoReceiptClaims {
  return claims.iss === DEMO_ISSUER && claims.synthetic === true && claims.evidenceSource === "synthetic-browser-demonstration" && actorClasses.some(actor => actor === claims.actorClass) && claims.policyVersion === "evidence-policy-1.0";
}
function abort(signal?: AbortSignal) {
  if (signal?.aborted) throw new DOMException("The local signature demonstration was cancelled.", "AbortError");
}
function available() {
  if (!globalThis.crypto?.subtle) throw new Error("The local signature demonstration requires a secure browser context. Open the HTTPS preview or localhost.");
}
function contextValid(context: DemoReceiptContext) {
  const origin = new URL(context.origin);
  if (origin.protocol !== "https:" || origin.origin !== context.origin || origin.username || origin.password) throw new Error("Use an exact HTTPS origin for the demonstration.");
  for (const value of [context.action, context.sessionId, context.nonce]) if (typeof value !== "string" || !value.length || value.length > 512 || /[\u0000-\u001f]/.test(value)) throw new Error("The demonstration needs bounded action, session and nonce bindings.");
}
/** Hashes the actual supplied synthetic payload. No network or storage is used. */
export async function createDemoContext(input: { origin?: string; action?: string; sessionId?: string; nonce?: string; payload?: unknown } = {}, signal?: AbortSignal): Promise<DemoReceiptContext> {
  abort(signal); available();
  const source = canonicalJson(input.payload ?? { synthetic: true, example: "local-receipt" });
  if (source.length > 8192) throw new Error("The local demonstration payload exceeds its limit.");
  const context: DemoReceiptContext = { origin: input.origin ?? "https://example.test", action: input.action ?? "review", sessionId: input.sessionId ?? `demo-session-${crypto.randomUUID()}`, nonce: input.nonce ?? base64url(crypto.getRandomValues(new Uint8Array(24))), payloadHash: await sha256(source) };
  contextValid(context); abort(signal); return context;
}
/** Uses real protocol crypto under a deliberately non-production demo type/issuer. */
export async function createDemoReceipt(context: DemoReceiptContext, actorClass: ActorClass, options: { signal?: AbortSignal; nowSeconds?: number } = {}): Promise<DemoReceipt> {
  abort(options.signal); available(); contextValid(context);
  if (!actorClasses.includes(actorClass)) throw new Error("Unknown demonstration actor class.");
  const now = options.nowSeconds ?? Math.floor(Date.now() / 1000);
  if (!Number.isSafeInteger(now) || now < 0) throw new Error("Use an integer receipt time.");
  const key = await generateSigningKeyPair(); abort(options.signal);
  const claims: DemoReceiptClaims = { iss: DEMO_ISSUER, sub: context.sessionId, aud: context.origin, iat: now, exp: now + MAX_LIFETIME, jti: `demo-receipt-${crypto.randomUUID()}`, nonce: context.nonce, action: context.action, payloadHash: context.payloadHash, actorClass, synthetic: true, evidenceSource: "synthetic-browser-demonstration", policyVersion: "evidence-policy-1.0" };
  const compact = await signCompactProof(claims, key.privateKey, { typ: DEMO_RECEIPT_TYPE, kid: key.kid }); abort(options.signal);
  return { compact, publicKey: key.publicJwk, keyId: key.kid, context: { ...context }, claims, synthetic: true, productionTrusted: false, assurance: "local-signature-only" };
}
export async function verifyDemoReceipt(receipt: DemoReceipt, expected: DemoReceiptContext = receipt.context, options: { signal?: AbortSignal; nowSeconds?: number } = {}): Promise<DemoReceiptVerification> {
  const base = { synthetic: true as const, productionTrusted: false as const, assurance: "local-signature-only" as const };
  abort(options.signal); available();
  try {
    contextValid(expected);
    const checked = await verifyCompactProof(receipt.compact, receipt.publicKey, { typ: DEMO_RECEIPT_TYPE, kid: receipt.keyId, issuer: DEMO_ISSUER, subject: expected.sessionId, audience: expected.origin, nonce: expected.nonce, action: expected.action, payloadHash: expected.payloadHash, maxLifetimeSeconds: MAX_LIFETIME, nowSeconds: options.nowSeconds });
    abort(options.signal);
    const claims = checked.claims;
    if (!isDemoClaims(claims)) return { ...base, valid: false, code: "INVALID_DEMO_CLAIMS", message: "The receipt is not a supported synthetic demonstration.", claims: null };
    return { ...base, valid: true, code: "LOCAL_SIGNATURE_VERIFIED", message: "The local ES256 signature and exact request bindings verify. This ephemeral key is not a trusted production issuer.", claims };
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    return { ...base, valid: false, code: error instanceof ProofError ? error.code : "INVALID_DEMO_RECEIPT", message: error instanceof Error ? error.message : "The local demonstration receipt could not be verified.", claims: null };
  }
}
/** Changes canonical payload bytes while retaining the original signature. */
export function tamperDemoReceipt(receipt: DemoReceipt): DemoReceipt {
  const parsed = inspectCompactProof(receipt.compact), parts = receipt.compact.split(".");
  if (parsed.header.typ !== DEMO_RECEIPT_TYPE || !isDemoClaims(parsed.claims)) throw new Error("Use a synthetic local demonstration receipt.");
  const changed: DemoReceiptClaims = { ...parsed.claims, demonstrationTampered: true };
  parts[1] = base64url(new TextEncoder().encode(canonicalJson(changed)));
  return { ...receipt, compact: parts.join("."), claims: changed };
}
