#!/usr/bin/env node
/**
 * Which agent makers publish signing keys a store's door could check today?
 * Asks each host once for /.well-known/http-message-signatures-directory (Web Bot Auth) and
 * saves what came back under data/key-directories/.
 *
 *   node tools/key-directories.ts                 the hosts listed below
 *   node tools/key-directories.ts chatgpt.com     only these hosts
 *   --help
 *
 * One plain request per host, with a generic reader name and nothing about us in it.
 * A host that does not answer here may still sign from another address: an agent names its
 * key directory in each request's Signature-Agent header, and we are guessing the host.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { keysFromDirectory, thumbprint } from "../lib/botauth/verify.ts";

/* Guesses at where each maker's directory would live. Only chatgpt.com is documented by its maker. */
const HOSTS = ["chatgpt.com", "openai.com", "perplexity.ai", "claude.ai", "anthropic.com", "meta.ai", "gemini.google.com", "mistral.ai", "browserbase.com", "anchorbrowser.io", "block.xyz", "manus.im", "amazon.com", "copilot.microsoft.com"];
const PATH = "/.well-known/http-message-signatures-directory";

const args = process.argv.slice(2);
if (args.includes("--help") || args.includes("-h")) {
  console.log((await readFile(fileURLToPath(import.meta.url), "utf8")).split("*/")[0].replace(/^#!.*\n\/\*\*\n?/, "").replace(/^ \* ?/gm, ""));
  process.exit(0);
}
const hosts = args.filter((a) => !a.startsWith("--"));
const out = fileURLToPath(new URL("../data/key-directories/", import.meta.url));
await mkdir(`${out}raw`, { recursive: true });

type Row = { host: string; status: number | null; keys: number; ed25519: number; keyids: string[]; note: string };
async function read(host: string): Promise<Row> {
  const row: Row = { host, status: null, keys: 0, ed25519: 0, keyids: [], note: "" };
  try {
    const res = await fetch(`https://${host}${PATH}`, { headers: { accept: "application/http-message-signatures-directory+json, application/json", "user-agent": "Mozilla/5.0 (compatible; http-signature-reader/0.1)" }, signal: AbortSignal.timeout(12_000), redirect: "follow" });
    row.status = res.status;
    if (!res.ok) return row;
    const text = (await res.text()).slice(0, 200_000);
    let body: unknown = null;
    try { body = JSON.parse(text); } catch { row.note = "answered, but not with JSON"; return row; }
    const all = (body as { keys?: unknown[] } | null)?.keys;
    if (!Array.isArray(all)) { row.note = "JSON with no list of keys"; return row; }
    await writeFile(`${out}raw/${host}.json`, text);
    const ed = keysFromDirectory(body);
    return { ...row, keys: all.length, ed25519: ed.length, keyids: ed.map(thumbprint) };
  } catch (e) {
    row.note = (e as Error).name === "TimeoutError" ? "no answer in 12 seconds" : "could not connect";
    return row;
  }
}

const rows = await Promise.all((hosts.length ? hosts : HOSTS).map(read));
const readAt = new Date().toISOString();
if (!hosts.length) await writeFile(`${out}latest.json`, JSON.stringify({ readAt, path: PATH, rows }, null, 1));
console.log(`Read ${readAt}\n`);
console.log(`${"host".padEnd(26)}${"answer".padEnd(9)}${"keys".padStart(5)}${"Ed25519".padStart(9)}`);
for (const r of rows) console.log(`${r.host.padEnd(26)}${String(r.status ?? "none").padEnd(9)}${String(r.keys).padStart(5)}${String(r.ed25519).padStart(9)}  ${r.note}`);
const live = rows.filter((r) => r.keys > 0);
console.log(`\n${live.length} of ${rows.length} hosts publish a key directory at this path${live.length ? `: ${live.map((r) => r.host).join(", ")}` : ""}.`);
console.log("A host that does not answer here may still sign from another address.");
