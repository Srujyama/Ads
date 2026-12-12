<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## This project

Eyeball: AI agents shop a store on fair terms (carry its sponsored listings or pay a toll) and both
sides sign receipts. Start with `README.md`.

- **Two kinds of number, never mixed.** The demo's figures are illustrative: they come from the
  made-up day in `lib/eyeball/sim.ts` and the made-up log in `lib/audit/sample.ts`, and are never
  presented as observed. The door survey (`data/door-survey/`, shown on `/doors`) is observed: real
  robots.txt files, read on the date shown, each saved under `raw/`. Real companies appear only on
  `/standoff` and `/doors`, and in `docs/`, always sourced.
- **The plan** is `docs/01` to `docs/09` (thesis, market, competition, go to market, fit and its
  gates, the pilot, accounts, outreach, fundraising). Sourced facts live in `docs/research/`.
  `docs/02` and `docs/07` are printed by `npm run market` and `npm run accounts`: change the tool,
  not the page.
- **Checks:** `npm run verify` (typecheck, lint, vitest, build). `npm run agent -- <url>` drives the
  API end to end. `npm run audit-log -- <file>` reads an access log; `npm run doors` reads the
  robots.txt files again (one polite request per site, a generic reader name, nothing about us in it).
  `npm run shadow -- --sample` prices a day of agent visits; `npm run carry -- --plan` lists the
  carry test's trials (it calls no model). Neither has been run on real data.
- **Tools are TypeScript run by Node directly** (`tools/*.ts`, Node 24). Relative imports carry the
  `.ts` extension and type imports say `type`, in `tools/`, `lib/audit/`, `lib/doors/`,
  `lib/shadow/` and `lib/carry/`.
- **Not wired in yet:** `lib/botauth/verify.ts` checks a Web Bot Auth signature (RFC 9421, Ed25519)
  and is tested against the RFC's and the draft's examples. The door's routes do not call it.
  `npm run keys` reads which agent makers publish signing keys (`data/key-directories/`, observed,
  one plain request per site, same manners as the door survey).
- **Design:** the house design (`craft`). The record is `design/CONCEPT.md` and `design/identity.json`;
  all shared styles live in `app/globals.css`, page styles in CSS modules beside the page.
- **Decisions** go in `docs/00-decision-log.md`. Use a `THINKPAD.md` for a multi-step pass, then fold
  its decisions into the log and delete it when every task is done.
