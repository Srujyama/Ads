# `lib/store` — the append-only capture store

Implements the record-keeping half of `docs/02-evaluation-standard.md` §4: *"Raw artifacts are
append-only. Corrections create a new extraction version and preserve the original."*

Nothing here judges a capture. A record goes in exactly as the provider returned it, and every
decision about what was considered or CHOSEN happens later, against a separately versioned parser
reading these files. That separation is why a parser can be rewritten in October over responses
captured in September.

## Files on disk

```
data/raw/<runId>.jsonl           records, one envelope per line, append-only
data/raw/<runId>.manifest.json   identity, counts, and the CURRENT CHAIN HEAD
data/raw/<runId>.index.json      resume sidecar — derived, discardable, never authoritative
data/raw/<runId>.lock            present only while a process has the run open for writing
```

Each line is `{v, seq, sha, chain, at, rec}`. `sha` is sha256 over `canonicalJson(rec)`; `chain` is
`sha256(previousChain | seq | sha)`, starting from a genesis derived from the run id.

## Writing

```ts
import { openCaptureStore, withCaptureStore } from "@/lib/store";

await withCaptureStore(runId, { manifest: { categoryId, platform, model } }, (store) => {
  for (const cell of plan) {
    if (store.has(cell.evaluationId, cell.stage)) continue;   // resume
    store.append(record);                                      // append-only
  }
});
```

`append` refuses a record whose run, category, platform or requested model disagrees with the
manifest: one run file is one cell, and a mistyped `--model` should fail at the first call rather
than produce a wave that is half one model and half another.

## Reading

```ts
for await (const capture of queryCaptures({ filter: { stages: ["decision"], okOnly: true } })) …
```

Streaming throughout, oldest run id first and file order within a run — which is capture order, so
stage A always arrives before the stage B that answered it. `collect(stream, limit)` when a caller
genuinely wants an array.

## Verifying

```ts
const report = await verifyRun(runId);   // report.ok gates publication
```

Three checks, each catching what the others miss: the per-record digest catches an edit, the chain
catches a removed or reordered record in the middle, and the manifest head — kept in a *second
file* — catches a removed tail, which chains perfectly on its own.

**What this does not claim.** It is not a defence against an adversary who rewrites the JSONL, the
manifest and the chain together. That needs a signature or an external witness (publishing the head,
a second machine), and both are worth doing before any of this is evidence in a dispute. What it
does defend against is every accident and casual edit, which is what actually corrupts a dataset.

Bare pre-store records (the ones `scripts/run-wave.mts` wrote before this existed) are readable, are
marked `legacy: true`, and are reported as `unchained_record` by the verifier. An unchained line is
indistinguishable from one a tamperer spliced in, so it is never laundered into evidence.

## Crash safety

A killed writer leaves an unterminated final line. On open — and only on open — that fragment is
truncated back to the last durable line boundary and the cut is recorded in the manifest with its
offset. Bytes that were never a complete record are removed; no complete record is ever touched.
A truncated tail is never parsed into a half-record.

## One writer per run

`openCaptureStore` takes a lock. Two writers on one run would each chain from their own in-memory
head, producing duplicate sequence numbers and links that fail verification in a way that is
indistinguishable from tampering. A lock whose process is gone (same host, dead pid) is taken over;
a lock from another host is left alone, because a foreign pid says nothing about whether it is
alive.
