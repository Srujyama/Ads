import { useEffect, useMemo, useRef, useState } from "react";
import { summary, type Run } from "./model";
import { checkChanged, signSummary, type Signed } from "./sign";
import { choseFrom, dealWords } from "./words";
import { Cross, Seal, Tick } from "../parts/Pixels";

/** The signature's own bytes, for the seal. Only called in the browser, after signing. */
function signatureBytes(compact: string): Uint8Array {
  const part = compact.split(".")[2] ?? "";
  const b64 = part.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((part.length + 3) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

/**
 * The run's result as it gets signed, in the browser, with a key made in this tab (lab/sign.ts,
 * real ES256). Sign it, change one number, and the signature no longer matches.
 */
export function Receipt({ run: r }: { run: Run }) {
  const sum = useMemo(() => summary(r), [r]);
  const [made, setMade] = useState<Signed | null>(null);
  const [changed, setChanged] = useState<{ ok: boolean; from: number; to: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const job = useRef(0);
  // A new run is a new result: nothing about the old signature carries over.
  useEffect(() => {
    job.current++;
    setMade(null);
    setChanged(null);
    setError("");
    setBusy(false);
  }, [sum]);

  async function sign() {
    const mine = ++job.current;
    setBusy(true);
    setError("");
    setChanged(null);
    try {
      const s = await signSummary(sum);
      if (mine === job.current) setMade(s);
    } catch {
      if (mine === job.current) setError("This browser couldn’t sign it. It needs HTTPS or localhost.");
    } finally {
      if (mine === job.current) setBusy(false);
    }
  }
  async function change() {
    if (!made) return;
    const to = sum.sponsored.chose + 1;
    const ok = await checkChanged(made, { ...sum, sponsored: { ...sum.sponsored, chose: to } });
    setChanged({ ok, from: sum.sponsored.chose, to });
  }

  const b = r.brand.brand;
  const n = r.agents.length;
  const seal = useMemo(() => (made ? signatureBytes(made.receipt.compact) : null), [made]);
  const broken = changed && !changed.ok;

  return (
    <div className="lab-sign">
      <figure className="lab-receipt" aria-label="This run's result, ready to sign">
        <div className="lab-receipt-head">
          <p className="lab-receipt-name">Decision Lab result</p>
          <p className="lab-receipt-ask">“{r.task.ask}”</p>
          <p className="lab-receipt-sub">
            {b} {r.brand.name}, {dealWords(r.brand, r.settings.deal)}. {n} agents.
          </p>
        </div>
        <ol className="lab-receipt-lines">
          <li>
            <span className="lab-receipt-n">{sum.control.chose}</span>
            <span>{choseFrom(r, "control")}</span>
          </li>
          <li>
            <span className="lab-receipt-n">{sum.better_facts.chose}</span>
            <span>{choseFrom(r, "facts")}</span>
          </li>
          <li className={changed ? "is-changed" : undefined}>
            <span className="lab-receipt-n">
              {changed ? (
                <>
                  <s>{changed.from}</s> {changed.to}
                </>
              ) : (
                sum.sponsored.chose
              )}
            </span>
            <span>{choseFrom(r, "sponsored")}</span>
          </li>
        </ol>
        <div className="lab-receipt-foot">
          <div aria-live="polite">
            {made && seal && (
              <div className={`lab-seal${broken ? " is-broken" : ""}`}>
                <Seal bytes={seal} u={4} title="A drawing made from this signature's bytes" />
                <p className="lab-seal-say">
                  {broken ? (
                    <span className="lab-seal-verdict">
                      <Cross u={2} /> Refused. It was signed with {changed.from}, not {changed.to}.
                    </span>
                  ) : (
                    <span className="lab-seal-verdict">
                      <Tick u={2} /> {made.valid ? "Signed. The signature checks out." : "Refused."}
                    </span>
                  )}
                  <span className="lab-seal-key">
                    Key <span className="e-mono">{made.receipt.keyId.slice(0, 12)}…</span>, made in this tab
                  </span>
                </p>
              </div>
            )}
          </div>
          <div className="lab-sign-acts">
            {!made ? (
              <button type="button" className="e-btn is-large" onClick={() => void sign()} disabled={busy}>
                {busy ? "Signing…" : "Sign this result"}
              </button>
            ) : !changed ? (
              <button type="button" className="e-btn is-quiet" onClick={() => void change()}>
                Change one number
              </button>
            ) : (
              <button type="button" className="e-btn is-quiet" onClick={() => setChanged(null)}>
                Put it back
              </button>
            )}
          </div>
          {error && (
            <p className="e-error" role="alert">
              {error}
            </p>
          )}
        </div>
      </figure>
      <div className="lab-sign-side">
        <p className="lab-sign-say">
          The signature covers every number in this run, not only these three. Change one and it no longer matches.
        </p>
        <p className="lab-sign-say">
          This key is made in your browser. Real results are signed with the keys we publish, so anyone can check
          them. <a href="/security">How to check one</a>
        </p>
      </div>
    </div>
  );
}
