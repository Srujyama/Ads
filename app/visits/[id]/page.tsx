import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { STATE_WORDS } from "@/components/Ticket";
import { receiptsFor } from "@/lib/eyeball/protocol";
import { clock, today, visitById, type Visit } from "@/lib/eyeball/sim";
import { dollars, productLabel } from "@/lib/eyeball/view";
import { agent, product, type Agent } from "@/lib/eyeball/world";
import type { Signed } from "@/lib/eyeball/crypto";
import { BigTicket } from "./BigTicket";
import { Bench, Roll, Strip, Tracker } from "./Bench";
import { Receipt, Unsigned } from "./Receipt";
import { pretty } from "./pretty";
import s from "./page.module.css";

type Props = { params: Promise<{ id: string }> };

export function generateStaticParams() {
  return today().map((v) => ({ id: v.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const v = visitById(id);
  if (!v) return { title: "No such visit" };
  return {
    title: `${clock(v.minute)}, ${agent(v.agentId).name}`,
    description: headlineText(v),
  };
}

/** "them" for boots and runners, "it" for a jacket or a tent. */
function them(id: string) {
  return /s$/.test(product(id).name) ? "them" : "it";
}

function list(ids: string[]) {
  const names = ids.map(productLabel);
  return names.length > 1
    ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
    : names[0];
}

function headline(v: Visit, a: Agent): { main: React.ReactNode; beat: string } {
  switch (v.state) {
    case "bought":
      return {
        main: (
          <>
            {a.name} showed one person your {productLabel(v.bought!)}.{" "}
            <span className="paid">They bought {them(v.bought!)}.</span>
          </>
        ),
        beat: "You both signed it.",
      };
    case "carried":
      return {
        main: (
          <>
            {a.name} showed one person your {list(v.shown)}.
          </>
        ),
        beat: "You both signed it.",
      };
    case "toll":
      return {
        main: (
          <>
            {a.name} paid your{" "}
            <span className="paid">{dollars(v.earned)} toll</span>.
          </>
        ),
        beat: "It carried no sponsored listings. You both signed it.",
      };
    case "dropped":
      return {
        main: <>{a.name} came in and paid nothing.</>,
        beat: "Nothing you had sponsored fit what its person asked for. You both signed it.",
      };
    case "turned":
      return v.turnedFor === "unsigned"
        ? {
            main: <>An unsigned bot came to your door. You turned it away.</>,
            beat: "Your store signed the refusal. The bot signed nothing.",
          }
        : {
            main: <>{a.name} left at your door.</>,
            beat: `${v.says} Your store signed the refusal.`,
          };
  }
}

function headlineText(v: Visit) {
  const a = agent(v.agentId);
  if (v.state === "turned")
    return v.turnedFor === "unsigned"
      ? "An unsigned bot came to your door. You turned it away."
      : `${a.name} left at your door.`;
  if (v.state === "toll")
    return `${a.name} paid your ${dollars(v.earned)} toll.`;
  if (v.state === "dropped") return `${a.name} came in and paid nothing.`;
  return `${a.name} showed one person your ${list(v.shown)}.`;
}

/** When each receipt prints, one step per line, one after another, once the roll is in view. */
function schedule(texts: string[]) {
  let at = 120;
  return texts.map((text) => {
    const lines = text.split("\n").length + 6;
    const dur = 360 + lines * 26;
    const slot = { delay: at, dur, lines };
    at += dur + 160;
    return slot;
  });
}

export default async function VisitPage({ params }: Props) {
  const { id } = await params;
  const v = visitById(id);
  if (!v) notFound();

  const a = agent(v.agentId);
  const day = today();
  const prev = day[v.n - 2];
  const next = day[v.n];
  const r = await receiptsFor(v);
  const slate = r.slate.payload;
  const h = headline(v, a);
  const refused = slate.outcome === "refused";
  const t = v.task;
  const charge = (pid: string) => v.charges.find((c) => c.productId === pid)?.amount;

  const asked = t.size ? `Size ${t.size}, up to $${t.maxPrice}` : `Up to $${t.maxPrice}`;
  const must = t.mustHave.length ? ` It has to be ${t.mustHave.join(" and ")}.` : "";

  const requestText = pretty(r.request.payload);
  const texts = [requestText, pretty(slate), ...(r.report ? [pretty(r.report.payload)] : [])];
  const [pReq, pSlate, pReport] = schedule(texts);
  const signedCount = (r.request.sig ? 1 : 0) + 1 + (r.report ? 1 : 0);

  return (
    <Bench total={signedCount}>
      <header className="wrap pagehead">
        <div className={`grid ${s.headGrid}`}>
          <div className={s.headText}>
            <h1 className={`display ${s.title}`}>
              {h.main}
              <span className="beat">{h.beat}</span>
            </h1>
          </div>
          <figure className={s.ticketArea}>
            <BigTicket state={v.state} label={`Visit ${v.n}: ${STATE_WORDS[v.state]}`} />
            <figcaption className={s.caption}>
              <span className={s.clock}>{clock(v.minute)}</span>
              <span>{a.signed ? `${a.name}, ${a.maker}` : `${a.name}, from ${a.maker}`}</span>
              <span className={s.count}>
                Visit <Roll value={String(v.n)} after={250} /> of {day.length} today
              </span>
              {v.earned > 0 && (
                <span className={`paid ${s.earned}`}>
                  {v.paidBy === "toll" ? "Paid " : "Your advertisers paid "}
                  <Roll value={dollars(v.earned)} after={700} />
                </span>
              )}
            </figcaption>
          </figure>
        </div>
      </header>

      <section className="sec" aria-label="What happened">
        <div className="wrap">
          <div className={s.row}>
            <h2 className={s.rowHead}>{a.signed ? `What ${a.name} said` : "At the door"}</h2>
            <p className={s.says}>{v.says}</p>
          </div>

          <div className={s.row}>
            <h2 className={s.rowHead}>What the person asked for</h2>
            <div>
              <p className={s.errand}>&ldquo;{t.text}&rdquo;</p>
              <p className={s.note}>
                {asked}.{must}{" "}
                {a.signed
                  ? `${a.name} brought it to your door at ${clock(v.minute)}.`
                  : `The bot brought it to your door at ${clock(v.minute)}, with no signature.`}
              </p>
            </div>
          </div>

          <div className={s.row}>
            <h2 className={s.rowHead}>What your store offered</h2>
            {refused ? (
              <p className={s.plainLine}>Nothing. The door stayed shut: the {slate.reason}.</p>
            ) : (
              <div className={s.lists}>
                {slate.sponsored.length > 0 && (
                  <div>
                    <h3 className={s.minor}>In your sponsored slots</h3>
                    <ul className={s.items}>
                      {slate.sponsored.map((p) => (
                        <li key={p.id}>
                          <span>
                            {p.name} <span className={s.tag}>sponsored by {p.advertiser}</span>
                          </span>
                          <span className="num">${p.price}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div>
                  <h3 className={s.minor}>In the plain results</h3>
                  <ul className={s.items}>
                    {slate.plain.map((p) => (
                      <li key={p.id}>
                        <span>{p.name}</span>
                        <span className="num">${p.price}</span>
                      </li>
                    ))}
                  </ul>
                  {slate.basis === "toll" && <p className={s.note}>Plain results only, because {a.name} paid the toll.</p>}
                  {slate.basis === "carry" && slate.sponsored.length === 0 && (
                    <p className={s.note}>Nothing you had sponsored fit, so plain results only.</p>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className={s.row}>
            <h2 className={s.rowHead}>What {a.signed ? a.name : "the bot"} showed</h2>
            {refused ? (
              <p className={s.plainLine}>Nothing. It never got past the door.</p>
            ) : (
              <ul className={s.items}>
                {v.shown.map((pid) => (
                  <li key={pid}>
                    <span>
                      Showed your {productLabel(pid)}
                      {v.bought === pid && <>. They bought {them(pid)}.</>}
                    </span>
                    <span className="paid num">{dollars(charge(pid) ?? 0)}</span>
                  </li>
                ))}
                {v.dropped.map((d) => (
                  <li key={d.productId} className={s.out}>
                    <span>
                      Left out your {productLabel(d.productId)}: {d.reason}.
                    </span>
                  </li>
                ))}
                {v.paidBy === "toll" && (
                  <li>
                    <span>
                      Plain results only.
                      {v.bought ? ` They bought the ${productLabel(v.bought)}.` : ""}
                    </span>
                    <span className="paid num">{dollars(v.earned)}</span>
                  </li>
                )}
                {v.state === "dropped" && v.dropped.length === 0 && (
                  <li>
                    <span>Plain results only.</span>
                  </li>
                )}
              </ul>
            )}
          </div>
        </div>
      </section>

      <section className="sec" aria-labelledby="receipts">
        <div className="wrap chapter">
          <div className={s.receiptsHead}>
            <h2 className="head" id="receipts">The receipts</h2>
            <p className={s.receiptsLine}>
              {signedCount > 1
                ? "Each one is signed. Your browser checks every signature again as you type."
                : "Your store signed its answer. Your browser checks it again as you type."}
            </p>
            <Tracker />
          </div>
          <Strip>
            {r.request.sig ? (
              <Receipt
                id="request"
                signed={r.request as Signed<unknown>}
                jwk={r.keys[r.request.kid]}
                signer={a.name}
                title={`${a.name}'s visit`}
                line={`${a.name} signed what its person asked for before it came in.`}
                print={pReq}
              />
            ) : (
              <Unsigned
                text={requestText}
                title="The bot's visit"
                line="It carried no signature, so there is nothing to check."
                print={pReq}
              />
            )}
            <Receipt
              id="slate"
              signed={r.slate as Signed<unknown>}
              jwk={r.keys[r.slate.kid]}
              signer="Your store"
              title="Your store's slate"
              line={
                refused
                  ? `Your store signed the refusal: the ${slate.reason}.`
                  : "Your store signed what it offered, and named the visit by its hash."
              }
              print={pSlate}
            />
            {r.report && pReport ? (
              <Receipt
                id="report"
                signed={r.report as Signed<unknown>}
                jwk={r.keys[r.report.kid]}
                signer={a.name}
                title={`${a.name}'s report`}
                line={`${a.name} signed what it showed its person and what it left out.`}
                print={pReport}
              />
            ) : (
              <p className={s.after}>{a.signed ? `${a.name} sent no report.` : "The bot signed nothing."}</p>
            )}
          </Strip>
        </div>
      </section>

      <nav className={s.pager} aria-label="Other visits">
        <div className={`wrap ${s.pagerIn}`}>
          {prev ? (
            <Link className={s.pagerCell} href={`/visits/${prev.id}`}>
              <span className={s.pagerDir}>The visit before</span>
              <span className={s.pagerWhen}>{clock(prev.minute)}</span>
            </Link>
          ) : (
            <span className={s.pagerCell} />
          )}
          <Link className={`${s.pagerCell} ${s.pagerMid}`} href="/">
            <span className={s.pagerDir}>Back to</span>
            <span className={s.pagerWhen}>Every visit today</span>
          </Link>
          {next ? (
            <Link className={`${s.pagerCell} ${s.pagerEnd}`} href={`/visits/${next.id}`}>
              <span className={s.pagerDir}>The next visit</span>
              <span className={s.pagerWhen}>{clock(next.minute)}</span>
            </Link>
          ) : (
            <span className={s.pagerCell} />
          )}
        </div>
      </nav>
    </Bench>
  );
}
