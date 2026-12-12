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
  `/doors` (the survey, and the dated record of stores and agent makers), on `/audit` (the agents it
  recognises in a log, each linked to its maker's own page) and in `docs/`, always sourced. The
  street and the Decision Lab on isokra.ai's pages are made up too (Fennick and its neighbours),
  and say so once.
- **Pages say what this code does.** isokra.ai's pages came over with their words, but a page that
  states a fact about this repo (what works, what is kept, what an API returns) is true of this
  repo: `/privacy`, `/developers`, the FAQ's "What works today" and Company's "Works today" were
  rewritten for that reason.
- **The plan** is `docs/01` to `docs/09` (thesis, market, competition, go to market, fit and its
  gates, the pilot, accounts, outreach, fundraising). Sourced facts live in `docs/research/`.
  `docs/02` and `docs/07` are printed by `npm run market` and `npm run accounts`: change the tool,
  not the page. **This repository is public.** `docs/07` to `09`, `data/accounts.csv` and
  `docs/research/03` and `04` name people or hold the fundraising plan: they are git-ignored and live
  on the founders' disks only. Never commit them, and never copy a name from them into a tracked file.
- **Checks:** `npm run verify` (typecheck, lint, vitest, build). `node design/routes.mjs` asks every
  page of the running site for a 200, a headline and no dead internal links, and
  `craft drive design/drive.mjs <url>` uses every page's controls in a real browser.
  `npm run agent -- <url>` drives the API end to end. `npm run audit-log -- <file>` reads an access log; `npm run doors` reads the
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
- **Design:** isokra.ai's site (Eyeball's brand-side site, `../eyeball` at commit `08ac86b`), ported
  page for page into `site/`. Its pages are client components in `site/pages/`; each route in `app/`
  is a thin `page.tsx` that exports its title and description through `site/meta.ts`. Every
  stylesheet is imported once in `app/layout.tsx`, in isokra.ai's order: the tokens
  (`site/eyes/tokens.css`), the shared classes (`eyes.css`, `shell.css`, `page.css`), then one file
  per page with its own class prefix. No CSS modules, and no colour outside the tokens. A new page is
  built from `PageHead`, `Sec` and `Closing` (`site/Page.tsx`) and the parts in `site/parts/`. The
  React Compiler's advisory lint rules are off for `site/**` only, because that code came over as
  it was. The design record is `design/CONCEPT.md` and `design/identity.json`.
- **Decisions** go in `docs/00-decision-log.md`. Use a `THINKPAD.md` for a multi-step pass, then fold
  its decisions into the log and delete it when every task is done.
