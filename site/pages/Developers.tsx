"use client";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { b64url, canonical, verify, type Signed } from "@/lib/eyeball/crypto";
import type { Settlement } from "@/lib/eyeball/live";
import {
  agentKid,
  hash,
  PROTOCOL,
  termsDoc,
  type ReceiptSet,
  type Report,
  type Slate,
  type VisitRequest,
} from "@/lib/eyeball/protocol";
import { decide, visitById, VISITS_PER_DAY } from "@/lib/eyeball/sim";
import { dollars } from "@/lib/eyeball/view";
import { AGENTS, CATALOGUE, ERRANDS, STORE, TERMS_DEFAULT, type Task } from "@/lib/eyeball/world";
import EyeMark from "../eyes/EyeMark";
import { Closing, PageHead, Sec } from "../Page";
import { Arrive } from "../parts/Arrive";
import { Copy } from "../parts/Copy";
import { Cross, Tick } from "../parts/Pixels";
import { Lines, Rows, type Fact } from "../parts/Rows";

/*
 * The door's API, for whoever builds the agent: the store's terms, the two signed calls, the
 * receipts of any visit, the keys. Everything here talks to the routes in app/ that run beside
 * this page (lib/eyeball/live.ts and protocol.ts). The first screen runs examples/agent.mjs in
 * the browser; the second lets you break a receipt the API hands out.
 */

/* ------------------------------------------------------------------ the store, read from the repo */

/** The terms the door publishes (app/.well-known/eyeball.json/route.ts), from the same code. */
const T = termsDoc();
const TERMS_PATH = "/.well-known/eyeball.json";
const VISIT_PATH = "/api/v1/visit";
const REPORT_PATH = "/api/v1/report";
const KEYS_PATH = "/api/v1/keys";
const visitPath = (id: string) => `/api/v1/visits/${id}`;
const EXAMPLE = "https://github.com/Srujyama/Ads/blob/main/examples/agent.mjs";
/** What `npm run dev` serves. The curl lines use it until the page knows its own address. */
const LOCAL = "http://127.0.0.1:3100";
const SERVED = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "") || LOCAL;

/** The agent and the errand examples/agent.mjs sends: the same name, the same boots, the same limits. */
const AGENT = "example-agent";
const TASK: Task = { category: "boots", text: "waterproof hiking boots", maxPrice: 150, size: 11, mustHave: ["waterproof"] };

const FIRST_VISIT = "v001";
const LAST_VISIT = `v${String(VISITS_PER_DAY).padStart(3, "0")}`;
/** The visit whose receipts the page opens on: the same errand as the example, carried. */
const SHOWN_VISIT = "v005";
const CATEGORIES = [...new Set(ERRANDS.map((e) => e.category))];
/** The agents the store already has keys for. */
const KNOWN = AGENTS.filter((a) => a.signed);
const STORE_NAME = (id: string) => (id === STORE.id ? STORE.name : id);

/* ------------------------------------------------------------------ words and numbers */

const mono = (text: string) => <span className="e-mono">{text}</span>;
/** An endpoint: its verb in a fixed column, then the path. */
const route = (verb: string, path: string) => (
  <span className="e-mono">
    <span className="doc-verb">{verb}</span>
    {path}
  </span>
);
const q = (s: string) => JSON.stringify(s);
const pct = (x: number) => `${Math.round(x * 100)}%`;
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const WORDS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine"];
/** A small number as a word, for a sentence: "two", or "12" past nine. */
const word = (n: number) => WORDS[n] ?? String(n);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
function list(items: string[]) {
  return items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** JSON on one line, with a space after each comma and colon. */
function oneLine(v: unknown, sort = false): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  if (Array.isArray(v)) return `[${v.map((x) => oneLine(x, sort)).join(", ")}]`;
  const o = v as Record<string, unknown>;
  const keys = Object.keys(o).filter((k) => o[k] !== undefined);
  if (!keys.length) return "{}";
  if (sort) keys.sort();
  return `{ ${keys.map((k) => `${JSON.stringify(k)}: ${oneLine(o[k], sort)}`).join(", ")} }`;
}

/**
 * JSON laid out for reading: short objects and lists of words on one line, the rest one field to
 * a line. With `sort`, keys come in the order the signature covers them. Spacing is never signed,
 * so laying a message out this way changes nothing a check reads.
 */
function pretty(v: unknown, sort = false, depth = 0): string {
  if (v === null || typeof v !== "object") return JSON.stringify(v) ?? "null";
  const flat = oneLine(v, sort);
  const pad = "  ".repeat(depth + 1);
  const end = "  ".repeat(depth);
  if (Array.isArray(v)) {
    if (!v.length) return "[]";
    if (v.every((x) => x === null || typeof x !== "object") || flat.length + depth * 2 < 60) return flat;
    return `[\n${v.map((x) => pad + pretty(x, sort, depth + 1)).join(",\n")}\n${end}]`;
  }
  const o = v as Record<string, unknown>;
  const keys = Object.keys(o).filter((k) => o[k] !== undefined);
  if (!keys.length) return "{}";
  if (sort) keys.sort();
  if (depth > 0 && flat.length + depth * 2 < 60) return flat;
  return `{\n${keys.map((k) => `${pad}${JSON.stringify(k)}: ${pretty(o[k], sort, depth + 1)}`).join(",\n")}\n${end}}`;
}

/** A shell-safe single-quoted string. */
const sh = (s: string) => `'${s.replace(/'/g, "'\\''")}'`;
/** The request as a curl command you can paste into a terminal. */
function curl(origin: string, path: string, body?: unknown) {
  if (body === undefined) return `curl -s ${origin}${path}`;
  return `curl -s ${origin}${path} \\\n  -H 'content-type: application/json' \\\n  -d ${sh(pretty(body))}`;
}

const noSubscribe = () => () => {};
/** Where this page is served from, so the curl lines point at the store you are reading. */
function useOrigin() {
  return useSyncExternalStore(
    noSubscribe,
    () => window.location.origin,
    () => SERVED,
  );
}

/* ------------------------------------------------------------------ talking to the door */

type Answer = { status: number; json: unknown };

/** One request to the door. Status 0 means nothing answered. */
async function send(path: string, body?: unknown): Promise<Answer> {
  try {
    const res = await fetch(
      path,
      body === undefined
        ? { cache: "no-store" }
        : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
    );
    return { status: res.status, json: await res.json().catch(() => null) };
  } catch {
    return { status: 0, json: null };
  }
}

const errorOf = (json: unknown) => {
  const e = (json as { error?: unknown } | null)?.error;
  return typeof e === "string" ? e : null;
};
/** What a refusal said, in one line. */
const said = (a: Answer) => {
  const e = errorOf(a.json);
  return e ? `The store answered ${a.status}: “${e}”` : `The store answered ${a.status}, with no reason given.`;
};

type AgentKey = { kid: string; privateKey: CryptoKey; jwk: JsonWebKey & { kid: string } };

/** Your agent's key pair, as examples/agent.mjs makes it. The private half can't be exported. */
async function makeKey(): Promise<AgentKey | null> {
  try {
    const pair = (await crypto.subtle.generateKey({ name: "Ed25519" }, false, ["sign", "verify"])) as CryptoKeyPair;
    const kid = `${AGENT}-${b64url(crypto.getRandomValues(new Uint8Array(4)))}`;
    const jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid };
    return { kid, privateKey: pair.privateKey, jwk };
  } catch {
    return null;
  }
}

async function signWith<P>(privateKey: CryptoKey, kid: string, payload: P): Promise<Signed<P>> {
  const sig = await crypto.subtle.sign("Ed25519", privateKey, new TextEncoder().encode(canonical(payload)));
  return { payload, kid, sig: b64url(new Uint8Array(sig)) };
}

/* ------------------------------------------------------------------ the live visit */

type Mode = "carry" | "toll" | "none";
const modes: readonly { id: Mode; name: string }[] = [
  { id: "carry", name: "Carry listings" },
  { id: "toll", name: "Pay the toll" },
  { id: "none", name: "Sign nothing" },
];

type StepId = "terms" | "key" | "visit" | "report" | "check";
interface Call {
  verb: "GET" | "POST";
  path: string;
  body?: unknown;
  status?: number;
  got?: unknown;
}
interface Step {
  id: StepId;
  title: string;
  state: "doing" | "done" | "failed";
  said: string;
  call?: Call;
}
type TermsFile = ReturnType<typeof termsDoc> & {
  keys?: (JsonWebKey & { kid?: string })[];
  visit: string;
  report: string;
};
type Sent = { payload: VisitRequest; kid: string | null; sig: string | null };

