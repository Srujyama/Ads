/**
 * Reads one line of an access log into the four things the audit needs. Understands the formats
 * stores actually have: nginx and Apache combined logs, JSON lines (Cloudflare Logpush, Vercel,
 * Fastly, Google Cloud), W3C extended logs with a #Fields line (CloudFront, IIS), and CSV with a header.
 */

export type Hit = { ua: string; path: string; status: number | null; time: string | null; signatureAgent?: string };

const UA_KEYS = ["clientrequestuseragent", "useragent", "user_agent", "user-agent", "http_user_agent", "ua", "cs(user-agent)", "request_user_agent", "agent"];
const PATH_KEYS = ["clientrequesturi", "clientrequestpath", "path", "uri", "url", "request_uri", "requesturl", "requestpath", "cs-uri-stem", "request_path", "request"];
const STATUS_KEYS = ["edgeresponsestatus", "status", "sc-status", "statuscode", "status_code", "response_status", "responsestatuscode"];
const TIME_KEYS = ["edgestarttimestamp", "timestamp", "time", "@timestamp", "datetime", "date", "time_local", "starttime"];
const SIG_KEYS = ["signature-agent", "signatureagent", "signature_agent"];

function flatten(obj: unknown, out: Map<string, unknown>, depth: number) {
  if (!obj || typeof obj !== "object" || depth > 3) return;
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    if (v && typeof v === "object" && !Array.isArray(v)) flatten(v, out, depth + 1);
    else if (!out.has(k.toLowerCase())) out.set(k.toLowerCase(), v);
  }
}

function pick(m: Map<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    const v = m.get(k);
    if (v !== undefined && v !== null && v !== "") return String(v);
  }
  return null;
}

function pathOnly(raw: string): string {
  let p = raw;
  const sp = p.split(" ");
  if (sp.length >= 2 && /^[A-Z]+$/.test(sp[0])) p = sp[1]; // "GET /x HTTP/1.1"
  if (/^https?:\/\//i.test(p)) {
    try { const u = new URL(p); p = u.pathname + u.search; } catch { /* keep as written */ }
  }
  return p || "/";
}

function fromFields(m: Map<string, unknown>): Hit | null {
  const ua = pick(m, UA_KEYS);
  const path = pick(m, PATH_KEYS);
  if (ua === null && path === null) return null;
  const status = pick(m, STATUS_KEYS);
  const sig = pick(m, SIG_KEYS);
  const time = pick(m, TIME_KEYS);
  return { ua: ua ?? "", path: pathOnly(path ?? "/"), status: status && /^\d{3}$/.test(status) ? Number(status) : null, time, signatureAgent: sig ?? undefined };
}

const COMBINED = /^(\S+) \S+ \S+ \[([^\]]+)\] "([A-Z]+) (\S+)[^"]*" (\d{3}) \S+(?: "((?:[^"\\]|\\.)*)" "((?:[^"\\]|\\.)*)")?/;

function csvSplit(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "", q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; }
      else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { out.push(cur); cur = ""; }
    else cur += ch;
  }
  out.push(cur);
  return out;
}

function decode(v: string): string {
  try { return decodeURIComponent(v.replace(/\+/g, " ")); } catch { return v.replace(/\+/g, " "); }
}

/** A reader that remembers the header it has seen, so call it once per file. */
export function createLineReader(): (line: string) => Hit | null {
  let fields: string[] | null = null; // W3C #Fields
  let header: { cols: string[]; sep: string } | null = null; // CSV or TSV header
  let first = true;
  return (raw: string) => {
    const line = raw.trimEnd();
    if (!line) return null;
    if (line.startsWith("#")) {
      if (/^#fields:/i.test(line)) fields = line.slice(8).trim().split(/\s+/).map((f) => f.toLowerCase());
      return null;
    }
    if (line.startsWith("{")) {
      first = false;
      try {
        const m = new Map<string, unknown>();
        flatten(JSON.parse(line), m, 0);
        return fromFields(m);
      } catch { return null; }
    }
    if (fields) {
      const vals = line.includes("\t") ? line.split("\t") : line.split(" ");
      const m = new Map<string, unknown>();
      fields.forEach((f, i) => m.set(f, vals[i] === undefined || vals[i] === "-" ? "" : decode(vals[i])));
      if (m.get("date") && m.get("time")) m.set("timestamp", `${m.get("date")}T${m.get("time")}Z`);
      return fromFields(m);
    }
    const c = COMBINED.exec(line);
    if (c) {
      first = false;
      return { ua: c[7] ?? "", path: c[4], status: Number(c[5]), time: c[2] };
    }
    if (first) {
      first = false;
      const sep = line.includes("\t") ? "\t" : ",";
      const cols = csvSplit(line, sep).map((x) => x.trim().toLowerCase());
      if (cols.some((x) => UA_KEYS.includes(x))) { header = { cols, sep }; return null; }
    }
    if (header) {
      const vals = csvSplit(line, header.sep);
      const m = new Map<string, unknown>();
      header.cols.forEach((f, i) => m.set(f, vals[i] ?? ""));
      return fromFields(m);
    }
    return null;
  };
}
