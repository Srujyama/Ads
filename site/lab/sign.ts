/**
 * Sign a lab result in the browser with the real ES256 demo helper, and check a
 * changed copy against that signature. The receipt binds a digest of the summary
 * (payloadHash), so any changed number fails the check.
 */
import {
  createDemoContext,
  createDemoReceipt,
  verifyDemoReceipt,
  type DemoReceipt,
} from "../observatory/demo-crypto";
import type { Summary } from "./model";

export interface Signed {
  receipt: DemoReceipt;
  valid: boolean;
}

const ACTION = "decision-lab-result";

export async function signSummary(summary: Summary): Promise<Signed> {
  const context = await createDemoContext({ action: ACTION, payload: summary });
  // The class code names a shopping agent a person sent, the only kind an offer reaches.
  const receipt = await createDemoReceipt(context, "D1");
  const check = await verifyDemoReceipt(receipt);
  return { receipt, valid: check.valid };
}

/** Does the signature still hold for this (possibly changed) summary? */
export async function checkChanged(signed: Signed, summary: Summary): Promise<boolean> {
  const { origin, action, sessionId, nonce } = signed.receipt.context;
  const expected = await createDemoContext({ origin, action, sessionId, nonce, payload: summary });
  const check = await verifyDemoReceipt(signed.receipt, expected);
  return check.valid;
}
