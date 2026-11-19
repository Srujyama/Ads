<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## This project

CHOSEN, a benchmark for AI purchase decisions. Start with `README.md` (layout, routes, commands).

- **Every figure is illustrative.** All published numbers come from the seeded corpus in
  `lib/corpus`; never present them as observed brand performance.
- **Checks:** `npm run verify` is the full gate (typecheck, lint, vitest, `cargo test` for `engine/`,
  corpus invariants, Rust cross-check, build). The `tools/*.mjs` Playwright audits need `npm run dev`.
- **Design contract:** `docs/DESIGN-SYSTEM.md`; `tools/contrast.mjs` reads its §2.2 palette at
  runtime, so keep that path. `docs/history/POLISH.md` overrides its §8 and §14 where they disagree. All styles
  live in `app/globals.css`.
- **Decisions** go in `docs/00-decision-log.md`. Use a `THINKPAD.md` for a multi-step pass, then fold
  its decisions into the log and delete it when every task is done.