/** Everything one run has seen so far. */
interface Live {
  mode: Mode;
  busy: boolean;
  steps: Step[];
  terms?: TermsFile;
  key?: { kid: string; x: string };
  request?: Sent;
  slate?: Signed<Slate>;
  settlement?: Signed<Settlement>;
  /** The store's signature on the settlement: null while it is being checked. */
  settled?: boolean | null;
}

/** How long each step stays on screen, so you can watch it happen. */
const PACE = 520;

/**
 * What examples/agent.mjs does, in the browser, one step at a time: read the terms, make a key,
 * sign the visit and send it, show the first sponsored listing and report it, then check the
 * store's signature on the settlement against the key in its terms. `show` gets every state on
 * the way; a run that is no longer `alive` stops quietly.
 */
async function runVisit(mode: Mode, alive: () => boolean, show: (l: Live) => void) {
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const pause = () => new Promise<void>((r) => setTimeout(r, calm ? 0 : PACE));
  let now: Live = { mode, busy: true, steps: [] };
  const put = (patch: Partial<Live>) => {
    now = { ...now, ...patch };
    if (alive()) show(now);
  };
  const step = (s: Step) => put({ steps: [...now.steps.filter((x) => x.id !== s.id), s] });
  const stop = (s: Step) => {
    put({ steps: [...now.steps.filter((x) => x.id !== s.id), { ...s, state: "failed" }], busy: false });
  };

  // 1. The store's terms, and its key.
  const t0: Step = {
    id: "terms",
    title: "Read the store’s terms",
    state: "doing",
    said: `Asking for ${TERMS_PATH}.`,
    call: { verb: "GET", path: TERMS_PATH },
  };
  step(t0);
  const [t] = await Promise.all([send(TERMS_PATH), pause()]);
  if (!alive()) return;
  if (t.status === 0) return stop({ ...t0, said: `Couldn’t reach the store at ${TERMS_PATH}. Is it running?` });
  const t1: Step = { ...t0, call: { ...t0.call!, status: t.status, got: t.json } };
  const terms = t.json as TermsFile | null;
  if (t.status !== 200 || !terms) return stop({ ...t1, said: `The store’s terms came back ${t.status}.` });
  const storeKey = terms.keys?.find((k) => k.kid === terms.kid);
  if (!storeKey) return stop({ ...t1, said: "The store’s terms don’t include its own key." });
  put({ terms });
  step({
    ...t1,
    state: "done",
    said: `${STORE_NAME(terms.store)} lets agents in for a toll of ${dollars(terms.toll)}, or for carrying up to ${count(terms.maxSponsored, "sponsored listing")}.`,
  });

  // 2. Your agent's key, made here. The private half never leaves the tab.
  let key: AgentKey | null = null;
  if (mode !== "none") {
    const k0: Step = { id: "key", title: "Make your agent’s key", state: "doing", said: "Making an Ed25519 key in your browser." };
    step(k0);
    const made = await makeKey();
    if (!made) {
      return stop({ ...k0, said: "This browser can’t make an Ed25519 key, so your agent can’t sign. A current browser can." });
    }
    key = made;
    await pause();
    if (!alive()) return;
    put({ key: { kid: made.kid, x: String(made.jwk.x ?? "") } });
    step({ ...k0, state: "done", said: `Your browser made ${made.kid}. Its private half never leaves this tab.` });
  }

  // 3. The visit: signed (or not), sent, and the slate's signature checked.
  const payload: VisitRequest = {
    protocol: terms.protocol,
    visit: "",
    agent: AGENT,
    kid: key?.kid ?? "",
    store: terms.store,
    task: TASK,
    offer: mode === "toll" ? "toll" : "carry",
    at: new Date().toISOString(),
  };
  const request: Sent = key ? await signWith(key.privateKey, key.kid, payload) : { payload, kid: null, sig: null };
  if (!alive()) return;
  const body = key ? { request, key: key.jwk } : { request };
  const v0: Step = {
    id: "visit",
    title: key ? "Sign the visit and send it" : "Send the visit with no signature",
    state: "doing",
    said: `Sending it to ${terms.visit}.`,
    call: { verb: "POST", path: terms.visit, body },
  };
  put({ request });
  step(v0);
  const [v] = await Promise.all([send(terms.visit, body), pause()]);
  if (!alive()) return;
  if (v.status === 0) return stop({ ...v0, said: `Couldn’t reach the store’s door at ${terms.visit}. Is it running?` });
  const v1: Step = { ...v0, call: { ...v0.call!, status: v.status, got: v.json } };
  const slate = (v.json as { slate?: Signed<Slate> } | null)?.slate;
  if (!slate?.payload) return stop({ ...v1, said: said(v) });
  const slateOk = await verify(slate, storeKey);
  if (!alive()) return;
  if (!slateOk) return stop({ ...v1, said: "The store’s signature on the slate doesn’t check out." });
  const s = slate.payload;
  put({ slate });
  if (s.outcome !== "admitted" || !key) {
    step({ ...v1, state: "done", said: `Turned away: ${s.reason ?? "no reason given"}. The store signed that too, and its signature checks out.` });
    return put({ busy: false });
  }
  step({
    ...v1,
    state: "done",
    said: `Admitted as visit ${s.visit}, with ${count(s.plain.length, "plain result")} and ${count(s.sponsored.length, "sponsored listing")}. The store’s signature checks out.`,
  });

  // 4. The report: the first sponsored listing shown, the rest left out with a reason.
  const first = s.sponsored[0];
  const report = await signWith(key.privateKey, key.kid, {
    protocol: terms.protocol,
    visit: s.visit,
    slate: await hash(slate),
    agent: AGENT,
    kid: key.kid,
    shown: first ? [first.id] : [],
    left_out: s.sponsored.slice(1).map((x) => ({ id: x.id, reason: "only one listing shown" })),
    bought: null,
    at: new Date().toISOString(),
  } satisfies Report);
  if (!alive()) return;
  const reportBody = { slate, report, key: key.jwk };
  const r0: Step = {
    id: "report",
    title: first ? "Show the first sponsored listing, and report it" : "Report what your agent showed",
    state: "doing",
    said: first
      ? `Showing your person the ${first.name}, then reporting that to ${terms.report}.`
      : s.basis === "toll"
        ? `Your agent pays the toll, so there’s nothing sponsored to show. Reporting that to ${terms.report}.`
        : `Nothing sponsored fit, so there’s nothing to show. Reporting that to ${terms.report}.`,
    call: { verb: "POST", path: terms.report, body: reportBody },
  };
  step(r0);
  const [r] = await Promise.all([send(terms.report, reportBody), pause()]);
  if (!alive()) return;
  if (r.status === 0) return stop({ ...r0, said: `Couldn’t reach the store at ${terms.report}. Is it running?` });
  const r1: Step = { ...r0, call: { ...r0.call!, status: r.status, got: r.json } };
  const settlement = (r.json as { settlement?: Signed<Settlement> } | null)?.settlement;
  if (!settlement?.payload) return stop({ ...r1, said: said(r) });
  put({ settlement, settled: null });
  step({ ...r1, state: "done", said: settledSay(settlement.payload) });

  // 5. The store's signature on the settlement, against the key from step 1.
  const c0: Step = { id: "check", title: "Check the store’s signature", state: "doing", said: `Checking the settlement against ${terms.kid}.` };
  step(c0);
  const [ok] = await Promise.all([verify(settlement, storeKey), pause()]);
  if (!alive()) return;
  put({ settled: ok });
  if (!ok) return stop({ ...c0, said: "The store’s signature on the settlement doesn’t check out." });
  step({ ...c0, state: "done", said: `It checks out against ${terms.kid}, the key in the store’s terms.` });
  put({ busy: false });
}

function settledSay(p: Settlement) {
  const split = `The store keeps ${dollars(p.store_keeps)}, and Eyeball takes ${dollars(p.eyeball_fee)}.`;
  if (p.basis === "toll") return `Your agent’s ${dollars(p.total)} toll settles the visit. ${split}`;
  if (!p.charges.length) return "Your agent showed nothing sponsored, so nobody pays.";
  return `${list(p.charges.map((c) => `${c.advertiser} pays ${dollars(c.amount)}`))} for what your agent showed. ${split}`;
}

