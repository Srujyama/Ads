# engine — the CHOSEN scoring core (Rust)

`chosen-engine` is the canonical implementation of CHOSEN's metrics. The website's TypeScript
projections in `lib/metrics/shares.ts` mirror it by hand: a fixture pins this crate's numbers, and
keeping the TypeScript in step is a rule rather than a test (see below).

It is one crate with two targets:

| target | path | what it does |
| --- | --- | --- |
| library `chosen_engine` | `src/lib.rs` | `score`, `quality`, `stability` over a slice of `RunRecord`s. Pure: no network, clock, filesystem or environment. |
| binary `chosen-score` | `src/main.rs` | All the I/O: reads JSONL records from a file or stdin, prints a table or `--json`. |

The rules the library will not bend (from `src/lib.rs`):

1. An invalid recommendation is never scored as a win.
2. Provider failures appear in no denominator.
3. A decision counts only when the system made one. A winner is never inferred.

Dependencies are `serde`, `serde_json` and `thiserror`, nothing else.

## Commands

Run these from the repo root (`ads/`). `../Cargo.toml` is the workspace, and this crate is its only
member.

```sh
cargo test                                                   # 19 tests: 10 in lib.rs, 4 in main.rs, 5 in tests/
cargo clippy --all-targets --all-features -- -D warnings     # must stay clean
cargo fmt --all -- --check

cargo run --quiet --bin chosen-score -- engine/tests/fixtures/agreement.jsonl          # table
cargo run --quiet --bin chosen-score -- --json engine/tests/fixtures/agreement.jsonl   # JSON
cargo run --quiet --bin chosen-score -- --help

npm run test:engine     # the same cargo test, as run by `npm run verify`
npm run verify:engine   # exports the site's corpus and pipes it through chosen-score
```

Input is one JSON `RunRecord` per line (`--help` prints the shape). The CLI skips blank lines. It
stops on any line it can't parse and names that line number, and it refuses an empty input.

## The cross-implementation test

`tests/cross_implementation.rs` scores `tests/fixtures/agreement.jsonl`, a small corpus with
hand-computed expected values. The fixture is built so that weighted and unweighted readings
disagree. This test exists because the two implementations once drifted: Rust counted evaluations
while TypeScript weighted them, so the same metric published 16.25% and 16.52%. The weighted
reading is canonical (`docs/02-evaluation-standard.md`).

Only the Rust side runs against this fixture. `lib/metrics/metrics.test.ts` tests the TypeScript on
its own data, and `npm run verify:engine` prints the Rust scores for the site's corpus without
comparing them with anything. So if you change a metric, change `src/lib.rs`,
`lib/metrics/shares.ts` and the hand-computed values in `tests/cross_implementation.rs` together.

## Toolchain

`../rust-toolchain.toml` pins Rust 1.92.0 with clippy and rustfmt. The workspace sets edition 2024
and `rust-version = 1.92`.

## After moving the checkout, run `cargo clean`

Three tests in `tests/cross_implementation.rs` (the `the_cli_*` ones) run the built binary through
`env!("CARGO_BIN_EXE_chosen-score")`. That macro bakes in an absolute path when the test is compiled,
and cargo keeps reusing the cached test binary even after the directory moves. So with an old
`target/`, those three tests fail with `No such file or directory`. That happened when this project
moved from `Randomprojects/ads` to `ventures/ads`, and a `cargo clean` fixed it on 2026-11-12.
`target/` is build output and is gitignored.
