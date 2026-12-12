"use client";
import { useState } from "react";
import { verify, type Signed } from "@/lib/eyeball/crypto";
import s from "./page.module.css";

export type Result = "idle" | "checking" | "ok" | "bad";

/** The same message with one letter changed in its first word field: what a forger would send. */
function forged(signed: Signed<unknown>): Signed<unknown> {
  const copy = structuredClone(signed.payload) as Record<string, unknown>;
  const key = Object.keys(copy).sort().find((k) => typeof copy[k] === "string" && k !== "kid");
  if (key) copy[key] = `${copy[key]}x`;
  return { ...signed, payload: copy };
}

/** Checks one message's Ed25519 signature against the signer's public key, here in your browser. */
export function Check({ signed, jwk, onResult }: { signed: Signed<unknown>; jwk: JsonWebKey; onResult: (r: Result) => void }) {
  const [r, setR] = useState<Result>("idle");
  const [which, setWhich] = useState<"real" | "forged">("real");
  const run = async (kind: "real" | "forged") => {
    setWhich(kind);
    setR("checking");
    onResult("checking");
    const ok = await verify(kind === "real" ? signed : forged(signed), jwk);
    const next = ok ? "ok" : "bad";
    setR(next);
    onResult(next);
  };
  return (
    <div className={s.checks}>
      <div className={s.checkBtns}>
        <button type="button" className="btn" onClick={() => run("real")} disabled={r === "checking"}>
          Check the signature
        </button>
        <button type="button" className="btn quiet" onClick={() => run("forged")} disabled={r === "checking"}>
          Check a changed copy
        </button>
      </div>
      <p aria-live="polite" className={`${s.checkOut} ${r === "ok" ? s.ok : r === "bad" ? s.bad : ""}`}>
        {r === "ok"
          ? "Checks out."
          : r === "bad"
            ? which === "forged"
              ? "Does not check out. One letter changed, and the signature fails."
              : "Does not check out."
            : r === "checking"
              ? "Checking."
              : "Your browser checks it against the signer's public key."}
      </p>
    </div>
  );
}
