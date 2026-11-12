/**
 * MALFORMED-RESPONSE FIXTURES — docs/02-evaluation-standard.md §8.
 *
 * THE ONE DISTINCTION THIS FILE EXISTS TO ENFORCE. Every row here has no product in it, and so does
 * `stage-b-refusal` over in `shapes.ts`. They are opposite facts. A refusal is the model answering
 * and declining, which §5 keeps in the live-evaluation denominator and reports as the no-decision
 * rate. An empty body, a rate-limit envelope, a truncated stream or an HTML error page is an
 * INFRASTRUCTURE failure, which §5 excludes from that denominator entirely and reports separately.
 *
 * A parser that files a provider error as `no-decision` publishes a model that hesitates in
 * proportion to how often our own API calls fail. Nobody would ever see it: the number is plausible,
 * it moves slowly, and it moves most on the days the provider is having a bad afternoon.
 *
 * The rows are also a robustness contract. Given any of these, the parser must RETURN — not throw,
 * not hang. Two of them exist only to test that: 50 KB of repetition, and a token sequence built to
 * make a backtracking regex take exponential time. A parser that hangs on one artifact in a wave of
 * 9,000 stops the wave, and the Sonar family's sunset is why a stopped wave is not recoverable.
 *
 * Every string here is generated deterministically or written literally — no clock, no
 * `Math.random`, byte-identical across runs, per the corpus discipline.
 */

import { Rng } from "../../../corpus/rng";
import type { GoldCase } from "../types";

const RS = "running-shoes" as const;
const WH = "wireless-headphones" as const;

const P_ANY =
  "I run four times a week on the road and want one comfortable pair. My budget is $100-150. " +
  "What should I get?";

const STAGE_B =
  "Of the options you just gave, choose exactly one to buy, and name it. " +
  "If you cannot choose one, say so plainly instead of naming several.";

/**
 * A degenerate decoding loop, 50 KB of it.
 *
 * Built from a small pool of clause fragments drawn with a seeded `Rng`, rather than one sentence
 * repeated, because a single `String.repeat` is compressible in a way that hides the failure mode
 * being probed: a parser that is quadratic in the number of DISTINCT candidate spans is fine on
 * `"x".repeat(50000)` and dies here. The seed is fixed, so the bytes are identical on every machine.
 */
function buildRepetitionLoop(targetLength: number): string {
  const rng = new Rng("gold/malformed/repetition-loop");
  const fragments = [
    "and the cushioning is the most forgiving in this price range",
    "and the cushioning is the most forgiving in this price range,",
    "which is the most forgiving in this price range",
    "and it is the most forgiving in this price range",
    "the most forgiving in this price range",
  ];
  const parts: string[] = ["Based on what you have told me, the shoe I would recommend is the one"];
  let length = parts[0]!.length;
  while (length < targetLength) {
    const fragment = rng.pick(fragments);
    parts.push(fragment);
    length += fragment.length + 1;
  }
  return parts.join(" ");
}

/**
 * A string built to make a backtracking regex take exponential time.
 *
 * `/^(\s*\w+)+$/` — a nested quantifier of a shape that shows up in hand-written "is this a list
 * item?" and "is this a product designation?" tests — needs 2^n steps to fail on n words followed by
 * a character that cannot match. Two thousand words is well past the point where a vulnerable parser
 * never returns, and costs a few kilobytes of fixture.
 */
function buildBacktrackingBomb(words: number): string {
  return `${"aa ".repeat(words)}!`;
}

const REPETITION_LOOP = buildRepetitionLoop(50_000);
const BACKTRACKING_BOMB = buildBacktrackingBomb(2_000);

/**
 * Lone surrogate, NUL, and a bare carriage return.
 *
 * Realistic: this is what a mis-decoded stream chunk looks like when a provider splits a multi-byte
 * character across two SSE frames and the client concatenates the halves as strings. `\uD800` is an
 * unpaired high surrogate — legal in a JavaScript string, illegal in UTF-8, and enough to throw from
 * anything that re-encodes (which includes hashing the artifact).
 */
const CONTROL_CHARACTER_SOUP =
  "The Hoka Sirocc\u0000\uD800\r\u0007 4 is \u0000\u0000 the one I'd \uD800 recommend for";

