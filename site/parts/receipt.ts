/*
 * Two receipts from one made-up offer request, in the protocol's real shapes (docs/B2A-API.md),
 * for pages that show one on its own (draw them with platform.tsx's Token). The ids, keys,
 * hashes and signatures are made up; the fields, types and order are real. They are the same
 * values as the home's replay (Replay.tsx), copied here so pages need not import the home.
 */

const ISS = "https://isokra.ai";
const AGENT = "agc_5d1e0c7a-93b4-4f0e-8a62-1c7f2e9b4d30";
const GRANT = "grt_3c9d7e15-0a48-4b6f-b2e1-58f0c4a7d912";
const CHALLENGE = "chl_9e27b0d4-51c3-4a8f-a6d2-0f3b8e71c5a4";
const REQUEST = "req_e40a6f1b-7c25-4d93-81be-2a9c7d0f6b58";
const DELIVERY = "dlv_71c8e2a9-4b06-4f5d-9e13-c6a0b8f2d473";
const DECISION = "dcs_2f6b9d0e-8a17-4c3e-b5f4-9e1d7c0a6b82";
const OFFER = "ofr_a5e93c20-1d7b-4e68-9f04-7b2c1e8d5a39";
const OFFER_HASH = "Yp2rN8dK4vQ1sW7mB0tF3hJ6xL9cE5gA2zR8nU4kT1o";
const IAT = 1794412800; // 2026-11-11 14:40 UTC
const KID = "rT4m9Qx2Lw8vNc5Bz1Kd7Hs3Gf6Jp0Ya";
const sig = (seed: string) => (seed + "Kp9vX2mQ7wL4tR8nB1cZ5hF0dJ3sG6yA").repeat(3).slice(0, 86);

export interface Receipt {
  header: { alg: string; typ: string; kid: string };
  claims: Record<string, unknown>;
  sig: string;
}

/** What Eyeball signs when an offer reaches an agent a person sent. */
export const deliveryReceipt: Receipt = {
  header: { alg: "ES256", typ: "eyeball-delivery-receipt+jwt", kid: KID },
  claims: {
    iss: ISS,
    sub: DELIVERY,
    jti: DELIVERY,
    aud: AGENT,
    iat: IAT + 3,
    exp: IAT + 903,
    action: "offers.deliver",
    nonce: CHALLENGE,
    payloadHash: OFFER_HASH,
    offerId: OFFER,
    offerVersion: 3,
    offerHash: OFFER_HASH,
    placementId: null,
    grantId: GRANT,
    requestId: REQUEST,
    class: "D1",
    billable: true,
  },
  sig: sig("d"),
};

/** What Eyeball signs when the agent reports what it did with the offer. */
export const decisionReceipt: Receipt = {
  header: { alg: "ES256", typ: "eyeball-decision-receipt+jwt", kid: KID },
  claims: {
    iss: ISS,
    sub: DECISION,
    jti: DECISION,
    aud: AGENT,
    iat: IAT + 41,
    exp: IAT + 941,
    action: "decisions.report",
    deliveryId: DELIVERY,
    offerId: OFFER,
    offerVersion: 3,
    offerHash: OFFER_HASH,
    outcome: "chose",
    reasonCode: null,
  },
  sig: sig("c"),
};
