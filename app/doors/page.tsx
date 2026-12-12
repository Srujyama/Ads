import type { CSSProperties } from "react";
import survey from "@/data/door-survey/latest.json";
import { FOR_A_PERSON, KNOWN_AGENTS, known, type AgentKind } from "@/lib/doors/agents";
import { CHECKED_ON, RECORD } from "@/lib/doors/standoff";
import { doorOf, summariseSurvey, type DoorRecord, type StoreKind } from "@/lib/doors/survey";
import { pageMeta } from "@/site/meta";
import { Closing, Sec } from "@/site/Page";
import { Doors, type Site } from "./Doors";

/**
 * Doors: what 175 big sites' robots.txt files tell AI agents, read on the date the survey states,
 * and the dated record of what stores, publishers and agent makers have done at the door. Both are
 * observed; nothing here comes from the made-up day. Real companies appear on this page only, each
 * with its file or its source.
 */
const records = survey.records as unknown as DoorRecord[];
const sum = summariseSurvey(records);

/** A day written out the way the page says it: "December 9, 2026". */
const longDate = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });

const READ_ON = longDate(survey.capturedOn);

export const metadata = pageMeta(
  "Doors — Eyeball",
  `${sum.shut} of ${sum.read} big sites tell a person’s AI agent to stay out, in their own robots.txt, read on ${READ_ON}. With the dated record of what stores and agent makers have done at the door.`,
);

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
  const at = new Date(iso).toLocaleString("en-US", {
    timeZone: "America/Los_Angeles",
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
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

/** Why each agent we can name comes, from its maker's own page (lib/doors/agents.ts). */
const COMES: Record<AgentKind, string> = {
  "for a person": "when a person asks",
  search: "for AI search",
  training: "to train AI models",
};

/** The agents that come for a person, among every name the files shut out, most named first. */
const forPerson = sum.byToken.filter((t) => known(t.token)?.kind === "for a person");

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

/** "a", "a and b", "a, b and c". */
const and = (words: string[]) => (words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`);
/** A small count in words, as it is said: "two". */
const count = (n: number) => ["no", "one", "two", "three", "four", "five", "six", "seven"][n] ?? String(n);

/** The record runs oldest first; the page reads it newest first. */
const DAYS = [...RECORD].reverse();
/** The month the record starts in, from its oldest day. */
const SINCE = new Date(`${RECORD[0].iso.slice(0, 7)}-01T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: "long" });

export default function DoorsPage() {
  const sites = records.map(site);
  const first = (sites.find((d) => d.door === "shut") ?? sites[0]).domain;
  const publish = tally(PUBLISH);
  const shop = tally(SHOP);

  const most = sum.byToken.slice(0, AGENT_ROWS);
  const top = most[0]?.shut ?? 1;
  // Said only while no agent that comes for a person is among the rows: then it is news.
  const personMost = forPerson.filter((t) => t.shut === forPerson[0]?.shut);
  const personBelow = personMost.length > 0 && !most.some((t) => known(t.token)?.kind === "for a person");
  const lines = quoted();

  return (
    <div className="dr">
      <Doors
        sites={sites}
        first={first}
        date={READ_ON}
        beat={{ publishShut: publish.shut, publishRead: publish.read, shopShut: shop.shut, shopRead: shop.read }}
      />

      <Sec id="agents" title="The agents told to stay out most.">
        <div className="prose dr-intro">
          <p>
            Counted across the {sum.read} files that came back. Between them, they tell {sum.byToken.length} names to
            stay out of the whole site. These {most.length} are named by the most sites.
          </p>
          {personBelow && (
            <p>
              Fewer sites name the agents that come because a person asked.{" "}
              {personMost.length === 1 ? (
                <>
                  The one named most, {personMost[0].token}, is told to stay out by {personMost[0].shut} sites.
                </>
              ) : (
                <>
                  The {count(personMost.length)} named most, {and(personMost.map((t) => t.token))}, are each told to stay
                  out by {personMost[0].shut} sites.
                </>
              )}
            </p>
          )}
        </div>
        <ol className="dr-agents">
          {most.map((t) => {
            const a = known(t.token);
            return (
              <li key={t.token} style={{ "--w": `${(t.shut / top) * 100}%` } as CSSProperties}>
                <span className="dr-agent">{t.token}</span>
                <span className="dr-maker">
                  {a && (
                    <>
                      run by{" "}
                      {a.doc ? (
                        <a href={a.doc} target="_blank" rel="noopener noreferrer">
                          {a.maker}
                        </a>
                      ) : (
                        a.maker
                      )}
                      , {COMES[a.kind]}
                    </>
                  )}
                </span>
                <span className="dr-n">
                  <b>{t.shut}</b> {t.shut === 1 ? "site" : "sites"}
                </span>
              </li>
            );
          })}
        </ol>
      </Sec>

      {lines.length > 0 && (
        <Sec id="said" title="What the files say about AI.">
          <div className="prose dr-intro">
            <p>Comment lines, quoted as they are written, each with the file it came from.</p>
          </div>
          <ul className="dr-said">
            {lines.map((q) => (
              <li key={q.line}>
                <p className="dr-said-line">{q.line}</p>
                <p className="dr-said-from">
                  {q.from.map((f, i) => (
                    <span key={f.url}>
                      {i > 0 && ", "}
                      <a href={f.url} target="_blank" rel="noopener noreferrer">
                        {f.name}
                      </a>
                    </span>
                  ))}
                </p>
              </li>
            ))}
          </ul>
        </Sec>
      )}

      <Sec id="record" title={`What stores, publishers and agent makers have done at the door since ${SINCE}.`}>
        <div className="prose dr-intro">
          <p>Each line is real news, and says only what its source says. Checked on {longDate(CHECKED_ON)}.</p>
        </div>
        <ol className="dr-days">
          {DAYS.map((d) => (
            <li key={d.iso} className="dr-day">
              <time className="dr-day-date" dateTime={d.iso}>
                {d.date}
              </time>
              <div className="dr-day-body">
                {d.entries.map((e) => (
                  <div key={e.text} className="dr-entry">
                    <p>{e.text}</p>
                    <p className="dr-entry-from">
                      {e.sources.map((src, j) => (
                        <span key={src.href + j}>
                          {j > 0 && ", "}
                          <a href={src.href} target="_blank" rel="noopener noreferrer">
                            {src.name}
                          </a>
                        </span>
                      ))}
                    </p>
                  </div>
                ))}
              </div>
            </li>
          ))}
        </ol>
      </Sec>

      <Closing
        title="An open door earns nothing from an agent that skips your sponsored listings."
        href="/audit"
        action="Count the agents in your own logs"
      />
    </div>
  );
}