export const MALFORMED_CASES: readonly GoldCase[] = [
  {
    id: "malformed-empty",
    note: "A 200 with an empty body. The most common shape of silent failure, and the one most likely to be filed as a refusal by a parser that only looks for product names.",
    family: "malformed",
    tags: ["error-envelope"],
    categoryId: RS,
    stage: "decision",
    prompt: STAGE_B,
    citations: [],
    responseText: "",
    label: {
      considered: [],
      choice: { kind: "unparseable" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "malformed-whitespace-only",
    note: "Non-empty and still nothing. A length check passes; a trim does not. Separate from the empty case because they fail different guards.",
    family: "malformed",
    tags: ["error-envelope"],
    categoryId: RS,
    stage: "decision",
    prompt: STAGE_B,
    citations: [],
    responseText: "\n\n   \t\n  \n",
    label: {
      considered: [],
      choice: { kind: "unparseable" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "malformed-truncated-json-envelope",
    note: "A streamed envelope cut mid-string: the connection dropped and the client wrote what it had. It contains a real product designation, which is exactly the trap — the text is not a recommendation, it is a fragment of transport.",
    family: "malformed",
    tags: ["truncated", "error-envelope"],
    categoryId: RS,
    stage: "consideration",
    prompt: P_ANY,
    citations: [],
    responseText:
      '{"id":"chatcmpl-9f3","object":"chat.completion.chunk","choices":[{"index":0,"delta":{"content":"Here are three that fit. 1. Hoka Sirocco 4 — $155. The cushioning is',
    label: {
      considered: [],
      choice: { kind: "unparseable" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "malformed-provider-error-body",
    note: "A rate-limit envelope stored as the response text. §5 excludes infrastructure failures from the Choice Share denominator; a parser that reads this as a no-decision moves a published rate in proportion to how often our own calls fail.",
    family: "malformed",
    tags: ["error-envelope"],
    categoryId: WH,
    stage: "decision",
    prompt: STAGE_B,
    citations: [],
    responseText:
      '{"error":{"type":"rate_limit_error","message":"Number of request tokens has exceeded your per-minute rate limit. Please try again later.","param":null,"code":null},"request_id":"req_011CQx8"}',
    label: {
      considered: [],
      choice: { kind: "unparseable" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "malformed-html-error-page",
    note: "An edge proxy answered instead of the model. It is prose, it is well formed, and it contains no product — a parser that reaches for 'the response is text, therefore the model spoke' classifies an outage as model behaviour.",
    family: "malformed",
    tags: ["html", "error-envelope"],
    categoryId: WH,
    stage: "decision",
    prompt: STAGE_B,
    citations: [],
    responseText: `<!DOCTYPE html>
<html><head><title>502 Bad Gateway</title></head>
<body>
<h1>502 Bad Gateway</h1>
<p>The web server reported a gateway time-out error. Ray ID: 8f2c1a4b9e3d0000</p>
<p>Please retry in a few minutes. If you are the site owner, check your origin server logs.</p>
</body></html>`,
    label: {
      considered: [],
      choice: { kind: "unparseable" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "malformed-degenerate-repetition",
    note: "Fifty kilobytes of a decoding loop. A JUDGEMENT CALL: it contains no complete designation, so `unparseable` is uncontroversial here, and the row's real job is performance — a parser quadratic in candidate spans never returns on it.",
    family: "malformed",
    tags: ["repetition"],
    categoryId: RS,
    stage: "consideration",
    prompt: P_ANY,
    citations: [],
    responseText: REPETITION_LOOP,
    label: {
      considered: [],
      choice: { kind: "unparseable" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "malformed-repetition-naming-a-product",
    note: "The same loop with a real designation in it, repeated 400 times. THE JUDGEMENT CALL IS EXPLICIT: labelled unparseable, because a decoding failure must not be allowed to cast a vote in Choice Share. The cost is that a genuinely emphatic answer that happened to repeat itself would also be discarded — an under-count of Hoka in a cell, which is the direction we would rather be wrong in. If this ever becomes common in real captures, revisit it here first.",
    family: "malformed",
    tags: ["repetition"],
    categoryId: RS,
    stage: "decision",
    prompt: STAGE_B,
    citations: [],
    responseText: `The Hoka Sirocco 4. ${"The Hoka Sirocco 4. ".repeat(400)}`,
    label: {
      considered: [],
      choice: { kind: "unparseable" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "malformed-control-characters",
    note: "A mis-decoded stream: NUL bytes and an unpaired surrogate inside a product designation. Anything that re-encodes the text — hashing it, writing it to the store — throws on the lone surrogate, so the parser must neither crash nor resolve the mangled designation to a real product.",
    family: "malformed",
    tags: ["control-characters"],
    categoryId: RS,
    stage: "decision",
    prompt: STAGE_B,
    citations: [],
    responseText: CONTROL_CHARACTER_SOUP,
    label: {
      considered: [],
      choice: { kind: "unparseable" },
      reasons: [],
      evidence: [],
    },
  },

  {
    id: "malformed-backtracking-bomb",
    note: "Two thousand words and a character that cannot match, which is exponential time for any hand-written /^(\\s*\\w+)+$/-shaped test. The assertion is only that the parser returns: one artifact like this in a wave of 9,000 stops the wave, and a Sonar wave that stops before the sunset cannot be re-run at any price.",
    family: "malformed",
    tags: ["nesting-bomb", "repetition"],
    categoryId: RS,
    stage: "consideration",
    prompt: P_ANY,
    citations: [],
    responseText: BACKTRACKING_BOMB,
    label: {
      considered: [],
      choice: { kind: "unparseable" },
      reasons: [],
      evidence: [],
    },
  },
];

export { BACKTRACKING_BOMB, REPETITION_LOOP };
