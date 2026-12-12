import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import survey from "@/data/door-survey/latest.json";
import { doorOf, summariseSurvey, type DoorRecord, type StoreKind } from "@/lib/doors/survey";
import { FOR_A_PERSON, KNOWN_AGENTS, known } from "@/lib/doors/agents";
import { Doors, type Site } from "./Doors";
import s from "./page.module.css";

/** Observed data: real robots.txt files, read on the date the survey states. Nothing here comes from the made-up day. */
const records = survey.records as unknown as DoorRecord[];
const sum = summariseSurvey(records);

export const metadata: Metadata = {
  title: "Doors",
  description: `${sum.shut} of ${sum.read} big sites tell a person's AI agent to stay out, in the words of their own robots.txt.`,
};

const PUBLISH: StoreKind[] = ["publisher", "forum"];
const SHOP: StoreKind[] = ["store", "grocery", "delivery", "marketplace", "travel"];

/** Names listed on an opened door before the rest are counted. */
const NAMES_SHOWN = 14;
/** Rows in "The agents told to stay out most". */
const AGENT_ROWS = 12;

function tally(kinds: StoreKind[]) {
  const read = records.filter((r) => r.served === "robots" && kinds.includes(r.kind));
  return { read: read.length, shut: read.filter((r) => doorOf(r) === "shut").length };
}

function readAt(iso: string) {
  // Pacific time, the zone the survey's own date (capturedOn) is in, so a door never shows a different day from the page's lead.
  const at = new Date(iso).toLocaleString("en-US", { timeZone: "America/Los_Angeles", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
  return `${at} Pacific`;
}

/** What came back in place of the file. */
function why(r: DoorRecord): string | null {
  if (r.served === "robots" || r.served === "missing") return null;
  if (r.served === "error") return r.note ? `It gave ${r.note}.` : null;
  if (r.http === 200) return "A web page came back where the file should be.";
  return r.http === null ? null : `Its server answered HTTP ${r.http}.`;
}

function site(r: DoorRecord): Site {
  const spelled = (t: string) => r.shutNamed.find((x) => x.toLowerCase() === t.toLowerCase()) ?? t;
  const shutFor = FOR_A_PERSON.filter((t) => r.agents[t]?.verdict === "shut");
  const names = [...r.shutNamed.filter((t) => known(t)), ...r.shutNamed.filter((t) => !known(t))];
  return {
    name: r.name,
    domain: r.domain,
    kind: r.kind,
    door: doorOf(r),
    fileRead: r.served === "robots",
    url: r.url,
    read: readAt(r.fetchedAt),
    why: why(r),
    person: shutFor.filter((t) => r.agents[t].named).map(spelled),
    blanket: shutFor.some((t) => !r.agents[t].named),
    bare: r.shutNamed.length === 0 && !KNOWN_AGENTS.some((a) => r.agents[a.token]?.named && r.agents[a.token].verdict !== "open"),
    tokens: names.slice(0, NAMES_SHOWN),
    more: Math.max(0, names.length - NAMES_SHOWN),
    lines: r.aiLines,
  };
}

/* A comment line is quoted under "What the files say about AI" when it is a sentence's worth of words,
   is not a section heading, and speaks of AI, models or agents by name ("user agent" does not count). */
const SPEAKS = /\b(a\.?i\.?|artificial intelligence|llms?|large language|machine learning|generative|gen-?ai|models?|agents?|agentic)\b/i;

function speaksOfAi(line: string) {
  const t = line.replace(/user[- ]?agents?/gi, " ").trim();
  if (!SPEAKS.test(t)) return false;
  if (/^[-=_~]{2,}|[-=#:]$/.test(t)) return false;
  const words = t.split(/\s+/).filter((w) => /\p{L}/u.test(w));
  const letters = t.replace(/[^\p{L}]/gu, "");
  return words.length >= 6 && letters !== letters.toUpperCase();
}

type Quoted = { line: string; from: { name: string; url: string }[] };

function quoted(): Quoted[] {
  const byLine = new Map<string, Quoted>();
  for (const r of records) {
    for (const raw of r.aiLines) {
      const line = raw.trim();
      if (!speaksOfAi(line)) continue;
      const q = byLine.get(line) ?? { line, from: [] };
      if (!q.from.some((f) => f.url === r.url)) q.from.push({ name: r.name, url: r.url });
      byLine.set(line, q);
    }
  }
  return [...byLine.values()];
}

export default function DoorsPage() {
  const sites = records.map(site);
  const first = (sites.find((d) => d.door === "shut") ?? sites[0]).domain;
  const publish = tally(PUBLISH);
  const shop = tally(SHOP);
  const date = new Date(`${survey.capturedOn}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });

  const most = sum.byToken.slice(0, AGENT_ROWS);
  const top = most[0]?.shut ?? 1;
  const lines = quoted();

  return (
    <>
      <Doors sites={sites} first={first} date={date} beat={{ publishShut: publish.shut, publishRead: publish.read, shopShut: shop.shut, shopRead: shop.read }} />

      <section className="sec">
        <div className="wrap chapter">
          <div>
            <h2 className="head">The agents told to stay out most</h2>
            <p className="prose">
              Counted across the {sum.read} files that came back. Between them they tell {sum.byToken.length} names to stay out of a whole site; these are the {most.length} that the most sites name. A name with no maker beside it is shown the way the files spell it.
            </p>
          </div>
          <ol className={s.agents}>
            {most.map((t) => {
              const a = known(t.token);
              return (
                <li key={t.token} style={{ "--w": `${(t.shut / top) * 100}%` } as CSSProperties}>
                  <span className={s.agentTok}>{t.token}</span>
                  <span className={s.maker}>
                    {a && (a.doc ? <>run by <a className="link" href={a.doc} target="_blank" rel="noopener noreferrer">{a.maker}</a></> : <>run by {a.maker}</>)}
                  </span>
                  <span className={s.sites}><b>{t.shut}</b>{t.shut === 1 ? "site" : "sites"}</span>
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      {lines.length > 0 && (
        <section className="sec">
          <div className="wrap chapter">
            <div>
              <h2 className="head">What the files say about AI</h2>
              <p className="prose">Comment lines, quoted as they are written. Each one links to the file it came from.</p>
            </div>
            <ul className={s.lines}>
              {lines.map((q) => (
                <li key={q.line}>
                  <p className={s.line}>{q.line}</p>
                  <p className={s.from}>
                    {q.from.map((f, i) => (
                      <span key={f.url}>
                        {i > 0 && ", "}
                        <a className="link" href={f.url} target="_blank" rel="noopener noreferrer">{f.name}</a>
                      </span>
                    ))}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="sec">
        <div className="wrap">
          <h2 className={`head ${s.close}`}>An open door earns nothing from an agent that skips the sponsored listings.</h2>
          <div className="acts">
            <Link className="btn" href="/audit">Count the agents in your own logs</Link>
            <Link className="link" href="/standoff">Read why now</Link>
          </div>
        </div>
      </section>
    </>
  );
}
