import type { Metadata } from "next";
import Link from "next/link";
import { today } from "@/lib/eyeball/sim";
import { PROTOCOL } from "@/lib/eyeball/protocol";
import { STORE } from "@/lib/eyeball/world";
import { Console } from "./Console";
import s from "./page.module.css";

export const metadata: Metadata = {
  title: "Agents",
  description: "Your agent can shop Halden Goods in two calls: sign the visit, then sign what you showed.",
};

export default function AgentsPage() {
  // The console starts on a real errand from today: the first boots visit an agent carried a listing for.
  const day = today();
  const example = (day.find((v) => v.state === "carried" && v.task.category === "boots") ?? day.find((v) => v.state === "carried")!).task;

  const sample = `// 1. Send the visit, signed with your agent's key.
const request = await sign({
  protocol: "${PROTOCOL}", store: "${STORE.id}",
  agent, kid, offer: "carry", visit: "",
  task: {
${Object.entries(example).filter(([, v]) => v !== undefined).map(([k, v]) => `    ${k}: ${JSON.stringify(v)},`).join("\n")}
  },
  at: new Date().toISOString(),
});
const { slate } = await fetch("/api/v1/visit", {
  method: "POST",
  body: JSON.stringify({ request, key: publicJwk }),
}).then((r) => r.json());

// 2. Show your person what fits, then sign what you showed.
const report = await sign({
  protocol: "${PROTOCOL}", agent, kid,
  visit: slate.payload.visit,
  slate: await sha256(slate),
  shown: [slate.payload.sponsored[0].id],
  left_out: [], bought: null,
  at: new Date().toISOString(),
});
const { settlement } = await fetch("/api/v1/report", {
  method: "POST",
  body: JSON.stringify({ slate, report, key: publicJwk }),
}).then((r) => r.json());`;

  return (
    <>
      <div className="wrap">
      <div className={`pagehead ${s.head}`}>
        <h1 className={`display ${s.h1}`}>
          Your agent can shop {STORE.name} in two calls.
          <span className="beat">Sign the visit. Sign what you showed.</span>
        </h1>
        <p className="lead">
          The store sends back plain results and sponsored listings, signed. Your agent shows its
          person only what fits. Carry a listing and the visit pays its way.
        </p>
      </div>
      </div>

      <section className={`sec ${s.consoleSec}`} aria-label="Try it">
        <div className="wrap">
          <Console example={example} />
        </div>
      </section>

      <section className="sec">
        <div className="wrap chapter">
          <div>
            <h2 className="head">The same two calls, in your code</h2>
            <p className="prose">
              Every message is JSON with its keys sorted, signed with Ed25519. Send your public key
              with each call. The store answers in kind and signs the settlement.
            </p>
            <div className="acts">
              <Link className="btn" href="/protocol">Read the protocol</Link>
              <a className="link" href="/.well-known/eyeball.json">The store&rsquo;s terms and keys</a>
            </div>
            <p className={s.script}>
              A whole visit from Node, with no packages: <code>node examples/agent.mjs</code>
            </p>
          </div>
          <div className={`receipt ${s.sample}`}>
            <pre className="code">{sample}</pre>
          </div>
        </div>
      </section>
    </>
  );
}
