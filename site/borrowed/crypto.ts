export type JsonValue = null | boolean | number | string | JsonValue[] | { [key: string]: JsonValue };
export interface ProofClaims { iss: string; sub: string; aud: string; iat: number; exp: number; jti: string; nonce: string; action: string; payloadHash: string; [key: string]: JsonValue }
export interface ProofHeader { alg: 'ES256'; typ: string; kid: string }
export interface ProofBinding {
  typ: string; kid: string; audience: string; nonce: string; action: string; payloadHash: string;
  issuer?: string; subject?: string; nowSeconds?: number; maxLifetimeSeconds?: number;
}
export class ProofError extends Error {
  constructor(readonly code: string, message: string) { super(message); this.name = 'ProofError'; }
}
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
const MAX_TOKEN_LENGTH = 24576;
const safeString = (value: unknown, max = 512): value is string => typeof value === 'string' && value.length > 0 && value.length <= max && !/[\u0000-\u001f]/.test(value);
function invalid(message: string): never { throw new ProofError('INVALID_PROOF', message); }

/** Deterministic JSON for this protocol. This is not a claim of general RFC8785 compatibility. */
export function canonicalJson(value: unknown): string {
  const seen = new Set<object>();
  function encode(item: unknown, depth: number): string {
    if (depth > 16) invalid('JSON nesting exceeds the protocol limit.');
    if (item === null || typeof item === 'boolean' || typeof item === 'string') return JSON.stringify(item);
    if (typeof item === 'number') { if (!Number.isFinite(item)) invalid('JSON numbers must be finite.'); return JSON.stringify(item); }
    if (typeof item !== 'object') invalid('Only JSON values are supported.');
    if (seen.has(item)) invalid('Circular JSON is not supported.');
    const proto = Object.getPrototypeOf(item);
    if (!Array.isArray(item) && proto !== Object.prototype && proto !== null) invalid('Use plain JSON objects.');
    seen.add(item);
    let result: string;
    if (Array.isArray(item)) result = '[' + Array.from(item, v => encode(v, depth + 1)).join(',') + ']';
    else result = '{' + Object.keys(item).sort().map(key => JSON.stringify(key) + ':' + encode((item as Record<string, unknown>)[key], depth + 1)).join(',') + '}';
    seen.delete(item); return result;
  }
  return encode(value, 0);
}
export function base64url(bytes: Uint8Array): string {
  let binary = ''; for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}