/** Runs the visit when the page opens, and again whenever you ask. A newer run replaces an older one. */
function useLiveVisit() {
  const [live, setLive] = useState<Live>({ mode: "carry", busy: false, steps: [] });
  const runs = useRef(0);
  /** Starts a run, and hands back what stops it (if no newer run has replaced it already). */
  const start = useCallback((mode: Mode) => {
    const n = ++runs.current;
    const alive = () => runs.current === n;
    setLive({ mode, busy: true, steps: [] });
    runVisit(mode, alive, setLive).catch((e: unknown) => {
      // Something in the browser threw partway (a crypto call, most likely): say so on the step it was doing.
      if (!alive()) return;
      const why = e instanceof Error && e.message ? e.message : String(e);
      setLive((l) => {
        const doing = l.steps[l.steps.length - 1];
        const said = `Your browser stopped partway: ${why}`;
        return {
          ...l,
          busy: false,
          steps: doing ? [...l.steps.slice(0, -1), { ...doing, state: "failed", said }] : l.steps,
        };
      });
    });
    return () => {
      if (runs.current === n) runs.current++;
    };
  }, []);
  useEffect(() => start("carry"), [start]);
  return { live, start };
}

/** The lines the store reads, and what it found on each. */
type Finding = "sig" | "offer" | "fit";
const findingOrder: readonly Finding[] = ["sig", "offer", "fit"];

interface Line {
  code: string;
  finding?: Finding;
  quiet?: boolean;
}

/** The visit as your agent sends it, line by line, with the values this run has filled in. */
function visitLines(l: Live): Line[] {
  const signed = l.mode !== "none";
  const kid = signed ? q(l.key?.kid ?? `${AGENT}-…`) : q("");
  const sig = l.request?.sig;
  const x = l.key?.x;
  return [
    { code: `POST ${VISIT_PATH}` },
    { code: "{" },
    { code: `  "request": {` },
    { code: `    "payload": {` },
    { code: `      "protocol": ${q(PROTOCOL)}, "visit": "",`, quiet: true },
    { code: `      "agent": ${q(AGENT)},` },
    { code: `      "kid": ${kid},`, quiet: true },
    { code: `      "store": ${q(STORE.id)},` },
    { code: `      "task": {` },
    { code: `        "category": ${q(TASK.category)},` },
    { code: `        "text": ${q(TASK.text)},` },
    { code: `        "maxPrice": ${TASK.maxPrice},`, finding: "fit" },
    { code: `        "size": ${TASK.size},` },
    { code: `        "mustHave": ${oneLine(TASK.mustHave)}` },
    { code: `      },` },
    { code: `      "offer": ${q(l.mode === "toll" ? "toll" : "carry")},`, finding: "offer" },
    { code: `      "at": ${l.request ? q(l.request.payload.at) : q("…")}`, quiet: true },
    { code: `    },` },
    { code: `    "kid": ${signed ? kid : "null"},`, quiet: true },
    { code: `    "sig": ${signed ? q(sig ? `${sig.slice(0, 12)}…` : "…") : "null"}`, finding: "sig" },
    { code: signed ? `  },` : `  }` },
    ...(signed ? [{ code: `  "key": { "kty": "OKP", "crv": "Ed25519", "x": ${q(x ? `${x.slice(0, 10)}…` : "…")} }`, quiet: true }] : []),
    { code: "}" },
  ];
}

/** What the store found on the lines it reads, once its answer is in. Null: never reached. */
function findings(l: Live): Record<Finding, { ok: boolean; say: string } | null> | null {
  const s = l.slate?.payload;
  if (!s) return null;
  if (s.outcome !== "admitted") {
    return { sig: { ok: false, say: l.request?.sig ? "Doesn’t match the key" : "No signature" }, offer: null, fit: null };
  }
  const terms = l.terms ?? T;
  return {
    sig: { ok: true, say: "Signed with your agent’s key" },
    offer: {
      ok: true,
      say: s.basis === "toll" ? `Pays the ${dollars(s.toll ?? terms.toll)} toll` : `Carries up to ${count(terms.maxSponsored, "listing")}`,
    },
    fit: { ok: true, say: `Nothing over $${TASK.maxPrice}` },
  };
}

/** The store's answer: who it took your agent for, the slate it signed, then the settlement. */
function StoreAnswer({ live }: { live: Live }) {
  const failed = live.steps.find((s) => s.state === "failed");
  const s = live.slate?.payload;
  const kid = live.terms?.kid ?? T.kid;
  if (!s) {
    return failed ? (
      <p className="dv-fail" role="alert">
        <Cross u={2} />
        <span>{failed.said}</span>
      </p>
    ) : (
      <p className="dv-wait">Its answer comes back here, signed.</p>
    );
  }
  const admitted = s.outcome === "admitted";
  const shown = live.settlement?.payload.charges.map((c) => c.id) ?? [];
  const terms = live.terms ?? T;
  const second = !admitted
    ? s.reason === "request carries no agent signature"
      ? "Your agent’s visit carries no signature."
      : `The store’s reason: ${s.reason ?? "none given"}.`
    : s.basis === "toll"
      ? `It pays the ${dollars(s.toll ?? terms.toll)} toll, so nothing is sponsored.`
      : s.sponsored.length
        ? `It has ${count(s.sponsored.length, "sponsored listing")} to show its person.`
        : "Nothing sponsored fits what its person asked for.";
  return (
    <div className="dv-answer">
      <div className="dev-verdict">
        <EyeMark kind={admitted ? "D1" : "A0"} u={6} title={admitted ? "An agent that signed its visit" : "A bot nobody signed for"} />
        <p>
          <span>{admitted ? "Your agent is in." : "Turned away."}</span> <span>{second}</span>
        </p>
      </div>

      {admitted ? (
        <ul className="dv-slate" aria-label="The slate the store signed">
          {s.sponsored.map((x) => (
            <li key={x.id} className="dv-item is-sponsored">
              <p className="dv-item-paid">
                {x.label}, from {x.advertiser}
              </p>
              <p className="dv-item-name">
                <span>{x.name}</span>
                <span className="dv-item-price">${x.price}</span>
              </p>
              <p className="dv-item-more">
                {x.features.join(", ")}
                {shown.includes(x.id) && <span className="dv-item-shown">. Your agent showed it to its person.</span>}
              </p>
            </li>
          ))}
          {s.plain.map((x) => (
            <li key={x.id} className="dv-item">
              <p className="dv-item-name">
                <span>{x.name}</span>
                <span className="dv-item-price">${x.price}</span>
              </p>
              <p className="dv-item-more">{x.features.join(", ")}</p>
            </li>
          ))}
        </ul>
      ) : (
        <>
          <div className="dev-refused">
            {["{", `  "outcome": "refused",`, `  "reason": ${q(s.reason ?? "")},`, `  "plain": [],`, `  "sponsored": []`, "}"].map((line, n) => (
              <code className="dev-code" key={n}>
                {line}
              </code>
            ))}
          </div>
          <p className="dev-answer-say">Nothing to report, and nobody pays.</p>
        </>
      )}
      <p className="dev-receipt">
        <Tick u={2} />
        <span>
          The store signed {admitted ? "this slate" : "its refusal"}, and the signature checks out against {mono(kid)}.
        </span>
      </p>

      {live.settlement && <Settled p={live.settlement.payload} ok={live.settled} fee={terms.fee} />}
      {failed && !live.settlement && (
        <p className="dv-fail dv-fail-late" role="alert">
          <Cross u={2} />
          <span>{failed.said}</span>
        </p>
      )}
    </div>
  );
}

function Settled({ p, ok, fee }: { p: Settlement; ok?: boolean | null; fee: number }) {
  return (
    <div className="dv-settle">
      <p className="dv-settle-say">{p.total > 0 ? `Settled for ${dollars(p.total)}.` : "Settled. Nobody pays."}</p>
      <dl className="answers dv-sums">
        {p.basis === "toll" ? (
          <div>
            <dt>Your agent pays the toll</dt>
            <dd>{dollars(p.total)}</dd>
          </div>
        ) : (
          p.charges.map((c) => (
            <div key={c.id}>
              <dt>{c.advertiser} pays for the listing</dt>
              <dd>{dollars(c.amount)}</dd>
            </div>
          ))
        )}
        <div>
          <dt>The store keeps</dt>
          <dd>{dollars(p.store_keeps)}</dd>
        </div>
        <div>
          <dt>Eyeball takes {pct(fee)}</dt>
          <dd>{dollars(p.eyeball_fee)}</dd>
        </div>
      </dl>
      <p className={`dev-receipt${ok === false ? " is-bad" : ""}`}>
        {ok === true ? <Tick u={2} /> : ok === false ? <Cross u={2} /> : null}
        <span>
          {ok === true ? (
            <>The store signed the settlement too. It checks out against the same key.</>
          ) : ok === false ? (
            "The store’s signature on it doesn’t check out."
          ) : (
            "Checking the store’s signature."
          )}
        </span>
      </p>
    </div>
  );
}

