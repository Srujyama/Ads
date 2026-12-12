"use client";
import { useEffect, useRef, useState } from "react";
import { base64url, canonicalJson, inspectCompactProof } from "../borrowed/crypto";
import { offerClaims } from "../lab/model";
import { productIn, taskById } from "../lab/tasks";
import {
  createDemoContext,
  createDemoReceipt,
  verifyDemoReceipt,
  type DemoReceipt,
  type DemoReceiptContext,
} from "../observatory/demo-crypto";
import { Closing, PageHead, Sec } from "../Page";
import { Arrive } from "../parts/Arrive";
import { Tick } from "../parts/Pixels";
import { Lines } from "../parts/Rows";
import { siteSettings } from "../parts/useLabRun";

/* ------------------------------------------------------------------ */
/* One delivery receipt, signed in this tab, and four ways to bend it    */
/* ------------------------------------------------------------------ */

const AGENT = "https://agent.example";
const OTHER_AGENT = "https://another-agent.example";
const settings = siteSettings(true);
const product = productIn(taskById(settings.task), settings.brand);
const brand = product.brand;
const deal = product.deal.text;
const bentDeal = deal.replace(/\$(\d+)/, (_, n: string) => `$${Number(n) + 5}`);
const amount = (s: string) => s.match(/\$\d+/)?.[0] ?? s;
/** The shoe, as a person would say it: "Ridgeline" for "Ridgeline WP". */
const shoe = product.name.replace(/\s+WP$/, "");
/** Who the receipt says got it. */
const SENT = "An agent a person sent";

/** Your offer as an agent receives it: the receipt binds a digest of exactly this. */
const offer = (terms: string) => ({
  type: "eyeball-offer/v1",
  sponsored: true,
  sponsor: { name: brand, website: `https://${brand.toLowerCase()}.example` },
  product: `${brand} ${product.name}`,
  category: "outdoor.footwear",
  claims: offerClaims(settings, product).map((c) => ({ id: c.id, text: c.text, source: { kind: "document", title: c.source } })),
  terms: { price: { amount: product.price, currency: "USD" }, deal: terms },
  label: `Sponsored offer from ${brand}. Paid placement.`,
});

type Bend = "offer" | "who" | "agent" | "late";
const bends: { kind: Bend; act: string }[] = [
  { kind: "offer", act: `Change ${amount(deal)} off to ${amount(bentDeal)} off` },
  { kind: "who", act: "Say nobody sent the agent" },
  { kind: "agent", act: "Say a different agent got it" },
  { kind: "late", act: "Check it after it runs out" },
];
type Verdict = { ok: boolean; said: string };
/** How long the receipt shows as signed before the bends play, and how long each one stays, in ms. */
const HOLD = 1200;
const STEP = 1600;

/** The same signature over one rewritten claim. */
function rewrite(receipt: DemoReceipt, change: Record<string, string>): DemoReceipt {
  const parts = receipt.compact.split(".");
  const claims = { ...inspectCompactProof(receipt.compact).claims, ...change };
  parts[1] = base64url(new TextEncoder().encode(canonicalJson(claims)));
  return { ...receipt, compact: parts.join(".") };
}

const clock = (seconds: number) =>
  new Date(seconds * 1000).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

/** Bend the receipt one way and run the real verifier (worker/proofs/crypto) on it. Nothing is scripted. */
async function attempt(receipt: DemoReceipt, kind: Bend): Promise<Verdict> {
  const c = receipt.context;
  let check;
  if (kind === "who") check = await verifyDemoReceipt(rewrite(receipt, { actorClass: "D2" }));
  else if (kind === "offer") {
    const expected: DemoReceiptContext = await createDemoContext({ ...c, payload: offer(bentDeal) });
    check = await verifyDemoReceipt(receipt, expected);
  } else if (kind === "agent") check = await verifyDemoReceipt(receipt, { ...c, origin: OTHER_AGENT });
  else check = await verifyDemoReceipt(receipt, c, { nowSeconds: receipt.claims.exp + 60 });
  // why the check refused it: the receipt itself says "Refused", so this is only the reason
  const said = check.valid
    ? "It still checks out."
    : kind === "who"
      ? "The signature no longer matches."
      : kind === "offer"
        ? "It was signed for a different offer."
        : kind === "agent"
          ? "It’s made out to a different agent."
          : `It ran out at ${clock(receipt.claims.exp)}.`;
  return { ok: check.valid, said };
}

/**
 * Sign one made-up delivery in this browser, check it as signed, and bend it four ways: every
 * check is the real verifier (worker/proofs/crypto), and every answer is listed as soon as it is
 * in. When the receipt is well in view it shows as signed for a moment, then each bend plays on
 * it once, then it goes back to how it was signed and holds. Any check can be shown again; on a
 * narrow screen, where the checks sit under the receipt, choosing one brings the receipt into
 * view. Reduced motion shows the receipt as signed, with every answer listed.
 */
