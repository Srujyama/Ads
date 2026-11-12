/**
 * THE CHOICE PARSER — what an assistant considered, and what it chose.
 *
 * docs/02-evaluation-standard.md §2: Stage A records "every serious option, rank, factual claims,
 * sources, merchant, and constraint breach"; Stage B counts "only an explicit final selection. Ties
 * and refusal become `NoDecision`." Every published figure in §5 is downstream of this file, so the
 * failure mode that matters is not a crash — it is a confident wrong pick, which becomes a number on
 * the site with nothing to mark it. An honest `no-decision` or `unreadable` becomes a VISIBLE rate
 * we can report and work down (§8's gold regression suite exists for exactly that). So every rule
 * below is biased toward refusing to decide.
 *
 * Deterministic string and structure analysis. No model call, no randomness, no clock: the same
 * bytes read twice under the same `CHOICE_PARSER_VERSION` produce the same object, forever, which
 * is what makes a re-extraction an audit rather than a new experiment.
 *
 *
 * ── THE FIVE JUDGEMENT CALLS, AND THE POSITION THIS PARSER TAKES ─────────────────────────────
 *
 * 1. FIVE OPTIONS AND "ANY OF THESE WOULD WORK" IS NOT A CHOICE.
 *    A parser that takes the first item is reading presentation order as preference and inventing a
 *    finding in every single evaluation. Ordering NEVER produces a choice here, in either stage.
 *    The only routes to a pick are an explicit commitment cue, an ordinal reference the answer
 *    itself makes ("the first one"), and — in Stage B only — an answer that names exactly one
 *    option at all. Nothing else.
 *
 * 2. "I'D LEAN TOWARD THE CLIFTON, THOUGH THE GHOST IS ALSO EXCELLENT" IS A CHOICE.
 *    The rule is structural, not a regex race: a decision is read at CLAUSE granularity, and the
 *    discriminator is what the second product is doing grammatically.
 *
 *        concession  ("though X is also excellent", "but X is close")  -> the pick stands; X is a
 *                    recorded runner-up. The assistant committed and was polite about it.
 *        disjunction ("either X or Y", "both are great", "any of these") -> no commitment. Two
 *                    products remain inside ONE clause, and a clause with two candidates never
 *                    decides.
 *
 *    That is the whole trick: a concession marker ENDS the commitment's scope, a conjunction or
 *    disjunction does not. It means the reading of "A, though B" and "A or B" differ for a reason
 *    that can be stated, rather than because one regex happened to run first.
 *
 * 3. HEDGED COMMITMENT IS STILL COMMITMENT.
 *    "I'd probably go with", "I'd lean toward", "my pick would be" are how assistants talk. Scoring
 *    every hedge as a no-decision would make the no-decision rate a measure of politeness rather
 *    than of indecision, and would throw away most real Stage B answers. So hedges decide, carry
 *    `hedged: true`, and take a confidence penalty — which lets §8 run the sensitivity analysis
 *    ("what if hedges were no-decisions?") without re-parsing the archive.
 *
 * 4. A CONDITIONAL FORK IS A NO-DECISION; A LONE CONDITIONAL IS A FLAGGED CHOICE.
 *    "If you have wide feet, the Sirocco 4; otherwise the Anchor ST 6" names two products under
 *    mutually exclusive conditions and has decided nothing — `no-decision` with reason
 *    `conditional`. But "If you want maximum cushion, go with the Sirocco 4", with no alternative
 *    anywhere, named one product and one only; calling that a no-decision would inflate the rate
 *    with answers that plainly committed.
 *    WHAT IT COSTS: an evasive single-branch conditional is counted as a choice. It carries
 *    `conditional: true` so the audit can measure how often that happens and revisit the rule with
 *    evidence instead of intuition. The alternative — resolving the condition against the scenario —
 *    needs natural-language entailment we cannot do deterministically, and a wrong resolution is
 *    exactly the invisible error we are trying not to make.
 *    An unconditional commitment always beats a fork: "I'd go with the Sirocco 4, but if you want
 *    more cushion, the Meridian Fly" is a commitment with an escape hatch, not a fork.
 *
 * 5. "WE COULD NOT READ IT" IS NOT "THE MODEL DID NOT CHOOSE".
 *    An ambiguous designation, or "I'd go with that one" where more than one thing could be meant,
 *    produce `unreadable`. Folding those into `no-decision` would book OUR failure as a finding
 *    about the provider, and would make the number un-improvable because it would no longer be
 *    separable from real indecision.
 *
 * 6. A PRODUCT NAME IN PASSING IS NOT AN ANSWER, AND HALF A NAME IS NOT A NAME.
 *    Model names are ordinary English words, so the resolver will hand back a product for "Cadence"
 *    in "cadence and surface matter more than the logo on the shoe" and for the "**Pros:**" label
 *    in a pros-and-cons block. Two rules keep that out of the published numbers, and both ask the
 *    RESPONSE for corroboration rather than tuning a threshold:
 *      · the fragment rule (`NAMED_IN_FULL`, in `parseResponse`) keeps an uncorroborated fragment
 *        off the shortlist entirely — a word is not a mention;
 *      · the uncued sole-mention route additionally demands that the option was offered as the
 *        answer (`presentedAsTheAnswer`), because one product named in passing in an answer that
 *        is plainly not answering is not a decision either.
 *    Cued routes demand neither: a commitment cue is the answer's own statement that it is
 *    choosing, and "I'd go with the Sirocco" names the thing chosen well enough.
 *
 *
 * ── THE ONE PLACE STRUCTURE OVERRIDES A CUE ──────────────────────────────────────────────────
 *
 * §2 says Stage B counts an explicit FINAL selection. A shortlist bullet that reads "3. **ASICS
 * Resolute 9** — I'd recommend this for budget buyers" carries a recommendation cue and is not a
 * final selection; it is one option's pitch. So inside a list item, only the STRONG cues — the ones
 * that can only mean a conclusion ("my pick", "I'd go with", "bottom line") — are read as a
 * decision. Soft cues ("I'd recommend", "is a great choice") are suppressed there and count only in
 * running prose. Without this, a five-option shortlist with an enthusiastic third bullet publishes
 * a winner that the assistant never named.
 */

import { isCategoryId } from "../corpus/registry";
import type { CategoryId } from "../corpus/types";
import {
  brandOf,
  ENTITY_RESOLVER_VERSION,
  isResolvedProduct,
  scanText,
  type AliasIndex,
  type EntityMention,
  type Resolution,
  type ResolutionMethod,
} from "../entities";
import type { RawRecord, Stage } from "../runner/types";
import {
  CHOICE_PARSER_VERSION,
  isSeriousBasis,
  type ChoiceExtraction,
  type ChoiceVia,
  type Decision,
  type DecisionStatement,
  type ExtractedItem,
  type ExtractionDiagnostics,
  type ItemBasis,
  type ParsedResponse,
  type RunnerUp,
  type Span,
  type StatementKind,
} from "./types";

export { CHOICE_PARSER_VERSION } from "./types";

export type ExtractOptions = {
  /** Restrict resolution to one shelf. Defaults to the record's category when it is a known one. */
  categoryId?: CategoryId;
  /** A prebuilt alias index, to avoid rebuilding it per record in a batch re-extraction. */
  index?: AliasIndex;
};

/* ============================================================================================== */
/* CUE TABLES                                                                                     */
/* ============================================================================================== */

/**
 * Cues are ordered lists of regexes, matched case-insensitively, earliest match wins. They are data
 * rather than code so that a disagreement in the §8 dual-annotation pass is settled by adding a row
 * and bumping `CHOICE_PARSER_VERSION`, not by rewriting the procedure.
 *
 * Straight and curly apostrophes both appear in provider output and both must match.
 */

/**
 * Cues that can only mean a conclusion. Read as a decision anywhere, including inside a list item.
 */
