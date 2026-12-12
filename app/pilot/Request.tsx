"use client";
import { useRef, useState, type FormEvent } from "react";

export type Who = "retail" | "brand" | "agent" | "publisher" | "other";
export type Start = { id: "audit" | "shadow" | "live"; name: string; when: string; line: string };

type Part = string | { fill: string } | { blank: string };
type Line = { key: string; parts: Part[]; lead?: boolean; unwritten?: boolean };

/** Who is asking: the choice in the form, what a pilot is for them, and the fields their request needs. */
interface Asker {
  id: Who;
  /** The choice in the form: "You are …". */
  name: string;
  /** Over the form: what a pilot is, for them. */
  about: string;
  /** Said once, under it, when it is owed. */
  status?: string;
  /** The field that names them; what the request shows until it is filled; what is said when it is empty. */
  self: { label: string; blank: string; need: string };
  /** One more thing worth knowing, when it is worth asking. */
  detail?: { label: string; blank: string; long?: boolean };
  /** A site that runs the days itself: asks its agent visits and where it wants to start. */
  runs?: boolean;
  /** An agent maker: asks whether its agent signs its requests. */
  signs?: boolean;
}

function askers(days: number): Asker[] {
  return [
    {
      id: "retail",
      name: "A store or marketplace",
      about: `We run the ${days} days beside your store: your logs first, then your terms, then one category’s door. You see what agents would pay you before anything on your site changes.`,
      self: { label: "Your store", blank: "your store", need: "Name your store first." },
      detail: { label: "Who sells your sponsored listings today", blank: "your own team, or a platform" },
      runs: true,
    },
    {
      id: "brand",
      name: "A brand",
      about:
        "A pilot runs at a store. Once its door is open, it offers your sponsored listings to the agents that shop there, and you pay only for the ones an agent showed its person.",
      self: { label: "Your brand", blank: "your brand", need: "Name your brand first." },
      detail: { label: "A store you advertise with", blank: "the store’s name" },
    },
    {
      id: "agent",
      name: "An agent maker",
      about:
        "Once a store’s door is open, it lets in agents that sign their requests. Yours reads the store’s terms, carries its labelled sponsored listings or pays its toll, and signs a report of what it showed.",
      status: "We’re looking for the first agent to come through a store’s door.",
      self: { label: "Your agent", blank: "your agent", need: "Name your agent first." },
      signs: true,
    },
    {
      id: "publisher",
      name: "A publisher",
      about: `The same ${days} days work on a site that sells ads: your logs first, then your toll, then one section’s door.`,
      status: "Stores go first. The audit can read your logs today.",
      self: { label: "Your site", blank: "your site", need: "Name your site first." },
      detail: { label: "Who sells your ads today", blank: "your own team, or a network" },
      runs: true,
    },
    {
      id: "other",
      name: "Something else",
      about: "Say what you’d want a pilot to show you. We’ll tell you plainly whether one can.",
      self: { label: "Who you are", blank: "who you are", need: "Say who you are first." },
      detail: { label: "What do you want to find out?", blank: "what you want to find out", long: true },
    },
  ];
}

type Values = { self: string; detail: string; visits: string; signs: boolean; start: Start };

/** The request, sentence by sentence. A line that waits on an empty field is drawn but not sent. */
function write(a: Asker, v: Values, days: number, fee: number): Line[] {
  const self: Part = v.self ? { fill: v.self } : { blank: a.self.blank };
  const detail: Part = v.detail ? { fill: v.detail } : { blank: a.detail?.blank ?? "" };
  const n = v.visits ? Number(v.visits).toLocaleString("en-US") : "";
  const visits: Line = {
    key: "visits",
    parts: n ? ["We see about ", { fill: n }, " agent visits a day."] : ["We don’t know yet how many agent visits we get a day."],
  };
  const terms: Line = {
    key: "terms",
    parts: [`We understand it costs nothing for the ${days} days, and after that ${fee}¢ of every dollar agents bring us. It stops any day we say.`],
  };
  switch (a.id) {
    case "retail":
    case "publisher":
      return [
        { key: "who", lead: true, parts: ["We are ", self, `. We would like to run Eyeball beside our ${a.id === "retail" ? "store" : "site"} for ${days} days.`] },
        { key: "start", parts: [v.start.line] },
        {
          key: "detail",
          unwritten: !v.detail,
          parts: [a.id === "retail" ? "Our sponsored listings are sold today by " : "Our ads are sold today by ", detail, "."],
        },
        visits,
        terms,
      ];
    case "brand":
      return [
        { key: "who", lead: true, parts: ["We are ", self, ". We would like our sponsored listings to reach the AI agents that shop for people."] },
        { key: "detail", unwritten: !v.detail, parts: ["We advertise at ", detail, ", and would like it to run the pilot with our listings in it."] },
        { key: "terms", parts: ["We understand we would pay only for a listing an agent showed its person."] },
      ];
    case "agent":
      return [
        { key: "who", lead: true, parts: ["We make ", self, ". We would like it to come through a store’s door in a pilot."] },
        { key: "signs", parts: [v.signs ? "It signs its requests with Web Bot Auth." : "It doesn’t sign its requests yet."] },
        {
          key: "terms",
          parts: ["We understand it would read the store’s terms, carry its labelled sponsored listings or pay its toll, and sign a report of what it showed its person."],
        },
      ];
    case "other":
      return [
        { key: "who", lead: true, parts: ["We are ", self, ". We would like to talk about a pilot of Eyeball."] },
        { key: "detail", unwritten: !v.detail, parts: [detail] },
      ];
  }
}

