import type { Metadata } from "next";
import Link from "next/link";
import { keyFor, type Signed } from "@/lib/eyeball/crypto";
import { settle } from "@/lib/eyeball/live";
import { receiptsFor, termsDoc } from "@/lib/eyeball/protocol";
import { clock, today } from "@/lib/eyeball/sim";
import { agent, STORE } from "@/lib/eyeball/world";
import { pretty } from "../visits/[id]/pretty";
import type { Kind } from "@/components/street/art";
import { Sequence, Story, type Chapter } from "./Story";
import s from "./page.module.css";

export const metadata: Metadata = {
  title: "Protocol",
  description: "Four small messages and two signatures let an AI agent shop a store on fair terms.",
};

export default async function Protocol() {
  const v = today().find((x) => x.state === "carried")!;
  const a = agent(v.agentId);
  const r = await receiptsFor(v);
  const report = r.report!;
  const settled = await settle({ slate: r.slate, report });
  if (!("settlement" in settled)) throw new Error(settled.error);
  const storeKey = (await keyFor(STORE.kid)).publicJwk;
  const agentKey = r.keys[report.kid];
  const terms = termsDoc();

  const messages: (Omit<Chapter, "text"> & { body: unknown })[] = [
    {
      id: "m1",
      n: "1",
      title: "The store's terms",
      route: "Published by your store, read by every agent",
      from: "store",
      to: "all",
      line: "Your store says what a visit costs: carry its sponsored listings, or pay the toll. It sits at /.well-known/eyeball.json on your own address, beside your public keys.",
      body: terms,
    },
    {
      id: "m2",
      n: "2",
      title: "The agent's visit",
      route: `From ${a.name} to your store`,
      from: "agent",
      to: "store",
      signer: a.name,
      line: `${a.name} signs what its person asked for and how it will pay. A request without a signature is turned away at the door.`,
      body: r.request.payload,
      signed: r.request as Signed<unknown>,
      jwk: agentKey,
    },
    {
      id: "m3",
      n: "3",
      title: "The store's slate",
      route: `From your store to ${a.name}`,
      from: "store",
      to: "agent",
      signer: "Your store",
      line: "Your store answers with plain results and labelled sponsored listings, and signs them. It names the visit by its hash, so the two can't be pulled apart.",
      body: r.slate.payload,
      signed: r.slate as Signed<unknown>,
      jwk: storeKey,
    },
    {
      id: "m4",
      n: "4",
      title: "The agent's report",
      route: `From ${a.name} to your store`,
      from: "agent",
      to: "store",
      signer: a.name,
      line: `${a.name} signs which sponsored listings it showed its person, and why it left any out. It can only claim listings the slate offered.`,
      body: report.payload,
      signed: report as Signed<unknown>,
      jwk: agentKey,
    },
    {
      id: "settle",
      n: "",
      title: "Settlement",
      route: `From your store to ${a.name} and your advertisers`,
      from: "store",
      to: "agent",
      signer: "Your store",
      line: "Your store checks both signatures, works out what each advertiser owes, and signs that too.",
      body: settled.settlement.payload,
      signed: settled.settlement as Signed<unknown>,
      jwk: storeKey,
    },
  ];

  const kind = a.id as Kind;

  return (
    <>
      <header className="wrap pagehead">
        <div className={`grid ${s.headGrid}`}>
          <div className={s.headText}>
            <h1 className="display">
              Four messages. Two signatures.
              <span className="beat">One more from the store when it settles.</span>
            </h1>
            <p className="lead">
              These are the real messages from {a.name}&rsquo;s visit at {clock(v.minute)}.{" "}
              <Link className="link" href={`/visits/${v.id}`}>Open that visit</Link> to try to break them.
            </p>
          </div>
          <Sequence
            agent={a.name}
            kind={kind}
            items={messages.map((m) => ({ id: m.id, n: m.n, title: m.title, from: m.from, signed: !!m.signed }))}
          />
        </div>
      </header>

      <Story agent={a.name} kind={kind} chapters={messages.map(({ body, ...m }) => ({ ...m, text: pretty(body) }))} />

      <section className="sec">
        <div className="wrap chapter">
          <h2 className="head">Check it yourself</h2>
          <div className="prose">
            <p>
              Every signature is Ed25519 over the message as JSON with its keys sorted. Your store&rsquo;s and every agent&rsquo;s
              public keys are at <a className="link" href="/.well-known/eyeball.json">/.well-known/eyeball.json</a>.
            </p>
            <div className="acts">
              <Link className="btn" href="/agents">Send your agent through the door</Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