export function fromBase64url(value: string, maximumBytes = 16384): Uint8Array<ArrayBuffer> {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value) || value.length % 4 === 1 || value.length > Math.ceil(maximumBytes * 4 / 3)) invalid('Invalid base64url encoding.');
  let bytes: Uint8Array<ArrayBuffer>;
  try { bytes = Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/') + '='.repeat((4 - value.length % 4) % 4)), c => c.charCodeAt(0)); }
  catch { return invalid('Invalid base64url encoding.'); }
  if (bytes.length > maximumBytes || base64url(bytes) !== value) invalid('Noncanonical base64url encoding.');
  return bytes;
}
export async function sha256(input: string | Uint8Array): Promise<string> {
  const bytes = typeof input === 'string' ? encoder.encode(input) : new Uint8Array(input);
  return base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
}
export function validatePublicJwk(value: unknown): JsonWebKey {
  if (!value || typeof value !== 'object' || Array.isArray(value)) invalid('A public P-256 JWK is required.');
  const key = value as Record<string, unknown>;
  const allowed = new Set(['kty', 'crv', 'x', 'y', 'kid', 'alg', 'use', 'key_ops', 'ext']);
  if (Object.keys(key).some(name => !allowed.has(name))) invalid('JWK contains private or unsupported key material.');
  if (key.kty !== 'EC' || key.crv !== 'P-256' || typeof key.x !== 'string' || typeof key.y !== 'string') invalid('Only public P-256 ES256 keys are supported.');
  if (fromBase64url(key.x, 32).length !== 32 || fromBase64url(key.y, 32).length !== 32) invalid('P-256 coordinates must be 32 bytes.');
  if (key.alg !== undefined && key.alg !== 'ES256') invalid('The key algorithm must be ES256.');
  if (key.use !== undefined && key.use !== 'sig') invalid('The key must permit signatures.');
  if (key.key_ops !== undefined && (!Array.isArray(key.key_ops) || key.key_ops.length !== 1 || key.key_ops[0] !== 'verify')) invalid('Public key operations must be verify only.');
  if (key.kid !== undefined && !safeString(key.kid, 128)) invalid('Invalid public key identifier.');
  if (key.ext !== undefined && typeof key.ext !== 'boolean') invalid('Invalid JWK extractability.');
  return {kty:'EC', crv:'P-256', x:key.x, y:key.y, alg:'ES256', use:'sig', ext:true, key_ops:['verify']};
}
export async function importPublicKey(value: unknown): Promise<CryptoKey> {
  try { return await crypto.subtle.importKey('jwk', validatePublicJwk(value), {name:'ECDSA',namedCurve:'P-256'}, false, ['verify']); }
  catch (error) { if (error instanceof ProofError) throw error; throw new ProofError('INVALID_KEY','The public key is not a valid P-256 point.'); }
}
export async function publicKeyThumbprint(value: unknown): Promise<string> {
  const key = validatePublicJwk(value);
  return sha256(canonicalJson({crv:key.crv, kty:key.kty, x:key.x, y:key.y}));
}
export async function generateSigningKeyPair() {
  const pair = await crypto.subtle.generateKey({name:'ECDSA', namedCurve:'P-256'}, true, ['sign', 'verify']);
  const publicJwk = validatePublicJwk(await crypto.subtle.exportKey('jwk', pair.publicKey));
  return {privateKey: pair.privateKey, publicKey: pair.publicKey, publicJwk, kid:await publicKeyThumbprint(publicJwk)};
}
function parseSegment(segment: string, maximumBytes: number): unknown {
  try {
    const source = decoder.decode(fromBase64url(segment, maximumBytes));
    const value: unknown = JSON.parse(source);
    // Canonical equality also rejects duplicate keys and alternate spellings.
    if (canonicalJson(value) !== source) invalid('Proof JSON must use canonical encoding.');
    return value;
  } catch (error) { if (error instanceof ProofError) throw error; return invalid('Invalid proof JSON.'); }
}
export function inspectCompactProof(token: string): {header:ProofHeader; claims:ProofClaims} {
  if (typeof token !== 'string' || token.length > MAX_TOKEN_LENGTH) invalid('Proof exceeds the protocol limit.');
  const parts = token.split('.'); if (parts.length !== 3 || parts.some(part => !part)) invalid('A compact signed proof is required.');
  const header = parseSegment(parts[0], 1024) as Record<string, unknown>;
  if (!header || typeof header !== 'object' || Array.isArray(header) || Object.keys(header).sort().join(',') !== 'alg,kid,typ' || header.alg !== 'ES256' || !safeString(header.typ, 80) || !safeString(header.kid, 128)) invalid('Unsupported protected proof header.');
  const claims = parseSegment(parts[1], 16384) as Record<string, unknown>;
  if (!claims || typeof claims !== 'object' || Array.isArray(claims)) invalid('Proof claims must be an object.');
  for (const field of ['iss','sub','aud','jti','nonce','action']) if (!safeString(claims[field])) invalid('Proof is missing a bounded binding claim.');
  if (typeof claims.payloadHash !== 'string' || fromBase64url(claims.payloadHash, 32).length !== 32) invalid('Proof payload hash must be a SHA-256 digest.');
  for (const field of ['iat','exp']) if (!Number.isSafeInteger(claims[field]) || (claims[field] as number) < 0) invalid('Proof timestamps must be nonnegative integer seconds.');
  if (fromBase64url(parts[2], 64).length !== 64) invalid('ES256 requires a 64-byte signature.');
  return {header:header as unknown as ProofHeader, claims:claims as ProofClaims};
}
export async function signCompactProof(claims:ProofClaims, privateKey:CryptoKey, header:{typ:string;kid:string}):Promise<string> {
  const protectedHeader = {alg:'ES256',typ:header.typ,kid:header.kid};
  const unsigned = base64url(encoder.encode(canonicalJson(protectedHeader)))+'.'+base64url(encoder.encode(canonicalJson(claims)));
  const signature = new Uint8Array(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},privateKey,encoder.encode(unsigned)));
  const token = unsigned+'.'+base64url(signature); inspectCompactProof(token); return token;
}
export async function verifyCompactProof(token:string, publicJwk:unknown, binding:ProofBinding):Promise<{header:ProofHeader;claims:ProofClaims}> {
  const parsed = inspectCompactProof(token), {header, claims} = parsed;
  const comparisons: [unknown,unknown][] = [[header.typ,binding.typ],[header.kid,binding.kid],[claims.aud,binding.audience],[claims.nonce,binding.nonce],[claims.action,binding.action],[claims.payloadHash,binding.payloadHash]];
  if (binding.issuer !== undefined) comparisons.push([claims.iss,binding.issuer]);
  if (binding.subject !== undefined) comparisons.push([claims.sub,binding.subject]);
  if (comparisons.some(([actual,expected])=>actual!==expected)) throw new ProofError('PROOF_BINDING_MISMATCH','The proof does not match this issuer, subject, audience, nonce, action, or payload.');
  const now = binding.nowSeconds ?? Math.floor(Date.now()/1000), lifetime = binding.maxLifetimeSeconds ?? 300;
  if (!Number.isSafeInteger(now) || !Number.isSafeInteger(lifetime) || lifetime < 1 || lifetime > 86400) invalid('Invalid verifier time policy.');
  if (claims.exp <= now || claims.iat > now || claims.exp <= claims.iat || claims.exp - claims.iat > lifetime) throw new ProofError('PROOF_EXPIRED','The proof is expired, future-issued, or exceeds the allowed lifetime.');
  const key = await importPublicKey(publicJwk);
  const [head,payload,signature] = token.split('.');
  const valid = await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},key,fromBase64url(signature,64),encoder.encode(head+'.'+payload));
  if (!valid) throw new ProofError('INVALID_SIGNATURE','The proof signature is invalid.');
  return parsed;
}
export const OPERATOR_PROOF_TYPE='eyeball-operator+jwt';
export const MANDATE_PROOF_TYPE='eyeball-mandate+jwt';
export async function verifyOperatorProof(token:string, publicJwk:unknown, binding:Omit<ProofBinding,'typ'>) {
  return verifyCompactProof(token,publicJwk,{...binding,typ:OPERATOR_PROOF_TYPE});
}
export async function verifyMandateProof(token:string, publicJwk:unknown, binding:Omit<ProofBinding,'typ'> & {operatorId:string}) {
  const verified = await verifyCompactProof(token,publicJwk,{...binding,typ:MANDATE_PROOF_TYPE});
  const {claims}=verified;
  if (claims.delegate !== binding.operatorId || !Array.isArray(claims.scopes) || claims.scopes.length < 1 || claims.scopes.length > 20 || claims.scopes.some(scope=>!safeString(scope,80)) || !claims.scopes.includes(binding.action)) throw new ProofError('MANDATE_SCOPE_MISMATCH','The mandate does not authorize this operator and action.');
  return verified;
}