const said = (p: Part) => (typeof p === "string" ? p : "fill" in p ? p.fill : "");

function plain(lines: Line[]) {
  return lines
    .filter((l) => !l.unwritten)
    .map((l) => l.parts.map(said).join(""))
    .join("\n\n");
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // No clipboard permission, or not a secure page: fall back to a selection the browser can copy.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    ta.remove();
    return ok;
  }
}

function Words({ parts }: { parts: Part[] }) {
  return parts.map((p, i) =>
    typeof p === "string" ? (
      p
    ) : "fill" in p ? (
      <b key={i} className="pl-fill">
        {p.fill}
      </b>
    ) : (
      <span key={i} className="pl-blank">
        {p.blank}
      </span>
    ),
  );
}

type Sent = { kind: "copied" | "failed"; text: string } | null;

/**
 * Ask for a pilot. Who you are (set from ?interest= on the way in) changes what a pilot is for you,
 * the field that names you and the words of your request, which is written out beside the form as
 * you fill it in. Nothing is posted anywhere: the request is copied, or opened in your own email
 * when the site has an address to send it to.
 */
export function Request({
  who: arrived,
  starts,
  days,
  fee,
  email,
}: {
  /** Who the visitor is, from the link they came by. */
  who: Who;
  starts: Start[];
  days: number;
  fee: number;
  /** Where a request goes, when the site has an address to send it to. */
  email: string | null;
}) {
  const list = askers(days);
  const [who, setWho] = useState<Who>(arrived);
  const [self, setSelf] = useState("");
  const [details, setDetails] = useState<Partial<Record<Who, string>>>({});
  const [visits, setVisits] = useState("");
  const [signs, setSigns] = useState(false);
  const [startId, setStartId] = useState<Start["id"]>(starts[0].id);
  const [asked, setAsked] = useState(false);
  const [sent, setSent] = useState<Sent>(null);
  const selfRef = useRef<HTMLInputElement>(null);

  const a = list.find((x) => x.id === who) ?? list[0];
  const start = starts.find((x) => x.id === startId) ?? starts[0];
  const name = self.trim();
  const detail = (details[who] ?? "").trim();
  const lines = write(a, { self: name, detail, visits, signs, start }, days, fee);
  const text = plain(lines);
  const needsSelf = asked && !name;
  const state = sent && sent.text === text ? sent.kind : null;

  /** Nothing goes out without a name on it. */
  const ready = () => {
    if (name) return true;
    setAsked(true);
    selfRef.current?.focus();
    return false;
  };
  const doCopy = async () => {
    if (!ready()) return;
    setSent({ kind: (await copy(text)) ? "copied" : "failed", text });
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email) {
      void doCopy();
      return;
    }
    if (!ready()) return;
    window.location.assign(`mailto:${email}?subject=${encodeURIComponent(`A pilot of Eyeball for ${name}`)}&body=${encodeURIComponent(text)}`);
  };

  return (
    <section className="wrap pl-ask" id="ask" aria-labelledby="ask-title">
      <div className="pl-ask-head">
        <h2 className="page-sec-title" id="ask-title">
          Write your request.
        </h2>
        <p className="pilot-what" aria-live="polite">
          {a.about}
        </p>
        {a.status && <p className="pilot-status">{a.status}</p>}
      </div>

      <div className="pl-ask-grid">
        <form id="pilot-request" className="e-box pilot-form" onSubmit={onSubmit} noValidate>
          <fieldset className="pilot-who">
            <legend>You are</legend>
            <div className="pilot-who-list">
              {list.map((w) => (
                <label key={w.id} className={`pilot-who-opt${who === w.id ? " is-on" : ""}`}>
                  <input
                    type="radio"
                    name="who"
                    value={w.id}
                    checked={who === w.id}
                    onChange={() => {
                      setWho(w.id);
                      setAsked(false);
                    }}
                  />
                  <span>{w.name}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="pl-field">
            <label className="e-field">
              <span>{a.self.label}</span>
              <input
                ref={selfRef}
                id="pilot-store"
                name="name"
                autoComplete={who === "agent" ? "off" : "organization"}
                maxLength={120}
                value={self}
                onChange={(e) => setSelf(e.target.value)}
                aria-invalid={needsSelf || undefined}
                aria-describedby={needsSelf ? "pilot-store-need" : undefined}
              />
            </label>
            {needsSelf && (
              <p id="pilot-store-need" className="e-error">
                {a.self.need}
              </p>
            )}
          </div>

          {a.detail && (
            <label className="e-field">
              <span>{a.detail.label}</span>
              {a.detail.long ? (
                <textarea
                  name="detail"
                  rows={3}
                  maxLength={1200}
                  value={details[who] ?? ""}
                  onChange={(e) => setDetails((d) => ({ ...d, [who]: e.target.value }))}
                />
              ) : (
                <input
                  name="detail"
                  autoComplete="off"
                  maxLength={120}
                  value={details[who] ?? ""}
                  onChange={(e) => setDetails((d) => ({ ...d, [who]: e.target.value }))}
                />
              )}
            </label>
          )}

          {a.runs && (
            <label className="e-field pl-short">
              <span>Agent visits a day, if you know</span>
              <input
                name="visits"
                inputMode="numeric"
                autoComplete="off"
                value={visits}
                onChange={(e) => setVisits(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 9))}
              />
            </label>
          )}

          {a.signs && (
            <label className="e-check pl-signs">
              <input type="checkbox" name="signs" checked={signs} onChange={(e) => setSigns(e.target.checked)} />
              <span>It signs its requests with Web Bot Auth</span>
            </label>
          )}

          {a.runs && (
            <fieldset className="pl-starts">
              <legend>Where you want to start</legend>
              {starts.map((o) => (
                <label key={o.id} className={`pl-start${o.id === startId ? " is-on" : ""}`}>
                  <input type="radio" name="start" value={o.id} checked={o.id === startId} onChange={() => setStartId(o.id)} />
                  <span>{o.name}</span>
                  <small>{o.when}</small>
                </label>
              ))}
            </fieldset>
          )}
        </form>

        <div className="pl-out">
          <figure className="pl-request" aria-label="Your request">
            <p className="pl-request-title">
              A pilot of Eyeball for <Words parts={[name ? { fill: name } : { blank: a.self.blank }]} />
            </p>
            {lines.map((l) => (
              <p key={l.key} className={`pl-line${l.lead ? " is-lead" : ""}${l.unwritten ? " is-unwritten" : ""}`}>
                <Words parts={l.parts} />
              </p>
            ))}
          </figure>
          <div className="pilot-send">
            {email ? (
              <>
                <button type="submit" form="pilot-request" className="e-btn is-large">
                  Email this request
                </button>
                <button type="button" className="e-btn is-quiet is-large" onClick={() => void doCopy()}>
                  Copy this request
                </button>
              </>
            ) : (
              <button type="submit" form="pilot-request" className="e-btn is-large">
                Copy this request
              </button>
            )}
            <p className="pilot-send-note">
              {email
                ? `It opens in your own email, addressed to ${email}. Nothing goes until you send it.`
                : "This page sends nothing. Copy your request and send it to the person who showed you Eyeball."}
            </p>
          </div>
          <p className="pl-status" role="status">
            {state === "copied" && "Copied."}
            {state === "failed" && <span className="e-error">Couldn’t copy it from here. Select the words below and copy them yourself.</span>}
          </p>
          {state === "failed" && (
            <textarea
              className="e-input pl-by-hand"
              readOnly
              rows={9}
              value={text}
              aria-label="Your request, to copy yourself"
              ref={(el) => {
                el?.focus();
                el?.select();
              }}
            />
          )}
        </div>
      </div>
    </section>
  );
}
