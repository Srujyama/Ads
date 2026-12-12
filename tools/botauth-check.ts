#!/usr/bin/env node
/**
 * Check one signed request against an agent's published keys (Web Bot Auth, RFC 9421).
 * Use it on a request you captured from a real agent, to see whether a store's door would know it.
 *
 *   node tools/botauth-check.ts request.json keys.json
 *   node tools/botauth-check.ts request.json https://agent.example    reads that site's key directory
 *   node tools/botauth-check.ts --sample                              the draft's own example
 *
 *   request.json   { "method": "GET", "authority": "shop.example", "path": "/c/tents", "headers": { ... } }
 *   keys.json      the agent's key directory, { "keys": [ ... ] }, as it serves it from
 *                  /.well-known/http-message-signatures-directory
 *   --now 1735689700    check as if it were this time, in seconds since 1970. Default: the clock.
 *   --max-window 3600   refuse a signature valid for longer than this many seconds
 *   --help
 *
 * Exit code 0 when the signature is accepted, 1 when it is refused.
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { keysFromDirectory, verifyBot, type BotRequest, type Jwk } from "../lib/botauth/verify.ts";

const args = process.argv.slice(2);
const flag = (n: string) => args.includes(n);
const value = (n: string) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const files = args.filter((a, i) => !a.startsWith("--") && !(args[i - 1] ?? "").match(/^--(now|max-window)$/));

if (flag("--help") || flag("-h") || (!flag("--sample") && files.length < 2)) {
  console.log((await readFile(fileURLToPath(import.meta.url), "utf8")).split("*/")[0].replace(/^#!.*\n\/\*\*\n?/, "").replace(/^ \* ?/gm, ""));
  process.exit(flag("--help") || flag("-h") ? 0 : 2);
}

const DIRECTORY = "/.well-known/http-message-signatures-directory";
let req: BotRequest;
let keys: Jwk[];
let now = value("--now") === undefined ? undefined : Number(value("--now"));

if (flag("--sample")) {
  // Appendix A.2.2 of draft-meunier-web-bot-auth-architecture-05, with the example key from RFC 9421 (B.1.4).
  req = {
    method: "GET", authority: "example.com", path: "/path/to/resource",
    headers: {
      "Signature-Agent": 'agent2="https://signature-agent.test"',
      "Signature-Input": 'sig2=("@authority" "signature-agent";key="agent2");created=1735689600;keyid="poqkLGiymh_W0uP6PZFw-dvez3QJT5SolqXBCW38r0U";alg="ed25519";expires=4889289600;nonce="XeP72svPKNiGEg3aDE7WJuTpN69H08oMFqC8NLFy1MptpENAT3WZTYwK+MYdsFMlaqHCJGo9ZAhqer1NWY9Epg==";tag="web-bot-auth"',
      Signature: "sig2=:DGiW2ErlQh0hc8wY2FQdbnFd6CEmonyY8nlvECIJFaUSYYNvNvSsGyP99BUGtq51gA4ouXlkUwjnta084bpjCg==:",
    },
  };
  keys = [{ kty: "OKP", crv: "Ed25519", x: "JrQLj5P_89iXES9-vFgrIy29clF9CC_oPPsw3c5D0bs" }];
  now ??= 1735689700;
  console.log("The draft's own example: a request to example.com signed with the example key printed in RFC 9421.\n");
} else {
  req = JSON.parse(await readFile(files[0], "utf8")) as BotRequest;
  if (/^https:\/\//i.test(files[1])) {
    const url = new URL(DIRECTORY, files[1]);
    const res = await fetch(url, { headers: { accept: "application/http-message-signatures-directory+json, application/json", "user-agent": "Mozilla/5.0 (compatible; http-signature-reader/0.1)" }, signal: AbortSignal.timeout(10_000) }).catch((e: Error) => { console.error(`Could not read ${url.href}: ${e.message}`); process.exit(1); });
    if (!res.ok) { console.error(`${url.href} answered ${res.status}.`); process.exit(1); }
    keys = keysFromDirectory(await res.json().catch(() => null));
    console.log(`Read ${keys.length} Ed25519 ${keys.length === 1 ? "key" : "keys"} from ${url.href}\n`);
  } else {
    keys = keysFromDirectory(JSON.parse(await readFile(files[1], "utf8")));
  }
}
if (now !== undefined && !Number.isFinite(now)) { console.error(`--now needs a number of seconds, got "${value("--now")}".`); process.exit(2); }
const maxWindow = value("--max-window") === undefined ? undefined : Number(value("--max-window"));

const v = verifyBot(req, keys, { now, maxWindow });
const when = (t: number) => new Date(t * 1000).toISOString().replace(".000Z", "Z");
if (!v.ok) {
  console.log(`Refused. ${v.reason}`);
  process.exit(1);
}
console.log("Accepted.");
console.log(`  Signed by key   ${v.keyid}`);
console.log(`  Agent           ${v.agent ?? "not named in the signature"}`);
console.log(`  Made            ${when(v.created)}`);
console.log(`  Expires         ${when(v.expires)}`);
console.log(`  Nonce           ${v.nonce ? "sent; remember it so the same signature is not taken twice" : "none sent"}`);
console.log(`  Covers          ${v.covered.join(" ")}`);
if (v.bare) console.log("\nIt matched with the agent's address unquoted, the way the draft's example is signed.\nRFC 9421 would sign it with the quotes. See the note at the top of lib/botauth/verify.ts.");
