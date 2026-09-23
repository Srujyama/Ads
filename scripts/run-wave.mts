/**
 * CAPTURE A WAVE — docs/02-evaluation-standard.md §2, §4, §6.
 *
 *   npx tsx scripts/run-wave.mts --dry-run            # plan + rendered prompts, no calls, no key
 *   PERPLEXITY_API_KEY=… npx tsx scripts/run-wave.mts --limit 5
 *   PERPLEXITY_API_KEY=… npx tsx scripts/run-wave.mts
 *
 * Writes append-only JSONL to `data/raw/<runId>.jsonl`. Re-running the same runId RESUMES: every
 * (evaluationId, stage) already on disk is skipped, so a run killed at 60% costs 40% to finish,
 * and an interrupted wave never silently becomes a partial dataset presented as a whole one.
 *
 * It captures and does not judge. §4 keeps the raw artifact and the extraction apart and makes the
 * artifact append-only; the parser that decides what was CHOSEN is a separate, versioned step that
 * can be rewritten as often as we like precisely because it never touches this file.
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";
import { getCategory } from "../lib/corpus/registry";
import { REPEATS } from "../lib/corpus/constants";
import { askPerplexity, type Turn } from "../lib/runner/perplexity";
import { PROMPT_TEMPLATE_VERSION, promptFor, sha256 } from "../lib/runner/prompt";
import { RUNNER_VERSION, type RawRecord, type Stage } from "../lib/runner/types";

const argv = process.argv.slice(2);
const flag = (name: string) => {
  const i = argv.indexOf(name);
  return i === -1 ? null : argv[i + 1] ?? null;
};
const DRY = argv.includes("--dry-run");
const LIMIT = Number(flag("--limit")) || Infinity;
const CATEGORY = flag("--category") ?? "running-shoes";
const MODEL = flag("--model") ?? "sonar-pro";
const PLATFORM = "perplexity";
/* Same id => resume. A date is the default because a wave is a dated observation of the world. */
const RUN_ID = flag("--run") ?? `sonar-${new Date().toISOString().slice(0, 10)}`;
const OUT = `data/raw/${RUN_ID}.jsonl`;
/* Sonar is rate limited per key; one in flight with a small gap is slow and never 429s mid-wave. */
const GAP_MS = Number(flag("--gap")) || 700;

const category = getCategory(CATEGORY as never);
const scenarios = category.scenarios.slice(0, LIMIT === Infinity ? undefined : LIMIT);
const STAGES: Stage[] = ["consideration", "decision"];

/* ---- resume ---------------------------------------------------------------------------------- */
const done = new Set<string>();
if (existsSync(OUT)) {
  for (const line of readFileSync(OUT, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      const record = JSON.parse(line) as RawRecord;
      if (!record.errorClass) done.add(`${record.evaluationId}:${record.stage}`);
    } catch {
      /* A truncated final line is expected if a run was killed mid-write; the pair simply re-runs. */
    }
  }
}

const planned = scenarios.length * REPEATS * STAGES.length;
console.log(
  `${DRY ? "DRY RUN" : "WAVE"}  run=${RUN_ID}  category=${CATEGORY}  model=${MODEL}\n` +
    `  ${scenarios.length} scenarios x ${REPEATS} repeats x ${STAGES.length} stages = ${planned} calls\n` +
    `  already captured: ${done.size}   to do: ${planned - done.size}   out: ${OUT}`,
);

if (DRY) {
  const s = scenarios[0]!;
  console.log("\n--- stage A, first scenario -------------------------------------------------");
  console.log(promptFor("consideration", s.prompt));
  console.log("\n--- stage B ------------------------------------------------------------------");
  console.log(promptFor("decision", s.prompt));
  console.log("\nNo key read, no request made.");
  process.exit(0);
}

const KEY = process.env.PERPLEXITY_API_KEY;
if (!KEY) {
  console.error("PERPLEXITY_API_KEY is not set. Re-run with --dry-run to see the plan without it.");
  process.exit(1);
}

mkdirSync(dirname(OUT), { recursive: true });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

let captured = 0;
let failed = 0;

for (const scenario of scenarios) {
  for (let repeat = 1; repeat <= REPEATS; repeat += 1) {
    const evaluationId = `${RUN_ID}:${scenario.id}:r${repeat}`;
    /* Stage B answers the transcript Stage A produced, so the turns accumulate within a repeat. */
    const turns: Turn[] = [];

    for (const stage of STAGES) {
      const prompt = promptFor(stage, scenario.prompt);
      const priorTurns = [...turns];
      turns.push({ role: "user", content: prompt });

      if (done.has(`${evaluationId}:${stage}`)) {
        /* Resumed: the assistant turn is not on disk in a form we can trust to re-send, so a
           partially captured evaluation restarts at stage A rather than guessing the transcript. */
        turns.pop();
        break;
      }

      let attempts = 0;
      let result = await askPerplexity({ apiKey: KEY, model: MODEL, turns });
      attempts += 1;
      /* Retry only what retrying can fix. A 401 or a malformed request will not improve. */
      while (
        !result.ok &&
        attempts < 4 &&
        (result.errorClass === "rate_limit" || result.errorClass === "server" ||
          result.errorClass === "timeout" || result.errorClass === "network")
      ) {
        await sleep(1500 * 2 ** (attempts - 1));
        result = await askPerplexity({ apiKey: KEY, model: MODEL, turns });
        attempts += 1;
      }

      const base = {
        benchmarkId: category.runId ?? RUN_ID,
        runId: RUN_ID,
        categoryId: CATEGORY,
        scenarioId: scenario.id,
        repeat,
        evaluationId,
        stage,
        platform: PLATFORM,
        modelRequested: MODEL,
        surface: "api",
        locale: "en-US",
        capturedAt: new Date().toISOString(),
        promptTemplateVersion: PROMPT_TEMPLATE_VERSION,
        prompt,
        promptSha256: sha256(prompt),
        priorTurns,
        attempts,
        runnerVersion: RUNNER_VERSION,
      };

      const record: RawRecord = result.ok
        ? {
            ...base,
            modelReported: result.modelReported,
            responseText: result.text,
            responseSha256: sha256(result.text),
            citations: result.citations,
            raw: result.raw,
            latencyMs: result.latencyMs,
            errorClass: null,
            errorDetail: null,
          }
        : {
            ...base,
            modelReported: null,
            responseText: "",
            responseSha256: sha256(""),
            citations: [],
            raw: null,
            latencyMs: result.latencyMs,
            errorClass: result.errorClass,
            errorDetail: result.detail,
          };

      appendFileSync(OUT, `${JSON.stringify(record)}\n`);

      if (result.ok) {
        captured += 1;
        turns.push({ role: "assistant", content: result.text });
      } else {
        failed += 1;
        /* A failed stage A makes stage B meaningless — it would answer a question never asked. */
        break;
      }

      if (captured % 25 === 0) console.log(`  ${captured} captured, ${failed} failed`);
      await sleep(GAP_MS);
    }
  }
}

console.log(`\ndone. captured=${captured} failed=${failed} -> ${OUT}`);