/** One code sample on a sheet of paper: its name and the word "copy" on the top edge. */
function Code({ label, children }: { label: string; children: string }) {
  const id = useId();
  return (
    <figure className="doc-code">
      <figcaption className="doc-code-top">
        <span className="e-label" id={id}>
          {label}
        </span>
        <Copy text={children} about={id} />
      </figcaption>
      <pre className="code" tabIndex={0} role="group" aria-labelledby={id}>
        <code>{children}</code>
      </pre>
    </figure>
  );
}

/** Every step of the run as it happens: what it did, what it found, and the real request and answer. */
function Steps({ live, origin }: { live: Live; origin: string }) {
  if (!live.steps.length) return null;
  return (
    <ol className="dv-steps" aria-label="Each step of the visit, as it ran">
      {live.steps.map((s, n) => (
        <li key={s.id} className={`dv-step is-${s.state}`}>
          <span className="dv-step-n" aria-hidden="true">
            {n + 1}
          </span>
          <div className="dv-step-body">
            <p className="dv-step-head">
              <span className="dv-step-title">{s.title}</span>
              {s.call && (
                <span className="dv-step-call">
                  {s.call.verb} {s.call.path}
                  {s.call.status !== undefined && <span className="dv-step-status">{s.call.status}</span>}
                </span>
              )}
            </p>
            <p className="dv-step-said">
              <span className="dv-step-mark">
                {s.state === "done" ? <Tick u={2} /> : s.state === "failed" ? <Cross u={2} /> : null}
              </span>
              <span>{s.said}</span>
            </p>
            {s.call && s.call.status !== undefined && (
              <details className="dv-step-more">
                <summary>The request and the answer</summary>
                <div className="dv-pair">
                  <Code label="The request, as curl">{curl(origin, s.call.path, s.call.body)}</Code>
                  <Code label={`The answer, ${s.call.status}`}>{s.call.got === null ? "(not JSON)" : pretty(s.call.got)}</Code>
                </div>
              </details>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}

/**
 * The first screen's object: choose how your agent pays its way, watch your browser sign the visit
 * and send it, and read the store's signed answer beside it. The store's findings land on the
 * lines it read, in the order it checks them. It runs when the page opens, and again for each
 * choice.
 */
function LiveVisit({ origin }: { origin: string }) {
  const { live, start } = useLiveVisit();
  const lines = visitLines(live);
  const found = findings(live);
  const askId = useId();
  const last = live.steps[live.steps.length - 1];
  return (
    <div className="dv-live">
      <div className="dev-call">
        <div className="dev-ask">
          <p className="dev-col-name" id={askId}>
            Your agent sends
          </p>
          <div className="dev-sheet">
            <div className="dev-who" role="group" aria-label="How your agent pays its way">
              {modes.map((m) => (
                <button key={m.id} type="button" aria-pressed={live.mode === m.id} onClick={() => start(m.id)}>
                  {m.name}
                </button>
              ))}
            </div>
            <div className="dev-lines" tabIndex={0} role="group" aria-labelledby={askId}>
              {lines.map((l, n) => {
                const f = l.finding && found ? found[l.finding] : null;
                return (
                  <div
                    key={n}
                    className={`dev-line${f ? ` is-checked ${f.ok ? "is-ok" : "is-bad"}` : ""}${l.quiet ? " is-quiet" : ""}`}
                    style={l.finding ? ({ "--n": findingOrder.indexOf(l.finding) } as CSSProperties) : undefined}
                  >
                    <code className="dev-code">{l.code}</code>
                    {f && (
                      <span className="dev-check">
                        {f.ok ? <Tick u={2} /> : <Cross u={2} />}
                        <span>{f.say}</span>
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="dev-reply">
          <p className="dev-col-name">The store answers</p>
          <StoreAnswer live={live} />
        </div>
      </div>

      <div className="dv-run">
        <button type="button" className="e-btn is-large" disabled={live.busy} onClick={() => start(live.mode)}>
          {live.busy ? "Sending…" : live.steps.length ? "Send another visit" : "Send a visit"}
        </button>
        <p className="dv-run-say" aria-live="polite">
          {last ? last.said : "Your browser is about to make your agent a key."}
        </p>
      </div>
      <Steps live={live} origin={origin} />
    </div>
  );
}

/* ------------------------------------------------------------------ a receipt you can break */

type MsgId = "request" | "slate" | "report";
interface Msg {
  id: MsgId;
  name: string;
  payload: unknown;
  kid: string | null;
  sig: string | null;
}
interface Loaded {
  id: string;
  msgs: Msg[];
  keys: Record<string, JsonWebKey & { kid?: string }>;
}

/** The value "Change one character" changes in each message: one digit of a number that matters. */
const nudgeAt: Record<MsgId, RegExp> = {
  request: /("maxPrice": )(\d+)/,
  slate: /("price": )(\d+)/,
  report: /("visit": "v)(\d+)/,
};
function nudge(text: string, id: MsgId) {
  const m = nudgeAt[id].exec(text);
  if (!m) {
    const i = text.search(/\d/);
    return i < 0 ? `${text} ` : text.slice(0, i) + String((Number(text[i]) + 1) % 10) + text.slice(i + 1);
  }
  const d = m[2];
  const changed = d.slice(0, -1) + String((Number(d[d.length - 1]) + 1) % 10);
  return text.slice(0, m.index) + m[1] + changed + text.slice(m.index + m[0].length);
}

/**
 * One line of a message, short enough to quote: the whole line when it fits, or else its field
 * name and the few characters around `at`, where it first differs from the other version.
 */
function snippet(line: string, at: number, n = 40) {
  const t = line.trim().replace(/,$/, "");
  if (t.length <= n) return t;
  if (at < n - 8) return `${t.slice(0, n - 1)}…`;
  const field = /^"[^"]*": /.exec(t)?.[0] ?? "";
  const from = Math.max(field.length, at - 12);
  return `${field}…${t.slice(from, from + 24)}${from + 24 < t.length ? "…" : ""}`;
}
/** What you changed, in one line: the first line that differs from what was signed. */
function whatChanged(now: string, was: string) {
  let parsed: unknown;
  try {
    parsed = JSON.parse(now);
  } catch {
    return "It isn’t valid JSON any more, so no signature can match it.";
  }
  if (canonical(parsed) === canonical(JSON.parse(was))) return "You changed only spacing or order, which isn’t signed.";
  const a = was.split("\n");
  const b = now.split("\n");
  const i = a.findIndex((line, k) => line.trim() !== (b[k] ?? "").trim());
  if (i < 0) return "You added to the end of it.";
  const x = a[i].trim();
  const y = (b[i] ?? "").trim();
  let at = 0;
  while (at < x.length && x[at] === y[at]) at++;
  return y ? `You changed ${snippet(x, at)} to ${snippet(y, at)}.` : `You took out ${snippet(x, at)}.`;
}

/** Who signed what on one visit of the day, in words, and the messages it has (the same day the API serves). */
function aboutVisit(id: string) {
  const v = visitById(id);
  const a = v ? AGENTS.find((x) => x.id === v.agentId) : undefined;
  const who = !a ? "The agent" : a.signed ? a.name : "The bot";
  const tabs: { id: MsgId; name: string }[] = [
    { id: "request", name: `${who}’s visit` },
    { id: "slate", name: "The store’s slate" },
  ];
  if (v && v.state !== "turned") tabs.push({ id: "report", name: `${who}’s report` });
  const lead = !v || !a
    ? ""
    : !a.signed
      ? "An unsigned bot sent it, so only the store’s refusal is signed."
      : v.state === "turned"
        ? `An agent called ${a.name} signed the visit, and the store signed its refusal.`
        : `An agent called ${a.name} signed the visit and the report, and the store signed its slate.`;
  /** How many of its messages carry a signature. */
  const signatures = !a || !a.signed ? 1 : v?.state === "turned" ? 2 : 3;
  return { tabs, lead, signatures };
}

/**
 * One visit's receipts, as /api/v1/visits/<id> hands them out, each checked in your browser against
 * its key from /api/v1/keys. Change any character and the check fails; put it back and it passes.
 * The page opens on v005; /developers?visit=v123 opens another.
 */
function BreakReceipt() {
  const [id, setId] = useState(SHOWN_VISIT);
  const [got, setGot] = useState<Loaded | null>(null);
  const [error, setError] = useState("");
  const [texts, setTexts] = useState<Partial<Record<MsgId, string>>>({});
  const [checks, setChecks] = useState<Partial<Record<MsgId, boolean>>>({});
  const [on, setOn] = useState<MsgId>("request");
  const [attempt, setAttempt] = useState(0);
  const fieldId = useId();
  const sayId = useId();

  useEffect(() => {
    const asked = new URLSearchParams(window.location.search).get("visit");
    const want = asked && /^v\d{3}$/.test(asked) && visitById(asked) ? asked : SHOWN_VISIT;
    setId(want);
    setError("");
    let live = true;
    void (async () => {
      const [v, k] = await Promise.all([send(visitPath(want)), send(KEYS_PATH)]);
      if (!live) return;
      if (v.status === 0 || k.status === 0) return setError(`Couldn’t reach the store for ${visitPath(want)}. Is it running?`);
      const r = (v.json as { receipts?: ReceiptSet } | null)?.receipts;
      if (!r) return setError(`${visitPath(want)} came back ${v.status}${errorOf(v.json) ? `: “${errorOf(v.json)}”` : "."}`);
      const keyList = (k.json as { keys?: (JsonWebKey & { kid?: string })[] } | null)?.keys ?? [];
      const keys = Object.fromEntries(keyList.filter((x) => x.kid).map((x) => [x.kid!, x]));
      const signed = { request: r.request, slate: r.slate, report: r.report };
      const msgs: Msg[] = aboutVisit(want).tabs.flatMap((t) => {
        const m = signed[t.id];
        return m ? [{ ...t, payload: m.payload, kid: m.kid, sig: m.sig }] : [];
      });
      setGot({ id: want, msgs, keys });
      setTexts(Object.fromEntries(msgs.map((m) => [m.id, pretty(m.payload, true)])));
      setOn(r.request.sig ? "request" : "slate");
    })();
    return () => {
      live = false;
    };
  }, [attempt]);

  // Check every message as it stands now, a moment after each change.
  useEffect(() => {
    if (!got) return;
    let live = true;
    const t = window.setTimeout(async () => {
      const next: Partial<Record<MsgId, boolean>> = {};
      for (const m of got.msgs) {
        const jwk = m.kid ? got.keys[m.kid] : undefined;
        if (!m.sig || !m.kid || !jwk) continue;
        let payload: unknown;
        try {
          payload = JSON.parse(texts[m.id] ?? "");
        } catch {
          next[m.id] = false;
          continue;
        }
        next[m.id] = await verify({ payload, kid: m.kid, sig: m.sig }, jwk);
      }
      if (live) setChecks(next);
    }, 120);
    return () => {
      live = false;
      window.clearTimeout(t);
    };
  }, [texts, got]);

  const about = aboutVisit(id);
  const tabs = got?.msgs ?? about.tabs;
  const path = visitPath(id);
  const msg = got?.msgs.find((m) => m.id === on) ?? got?.msgs[0];
  const original = msg ? pretty(msg.payload, true) : "";
  const text = msg ? (texts[msg.id] ?? original) : "";
  const changed = !!msg && text !== original;
  const signedMsgs = got?.msgs.filter((m) => m.sig) ?? [];
  const checked = signedMsgs.filter((m) => checks[m.id] !== undefined);
  const matching = signedMsgs.filter((m) => checks[m.id] === true).length;
  const verdict = msg ? (msg.sig ? checks[msg.id] : null) : undefined;
  const jwk = msg?.kid ? got?.keys[msg.kid] : undefined;
  const edit = (value: string) => msg && setTexts((t) => ({ ...t, [msg.id]: value }));

  return (
    <Sec id="check" title="Change one character, and the check fails.">
      <p className="e-lead dv-break-lead">
        Here is visit {id} from the store&rsquo;s day, as {mono(path)} sends it. {about.lead}{" "}
        {about.signatures === 1 ? "Your browser checks it against the store’s key from" : "Your browser checks each one against its key from"}{" "}
        {mono(KEYS_PATH)}.
      </p>
      <div className={`dv-break${verdict === false ? " is-broken" : ""}`}>
        <div className="dev-sheet dv-break-sheet" style={{ "--tabs": tabs.length } as CSSProperties}>
          <div className="dev-who" role="group" aria-label="Which signed message">
            {tabs.map((m) => (
              <button
                key={m.id}
                type="button"
                aria-pressed={(msg?.id ?? on) === m.id}
                disabled={!got}
                onClick={() => setOn(m.id)}
              >
                {m.name}
              </button>
            ))}
          </div>
          {error ? (
            <div className="dv-break-wait">
              <p className="e-error" role="alert">
                {error}
              </p>
              <button type="button" className="e-btn is-quiet" onClick={() => setAttempt((n) => n + 1)}>
                Try again
              </button>
            </div>
          ) : !msg ? (
            <p className="dv-break-wait">Fetching {path} and the keys.</p>
          ) : (
            <>
              <label htmlFor={fieldId} className="sr-only">
                {msg.name}, as it was signed. Change any character to test the signature.
              </label>
              <textarea
                id={fieldId}
                className="dv-edit"
                value={text}
                rows={text.split("\n").length}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                autoComplete="off"
                aria-describedby={sayId}
                onChange={(e) => edit(e.target.value)}
              />
              <dl className="dv-signed">
                <div>
                  <dt>Signed by</dt>
                  <dd>{msg.kid ?? "nobody"}</dd>
                </div>
                <div>
                  <dt>Signature</dt>
                  <dd>{msg.sig ?? "none"}</dd>
                </div>
              </dl>
            </>
          )}
        </div>

        <div className="dv-break-side">
          <p className={`dv-count${matching < checked.length ? " is-broken" : ""}`} aria-live="polite">
            {!got || checked.length < signedMsgs.length
              ? "Checking the signatures."
              : signedMsgs.length === 1
                ? matching
                  ? "Its one signature matches."
                  : "Its one signature no longer matches."
                : `${matching} of ${signedMsgs.length} signatures match.`}
          </p>
          {msg && (
            <div id={sayId} className="dv-said-box">
              <p className={`dv-said${verdict === false ? " is-bad" : ""}`}>
                {verdict === true ? <Tick u={2} /> : verdict === false ? <Cross u={2} /> : null}
                <span>
                  {verdict === null
                    ? `${msg.name} carries no signature, so there’s nothing to check.`
                    : verdict === undefined
                      ? "Checking."
                      : verdict
                        ? `${msg.name} checks out against ${msg.kid}.`
                        : `${msg.name} no longer matches its signature.`}
                </span>
              </p>
              {changed && <p className="dv-what">{whatChanged(text, original)}</p>}
            </div>
          )}
          {msg?.sig && (
            <div className="dv-acts">
              <button type="button" className="e-btn is-quiet" onClick={() => edit(nudge(text, msg.id))}>
                Change one character
              </button>
              {changed && (
                <button type="button" className="e-btn is-quiet" onClick={() => edit(original)}>
                  Put it back
                </button>
              )}
            </div>
          )}
          {msg?.kid && jwk && (
            <p className="dv-key">
              The key it&rsquo;s checked against, from {mono(KEYS_PATH)}: {mono(`"kid": ${q(msg.kid)}, "x": ${q(String(jwk.x))}`)}
            </p>
          )}
        </div>
      </div>
    </Sec>
  );
}

/* ------------------------------------------------------------------ the reference: samples */

/** The slate the door gives the example errand, by the rules it applies (sim.decide, as live.ts calls it). */
const example = (() => {
  const v = decide(0, 0, { ...AGENTS[0], id: AGENT, name: AGENT, signed: true, mode: "carry", maxToll: 0, overLimit: "carry", priceTolerance: 9 }, TASK, TERMS_DEFAULT, 1);
  const item = (id: string) => {
    const p = CATALOGUE.find((x) => x.id === id)!;
    return { id: p.id, name: `${p.brand} ${p.name}`, price: p.price, features: p.features };
  };
  const sponsored = v.sponsored.map((id) => ({ ...item(id), label: "Sponsored", advertiser: CATALOGUE.find((x) => x.id === id)!.brand }));
  const plain = v.organic.filter((id) => !v.sponsored.includes(id)).slice(0, 3).map(item);
  const first = sponsored[0];
  const amount = first ? (v.charges.find((c) => c.productId === first.id)?.amount ?? 0) : 0;
  const cents = (x: number) => Math.round(x * 100) / 100;
  return { plain, sponsored, first, amount, keeps: cents(amount * (1 - T.fee)), fee: cents(amount * T.fee) };
})();

const v5 = visitById(SHOWN_VISIT)!;
const KEY_IDS = [T.kid, ...KNOWN.map((a) => agentKid(a.id))];
const jwkLine = (kid: string) => `{ "kty": "OKP", "crv": "Ed25519", "x": "…", "kid": ${q(kid)} }`;

const termsAnswer = `{
  "protocol": ${q(T.protocol)},
  "store": ${q(T.store)},
  "kid": ${q(T.kid)},
  "toll": ${T.toll},
  "floor": ${T.floor},
  "maxSponsored": ${T.maxSponsored},
  "labels": ${q(T.labels)},
  "fee": ${T.fee},
  "keys": [
${KEY_IDS.map((k) => `    ${jwkLine(k)}`).join(",\n")}
  ],
  "visit": ${q(VISIT_PATH)},
  "report": ${q(REPORT_PATH)}
}`;

/** An unsigned visit: it runs as it is, and the store turns it away with a signed refusal. */
const unsignedVisit = {
  request: {
    payload: { protocol: PROTOCOL, visit: "", agent: AGENT, kid: "", store: T.store, task: TASK, offer: "carry", at: "2026-12-12T09:00:00Z" },
    kid: null,
    sig: null,
  },
};

const slateAnswer = pretty({
  slate: {
    payload: {
      protocol: PROTOCOL,
      visit: "live-…",
      request: "…",
      store: T.store,
      kid: T.kid,
      outcome: "admitted",
      basis: "carry",
      plain: example.plain,
      sponsored: example.sponsored,
      at: "…",
    },
    kid: T.kid,
    sig: "…",
  },
});

const reportRequest = (origin: string) => `curl -s ${origin}${REPORT_PATH} \\
  -H 'content-type: application/json' \\
  -d '{
  "slate": { "payload": { … }, "kid": ${q(T.kid)}, "sig": "…" },
  "report": {
    "payload": {
      "protocol": ${q(PROTOCOL)},
      "visit": "live-…",
      "slate": "<SHA-256 of the slate, in hex>",
      "agent": ${q(AGENT)},
      "kid": "${AGENT}-…",
      "shown": ${oneLine(example.first ? [example.first.id] : [])},
      "left_out": [],
      "bought": null,
      "at": "…"
    },
    "kid": "${AGENT}-…",
    "sig": "…"
  },
  "key": { "kty": "OKP", "crv": "Ed25519", "x": "…" }
}'`;

const settlementAnswer = pretty({
  settlement: {
    payload: {
      protocol: PROTOCOL,
      visit: "live-…",
      report: "…",
      basis: "carry",
      charges: example.first ? [{ id: example.first.id, advertiser: example.first.advertiser, amount: example.amount }] : [],
      total: example.amount,
      store_keeps: example.keeps,
      eyeball_fee: example.fee,
      at: "…",
    },
    kid: T.kid,
    sig: "…",
  },
});

const signCode = `const enc = new TextEncoder();
const b64url = (bytes) => Buffer.from(bytes).toString("base64url");

// The bytes that get signed: JSON with object keys sorted at every depth,
// undefined dropped.
function canonical(value) {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return \`[\${value.map(canonical).join(",")}]\`;
  return \`{\${Object.keys(value)
    .filter((k) => value[k] !== undefined)
    .sort()
    .map((k) => \`\${JSON.stringify(k)}:\${canonical(value[k])}\`)
    .join(",")}}\`;
}

async function signWith(privateKey, kid, payload) {
  const sig = await crypto.subtle.sign("Ed25519", privateKey, enc.encode(canonical(payload)));
  return { payload, kid, sig: b64url(new Uint8Array(sig)) };
}

async function verifyWith(jwk, signed) {
  const key = await crypto.subtle.importKey("jwk", { kty: "OKP", crv: "Ed25519", x: jwk.x },
    { name: "Ed25519" }, false, ["verify"]);
  return crypto.subtle.verify("Ed25519", key, Buffer.from(signed.sig, "base64url"),
    enc.encode(canonical(signed.payload)));
}

// How a slate names your visit, and your report names the slate:
// SHA-256 of the whole signed message, { payload, kid, sig }, in hex.
async function hash(value) {
  const d = await crypto.subtle.digest("SHA-256", enc.encode(canonical(value)));
  return Buffer.from(d).toString("hex");
}`;

const visitAnswer = `{
  "visit": {
    "id": ${q(v5.id)},
    "agentId": ${q(v5.agentId)},
    "task": ${pretty(v5.task, false, 2)},
    "state": ${q(v5.state)},
    "shown": ${oneLine(v5.shown)},
    "charges": ${oneLine(v5.charges)},
    …
  },
  "receipts": {
    "request": { "payload": { … }, "kid": ${q(agentKid(v5.agentId))}, "sig": "…" },
    "slate": { "payload": { … }, "kid": ${q(T.kid)}, "sig": "…" },
    "report": { "payload": { … }, "kid": ${q(agentKid(v5.agentId))}, "sig": "…" },
    "keys": { ${q(T.kid)}: { … }, ${q(agentKid(v5.agentId))}: { … } }
  }
}`;

const keysAnswer = `{
  "keys": [
${KEY_IDS.map((k) => `    ${jwkLine(k)}`).join(",\n")}
  ]
}`;

/** From a copy of the repo, against the store this page is served from. */
const runExample = (origin: string) => `node examples/agent.mjs ${origin}

# the same, through npm
npm run agent -- ${origin}`;

/** What it printed on 2026-12-12 against the dev server. The key and the visit are new each run. */
const exampleOutput = `Made a key for your agent: example-agent-PiaXQA.
halden-goods lets agents in for a toll of 8¢, or for carrying up to 2 sponsored listings.
Admitted as visit live-mxk4u6u0-0. 1 plain results, 1 sponsored.
Showing your person: Trailmark Ridge boots, $139 (Sponsored, from Trailmark).
  Trailmark paid 25¢ for trailmark-ridge.
The store keeps 22¢. Eyeball takes 3¢.
Visit live-mxk4u6u0-0 settled for 25¢. The store's signature checks out.`;

/* ------------------------------------------------------------------ the reference: fields */

/** Every route the door has (the folders under app/), and the part of this page that explains it. */
const ROUTES = [
  { verb: "GET", path: TERMS_PATH, part: "terms", does: "The store’s terms: what a visit costs, where to send it, and the keys that sign the answers." },
  { verb: "POST", path: VISIT_PATH, part: "visit", does: "Your agent’s signed visit. The store answers with a signed slate." },
  { verb: "POST", path: REPORT_PATH, part: "report", does: "Your agent’s signed report of what it showed. The store answers with a signed settlement." },
  {
    verb: "GET",
    path: visitPath("{id}"),
    part: "receipts",
    does: `Any visit of the store’s day, ${FIRST_VISIT} to ${LAST_VISIT}, with every message signed on it.`,
  },
  { verb: "GET", path: KEYS_PATH, part: "keys", does: "Every public key that signs on this door." },
] as const;
/** The routes that take a message your agent signed. */
const SIGNED_ROUTES = ROUTES.filter((r) => r.verb === "POST").length;

const termsRows: Fact[] = [
  [mono("protocol"), mono(q(T.protocol)), "The version this door speaks. A visit in any other is refused."],
  [mono("store"), mono(q(T.store)), "Put it in every visit."],
  [mono("kid"), mono(q(T.kid)), "The store’s own key, in keys. It signs every slate and settlement."],
  [mono("toll"), mono(String(T.toll)), `Dollars: ${dollars(T.toll)}. What a visit pays when your agent won’t carry listings.`],
  [mono("floor"), mono(String(T.floor)), `Dollars: ${dollars(T.floor)}. The least an advertiser pays for a listing your agent shows.`],
  [mono("maxSponsored"), mono(String(T.maxSponsored)), "How many sponsored listings one visit can be given."],
  [mono("labels"), mono(q(T.labels)), "Pass every sponsored listing on with its label."],
  [mono("fee"), mono(String(T.fee)), `Eyeball’s share of what a visit pays: ${pct(T.fee)}.`],
  [mono("keys"), mono("[JWK, …]"), `Every public key: the store’s, and the ${KNOWN.length} agents’ it already knows.`],
  [mono("visit, report"), mono(`${q(VISIT_PATH)}, ${q(REPORT_PATH)}`), "Where your agent sends its two calls."],
];

const visitRows: Fact[] = [
  [mono("request.payload"), "what your agent signs", "The fields below, as canonical JSON."],
  [mono("protocol"), mono(q(PROTOCOL))],
  [mono("visit"), mono('""'), "Leave it empty. The store names the visit."],
  [mono("agent"), "your agent’s name", "A short name. The store’s answer doesn’t depend on it."],
  [mono("kid"), "your key’s id", "The same kid as on the envelope."],
  [mono("store"), mono(q(T.store)), "From the terms."],
  [
    mono("task"),
    mono("{ category, text, maxPrice, size?, mustHave }"),
    `What the person asked for. category is ${list(CATEGORIES)}; maxPrice is in dollars; size, if any, is under 20; up to 6 mustHave words; text up to 200 characters.`,
  ],
  [mono("offer"), mono('"carry" | "toll"'), `Carry up to ${count(T.maxSponsored, "sponsored listing")}, or pay the ${dollars(T.toll)} toll.`],
  [mono("at"), "an ISO 8601 time", "When your agent signed it."],
  [mono("request.kid, request.sig"), "your key’s id, the signature", "Ed25519 over the canonical payload, in base64url."],
  [mono("key"), mono('{ "kty": "OKP", "crv": "Ed25519", "x": … }'), "Your public key, when the store doesn’t know your agent yet."],
];

const slateRows: Fact[] = [
  [mono("visit"), mono('"live-…"'), "The store’s name for this visit. Your report uses it."],
  [mono("request"), "64 hex characters", "SHA-256 of the request you signed, so the answer can’t be moved onto another one."],
  [mono("outcome, reason"), mono('"admitted" | "refused"'), "A refusal says why: no signature, or one that doesn’t match the key."],
  [mono("basis, toll"), mono('"carry" | "toll"'), "How this visit pays its way. A toll visit also says how much."],
  [mono("plain"), mono("[{ id, name, price, features }]"), "Up to 3 listings that fit, cheapest first. Nobody paid for these."],
  [
    mono("sponsored"),
    mono("[{ id, name, price, features, label, advertiser }]"),
    `Up to ${T.maxSponsored}, only among listings that fit, highest bid first. None on a toll visit.`,
  ],
  [mono("protocol, store, kid, at"), "", "Who signed it, with which key, and when."],
];

const reportRows: Fact[] = [
  [mono("visit"), "the slate’s visit"],
  [mono("slate"), "64 hex characters", "SHA-256 of the slate, exactly as the store signed it."],
  [mono("shown"), mono("[id, …]"), "The sponsored listings your agent showed its person. Only ids from the slate."],
  [mono("left_out"), mono("[{ id, reason }]"), "The rest, each with why."],
  [mono("bought"), mono("id | null"), "What the person bought, if your agent knows."],
  [mono("protocol, agent, kid, at"), "", "As in the visit."],
];

const settlementRows: Fact[] = [
  [mono("report"), "64 hex characters", "SHA-256 of your signed report."],
  [mono("basis"), mono('"carry" | "toll"'), "From the slate."],
  [mono("charges"), mono("[{ id, advertiser, amount }]"), "What each advertiser pays, for each listing your agent showed."],
  [mono("total"), "dollars", "The charges added up, or the toll."],
  [mono("store_keeps, eyeball_fee"), "dollars", `The total, split ${pct(1 - T.fee)} and ${pct(T.fee)}, to the cent.`],
  [mono("protocol, visit, at"), "", "As in the slate."],
];

const errorRows: Fact[] = [
  [mono("400"), mono("Send { request: { payload, kid, sig } }."), `POST ${VISIT_PATH} with no request, or a body that isn’t JSON.`],
  [mono("400"), mono(`This door speaks ${PROTOCOL}.`), "protocol is missing, or another version."],
  [mono("400"), mono(`This is ${T.store}.`), "store names a different store."],
  [mono("400"), mono("The task needs a category, a maxPrice, mustHave and text."), "A task field is missing, or out of range."],
  [mono("400"), mono("offer is carry or toll.")],
  [mono("400"), mono("Send { slate, report }, both signed."), `POST ${REPORT_PATH} without both.`],
  [mono("422"), mono("That slate was not signed by this store."), "Send the slate back exactly as it came."],
  [mono("422"), mono("The report’s signature does not check out.")],
  [mono("422"), mono("The report is for a different visit.")],
  [mono("422"), mono("The report names a different slate."), "Its slate hash doesn’t match the slate you sent."],
  [mono("422"), mono("<id> was not in this slate’s sponsored listings."), "shown can only name the slate’s sponsored listings."],
  [mono("404"), mono("No visit <id> today."), `An id outside ${FIRST_VISIT} to ${LAST_VISIT}.`],
  [mono("405"), "no body", "A GET where the route takes POST, or the other way round."],
];

const receiptRows: Fact[] = [
  [mono("visit"), mono("{ id, agentId, task, state, shown, dropped, charges, says, … }"), "What happened, as the store’s day records it."],
  [mono("receipts.request"), mono("{ payload, kid, sig }"), "The visit as the agent signed it. An unsigned bot’s has kid and sig set to null."],
  [mono("receipts.slate"), mono("{ payload, kid, sig }"), "The store’s answer, signed by the store."],
  [mono("receipts.report"), mono("{ payload, kid, sig } | null"), "The agent’s report. Null when the store turned the visit away."],
  [mono("receipts.keys"), mono("{ <kid>: JWK }"), "The public keys that signed this visit’s messages."],
];

/* ------------------------------------------------------------------ the index */

const groups = ["Your agent", "Anyone"] as const;
type Group = (typeof groups)[number];

/** Every part of the reference, in page order, with the short name the index gives it. */
const parts: readonly (readonly [id: string, name: string, group: Group])[] = [
  ["routes", "Every route", "Your agent"],
  ["terms", "The store’s terms", "Your agent"],
  ["sign", "Signing", "Your agent"],
  ["visit", "The visit", "Your agent"],
  ["report", "The report", "Your agent"],
  ["errors", "Errors", "Your agent"],
  ["example", "The example agent", "Your agent"],
  ["receipts", "A visit’s receipts", "Anyone"],
  ["keys", "Public keys", "Anyone"],
  ["later", "Not built yet", "Anyone"],
];

const NARROW = "(max-width: 899px)";

/** The side index: every part by who it is for. On a wide screen it stays beside the page and
 * marks the part you are reading; on a phone it folds into one line at the top. */
function Index() {
  const [open, setOpen] = useState(true);
  const [here, setHere] = useState<string | null>(null);
  const box = useRef<HTMLElement>(null);

  useEffect(() => {
    const narrow = matchMedia(NARROW);
    const fit = () => setOpen(!narrow.matches);
    fit();
    narrow.addEventListener("change", fit);
    return () => narrow.removeEventListener("change", fit);
  }, []);

  useEffect(() => {
    const crossing = new Map<string, boolean>();
    const watch = new IntersectionObserver(
      (entries) => {
        for (const e of entries) crossing.set(e.target.id, e.isIntersecting);
        const first = parts.find(([id]) => crossing.get(id));
        if (first) setHere(first[0]);
      },
      { rootMargin: "-18% 0px -72% 0px" },
    );
    for (const [id] of parts) {
      const part = document.getElementById(id);
      if (part) watch.observe(part);
    }
    return () => watch.disconnect();
  }, []);

  // Keep the marked part in sight when the index is taller than the window.
  useEffect(() => {
    const nav = box.current;
    if (!nav || !here || nav.scrollHeight <= nav.clientHeight) return;
    const link = nav.querySelector<HTMLElement>(`a[href="#${here}"]`);
    if (!link) return;
    const a = link.getBoundingClientRect(),
      b = nav.getBoundingClientRect();
    if (a.top < b.top + 24) nav.scrollTop -= b.top + 24 - a.top;
    else if (a.bottom > b.bottom - 24) nav.scrollTop += a.bottom - (b.bottom - 24);
  }, [here]);

  return (
    <nav className="dev-index" aria-label="On this page" ref={box}>
      <details open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
        <summary>On this page</summary>
        {groups.map((g) => (
          <div className="dev-index-group" key={g}>
            <p className="dev-index-name">{g}</p>
            <ul>
              {parts
                .filter(([, , group]) => group === g)
                .map(([id, name]) => (
                  <li key={id}>
                    <a href={`#${id}`} aria-current={here === id ? "location" : undefined}>
                      {name}
                    </a>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </details>
    </nav>
  );
}

/** One part of the reference: a plain sentence as its heading, then the samples and facts. */
function Part({ id, title, children }: { id: string; title: ReactNode; children: ReactNode }) {
  return (
    <section className="dev-part" id={id} aria-labelledby={`${id}-title`}>
      <h2 className="page-sec-title" id={`${id}-title`}>
        {title}
      </h2>
      <div className="doc">{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ page */

export default function Developers() {
  const origin = useOrigin();
  return (
    <div className="docs dev">
      <PageHead
        title={`${cap(word(SIGNED_ROUTES))} signed calls get your agent through the door.`}
        beat={`It carries up to ${count(T.maxSponsored, "sponsored listing")}, or pays the ${dollars(T.toll)} toll.`}
        lead={`Your browser makes your agent a key and sends ${STORE.name} a visit, right here. The store, its shelves, its advertisers and its day of visits are made up. The door and every signature are real.`}
      >
        <LiveVisit origin={origin} />
      </PageHead>

      <BreakReceipt />

      <div className="wrap dev-body">
        <Index />
        <Arrive />
        <div className="dev-docs">
          <Part id="routes" title={`The door has ${word(ROUTES.length)} routes, and ${word(SIGNED_ROUTES)} of them take a signed message.`}>
            <p className="e-lead">
              Your agent reads the terms, then signs the visit and the report it sends. Anyone can read a
              visit&rsquo;s receipts and the keys, and check every signature.
            </p>
            <Rows
              rows={ROUTES.map(
                (r) =>
                  [
                    route(r.verb, r.path),
                    r.does,
                    <a href={`#${r.part}`} key={r.part}>
                      {parts.find(([id]) => id === r.part)?.[1]}
                    </a>,
                  ] as const,
              )}
              major
            />
          </Part>

          <Part id="terms" title={"Start at the store’s terms."}>
            <p className="e-lead">
              One file at the store&rsquo;s own address says what a visit costs, where to send it, and which keys sign the
              answers.
            </p>
            <Code label="Ask for the terms">{curl(origin, TERMS_PATH)}</Code>
            <Code label="What comes back">{termsAnswer}</Code>
            <Rows rows={termsRows} major />
            <Lines
              items={[
                "The toll and the floor are the store’s to change. Read them before each visit.",
                <>
                  {mono("kid")} names the store&rsquo;s own key in {mono("keys")}. Check every slate and settlement
                  against it.
                </>,
              ]}
            />
          </Part>

          <Part id="sign" title="Every message is signed the same way.">
            <p className="e-lead">
              A message travels as {mono("{ payload, kid, sig }")}: what was said, which key said it, and an Ed25519
              signature over the payload as canonical JSON.
            </p>
            <Code label="Sign and check, in Node 24">{signCode}</Code>
            <Lines
              items={[
                "Canonical JSON sorts object keys at every depth and drops anything undefined. Spacing and key order never change a signature. Any character of a value does.",
                <>
                  The payload carries the same {mono("kid")} as the envelope.
                </>,
                <>
                  The store already has the keys of the {KNOWN.length} agents in its day. Any other agent sends its
                  public key with the visit, as {mono("key")}, and the signature has to match it.
                </>,
                <>Signatures and {mono("x")} are base64url, with no padding.</>,
              ]}
            />
          </Part>

          <Part id="visit" title="Send a visit. The store signs its answer.">
            <p className="e-lead">
              Your agent signs what its person asked for and how it will pay its way. The store answers with plain
              results and labelled sponsored listings, and signs that.
            </p>
            <Code label="A visit with no signature, to try">{curl(origin, VISIT_PATH, unsignedVisit)}</Code>
            <Rows rows={visitRows} major />
            <Code label={"What comes back when it’s signed"}>{slateAnswer}</Code>
            <Rows rows={slateRows} major />
            <Lines
              items={[
                <>
                  Sent with no signature, as in the sample, the visit is turned away: a 200 with a signed slate whose{" "}
                  {mono("outcome")} is {mono('"refused"')}, and the reason. The visit at the top signs its own; step 3
                  has it as curl.
                </>,
                `Sponsored listings come only from listings that fit what the person asked for (the price, the size, the must-haves), highest bid first, up to ${T.maxSponsored}.`,
                "Pass each sponsored listing on with its label and its advertiser.",
                "Offer the toll, and the slate has nothing sponsored in it.",
              ]}
            />
          </Part>

          <Part id="report" title="Report what your agent showed.">
            <p className="e-lead">
              Your agent signs which sponsored listings it showed its person, and why it left any out. The store checks
              both signatures, works out who pays, and signs that too.
            </p>
            <Code label="The report">{reportRequest(origin)}</Code>
            <Rows rows={reportRows} major />
            <Code label="What comes back">{settlementAnswer}</Code>
            <Rows rows={settlementRows} major />
            <Lines
              items={[
                `An advertiser pays only for a listing your agent reports it showed: the next sponsored bid on the slate plus a cent, at least the ${dollars(T.floor)} floor, never more than its own bid.`,
                `A toll visit settles for the toll, ${dollars(T.toll)}. Its slate has nothing sponsored, so its report shows nothing.`,
                `Eyeball takes ${pct(T.fee)} of the total. The store keeps the rest.`,
                <>
                  Send the slate back exactly as the store signed it. The signatures in this sample are placeholders;
                  step 4 of the visit at the top has a real report as curl.
                </>,
              ]}
            />
          </Part>

          <Part id="errors" title="Fix it, then send it again.">
            <Code label="Every error">{'{ "error": "…" }'}</Code>
            <Rows rows={errorRows} major />
            <Lines items={["A visit the store turns away isn’t an error. It’s a 200 with a signed slate that says why."]} />
          </Part>

          <Part id="example" title="The whole visit, in one file.">
            <p className="e-lead">
              <a href={EXAMPLE}>examples/agent.mjs</a> makes your agent a key, sends the visit, reports the first
              sponsored listing and checks the store&rsquo;s signature. It needs Node 24 and nothing else.
            </p>
            <Code label="Run it">{runExample(origin)}</Code>
            <Code label="What it prints">{exampleOutput}</Code>
            <p className="doc-after">
              Your key and your visit are new each run. <a href={EXAMPLE}>Read the file on GitHub</a>.
            </p>
          </Part>

          <Part id="receipts" title="Every visit in the day keeps its receipts.">
            <p className="e-lead">
              The store&rsquo;s day has {VISITS_PER_DAY} visits, {FIRST_VISIT} to {LAST_VISIT}, the same every time. Each
              comes with every message signed on it, ready to check.
            </p>
            <Code label={`Ask for visit ${SHOWN_VISIT}`}>{curl(origin, visitPath(SHOWN_VISIT))}</Code>
            <Code label="What comes back">{visitAnswer}</Code>
            <Rows rows={receiptRows} major />
            <Lines
              items={[
                <>
                  {mono("visit.state")} is {mono("bought")}, {mono("carried")}, {mono("toll")}, {mono("dropped")} or{" "}
                  {mono("turned")}.
                </>,
                <>
                  Try one yourself: <a href="#check">change a character of {SHOWN_VISIT}</a>.
                </>,
              ]}
            />
          </Part>

          <Part id="keys" title="Every public key, in one call.">
            <Code label="Ask for the keys">{curl(origin, KEYS_PATH)}</Code>
            <Code label="What comes back">{keysAnswer}</Code>
            <Lines
              items={[
                "The same keys are in the store’s terms. Each signed message names its key with kid.",
                "They’re made from public seeds, so anyone with this code can sign as them. They let you try the protocol; a real store keeps its private key to itself.",
              ]}
            />
          </Part>

          <Part id="later" title={"What isn’t built yet."}>
            <Lines
              items={[
                "There’s no MCP server. Your agent calls the door over plain HTTP.",
                "Nothing collects the toll over HTTP 402. The settlement records what’s owed, and no money moves.",
                <>
                  The door trusts the key your agent presents: the signature must match it, but nothing ties the key to
                  who made your agent. Web Bot Auth would. {mono("lib/botauth/verify.ts")} checks it against the
                  RFC&rsquo;s own examples, but the door&rsquo;s routes don&rsquo;t call it yet.
                </>,
                "The door keeps no record of visits, so it would settle the same report twice.",
              ]}
            />
          </Part>
        </div>
      </div>

      <Closing
        title="Run a store? Try this door on yours."
        note="A 30-day pilot starts with one day of your own access logs, read on your own machine."
      />
    </div>
  );
}