function TryIt() {
  const [receipt, setReceipt] = useState<DemoReceipt | null>(null);
  const [first, setFirst] = useState<boolean | null>(null);
  const [tries, setTries] = useState<Record<Bend, Verdict> | null>(null);
  const [bend, setBend] = useState<Bend | null>(null);
  const [error, setError] = useState("");
  const slip = useRef<HTMLElement>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    let live = true;
    (async () => {
      const context = await createDemoContext({ origin: AGENT, action: "offers.deliver", payload: offer(deal) });
      const made = await createDemoReceipt(context, "D1");
      const check = await verifyDemoReceipt(made);
      if (!live) return;
      setReceipt(made);
      setFirst(check.valid);
      const out = await Promise.all(bends.map((b) => attempt(made, b.kind)));
      if (!live) return;
      setTries(Object.fromEntries(bends.map((b, k) => [b.kind, out[k]])) as Record<Bend, Verdict>);
    })().catch(() => {
      if (live) setError("This browser can’t sign here. It needs HTTPS or localhost.");
    });
    return () => {
      live = false;
    };
  }, []);

  // Once the answers are in and the receipt is well in view, each bend plays on it in turn, after
  // a moment as signed; then it goes back to how it was signed.
  useEffect(() => {
    const node = slip.current;
    if (!tries || !node) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || typeof IntersectionObserver === "undefined") return;
    const seen = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.intersectionRatio >= 0.7)) return;
        seen.disconnect();
        bends.forEach((b, k) => {
          timers.current.push(window.setTimeout(() => setBend(b.kind), HOLD + k * STEP));
        });
        timers.current.push(window.setTimeout(() => setBend(null), HOLD + bends.length * STEP));
      },
      { threshold: [0, 0.7] },
    );
    seen.observe(node);
    return () => {
      seen.disconnect();
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    };
  }, [tries]);

  /** The visitor takes over: their check is the one the receipt shows, and the receipt is in view. */
  function choose(kind: Bend | null) {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
    setBend(kind);
    const node = slip.current;
    if (!node) return;
    const at = node.getBoundingClientRect();
    if (at.top < 56 || at.bottom > innerHeight) {
      const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
      node.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
    }
  }

  const shown = bend && tries ? tries[bend] : null;
  /** One line of the receipt: as signed, or struck through with what the bend says instead. */
  const line = (kinds: Bend[], was: string, now: Partial<Record<Bend, string>>) => {
    const on = kinds.find((k) => k === bend);
    return on ? (
      <span className="slip-bent">
        <s>{was}</s>
        <span className="slip-new">{now[on]}</span>
      </span>
    ) : (
      <span>{was}</span>
    );
  };
  const checks: { kind: Bend | null; act: string }[] = [{ kind: null, act: "As we signed it" }, ...bends];

  return (
    <div className="sc-try">
      <p className="sc-try-say">
        Here you&rsquo;re {brand}, a made-up trail-shoe brand. We signed this receipt for your offer just now, then tried
        to bend it four ways.
      </p>
      <figure
        ref={slip}
        className={`slip sc-slip${shown && !shown.ok ? " is-broken" : ""}`}
        aria-label="A delivery receipt for your offer, signed in this browser"
      >
        <p className="slip-title">Delivery receipt</p>
        <div className="slip-lines">
          <p className="slip-line">
            <span className="slip-k">The offer</span>
            <span>
              {shoe} trail shoes, ${product.price}
            </span>
          </p>
          <p className="slip-line">
            <span className="slip-k">The deal</span>
            {line(["offer"], deal, { offer: bentDeal })}
          </p>
          <p className="slip-line">
            <span className="slip-k">Who got it</span>
            {line(["who", "agent"], SENT, { who: "An agent nobody sent", agent: "A different agent" })}
          </p>
          <p className="slip-line">
            <span className="slip-k">Good until</span>
            {receipt ? (
              line(["late"], clock(receipt.claims.exp), { late: `Checked at ${clock(receipt.claims.exp + 60)}` })
            ) : (
              <span>Five minutes after it&rsquo;s signed</span>
            )}
          </p>
        </div>
        <div className="slip-foot" aria-live="polite">
          {error ? (
            <p className="e-error" role="alert">
              {error}
            </p>
          ) : !receipt ? (
            <p className="slip-wait">Signing it&hellip;</p>
          ) : shown && !shown.ok ? (
            <p className="slip-no">Refused.</p>
          ) : (
            <p className="slip-yes">{first === false ? "Refused." : "It checks out."}</p>
          )}
        </div>
      </figure>
      <ul className="sc-bend-list" aria-label="Five checks of this receipt">
        {checks.map((b) => {
          const v = b.kind ? tries?.[b.kind] : first === null ? undefined : { ok: first, said: first ? "It checks out." : "Refused." };
          const on = bend === b.kind;
          return (
            <li key={b.kind ?? "signed"} className={`sc-bend-row${on ? " is-on" : ""}`}>
              <button
                type="button"
                className="e-btn is-quiet sc-bend"
                aria-pressed={on}
                disabled={!tries}
                onClick={() => choose(b.kind)}
              >
                {b.act}
              </button>
              <p className={`sc-bend-said${v ? (v.ok ? " is-in" : " is-in is-no") : ""}`}>{v ? v.said : null}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* What the two receipts say                                             */
/* ------------------------------------------------------------------ */

const says: { name: string; when: string; lines: string[] }[] = [
  {
    name: "A delivery receipt",
    when: "We sign one each time an offer reaches an agent that a person sent.",
    lines: [
      "Which offer, down to a fingerprint of its exact words.",
      "Which agent got it, and whose permission it carried.",
      "When, and whether a brand can be billed for it.",
    ],
  },
  {
    name: "A decision receipt",
    when: "We sign one when the agent says what it did with the offer.",
    lines: [
      "What it did: chose it, shortlisted it, passed on it or ignored it.",
      "Which delivery it answers, with the same fingerprint of the offer.",
      "When. An agent has seven days to say.",
    ],
  },
];

export default function Security() {
  return (
    <div className="sc">
      <Arrive />
      <PageHead
        title="Every offer gets a receipt."
        beat="Change anything and it fails."
        lead="Eyeball signs a receipt each time your offer reaches an AI agent that a real person sent, not a bot. Anyone can check it, so you never have to take our word for where your offer went."
      />

      <section className="wrap sc-first" aria-label="A receipt you can try to bend" id="try">
        <TryIt />
      </section>

      <Sec id="receipts" title="What a receipt says.">
        <div className="sc-says">
          {says.map((s) => (
            <div key={s.name} className="sc-say">
              <h3>{s.name}</h3>
              <p className="sc-say-when">{s.when}</p>
              <ul>
                {s.lines.map((l) => (
                  <li key={l}>
                    <Tick u={2} />
                    <span>{l}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="sc-after">
          Both name Eyeball as the signer, and the key it used. Every field is listed on{" "}
          <a href="/developers#check">the developer page</a>.
        </p>
      </Sec>

      <Sec id="keys" title="Check one without asking us.">
        <div className="sc-ways">
          <div className="sc-way">
            <h3>On your own machine</h3>
            <p>Fetch our public keys and check the signature yourself. We never learn that you checked.</p>
            <p className="sc-code">
              <code>GET /api/v1/keys</code>
            </p>
          </div>
          <div className="sc-way">
            <h3>Or watch one checked</h3>
            <p>The developer page fetches a real receipt from the door and checks it in your browser. Change one character and it fails.</p>
            <p className="sc-code">
              <code>GET /api/v1/visits/v005</code>
            </p>
          </div>
        </div>
        <p className="sc-after">
          The code for both is on <a href="/developers#receipts">the developer page</a>.
        </p>
      </Sec>

      <Sec id="time" title="Short-lived, used once, and easy to take back.">
        <Lines
          items={[
            "A receipt token lapses after fifteen minutes. The record behind it stays, and that’s what an online check reads.",
            "Every request for offers starts with a challenge that works once, for 60 seconds. A passkey challenge works once, for two minutes.",
            "A person can take back their permission at any time. An agent maker’s key can be shut off on its own.",
          ]}
        />
      </Sec>

      <Sec id="limits" title="What we never collect, and what isn’t done yet.">
        <Lines
          items={[
            "We never keep what a person asked their agent to find: only the kind of shopping, and a fingerprint of the request.",
            <>
              We never collect what a visitor types, pointer movements, device fingerprints or anything biometric.
              The full list is on <a href="/privacy">the privacy page</a>.
            </>,
            "Our audit records catch changes to our database while our master secret stays safe. There’s no outside append-only log or hardware key store yet.",
            "We aren’t an accredited measurement company.",
            "Receipts are live, and every one so far comes from our own tests, because no brand or agent maker is connected yet.",
          ]}
        />
        <div className="sc-report">
          <p>
            Found a problem? Write to us through the contact form and say how to reach you. Keep the details for
            when we write back.
          </p>
          <a className="e-btn is-quiet" href="/pilot?interest=other">
            Write to us
          </a>
        </div>
      </Sec>

      <Closing
        title="Check a real one from the door."
        href="/developers"
        action="Break a receipt"
        note="A real signature on a visit from the made-up day. Nothing is billed."
      />
    </div>
  );
}