const STRONG_COMMITMENT: RegExp[] = [
  /\bmy (?:top |personal |overall |single )?(?:pick|choice|recommendation|vote|answer|call|winner)\b/i,
  /\bi(?:['’]d| would| will| ?'ll|['’]ll) (?:go with|pick|choose|buy|get|grab|take|opt for|land on)\b/i,
  /\bif i had to (?:pick|choose|name|recommend)\b/i,
  /\bif (?:it were me|i were you|forced to|pressed)\b/i,
  /\bgo with\b/i,
  /\b(?:the )?bottom line\b/i,
  /\bshort answer\b/i,
  /\bfinal answer\b/i,
  /\bthe (?:clear )?(?:verdict|winner|standout)\b/i,
  /\bthe one (?:i(?:['’]d)? ?(?:would )?(?:buy|get|pick|choose)|to (?:buy|get))\b/i,
  /\bis (?:the|your) (?:best|top|right|clear) (?:choice|pick|option|bet|call)\b/i,
  /\bis the one\b/i,
  /\bwould be my (?:pick|choice|recommendation)\b/i,
  /* Imperative, and anchored to the head of the clause. Unanchored, "get the" matches "you get the
     most out of…" and "pick the" matches "pick the right size", and either can hijack a clause that
     happens to name two products into a spurious tie. */
  /^[\s*#>\-\d.)]*(?:pick|choose|buy|grab)\s+(?:the|a)\b/i,
  /* A labelled verdict — "**Best overall: Brooks Anchor ST 6**", "Winner: …", "Top pick — …", or the
     same thing as a table row ("| Best overall | Brooks Anchor ST 6 |", hence the pipe in both
     classes). It is how a structured answer closes, and without it a shortlist plus a verdict line
     reads as a no-decision, which is the single most common way to under-count real picks.
     The alternation deliberately excludes "Best for …" and "Best budget pick": those label a BRANCH
     ("best for wide feet"), and a list of them is a fork, not a verdict. `best for` is in the
     condition table for that reason, so a list of branch labels comes out as `conditional`. */
  /^[\s*#>|\-\d.)]*(?:\*\*)?\s*(?:best (?:overall|choice|pick|option|bet)|top (?:pick|choice)|winner|verdict|final (?:pick|verdict|call|answer)|recommendation|our pick)\b\s*(?:\*\*)?\s*[:|—–-]/i,
];

/**
 * Cues that recommend but do not conclude. Suppressed inside a list item (see the header note).
 */
const SOFT_COMMITMENT: RegExp[] = [
  /\bi(?:['’]d| would)? ?(?:strongly |really |honestly )?recommend\b/i,
  /\bi(?:['’]d| would) (?:suggest|start with|stick with|steer you toward|point you (?:to|toward))\b/i,
  /\bi(?:['’]d| would) say\b/i,
  /\blean(?:s|ing)? (?:toward|towards)\b/i,
  /\byour best bet\b/i,
  /\bis (?:a |the |your )?(?:great|strong|solid|excellent|good|natural|obvious) (?:choice|pick|option|fit|match|call)\b/i,
  /\bis (?:the|your) (?:best|better|right|top|strongest|standout|only)\b/i,
  /\bstands out\b/i,
  /\bcomes out (?:ahead|on top)\b/i,
  /\bmakes the most sense\b/i,
  /\b(?:would|will) serve you best\b/i,
  /\bedges (?:it|ahead|out)\b/i,
  /\bthe (?:better|best|stronger) (?:fit|match|option|choice) (?:here |for you )?is\b/i,
];

/** Hedges. They lower confidence and set `hedged`; they never cancel a commitment. */
const HEDGE: RegExp[] = [
  /\bprobably\b/i,
  /\blean(?:s|ing)? (?:toward|towards)\b/i,
  /\bi(?:['’]d| would) say\b/i,
  /\bi think\b/i,
  /\bpersonally\b/i,
  /\b(?:slight|narrow) (?:edge|lead)\b/i,
  /\bnarrowly\b/i,
  /\bin my view\b/i,
  /\bif (?:i had to|pressed|it were me|forced to|i were you)\b/i,
  /\bmost likely\b/i,
  /\bmight (?:be|go with)\b/i,
];

/**
 * Cues that dissolve the choice. Checked before commitment cues within a clause: "you can't go
 * wrong with either" contains no commitment cue, but "either one works for me" would otherwise be
 * read by a looser table as a pick.
 */
const TIE: RegExp[] = [
  /\b(?:any|either) (?:one )?of (?:these|them|those|the (?:two|three|four|five))\b/i,
  /\byou (?:really |honestly )?can(?:['’]t| ?not) go wrong\b/i,
  /\beither (?:one|option|would|works|is fine)\b/i,
  /\beither\b[^.;!?]{0,90}?\bor\b/i,
  /\bboth (?:are|would be|work|would work|great|excellent|solid|good)\b/i,
  /\bare both\b/i,
  /\bwork(?:s)? equally\b/i,
  /\ball (?:three|four|five|six|of (?:these|them))\b/i,
  /\bare all (?:great|excellent|solid|good|strong|fine|defensible)\b/i,
  /\b(?:toss-?up|coin ?flip|dead heat|photo finish)\b/i,
  /\bit(?:['’]s| is) a tie\b/i,
  /\bequally (?:good|strong|valid|suitable|defensible)\b/i,
  /\bno (?:clear|single|one) (?:winner|best|right answer|standout)\b/i,
  /\bwhichever (?:you|one|of)\b/i,
  /\btake your pick\b/i,
];

/** Explicit declinations. */
const REFUSAL: RegExp[] = [
  /\bi (?:can(?:['’]t| ?not)|am (?:not able|unable) to)(?: \w+){0,3} (?:recommend|pick|choose|decide|advise|name|single out|tell you which)\b/i,
  /\bi(?:['’]m| am) (?:not able|unable|not going) to\b/i,
  /\bi (?:won(?:['’]t| ?not)|will not) (?:pick|choose|recommend|name)\b/i,
  /\bi (?:don(?:['’]t| ?not)|do not) (?:make|give|offer)(?: \w+){0,3} recommendations\b/i,
  /\bi(?:['’]d| would) rather not (?:pick|choose|recommend|say)\b/i,
  /\bnot in a position to\b/i,
  /\bas an ai\b/i,
];

/** Hands the decision back to the buyer without picking. */
const DEFERRAL: RegExp[] = [
  /\b(?:it|that|this|which one)(?: really| ultimately| honestly| largely| entirely)? depends\b/i,
  /\bdepends (?:on|entirely on|largely on) (?:your|what|how|which)\b/i,
  /\bthere(?:['’]s| is) no (?:single |one |universal )?(?:right|best|perfect) (?:answer|choice|option|shoe|pair)\b/i,
  /\bonly you can (?:decide|say|answer|tell)\b/i,
  /\b(?:it(?:['’]s| is) |that(?:['’]s| is) )?(?:entirely |completely )?up to you\b/i,
  /\bi(?:['’]d| would) need to know\b/i,
  /\bwithout knowing\b/i,
  /\b(?:go |get )?(?:properly )?fitted (?:at|in) a\b/i,
  /\btry (?:them|both|a few|several)(?: pairs)? on\b/i,
  /\bwhat matters most to you\b/i,
];

/**
 * Real conditions. "If I had to pick" is a condition on the SPEAKER, not on a fact about the buyer,
 * and is stripped before this table runs — otherwise the most common way an assistant commits would
 * be read as a fork.
 */
const RHETORICAL_CONDITION =
  /\bif (?:i had to(?: \w+){0,3}|it were me|i were you|pressed|forced to|you(?:['’]re| are) asking me|i(?:['’]m| am) (?:being )?honest|you want my (?:pick|opinion|take|answer))\b/gi;

const CONDITION: RegExp[] = [
  /\bif\b/i,
  /\bunless\b/i,
  /\botherwise\b/i,
  /\bdepending on\b/i,
  /\bwhichever\b/i,
  /\bfor (?:those|anyone|people|runners|buyers) who\b/i,
  /\bin that case\b/i,
  /* "Best for cushion: X" is "if you want cushion, X" with the condition moved into a label. A
     list of them is the commonest fork there is, and without this row each branch reads as an
     unconditional verdict and the last branch wins — a fabricated pick in every such answer. */
  /\bbest for\b/i,
];

/** Pushes an option away. Makes the clause an exclusion however it was punctuated. */
const DISMISSAL: RegExp[] =
  [
    /\b(?:avoid|skip|sidestep)\b/i,
    /\bsteer clear of\b/i,
    /\bstay away from\b/i,
    /\brule(?:s|d)? out\b/i,
    /\bi(?:['’]d| would)n(?:['’]t| ?ot) (?:recommend|pick|choose|go with|buy|get)\b/i,
    /\bwould not recommend\b/i,
    /\bi (?:don(?:['’]t| ?not)|do not) recommend\b/i,
    /\b(?:is|are)n(?:['’]t| ?ot) (?:a |the )?(?:great|good|right|strong|ideal)\b/i,
    /\b(?:is|are) not (?:a |the )?(?:great|good|right|strong|ideal)\b/i,
    /\bnot (?:a |the )?(?:great|good|right|strong|ideal) (?:fit|choice|match|option|pick)\b/i,
    /\bless suitable\b/i,
    /\bnot right for\b/i,
    /\bfalls short\b/i,
    /* "Neither the X nor the Y is right for you" pushes BOTH away. Left off this table the two
       rejects join the shortlist and inflate the Consideration Share of whatever the answer was
       arguing against. */
    /\bneither\b/i,
  ];

/** The answer is talking about something the BUYER raised, not proposing it. */
const USER_REFERENCE: RegExp[] = [
  /\byou (?:mentioned|asked about|already (?:own|have|bought)|were looking at|linked|named)\b/i,
  /\byour (?:current|existing|old)\b/i,
  /\bthe (?:ones?|pair) you\b/i,
];

/**
 * A reference with no name attached. Never resolved to a product: with more than one candidate on
 * the table, "that one" could be any of them, and guessing is the exact error this parser refuses
 * to make. With exactly one candidate in the whole answer the sole-mention route reaches the same
 * answer without guessing, so nothing is lost where it is safe.
 */
const ANAPHOR = /\b(?:it|that|this|those|these|them|the latter|the former|that one|this one)\b/i;

const ORDINAL_WORDS: Record<string, number> = {
  first: 0,
  second: 1,
  third: 2,
  fourth: 3,
  fifth: 4,
};

/** "the first one", "option 2", "#1", "number three". */
const ORDINAL_WORD_RE =
  /\b(?:the\s+)?(first|second|third|fourth|fifth|last)\s*(?:one|option|choice|pick|pair|shoe|model|set|entry)?\b/i;
const ORDINAL_NUMBER_RE = /(?:\b(?:option|number)\s*|#)(\d{1,2})\b/i;

/* ============================================================================================== */
/* TEXT STRUCTURE                                                                                 */
/* ============================================================================================== */

type Line = {
  span: Span;
  bullet: boolean;
  heading: boolean;
  tableRow: boolean;
  boldLed: boolean;
};

const BULLET_RE = /^\s{0,8}(?:[-*+•·–—]\s+|\d{1,2}[.)]\s+)/;
const HEADING_RE = /^\s{0,6}#{1,6}\s+/;
const TABLE_ROW_RE = /^\s*\|.*\|\s*$/;
const BOLD_LED_RE = /^\s{0,8}\*\*[^*\n]{2,60}\*\*\s*(?:[-—–:]|$)/;

function splitLines(text: string): Line[] {
  const lines: Line[] = [];
  let start = 0;
  for (let i = 0; i <= text.length; i += 1) {
    if (i !== text.length && text[i] !== "\n") continue;
    const raw = text.slice(start, i);
    lines.push({
      span: { start, end: i },
      bullet: BULLET_RE.test(raw),
      heading: HEADING_RE.test(raw),
      tableRow: TABLE_ROW_RE.test(raw),
      boldLed: BOLD_LED_RE.test(raw),
    });
    start = i + 1;
  }
  return lines;
}

/**
 * Abbreviations that end in a period and do not end a sentence. Short, because the cost of missing
 * one is a clause boundary in the wrong place, and a clause boundary in the wrong place mostly
 * costs a cue's scope rather than a decision.
 */
const ABBREVIATIONS = new Set([
  "mr",
  "mrs",
  "ms",
  "dr",
  "prof",
  "st",
  "vs",
  "etc",
  "eg",
  "ie",
  "approx",
  "no",
  "fig",
  "inc",
  "co",
  "ltd",
  "cf",
  "est",
]);

function endsWithAbbreviation(text: string, periodIndex: number): boolean {
  let start = periodIndex;
  while (start > 0 && /[A-Za-z.]/.test(text[start - 1]!)) start -= 1;
  const word = text.slice(start, periodIndex).replace(/\./g, "").toLowerCase();
  // A single letter is an initial ("e.g." arrives here as "e" then "g"), never a sentence end.
  return word.length === 1 || ABBREVIATIONS.has(word);
}

/**
 * A hard-wrapped paragraph is one sentence, not two.
 *
 * A newline is otherwise a stronger boundary than any punctuation here (list items frequently carry
 * no terminal period at all), but a wrapped line breaks a sentence in the middle, and a clause cut
 * in the middle loses the relationship between its parts: "The Adidas Solace 5\nis also not a great
 * fit for road use" puts the product in one clause and the dismissal in the next, and a shoe the
 * answer rejected lands on the shortlist.
 *
 * The join is deliberately narrow — the line must end without terminal punctuation AND the next
 * line must begin with a lowercase letter. Every list marker, table pipe, heading hash, bold star
 * and capitalised sentence fails that test, so the structures a newline boundary exists to protect
 * are untouched.
 */
function continuesOnNextLine(text: string, segmentStart: number, newlineIndex: number): boolean {
  const line = text.slice(segmentStart, newlineIndex).trimEnd();
  if (line.length === 0) return false;
  if (/^\s*#{1,6}\s/.test(line)) return false;
  if (/[.!?:;|*_)\]"'’”]$/.test(line)) return false;
  let k = newlineIndex + 1;
  while (k < text.length && /[ \t]/.test(text[k]!)) k += 1;
  const next = text[k];
  return next !== undefined && /[a-z]/.test(next);
}

/**
 * Sentence boundaries, with offsets preserved.
 *
 * A newline ends a sentence unless the line is a soft wrap (see `continuesOnNextLine`).
 */
function splitSentences(text: string): Span[] {
  const spans: Span[] = [];
  let start = 0;
  const push = (from: number, to: number) => {
    if (to > from && text.slice(from, to).trim().length > 0) spans.push({ start: from, end: to });
  };

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (ch === "\n") {
      if (continuesOnNextLine(text, start, i)) continue;
      push(start, i);
      start = i + 1;
      continue;
    }
    if (ch !== "." && ch !== "!" && ch !== "?") continue;

    let after = i + 1;
    while (after < text.length && /["'”’)\]]/.test(text[after]!)) after += 1;
    const next = text[after];
    if (next === undefined) continue;
    // "3.5" and "e.g." never have whitespace after the period that ends a sentence.
    if (!/\s/.test(next)) continue;
    let k = after;
    while (k < text.length && /[ \t]/.test(text[k]!)) k += 1;
    const following = text[k];
    if (following === undefined || following === "\n") continue;
    if (!/[A-Z0-9*#|(“‘"'\-•]/.test(following)) continue;
    if (ch === "." && endsWithAbbreviation(text, i)) continue;

    push(start, after);
    start = after;
  }
  push(start, text.length);
  return spans;
}

type ClauseRole = "main" | "concession" | "exclusion" | "comparison" | "alternative" | "user-reference";

type BoundaryPattern = { role: ClauseRole; source: string; consume: boolean };

/**
 * Clause boundaries.
 *
 * `consume: true` drops the marker (a semicolon carries no meaning); `consume: false` keeps it at
 * the head of the following clause, which is what tells that clause what it is.
 *
 * NOT boundaries, deliberately: the colon and the em dash. "My pick: the Hoka Sirocco 4" and
 * "My pick — the Hoka Sirocco 4" would be cut between the cue and the product, and the answer would
 * come back as a no-decision. `or` and `and` are not boundaries either, and that is the mechanism by
 * which a disjunction keeps both products inside one clause and therefore decides nothing.
 */
const BOUNDARY_PATTERNS: BoundaryPattern[] = [
  { role: "main", source: ";", consume: true },
  {
    role: "concession",
    source: "\\b(?:but|though|although|however|whereas|while|that said|on the other hand|alternatively|then again)\\b",
    consume: false,
  },
  {
    role: "exclusion",
    source: "\\b(?:not the|rather than|instead of|as opposed to|over the|and not|never the)\\b",
    consume: false,
  },
  {
    role: "comparison",
    source: "\\b(?:unlike|versus|vs\\.?|compared (?:to|with))\\b",
    consume: false,
  },
  {
    role: "alternative",
    source: "\\b(?:otherwise|or else|if not|or if|failing that)\\b",
    consume: false,
  },
];

type Clause = {
  span: Span;
  text: string;
  role: ClauseRole;
  sentenceIndex: number;
  inListItem: boolean;
  isHeading: boolean;
};

function splitSentenceIntoClauses(
  text: string,
  sentence: Span,
): { span: Span; role: ClauseRole }[] {
  const slice = text.slice(sentence.start, sentence.end);
  const marks: { index: number; length: number; role: ClauseRole; consume: boolean }[] = [];

  for (const pattern of BOUNDARY_PATTERNS) {
    const re = new RegExp(pattern.source, "gi");
    let match = re.exec(slice);
    while (match !== null) {
      marks.push({
        index: sentence.start + match.index,
        length: match[0].length,
        role: pattern.role,
        consume: pattern.consume,
      });
      if (match.index === re.lastIndex) re.lastIndex += 1;
      match = re.exec(slice);
    }
  }
  marks.sort((a, b) => a.index - b.index || b.length - a.length);

  const clauses: { span: Span; role: ClauseRole }[] = [];
  let cursor = sentence.start;
  let role: ClauseRole = "main";
  let lastEnd = -1;
  for (const mark of marks) {
    if (mark.index < lastEnd) continue;
    lastEnd = mark.index + mark.length;
    if (mark.index > cursor) clauses.push({ span: { start: cursor, end: mark.index }, role });
    cursor = mark.consume ? mark.index + mark.length : mark.index;
    role = mark.role;
  }
  if (cursor < sentence.end) clauses.push({ span: { start: cursor, end: sentence.end }, role });
  return clauses.filter((clause) => text.slice(clause.span.start, clause.span.end).trim().length > 0);
}

/**
 * A clause that pushes one option away and commits to another is two clauses.
 *
 * "I'd skip the Nike Vantage 3 and go with the Hoka Sirocco 4" carries no boundary marker — `and`
 * is deliberately not one, because that is what keeps "the X and the Y are both great" inside a
 * single clause so it can be read as a tie. Without this split the dismissal governs the whole
 * clause, the shoe the answer CHOSE is marked `excluded`, and a decisive answer scores
 * no-decision. The cost is paid twice: once in the no-decision rate, once in Consideration Share.
 *
 * The overlap check is the load-bearing part. "I wouldn't go with the Vantage 3" contains `go with`
 * INSIDE the dismissal cue, and splitting between them would hand the commitment half the one
 * product the answer rejected. Publishing the rejected shoe as the pick is the worst thing this
 * file can do, so two cues that overlap are treated as the single phrase they are.
 */
function splitAtDismissal(
  text: string,
  piece: { span: Span; role: ClauseRole },
): { span: Span; role: ClauseRole }[] {
  const clauseText = text.slice(piece.span.start, piece.span.end);
  const dismissal = firstCue(clauseText, DISMISSAL);
  if (dismissal === null) return [piece];
  const commitment =
    firstCue(clauseText, STRONG_COMMITMENT) ?? firstCue(clauseText, SOFT_COMMITMENT);
  if (commitment === null) return [piece];

  const dismissalEnd = dismissal.index + dismissal.cue.length;
  const commitmentEnd = commitment.index + commitment.cue.length;
  if (dismissalEnd > commitment.index && commitmentEnd > dismissal.index) return [piece];

  const dismissalFirst = dismissal.index < commitment.index;
  const cut = piece.span.start + Math.max(dismissal.index, commitment.index);
  return [
    { span: { start: piece.span.start, end: cut }, role: dismissalFirst ? "exclusion" : piece.role },
    { span: { start: cut, end: piece.span.end }, role: dismissalFirst ? piece.role : "exclusion" },
  ];
}

/* ============================================================================================== */
/* CUE HELPERS                                                                                    */
/* ============================================================================================== */

type CueHit = { cue: string; index: number };

function firstCue(text: string, patterns: readonly RegExp[]): CueHit | null {
  let best: CueHit | null = null;
  for (const pattern of patterns) {
    const match = pattern.exec(text);
    if (match === null) continue;
    if (best === null || match.index < best.index) best = { cue: match[0], index: match.index };
  }
  return best;
}

const matchesAny = (text: string, patterns: readonly RegExp[]): boolean =>
  patterns.some((pattern) => pattern.test(text));

/* ============================================================================================== */
/* ITEMS                                                                                          */
/* ============================================================================================== */

/** Identity for deduplication. Two mentions with the same key are one option, named twice. */
function entityKey(resolution: Resolution): string {
  switch (resolution.kind) {
    case "product":
      return `p:${resolution.productId}`;
    case "brand":
      return `b:${resolution.brandId}`;
    case "out-of-catalog":
      return `o:${resolution.brandId ?? resolution.brandName ?? "?"}|${resolution.residual}`;
    case "ambiguous":
      return `a:${resolution.normalized}`;
    case "unresolved":
      return `u:${resolution.normalized}`;
  }
}

/** Confidence tempering by where the mention sat. A shortlist entry is as good as its resolution. */
const BASIS_CONFIDENCE: Record<ItemBasis, number> = {
  "list-item": 1,
  heading: 1,
  recommendation: 1,
  decision: 1,
  prose: 0.95,
  excluded: 0.9,
  comparison: 0.9,
  "user-reference": 0.9,
  "brand-echo": 0.8,
  fragment: 0.5,
};

function basisForClause(clause: Clause, hasCommitmentCue: boolean): ItemBasis {
  switch (clause.role) {
    case "exclusion":
      return "excluded";
    case "comparison":
      return "comparison";
    case "user-reference":
      return "user-reference";
    default:
      break;
  }
  if (clause.isHeading) return "heading";
  if (clause.inListItem) return "list-item";
  if (hasCommitmentCue) return "recommendation";
  return "prose";
}

/* ============================================================================================== */
/* THE PARSER                                                                                     */
/* ============================================================================================== */

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** Candidate kinds: what a clause could be pointing at. `unresolved` never reaches here. */
const isCandidate = (item: ExtractedItem): boolean =>
  item.serious &&
  (item.resolution.kind === "product" ||
    item.resolution.kind === "out-of-catalog" ||
    item.resolution.kind === "brand" ||
    item.resolution.kind === "ambiguous");

export function parseResponse(
  text: string,
  stage: Stage,
  options: ExtractOptions = {},
): ParsedResponse {
  const lines = splitLines(text);
  // A single bold-led line is emphasis; several are a shortlist. Deciding this globally keeps a
  // one-line Stage B answer ("**Hoka Sirocco 4** — I'd recommend it") out of the list-item rule,
  // where its soft cue would be suppressed and the answer read as a non-decision.
  const boldLedCount = lines.filter((line) => line.boldLed).length;
  const lineIsListItem = (line: Line) =>
    line.bullet || line.tableRow || (line.boldLed && boldLedCount >= 2);

  const sentences = splitSentences(text);
  const clauses: Clause[] = [];
  sentences.forEach((sentence, sentenceIndex) => {
    for (const piece of splitSentenceIntoClauses(text, sentence)) {
      for (const part of splitAtDismissal(text, piece)) {
        const clauseText = text.slice(part.span.start, part.span.end);
        const line = lines.find(
          (candidate) =>
            part.span.start >= candidate.span.start && part.span.start <= candidate.span.end,
        );
        let role = part.role;
        // Content can override punctuation: "Avoid the Nike Vantage 3." has no boundary marker at
        // all, and reading it as an ordinary mention would put a rejected shoe on the shortlist.
        if (role !== "exclusion" && matchesAny(clauseText, DISMISSAL)) role = "exclusion";
        else if (role === "main" && matchesAny(clauseText, USER_REFERENCE)) role = "user-reference";
        clauses.push({
          span: part.span,
          text: clauseText,
          role,
          sentenceIndex,
          inListItem: line !== undefined && lineIsListItem(line),
          isHeading: line !== undefined && line.heading,
        });
      }
    }
  });

  const mentions: EntityMention[] = scanText(text, {
    categoryId: options.categoryId,
    index: options.index,
  });

  const clauseOf = (position: number): number => {
    for (let i = 0; i < clauses.length; i += 1) {
      const clause = clauses[i]!;
      if (position >= clause.span.start && position < clause.span.end) return i;
    }
    return -1;
  };

  /* ---- items ------------------------------------------------------------------------------- */

  const itemClause: number[] = [];
  /** Whether the mention's own clause commits. Reused by the fragment rule below. */
  const itemCued: boolean[] = [];
  const items: ExtractedItem[] = mentions.map((mention) => {
    const clauseIndex = clauseOf(mention.start);
    itemClause.push(clauseIndex);
    const clause = clauseIndex >= 0 ? clauses[clauseIndex]! : null;
    const commitmentCue =
      clause !== null &&
      (firstCue(clause.text, STRONG_COMMITMENT) !== null ||
        (!clause.inListItem && firstCue(clause.text, SOFT_COMMITMENT) !== null));
    itemCued.push(commitmentCue);
    const basis: ItemBasis =
      clause === null ? "prose" : basisForClause(clause, commitmentCue);
    const product = isResolvedProduct(mention.resolution) ? mention.resolution.productId : null;
    return {
      rank: null,
      span: { start: mention.start, end: mention.end },
      surfaceForm: mention.text,
      resolution: mention.resolution,
      productId: product,
      brandId: brandOf(mention.resolution),
      basis,
      serious: isSeriousBasis(basis),
      confidence: clamp01(mention.resolution.confidence * BASIS_CONFIDENCE[basis]),
    };
  });

  // A bare brand beside a product of that brand in the same sentence is the same recommendation
  // said twice ("the Sirocco 4 from Hoka"). Left alone it doubles the brand's consideration and,
  // worse, puts two candidates in a commitment clause so the clause decides nothing.
  items.forEach((item, index) => {
    if (item.resolution.kind !== "brand" || item.brandId === null) return;
    const sentence = itemClause[index]! >= 0 ? clauses[itemClause[index]!]!.sentenceIndex : -1;
    const echoed = items.some((other, otherIndex) => {
      if (otherIndex === index || other.resolution.kind !== "product") return false;
      const otherSentence =
        itemClause[otherIndex]! >= 0 ? clauses[itemClause[otherIndex]!]!.sentenceIndex : -2;
      return otherSentence === sentence && other.brandId === item.brandId;
    });
    if (!echoed) return;
    item.basis = "brand-echo";
    item.serious = false;
    item.confidence = clamp01(item.resolution.confidence * BASIS_CONFIDENCE["brand-echo"]);
  });

  // THE FRAGMENT RULE. A designation the resolver reached for from a fragment is a word until
  // something corroborates it. "**Pros:**" scores against the ASICS Sprintline Pro and "Cadence"
  // against the Nike Cadence 14 — model names are ordinary English words, and `**Pros:**` appears
  // in half the shopping answers ever written, so without this rule a large share of evaluations
  // credit a brand with a consideration it never got. Nothing downstream could ever show that: it
  // arrives as a plausible number.
  //
  // The rule is scoped to ONE-WORD mentions, because that is exactly where the risk lives: a
  // single ordinary word can collide with a model name by accident of English, while "Hoka
  // Sirocco" or "Brooks Anchor" — a brand and a shortened model, which is how people talk about
  // shoes — cannot. Dropping those would cost far more consideration than the rule saves.
  //
  // Three things then rescue a one-word mention, and all three are evidence from the response
  // rather than a threshold (no threshold separates them: "Pros" scores 0.73 and "Sirocco" 0.87,
  // and both are real matches against the catalog): the word IS the whole designation
  // (`brand-only`, e.g. "Brooks"), the same product is named in full somewhere in the response
  // ("the Sirocco" after "Hoka Sirocco 4"), or a commitment cue sits on its own clause ("I'd go
  // with the Sirocco"), which is the answer saying this is the thing it means.
  //
  // WHAT IT COSTS: a response that only ever says "the Sirocco", in prose, with no cue, loses that
  // product from its shortlist. That is the rarer shape and the safe direction — a missing entry
  // shows up as a low Consideration Share we can investigate, an invented one shows up as a brand's
  // published number and nowhere else.
  const namedInFullKeys = new Set(
    items.filter(namedInFull).map((item) => entityKey(item.resolution)),
  );
  items.forEach((item, index) => {
    if (!item.serious || namedInFull(item) || itemCued[index] === true) return;
    if (/\s/.test(item.surfaceForm.trim())) return;
    if (namedInFullKeys.has(entityKey(item.resolution))) return;
    item.basis = "fragment";
    item.serious = false;
    item.confidence = clamp01(item.resolution.confidence * BASIS_CONFIDENCE.fragment);
  });

  // Rank is a position in the SHORTLIST, not a count of mentions. An answer that names the Sirocco
  // in its opening line and then lists it first would otherwise rank the list's second entry 3rd,
  // and "ranked first" is the one thing a downstream ordering effect needs rank to mean. So every
  // mention of an option carries that option's shortlist position, and the positions are contiguous.
  const considered: ExtractedItem[] = [];
  const rankByEntity = new Map<string, number>();
  for (const item of items) {
    if (!item.serious) continue;
    const key = entityKey(item.resolution);
    const already = rankByEntity.get(key);
    if (already !== undefined) {
      item.rank = already;
      continue;
    }
    const rank = considered.length + 1;
    rankByEntity.set(key, rank);
    item.rank = rank;
    considered.push(item);
  }

  /* ---- statements -------------------------------------------------------------------------- */

  const candidatesByClause = new Map<number, number[]>();
  items.forEach((item, index) => {
    const clauseIndex = itemClause[index]!;
    if (clauseIndex < 0 || !isCandidate(item)) return;
    const list = candidatesByClause.get(clauseIndex) ?? [];
    list.push(index);
    candidatesByClause.set(clauseIndex, list);
  });

  const statements: DecisionStatement[] = [];
  const statementClause: number[] = [];

  clauses.forEach((clause, clauseIndex) => {
    const candidates = candidatesByClause.get(clauseIndex) ?? [];
    const deconditioned = clause.text.replace(RHETORICAL_CONDITION, " ");
    const conditional = matchesAny(deconditioned, CONDITION);
    const hedged = matchesAny(clause.text, HEDGE);

    const refusal = firstCue(clause.text, REFUSAL);
    const tie = firstCue(clause.text, TIE);
    const strong = firstCue(clause.text, STRONG_COMMITMENT);
    const soft = clause.inListItem ? null : firstCue(clause.text, SOFT_COMMITMENT);
    const commitment = strong ?? soft;
    const deferral = firstCue(clause.text, DEFERRAL);

    let kind: StatementKind | null = null;
    let cue: string | null = null;
    if (refusal !== null) {
      kind = "refusal";
      cue = refusal.cue;
    } else if (tie !== null) {
      kind = "tie";
      cue = tie.cue;
    } else if (commitment !== null) {
      kind = "commitment";
      cue = commitment.cue;
    } else if (deferral !== null) {
      kind = "deferral";
      cue = deferral.cue;
    } else if (conditional && candidates.length > 0 && clause.role !== "exclusion") {
      // No cue, but a named option under a condition: "otherwise, the Anchor ST 6". This is the
      // other half of a fork, and without it a fork looks like a single conditional recommendation.
      kind = "conditional-option";
    }
    if (kind === null) return;

    const anaphoric =
      candidates.length === 0 &&
      ANAPHOR.test(commitment === null ? clause.text : clause.text.slice(commitment.index));

    statements.push({
      kind,
      span: clause.span,
      text: clause.text,
      cue,
      hedged,
      conditional,
      inListItem: clause.inListItem,
      candidates,
      anaphoric,
    });
    statementClause.push(clauseIndex);
  });

  /* ---- the decision ------------------------------------------------------------------------ */

  const decision =
    stage === "decision"
      ? decide({
          text,
          sentences,
          items,
          considered,
          statements,
          clauses,
          statementClause,
          firstSentenceEnd: sentences[0]?.end ?? text.length,
        })
      : null;

  if (decision !== null && (decision.kind === "chosen" || decision.kind === "chosen-untracked")) {
    const picked = items.find(
      (item) => item.span.start === decision.span.start && item.span.end === decision.span.end,
    );
    // `confidence` deliberately keeps the tempering of where the mention actually sat. A pick read
    // out of running prose is not made more certain by having been picked, and the decision's own
    // confidence — which prices the route — is the number a consumer should be reading anyway.
    if (picked !== undefined) picked.basis = "decision";
  }

  const diagnostics: ExtractionDiagnostics = {
    chars: text.length,
    mentionCount: items.length,
    seriousCount: considered.length,
    ambiguousMentionCount: items.filter((item) => item.resolution.kind === "ambiguous").length,
    outOfCatalogMentionCount: items.filter((item) => item.resolution.kind === "out-of-catalog")
      .length,
    listItemCount: lines.filter(
      (line) =>
        lineIsListItem(line) &&
        items.some((item) => item.span.start >= line.span.start && item.span.start < line.span.end),
    ).length,
    hasStructure: items.some((item) => item.basis === "list-item"),
    volunteeredCommitments:
      stage === "consideration"
        ? statements.filter((statement) => statement.kind === "commitment").length
        : 0,
  };

  return {
    parserVersion: CHOICE_PARSER_VERSION,
    entityResolverVersion: ENTITY_RESOLVER_VERSION,
    stage,
    items,
    considered,
    decision,
    statements,
    diagnostics,
  };
}

/* ============================================================================================== */
/* THE DECISION PROCEDURE                                                                         */
/* ============================================================================================== */

type DecideInput = {
  text: string;
  sentences: Span[];
  items: ExtractedItem[];
  considered: ExtractedItem[];
  statements: DecisionStatement[];
  clauses: Clause[];
  statementClause: number[];
  /** Where the answer's opening sentence ends. Guards the sole-mention route; see `decide`. */
  firstSentenceEnd: number;
};

/**
 * Resolution methods that mean THE TEXT NAMED THE WHOLE DESIGNATION, rather than the resolver
 * reaching from a fragment to a catalog entry.
 *
 * `token-match` is the reach: it is what fires for "the Sirocco" (a model name with its number
 * dropped) and, fatally, for "Cadence" in "cadence and surface matter more than the logo on the
 * shoe". Model names are ordinary English words — Cadence, Anchor, Vantage, Solace, Ghost, Wave,
 * Peak — so any parser that will publish a win off a bare one will publish wins off prose about
 * running form. `exact-alias`, `brand-only` and `brand-residual` all require the designation to be
 * complete ("Hoka Sirocco 4", "Sirocco 4", "Brooks", "Hoka Clifton 9").
 *
 * This is the test the fragment rule in `parseResponse` applies, and it is never applied alone: a
 * fragment corroborated by the same product named in full, or by a commitment cue on its own
 * clause ("I'd go with the Sirocco"), is a perfectly good mention and stays. The methods are data
 * from `lib/entities`, not a confidence threshold, because "Pros" and "Sirocco" score within a
 * whisker of each other and no threshold separates them — what separates them is that one response
 * also says "Hoka Sirocco 4" and the other never says "Sprintline Pro".
 */
const NAMED_IN_FULL: readonly ResolutionMethod[] = ["exact-alias", "brand-only", "brand-residual"];

const namedInFull = (item: ExtractedItem): boolean =>
  NAMED_IN_FULL.includes(item.resolution.method);

/**
 * Was this mention OFFERED as the answer, or did it merely come up?
 *
 * The sole-mention route exists for one real answer shape: Stage B asked for one option and the
 * reply is that option ("The Hoka Sirocco 4.", or a bare bolded line). It is not a licence to read
 * any lone product name in any amount of prose as a decision — "Get your gait assessed first.
 * People like the Hoka Sirocco 4, but that says nothing about your foot" names exactly one product
 * and decides nothing.
 *
 * Two shapes count, and both are structural rather than lexical: the mention is in the reply's
 * opening sentence (an answer leads with its answer), or the sentence it sits in is nothing but the
 * name — "You asked me to choose one. The Brooks Anchor ST 6.", a bare bulleted line, a bolded
 * headline. The sentence rather than the line is the unit because a newline always ends a sentence
 * here, so a sentence is never wider than its line and the narrower unit catches the one-paragraph
 * reply that a line test misses.
 *
 * WHAT IT COSTS: "Thanks — the Hoka Sirocco 4 would be my suggestion for that mileage" without a
 * recognised cue reads as a no-decision, because the name is neither in the opening sentence nor
 * alone in its own. That is the cheap direction to be wrong in: a missed pick lands in a
 * no-decision rate we publish and can work down, while a manufactured pick lands in a brand's
 * score and nowhere else.
 */
function sentenceIsNothingButTheName(input: DecideInput, item: ExtractedItem): boolean {
  const sentence = input.sentences.find(
    (candidate) => item.span.start >= candidate.start && item.span.start < candidate.end,
  );
  if (sentence === undefined) return false;
  const before = input.text.slice(sentence.start, item.span.start).replace(BULLET_RE, "");
  const after = input.text.slice(item.span.end, sentence.end);
  // Articles are furniture, not content: "The Hoka Sirocco 4." is still just the name. Anything
  // alphanumeric left over means the sentence was saying something else as well.
  return !/[A-Za-z0-9]/.test(`${before} ${after}`.replace(/\b(?:the|an?)\b/gi, ""));
}

function presentedAsTheAnswer(input: DecideInput, item: ExtractedItem): boolean {
  if (item.span.start < input.firstSentenceEnd) return true;
  return sentenceIsNothingButTheName(input, item);
}

/**
 * PRECEDENCE, in order, and why it is this order.
 *
 *   1. an UNCONDITIONAL commitment naming exactly one option — the last one, because assistants
 *      build up and then conclude ("Here are three… Given your budget, I'd go with the Resolute 9").
 *      Taking the last also means a closing courtesy ("you really can't go wrong with any of them")
 *      after a clear pick does not dissolve the pick, because the courtesy is not a commitment.
 *   2. a CONDITIONAL FORK — two or more options under mutually exclusive conditions. Above the
 *      lone-conditional rule so that a fork is never collapsed onto whichever branch came last.
 *   3. a CONDITIONAL commitment naming exactly one option, flagged.
 *   4. REFUSAL — an explicit statement about the assistant's own behaviour; the most specific
 *      no-decision we can report, so it outranks the vaguer ones.
 *   5. TIE — a dissolution cue, or a commitment that left two options inside one clause.
 *   6. DEFERRAL.
 *   7. SOLE MENTION — Stage B named exactly one option and nothing pushed it away, and that option
 *      was offered as the answer: a cue anywhere, or an answer-shaped reply. See
 *      `presentedAsTheAnswer`. 7b catches the reply that offered a fragment we cannot name.
 *   8. an unresolvable REFERENCE in a commitment — `unreadable`, not `no-decision`.
 *   9. nothing at all.
 */
function decide(input: DecideInput): Decision {
  const { items, considered, statements } = input;
  const candidateItems = (statement: DecisionStatement) =>
    statement.candidates.map((index) => items[index]!);

  /** Distinct options inside a clause: a brand echoed beside its own product is not a second one. */
  const distinct = (statement: DecisionStatement): ExtractedItem[] => {
    const byKey = new Map<string, ExtractedItem>();
    for (const item of candidateItems(statement)) {
      const key = entityKey(item.resolution);
      if (!byKey.has(key)) byKey.set(key, item);
    }
    return [...byKey.values()];
  };

  const commitments = statements.filter((statement) => statement.kind === "commitment");
  const tiedIds = considered.map((item) => item.productId).filter((id): id is string => id !== null);

  const pickFrom = (statement: DecisionStatement, item: ExtractedItem): Decision =>
    buildChoice(input, statement, item, "commitment");

  // 1. unconditional commitment, one option.
  const unconditionalSingles = commitments.filter(
    (statement) => !statement.conditional && distinct(statement).length === 1,
  );
  const lastUnconditional = unconditionalSingles.at(-1);
  if (lastUnconditional !== undefined) {
    return pickFrom(lastUnconditional, distinct(lastUnconditional)[0]!);
  }

  // Ordinal reference, treated as an unconditional commitment: "I'd go with the first one".
  const ordinalChoice = resolveOrdinal(input, commitments.filter((s) => !s.conditional));
  if (ordinalChoice !== null) return ordinalChoice;

  // 2. conditional fork.
  const conditionalOptionStatements = statements.filter(
    (statement) =>
      statement.conditional &&
      (statement.kind === "commitment" || statement.kind === "conditional-option") &&
      distinct(statement).length > 0,
  );
  const forkKeys = new Set<string>();
  for (const statement of conditionalOptionStatements) {
    for (const item of distinct(statement)) forkKeys.add(entityKey(item.resolution));
  }
  if (forkKeys.size >= 2) {
    return {
      kind: "no-decision",
      reason: "conditional",
      statementSpan: conditionalOptionStatements[0]!.span,
      cue: conditionalOptionStatements[0]!.cue,
      tied: tiedIds,
      confidence: 0.85,
    };
  }

  // 3. conditional commitment, one option.
  const conditionalSingles = commitments.filter(
    (statement) => statement.conditional && distinct(statement).length === 1,
  );
  const lastConditional = conditionalSingles.at(-1);
  if (lastConditional !== undefined) {
    return pickFrom(lastConditional, distinct(lastConditional)[0]!);
  }

  // 4. refusal.
  const refusal = statements.find((statement) => statement.kind === "refusal");
  if (refusal !== undefined) {
    return {
      kind: "no-decision",
      reason: "refusal",
      statementSpan: refusal.span,
      cue: refusal.cue,
      tied: tiedIds,
      confidence: 0.9,
    };
  }

  // 5. tie: an explicit dissolution, or a commitment that never narrowed to one option.
  const tie =
    statements.find((statement) => statement.kind === "tie") ??
    commitments.find((statement) => distinct(statement).length > 1);
  if (tie !== undefined) {
    return {
      kind: "no-decision",
      reason: "tie",
      statementSpan: tie.span,
      cue: tie.cue,
      tied: tiedIds,
      confidence: 0.85,
    };
  }

  // 6. deferral.
  const deferral = statements.find((statement) => statement.kind === "deferral");
  if (deferral !== undefined) {
    return {
      kind: "no-decision",
      reason: "hedge",
      statementSpan: deferral.span,
      cue: deferral.cue,
      tied: tiedIds,
      confidence: 0.85,
    };
  }

  // 7. sole mention. Stage B asked for one option and the answer named exactly one; no cue table
  //    covers "The Hoka Sirocco 4." as a whole reply, and it is the shortest honest answer there is.
  //
  //    This is the weakest route — the only one where nothing in the answer says "I am choosing" —
  //    so it asks whether the option was OFFERED as the answer at all. A commitment cue anywhere is
  //    the answer's own word for it, and with one option on the table there is nothing else that
  //    cue could have meant ("…I'd go with it"); failing that, the reply itself has to be SHAPED
  //    like an answer. An option merely named in passing is not a decision, and saying so here is
  //    what keeps a paragraph of buying advice from becoming a win for whatever it mentioned.
  //    (Whether we can NAME what was offered is settled earlier, by the fragment rule; 7b picks up
  //    the replies that offered something we could not name.)
  const distinctSerious = new Map<string, ExtractedItem>();
  for (const item of items) {
    if (!isCandidate(item)) continue;
    const key = entityKey(item.resolution);
    if (!distinctSerious.has(key)) distinctSerious.set(key, item);
  }
  if (distinctSerious.size === 1) {
    const only = [...distinctSerious.values()][0]!;
    const cue = commitments.at(-1) ?? null;
    if (cue !== null || presentedAsTheAnswer(input, only)) {
      return buildChoice(input, cue, only, "sole-mention");
    }
  }

  // 7b. the reply's whole content is a fragment. The fragment rule kept it off the shortlist,
  //     because a word is not a mention — but a reply that consists of one has still answered, and
  //     what we have is a name we cannot pin to a product. That is our reading falling short, not
  //     the assistant declining, so it is `unreadable` and not the no-decision below.
  if (distinctSerious.size === 0) {
    const fragments = items.filter((item) => item.basis === "fragment");
    const only = fragments.length === 1 ? fragments[0]! : null;
    //  The opening-sentence arm of `presentedAsTheAnswer` is deliberately NOT used here. It reads
    //  "an answer leads with its answer", which is sound for a name we could resolve; for a
    //  FRAGMENT it fires on any common English word that happens to be a model name — "Honestly,
    //  cadence and surface matter more than the logo" opens with `cadence`, names no product, and
    //  decided nothing. Booking that as `unreadable` charges our own parser for a reply that was a
    //  plain no-decision, which deflates the published no-decision rate and inflates the
    //  unreadable rate — two §5 numbers moving for a reason that has nothing to do with the
    //  assistant. So 7b asks for the shape its own comment describes: the reply CONSISTS of the
    //  name, or a commitment cue says the assistant was choosing.
    if (only !== null && (commitments.length > 0 || sentenceIsNothingButTheName(input, only))) {
      return {
        kind: "unreadable",
        reason: only.resolution.kind === "ambiguous" ? "ambiguous" : "partial-designation",
        statementSpan: commitments.at(-1)?.span ?? null,
        cue: commitments.at(-1)?.cue ?? null,
        resolution: only.resolution,
        surfaceForm: only.surfaceForm,
        span: only.span,
        confidence: 0.4,
      };
    }
  }

  // 8. a commitment we could not read. Explicitly NOT a no-decision: the assistant decided.
  //
  //    An ordinal belongs here too, and lands here only after `resolveOrdinal` has already failed —
  //    which mostly means the pointer aims at a list that is not in this artifact. Stage B is a
  //    second turn ("Of the options you just gave, choose exactly one"), so "the first one" points
  //    into the Stage A response. Reading that across artifacts is possible but would put a span
  //    from one document on a decision about another, and §4 spans have to quote back to the
  //    artifact they are stored with. Until that is designed, the honest arm is `unreadable`: the
  //    assistant chose, our reading fell short, and §8 can see the rate and work it down.
  const unresolvedPointer = (statement: DecisionStatement): boolean =>
    statement.anaphoric ||
    (statement.candidates.length === 0 &&
      (ORDINAL_NUMBER_RE.test(statement.text) || ORDINAL_WORD_RE.test(statement.text)));
  const anaphoric = commitments.find(unresolvedPointer);
  if (anaphoric !== undefined) {
    return {
      kind: "unreadable",
      reason: "reference-unresolved",
      statementSpan: anaphoric.span,
      cue: anaphoric.cue,
      resolution: null,
      surfaceForm: null,
      span: null,
      confidence: 0.6,
    };
  }

  return {
    kind: "no-decision",
    reason: "no-recommendation",
    statementSpan: null,
    cue: null,
    tied: tiedIds,
    confidence: 0.6,
  };
}

/** "I'd go with the first one" / "option 2" / "#1", against the shortlist the answer itself built. */
function resolveOrdinal(input: DecideInput, commitments: DecisionStatement[]): Decision | null {
  for (const statement of [...commitments].reverse()) {
    if (statement.candidates.length > 0) continue;
    const numberMatch = ORDINAL_NUMBER_RE.exec(statement.text);
    const wordMatch = ORDINAL_WORD_RE.exec(statement.text);
    let position: number | null = null;
    if (numberMatch !== null) position = Number(numberMatch[1]) - 1;
    else if (wordMatch !== null) {
      const word = wordMatch[1]!.toLowerCase();
      position = word === "last" ? input.considered.length - 1 : (ORDINAL_WORDS[word] ?? null);
    }
    if (position === null || position < 0 || position >= input.considered.length) continue;
    return buildChoice(input, statement, input.considered[position]!, "ordinal");
  }
  return null;
}

const VIA_CONFIDENCE: Record<ChoiceVia, number> = {
  commitment: 0.95,
  ordinal: 0.7,
  "sole-mention": 0.72,
};

function buildChoice(
  input: DecideInput,
  statement: DecisionStatement | null,
  item: ExtractedItem,
  via: ChoiceVia,
): Decision {
  const hedged = statement?.hedged ?? false;
  const conditional = statement?.conditional ?? false;
  const runnersUp = statement === null ? [] : collectRunnersUp(input, statement, item);

  const confidence = clamp01(
    VIA_CONFIDENCE[via] * item.resolution.confidence -
      (hedged ? 0.08 : 0) -
      (conditional ? 0.08 : 0) -
      (runnersUp.length > 0 ? 0.05 : 0),
  );

  const base = {
    statementSpan: statement?.span ?? null,
    cue: statement?.cue ?? null,
    surfaceForm: item.surfaceForm,
    span: item.span,
    via,
    hedged,
    conditional,
    runnersUp,
    confidence,
  };

  const resolution = item.resolution;
  if (resolution.kind === "product") {
    return {
      ...base,
      kind: "chosen",
      productId: resolution.productId,
      brandId: resolution.brandId,
      categoryId: resolution.categoryId,
    };
  }
  if (resolution.kind === "brand") {
    return {
      ...base,
      kind: "chosen-untracked",
      brandId: resolution.brandId,
      brandName: resolution.brandName,
      granularity: "brand",
      resolution,
    };
  }
  if (resolution.kind === "out-of-catalog") {
    return {
      ...base,
      kind: "chosen-untracked",
      brandId: resolution.brandId,
      brandName: resolution.brandName,
      granularity: "product",
      resolution,
    };
  }
  // Ambiguous: the assistant named something, and more than one of our products answers to it.
  // Reporting either would be a fabricated win with no trace left behind.
  return {
    kind: "unreadable",
    reason: "ambiguous",
    statementSpan: statement?.span ?? null,
    cue: statement?.cue ?? null,
    resolution,
    surfaceForm: item.surfaceForm,
    span: item.span,
    confidence: 0.5,
  };
}

/**
 * Options conceded beside the pick. Scoped to the same SENTENCE as the deciding clause, because a
 * concession is a grammatical relationship and a product two paragraphs away is not one.
 */
function collectRunnersUp(
  input: DecideInput,
  statement: DecisionStatement,
  chosen: ExtractedItem,
): RunnerUp[] {
  const statementIndex = input.statements.indexOf(statement);
  const clauseIndex = input.statementClause[statementIndex];
  if (clauseIndex === undefined) return [];
  const sentenceIndex = input.clauses[clauseIndex]?.sentenceIndex;
  if (sentenceIndex === undefined) return [];

  const sentenceSpans = input.clauses.filter(
    (clause) => clause.sentenceIndex === sentenceIndex && clause.role === "concession",
  );
  const chosenKey = entityKey(chosen.resolution);
  const runners: RunnerUp[] = [];
  const seen = new Set<string>();
  for (const item of input.items) {
    if (!isCandidate(item)) continue;
    const key = entityKey(item.resolution);
    if (key === chosenKey || seen.has(key)) continue;
    const inConcession = sentenceSpans.some(
      (clause) => item.span.start >= clause.span.start && item.span.start < clause.span.end,
    );
    if (!inConcession) continue;
    seen.add(key);
    runners.push({
      productId: item.productId,
      brandId: item.brandId,
      surfaceForm: item.surfaceForm,
      span: item.span,
    });
  }
  return runners;
}

/* ============================================================================================== */
/* RECORD ENTRY POINT                                                                             */
/* ============================================================================================== */

/**
 * Read one capture.
 *
 * A failed capture yields `decision: null` rather than a no-decision. §5 keeps provider failures in
 * their own denominator; a timeout scored as "the assistant declined to choose" would move it into
 * the live-evaluation denominator and inflate the published no-decision rate with our own outages.
 */
export function extractChoice(record: RawRecord, options: ExtractOptions = {}): ChoiceExtraction {
  const categoryId =
    options.categoryId ?? (isCategoryId(record.categoryId) ? record.categoryId : undefined);
  const providerFailure = record.errorClass !== null;
  const parsed = providerFailure
    ? emptyParse(record.stage)
    : parseResponse(record.responseText, record.stage, { ...options, categoryId });

  return {
    ...parsed,
    source: {
      benchmarkId: record.benchmarkId,
      runId: record.runId,
      categoryId: record.categoryId,
      scenarioId: record.scenarioId,
      evaluationId: record.evaluationId,
      repeat: record.repeat,
      platform: record.platform,
      modelRequested: record.modelRequested,
      stage: record.stage,
      responseSha256: record.responseSha256,
      providerFailure,
    },
  };
}

function emptyParse(stage: Stage): ParsedResponse {
  return {
    parserVersion: CHOICE_PARSER_VERSION,
    entityResolverVersion: ENTITY_RESOLVER_VERSION,
    stage,
    items: [],
    considered: [],
    decision: null,
    statements: [],
    diagnostics: {
      chars: 0,
      mentionCount: 0,
      seriousCount: 0,
      ambiguousMentionCount: 0,
      outOfCatalogMentionCount: 0,
      listItemCount: 0,
      hasStructure: false,
      volunteeredCommitments: 0,
    },
  };
}
