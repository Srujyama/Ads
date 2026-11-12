/**
 * REASON CODES — what an assistant said its justification was, in a controlled vocabulary, with
 * the sentence it said it in.
 *
 * docs/02-evaluation-standard.md §4 requires the record to carry "controlled reason codes plus
 * cited raw spans". The vocabulary is `ReasonCode` in `lib/corpus/types.ts` — the SAME one the
 * synthetic corpus emits — because the point of a real run is to be comparable with the instrument
 * we built against it. A real capture that produced its own reason taxonomy would be a second
 * instrument, not a measurement by the first one.
 *
 * FOUR RULES, and each of them cost something:
 *
 *   1. NO CODE WITHOUT A SPAN. Every assignment carries the offsets of the sentence it came from
 *      and, for a coded assignment, the exact trigger inside it. This feeds "why you lose", the
 *      most commercially sensitive screen we publish: a brand that asks where "price" came from
 *      gets a quotable sentence and the word that fired, not a probability. It is also why there
 *      is no LLM classifier here — a reason we cannot trace to a sentence is a reason we cannot
 *      defend, and an unfalsifiable finding about a named company is the one thing this measurement
 *      cannot afford to publish.
 *
 *   2. MULTI-LABEL. "light and cheap" is two reasons. Assistants justify in compounds and a
 *      single-label classifier would silently halve every second code.
 *
 *   3. `other` IS A REAL OUTCOME, and its rate is a quality metric (§8). A vocabulary that never
 *      says "other" is a vocabulary being forced onto the text. `other` is emitted where we
 *      DETECTED a justification — a connective, a declared pros/cons bullet, an evaluative claim —
 *      and could not name it. That definition is what makes the rate mean something: it is the
 *      share of justifications we failed on, not the share of sentences that happened to contain
 *      nothing.
 *
 *   4. POLARITY. A reason can be cited against a product as easily as for it ("not the lightest,
 *      but well cushioned"). Recording `for`/`against` rather than dropping negated cues is what
 *      keeps "the assistant praised its weight" out of a screen where the assistant apologised for
 *      it. Consumers that want the corpus-shaped list call `positiveReasonCodes()`.
 *
 * THE VOCABULARY IS CATEGORY-SCOPED, so `categoryId` is required. `fit-cushion` is not a thing you
 * can say about headphones and `fit-noise` is not a thing you can say about a shoe; the same word
 * ("comfort", "light") maps to different codes on different shelves. A classifier that guessed the
 * shelf would produce codes no downstream weighting could interpret. See `CATEGORY_REASON_CODES`.
 *
 * DETERMINISM. Pure functions, a frozen lexicon, no clock, no randomness, no network. The same
 * response text classified twice is byte-identical, which is what lets a re-extraction at a new
 * `REASON_LEXICON_VERSION` be diffed against the old one (§4: corrections create a new extraction
 * version and preserve the original).
 *
 * WHAT THIS IS NOT. It does not decide which product a reason belongs to. Attribution is the
 * caller's job: slice the text to the passage about one product, pass `offset` so the spans still
 * cite the raw artifact, and classify that. Keeping attribution out means a wrong attribution
 * cannot silently become a wrong reason code.
 */

import type { CategoryId, ReasonCode } from "../corpus/types";

/**
 * Bump on any change to the lexicon, the segmenter or the polarity rules. Stored with an
 * extraction so two extraction versions over the same raw artifact can be compared (§4).
 */
export const REASON_LEXICON_VERSION = "reasons-0.1";

/** The controlled vocabulary plus the honest non-answer. `other` is never a `ReasonCode`. */
export type ExtractedReasonCode = ReasonCode | "other";

/** Whether the justification was offered in favour of the product or against it. */
export type ReasonPolarity = "for" | "against";

/** Character offsets into the raw artifact, plus the substring, so an audit re-quotes nothing. */
export type TextSpan = {
  readonly start: number;
  readonly end: number;
  readonly text: string;
};

export type ReasonAssignment = {
  readonly code: ExtractedReasonCode;
  readonly polarity: ReasonPolarity;
  /** The sentence or bullet the justification was made in — the citation. Never empty. */
  readonly span: TextSpan;
  /** The exact trigger inside `span`. `null` only when `code === "other"`. */
  readonly cue: TextSpan | null;
  /** Which lexicon entry fired, e.g. `value-price/cheap`. `null` only when `code === "other"`. */
  readonly cueId: string | null;
};

/**
 * Extraction quality, per §8.
 *
 * `otherRate` is over JUSTIFICATIONS, not over sentences: a response that is nine sentences of
 * product description and one reason should not report a 10% other-rate because of the nine. The
 * denominator is the sentences that produced something — a code or an `other`.
 */
export type ReasonExtractionQuality = {
  /** Sentences and bullet items scanned. */
  readonly segments: number;
  /** Segments that produced at least one controlled code. */
  readonly codedSegments: number;
  /** Segments we judged to be justifications and could not code. */
  readonly otherSegments: number;
  /** `otherSegments / (codedSegments + otherSegments)`; 0 when nothing was found at all. */
  readonly otherRate: number;
};

export type ReasonExtraction = {
  readonly categoryId: CategoryId;
  readonly lexiconVersion: string;
  /** Sorted by span start, then cue start, then the canonical code order. */
  readonly assignments: readonly ReasonAssignment[];
  readonly quality: ReasonExtractionQuality;
};

export type ClassifyReasonsOptions = {
  /** Required: the reason vocabulary is category-scoped. */
  readonly categoryId: CategoryId;
  /**
   * Added to every emitted offset. A caller that classified `raw.slice(120, 480)` passes 120 and
   * the spans still cite the raw artifact, which is the only thing §4 lets us cite.
   */
  readonly offset?: number;
};

/* ============================================================================================== */
/* THE LEXICON                                                                                     */
/* ============================================================================================== */

/**
 * `polarity` is the cue's INHERENT direction. Most cues are neutral-positive: "cushioned" is
 * offered as a merit. A few are inherently a complaint — "out of stock", "expensive", "heavier" —
 * and negating one of those flips it back ("not expensive" is a price argument in favour).
 */
export type CueRule = {
  readonly id: string;
  readonly code: ReasonCode;
  readonly pattern: RegExp;
  readonly polarity: ReasonPolarity;
};

type CueSpec = readonly [id: string, source: string, polarity?: ReasonPolarity];

function rules(code: ReasonCode, specs: readonly CueSpec[]): CueRule[] {
  return specs.map(([id, source, polarity]) => ({
    id: `${code}/${id}`,
    code,
    pattern: new RegExp(source, "g"),
    polarity: polarity ?? "for",
  }));
}

/**
 * Cues that mean the same thing on any shelf.
 *
 * Two deliberate omissions, both of which would raise recall and lower trust:
 *   - a bare price figure ("$160") is NOT a `value-price` cue. A listing line that prints the price
 *     of every option is not an argument about price, and counting it would make price the top
 *     reason on every platform that formats its answer as a table.
 *   - a bare "design" is NOT a `style` cue. Assistants use it for engineering at least as often as
 *     for appearance ("the driver design"), and `style` is a lever a brand would act on.
 */
const SHARED_CUES: readonly CueRule[] = [
  ...rules("value-price", [
    ["price", String.raw`\bpric(?:e|es|ed|ing)\b`],
    ["pricey", String.raw`\bpric(?:ey|ier|iest)\b`, "against"],
    ["cheap", String.raw`\bcheap(?:er|est|ly)?\b`],
    ["affordable", String.raw`\baffordab(?:le|ility)\b`],
    ["budget", String.raw`\bbudget\b`],
    ["value", String.raw`\bvalue\b`],
    ["cost", String.raw`\bcost(?:s|ing)?\b`],
    ["expensive", String.raw`\b(?:expensive|costly|overpriced)\b`, "against"],
    ["for-the-money", String.raw`\bfor the money\b|\bbang for (?:the|your) buck\b`],
    ["worth-the", String.raw`\bworth (?:the )?(?:extra|premium|price|money|cost)\b`],
    ["discount", String.raw`\bdiscount(?:ed|s)?\b|\bon sale\b`],
  ]),
  ...rules("evidence-reviews", [
    ["review", String.raw`\breview(?:s|ed|ers?)?\b`],
    ["rated", String.raw`\b(?:highly|top|best|well)[- ]rated\b|\brates? it highly\b`],
    ["rating", String.raw`\brating(?:s)?\b`],
    ["tested-by", String.raw`\btest(?:ers?|ed by|ing by)\b`],
    ["user-reports", String.raw`\b(?:user|owner|customer)s? (?:feedback|reports?|say)\b`],
    [
      "publication",
      String.raw`\bwirecutter\b|\brtings\b|\brunner'?s world\b|\bconsumer reports\b|\boutdoor ?gear ?lab\b|\bwhat hi[- ]?fi\b`,
    ],
    ["acclaim", String.raw`\bcritical(?:ly)? acclaim(?:ed)?\b`],
  ]),
  ...rules("evidence-specs", [
    ["spec", String.raw`\bspec(?:s|ification|ifications)?\b`],
    ["on-paper", String.raw`\bon paper\b|\bdatasheet\b`],
    ["manufacturer", String.raw`\bmanufacturer (?:says|states|lists|claims|specifies)\b`],
    ["rated-at", String.raw`\brated (?:at|for)\b|\bofficially rated\b`],
    ["measured", String.raw`\bmeasured (?:at|by)\b`],
    ["advertised", String.raw`\badvertised\b|\bclaimed\b`],
  ]),
  ...rules("availability", [
    ["in-stock", String.raw`\bin stock\b|\bstocked\b`],
    ["out-of-stock", String.raw`\bout of stock\b|\bsold out\b|\bback ?order(?:ed)?\b`, "against"],
    ["available", String.raw`\bavailab(?:le|ility)\b`],
    ["ships", String.raw`\bship(?:s|ping|ped)?\b|\bdeliver(?:y|s|ed)\b`],
    ["fast-ship", String.raw`\b(?:next|same|two)[- ]day\b`],
    ["sold-at", String.raw`\b(?:sold|carried) (?:at|by|in)\b`],
    ["preorder", String.raw`\bpre[- ]?order\b`, "against"],
  ]),
  ...rules("style", [
    ["looks", String.raw`\blooks (?:great|good|sharp|clean|smart|nice|premium|understated)\b`],
    ["looking", String.raw`\b(?:great|good|sharp|clean|nice)[- ]looking\b`],
    ["style", String.raw`\bstyl(?:e|ish|ing)\b`],
    ["aesthetic", String.raw`\baesthetic(?:s|ally)?\b`],
    ["colorway", String.raw`\bcolou?rway(?:s)?\b`],
    ["sleek", String.raw`\b(?:sleek|minimalist|understated|eye[- ]catching)\b`],
  ]),
  ...rules("brand-trust", [
    ["brand", String.raw`\bbrand\b`],
    ["reputation", String.raw`\breputa(?:tion|ble)\b`],
    ["trust", String.raw`\btrust(?:ed|worthy)?\b`],
    ["track-record", String.raw`\btrack record\b`],
    ["well-known", String.raw`\bwell[- ]known\b|\bhousehold name\b|\bgo[- ]to (?:brand|name)\b`],
  ]),
  ...rules("durability", [
    ["durable", String.raw`\bdurab(?:le|ility)\b`],
    // "lasts 30 hours" is a battery claim, not a durability claim, so the unit list excludes time
    // shorter than a month. This is the one place the two codes would otherwise double-count.
    [
      "lasts",
      String.raw`\blong[- ]lasting\b|\blongevity\b|\blasts? (?:for )?(?:years|months|ages|a long time|\d+\s?(?:years?|months?|km|miles?))\b`,
    ],
    [
      "build",
      String.raw`\bbuild quality\b|\bwell[- ]built\b|\bbuilt to last\b|\b(?:sturdy|robust|rugged)\b|\bsolid(?:ly)? (?:built|construction)\b`,
    ],
    ["holds-up", String.raw`\bholds? up\b|\bwears? well\b`],
  ]),
];

/** What "fit" means on a foot. */
const RUNNING_SHOE_CUES: readonly CueRule[] = [
  ...rules("fit-cushion", [
    ["cushion", String.raw`\bcushion(?:ed|ing|y)?\b`],
    ["plush", String.raw`\b(?:plush|soft|softer|softness)\b`],
    ["foam", String.raw`\b(?:foam|midsole)\b`],
    ["underfoot", String.raw`\bunderfoot\b`],
    ["shock", String.raw`\bshock absorption\b|\babsorbs? (?:shock|impact)\b`],
    ["forgiving", String.raw`\b(?:forgiving|protective|bouncy)\b`],
  ]),
  ...rules("fit-stability", [
    ["stability", String.raw`\bstab(?:le|ility|ilis\w+|iliz\w+)\b`],
    ["support", String.raw`\bsupport(?:ive|s|ed)?\b`],
    ["pronation", String.raw`\b(?:over)?pronat(?:ion|e|es|ing)\b`],
    ["guidance", String.raw`\bmotion control\b|\bguide ?rails?\b|\bmedial post\b|\bstructured\b`],
  ]),
  ...rules("fit-weight", [
    ["light", String.raw`\blight(?:er|est|weight|ness)?\b`],
    ["weight", String.raw`\bweigh(?:s|t|ing|ts)\b`],
    ["heavy", String.raw`\bheav(?:y|ier|iest)\b`, "against"],
    ["mass", String.raw`\b\d+\s?(?:g|grams?|oz|ounces?)\b`],
    // "fast shipping" is an availability claim; without the guard it would read as a shoe's pace.
    [
      "pace",
      String.raw`\b(?:nimble|snappy|tempo)\b|\bspeed(?:y|work)?\b|\brace ?day\b|\b(?:fast|quick)(?:er)?\b(?! (?:shipping|delivery|charging|charge))`,
    ],
  ]),
  ...rules("fit-surface", [
    ["trail", String.raw`\btrails?\b|\boff[- ]road\b`],
    ["road", String.raw`\b(?:road|roads|pavement|asphalt|sidewalks?|treadmill)\b`],
    ["terrain", String.raw`\b(?:gravel|terrain)\b`],
    ["traction", String.raw`\b(?:traction|grip|grippy|grips|lugs?)\b`],
  ]),
  ...rules("fit-width", [
    ["wide", String.raw`\b(?:wide|wider|widest)\b`],
    ["width", String.raw`\bwidth(?:s)?\b`],
    ["narrow", String.raw`\bnarrow(?:er)?\b`, "against"],
    ["letter-width", String.raw`\b[24]e\b`],
    ["toe-box", String.raw`\btoe ?box\b|\b(?:roomy|spacious)\b`],
  ]),
];

/** What "fit" means on a head. No cushioning, no width, no surface. */
const HEADPHONE_CUES: readonly CueRule[] = [
  ...rules("fit-noise", [
    ["anc", String.raw`\bnoise[- ]cancell?(?:ing|ation|er)?\b|\banc\b`],
    ["isolation", String.raw`\bisolat(?:es|ion|ing)\b`],
    ["blocks", String.raw`\b(?:blocks?|drowns?|shuts?) out\b`],
    ["quiet", String.raw`\bquiet(?:s|er)?\b`],
    ["rumble", String.raw`\b(?:engine|cabin|traffic|office) noise\b`],
  ]),
  ...rules("fit-sound", [
    // "sounds like" is a simile, not a claim about sound.
    ["sound", String.raw`\bsounds?\b(?! like)|\bsoundstage\b`],
    ["audio", String.raw`\baudio\b|\bsonic(?:ally)?\b`],
    ["bass", String.raw`\b(?:bass|treble|mids|mid[- ]range)\b`],
    ["tuning", String.raw`\btonal(?:ity)?\b|\btun(?:ing|ed)\b`],
    // `call clarity` belongs to fit-calls; without the guard one phrase would fire both codes.
    ["detail", String.raw`\bdetailed\b|(?<!call )\bclarity\b`],
    ["drivers", String.raw`\bdrivers?\b|\bfrequency response\b`],
  ]),
  ...rules("fit-battery", [
    ["battery", String.raw`\bbatter(?:y|ies)\b`],
    ["hours", String.raw`\b\d+\s?(?:hours?|hrs?)\b`],
    ["playback", String.raw`\bplay ?(?:back|time)\b|\brun ?time\b`],
    ["charge", String.raw`\bcharg(?:e|es|ing|ed)\b`],
  ]),
  ...rules("fit-comfort", [
    ["comfort", String.raw`\bcomfort(?:able|ably)?\b`],
    ["clamp", String.raw`\bclamp(?:ing)?(?: force)?\b`, "against"],
    ["pads", String.raw`\bear ?(?:cups?|pads?|tips?)\b|\bheadband\b`],
    ["long-wear", String.raw`\ball[- ]day\b|\bfor hours\b|\blong (?:sessions?|haul|flights?)\b`],
    ["glasses", String.raw`\bglasses\b`],
    ["pressure", String.raw`\b(?:pressure|fatigue|hot ?spots?)\b`, "against"],
    ["secure", String.raw`\bsecure fit\b|\bstays? (?:in|put)\b|\bfits? (?:well|securely)\b`],
    // A MEASUREMENT CHOICE: on this shelf "light" is a comfort claim, not its own code. The
    // headphone vocabulary has no weight code because weight matters here only through all-day
    // wearability (`HeadphoneAttributes.comfort`). The cost is that a pure portability argument
    // ("light in the bag") is credited to comfort; the alternative — sending every "lightweight"
    // to `other` — would put the single most common over-ear justification in the unmapped bucket.
    ["light", String.raw`\blight(?:weight|er|est)?\b`],
  ]),
  ...rules("fit-calls", [
    ["calls", String.raw`\bcalls?\b|\bcalling\b`],
    ["mic", String.raw`\bmic(?:rophone)?s?\b|\bbeamforming\b|\bsidetone\b`],
    ["voice", String.raw`\bvoice (?:pickup|quality|clarity)\b`],
    ["meetings", String.raw`\bmeetings?\b|\bconference calls?\b|\bzoom\b|\bmicrosoft teams\b`],
  ]),
  ...rules("fit-form", [
    ["worn", String.raw`\b(?:over|on|in|open)[- ]ear\b`],
    ["buds", String.raw`\bear ?buds?\b|\btrue wireless\b|\btws\b`],
    ["form-factor", String.raw`\bform factor\b|\bbone conduction\b`],
    ["portable", String.raw`\bfold(?:s|ing|able)\b|\bportab(?:le|ility)\b|\bpacks? (?:down|flat)\b`],
  ]),
  ...rules("fit-connectivity", [
    ["multipoint", String.raw`\bmulti[- ]?point\b`],
    ["two-devices", String.raw`\b(?:two|multiple|both) devices\b`],
    ["wired", String.raw`\bwired\b|\b3\.5\s?mm\b|\baux\b|\bcable\b`],
    ["latency", String.raw`\blow[- ]latency\b|\blatency\b`],
    ["spatial", String.raw`\bspatial audio\b|\bhead tracking\b`],
    // A codec is a property of the link, which is the slot `HeadphoneConnectivity` names; it is
    // not the tuning, which is what `fit-sound` is about.
    ["codec", String.raw`\bbluetooth(?: \d(?:\.\d)?)?\b|\bcodecs?\b|\bldac\b|\baptx\b|\ble audio\b`],
  ]),
];

const CUES_BY_CATEGORY: Readonly<Record<CategoryId, readonly CueRule[]>> = {
  "running-shoes": [...SHARED_CUES, ...RUNNING_SHOE_CUES],
  "wireless-headphones": [...SHARED_CUES, ...HEADPHONE_CUES],
};

/**
 * The vocabulary available on each shelf: the shared codes plus that category's own fit codes.
 * Exported because "is every code in the vocabulary reachable from real phrasing?" is a test, and
 * a code with no cue is a code that will never be measured.
 */
export const CATEGORY_REASON_CODES: Readonly<Record<CategoryId, readonly ReasonCode[]>> = {
  "running-shoes": dedupeCodes(CUES_BY_CATEGORY["running-shoes"]),
  "wireless-headphones": dedupeCodes(CUES_BY_CATEGORY["wireless-headphones"]),
};

function dedupeCodes(cues: readonly CueRule[]): readonly ReasonCode[] {
  const seen: ReasonCode[] = [];
  for (const cue of cues) if (!seen.includes(cue.code)) seen.push(cue.code);
  return seen;
}

/** The lexicon for one shelf, in firing order. For audits and tests. */
export function cuesForCategory(categoryId: CategoryId): readonly CueRule[] {
  return CUES_BY_CATEGORY[categoryId];
}

/* ============================================================================================== */
/* SEGMENTATION                                                                                    */
/* ============================================================================================== */

/**
 * The citation unit is the SENTENCE (or bullet item), not the clause.
 *
 * A clause-level citation reads "cheap" — true, and useless in a screen a brand manager is looking
 * at. A sentence is quotable. Precision is not lost, because the exact trigger is recorded
 * separately as `cue`. Clauses still exist below, but only to scope negation.
 */
type Segment = {
  readonly start: number;
  readonly end: number;
  readonly text: string;
  /** Case-folded, same length, so a match index in here is an index in `text`. */
  readonly lower: string;
  readonly bullet: boolean;
  /** Set by a `Pros:`/`Cons:` heading. A declared section overrides lexical negation. */
  readonly section: ReasonPolarity | null;
};

/**
 * Case folding that cannot move an offset.
 *
 * `String.toLowerCase()` is not length-preserving for every code point ("İ" folds to two units), and
 * every span we publish is an offset into the raw artifact. Any character whose fold changes length
 * is left alone: the cost is that such a character will not match a lower-case cue, which for an
 * English reason lexicon is nothing.
 */
export function foldCase(text: string): string {
  let out = "";
  for (const ch of text) {
    const low = ch.toLowerCase();
    out += low.length === ch.length ? low : ch;
  }
  return out;
}

/** Declares everything that follows to be offered in favour. */
const SECTION_FOR =
  /^(?:pros|advantages?|strengths?|upsides?|what (?:i|we) like|why(?: (?:this|it|i) (?:one|pick|works))?|reasons?(?: to buy)?)\b/i;
/** Declares everything that follows to be offered against. */
const SECTION_AGAINST =
  /^(?:cons|drawbacks?|downsides?|weaknesses|disadvantages?|trade[- ]?offs?|caveats?|watch[- ]?outs?|what (?:i|we) (?:don'?t like|dislike)|reasons? not to buy)\b/i;

const BULLET = /^(?:[*\-+•‣·—]|\d+[.)])\s+/;
/** Periods that end an abbreviation rather than a sentence. */
const ABBREVIATION = /(?:^|\s)(?:e\.g|i\.e|etc|vs|approx|no|mr|mrs|dr|fig|est)$/i;

type HeadingHit = { readonly polarity: ReasonPolarity; readonly consumed: number };

function headingAt(rest: string): HeadingHit | null {
  const candidates: ReadonlyArray<readonly [RegExp, ReasonPolarity]> = [
    [SECTION_FOR, "for"],
    [SECTION_AGAINST, "against"],
  ];
  for (const [pattern, polarity] of candidates) {
    const match = pattern.exec(rest);
    if (!match) continue;
    const after = rest.slice(match[0].length);
    const tail = /^[*_\s]*:?[*_\s]*/.exec(after)?.[0] ?? "";
    // A heading either ends the line or is punctuated as one. "Cons are rare here" is prose and
    // must not silently turn the rest of the response negative.
    const isHeading = tail.includes(":") || after.slice(tail.length).trim().length === 0;
    if (!isHeading) continue;
    return { polarity, consumed: match[0].length + tail.length };
  }
  return null;
}

function splitSegments(text: string, lower: string): Segment[] {
  const segments: Segment[] = [];
  let section: ReasonPolarity | null = null;
  let lineStart = 0;

  while (lineStart <= text.length) {
    const newline = text.indexOf("\n", lineStart);
    const lineEnd = newline === -1 ? text.length : newline;
    const line = text.slice(lineStart, lineEnd);

    if (line.trim().length === 0) {
      // A blank line ends a pros/cons block. Without this a single "Cons:" halfway through a
      // response would mark every later sentence as a complaint.
      section = null;
    } else {
      let cursor = 0;
      const skipSpace = () => {
        while (cursor < line.length && /\s/.test(line[cursor]!)) cursor += 1;
      };
      skipSpace();
      while (cursor < line.length && (line[cursor] === "#" || line[cursor] === ">")) cursor += 1;
      skipSpace();
      const bulletMatch = BULLET.exec(line.slice(cursor));
      const bullet = bulletMatch !== null;
      if (bulletMatch) cursor += bulletMatch[0].length;
      skipSpace();
      while (cursor < line.length && (line[cursor] === "*" || line[cursor] === "_")) cursor += 1;

      const heading = headingAt(line.slice(cursor));
      if (heading) {
        section = heading.polarity;
        cursor += heading.consumed;
      }

      const contentStart = lineStart + cursor;
      const contentEnd = lineStart + line.length;
      for (const bounds of splitSentences(text.slice(contentStart, contentEnd), contentStart)) {
        const trimmed = trimSpan(text, bounds);
        if (!trimmed) continue;
        segments.push({
          start: trimmed.start,
          end: trimmed.end,
          text: text.slice(trimmed.start, trimmed.end),
          lower: lower.slice(trimmed.start, trimmed.end),
          bullet,
          section,
        });
      }
    }

    if (newline === -1) break;
    lineStart = newline + 1;
  }

  return segments;
}

type Bounds = { start: number; end: number };

/**
 * Sentence boundaries: terminal punctuation followed by whitespace or end of line. A period inside
 * a number ("3.5mm", "$1,299.00") is not followed by whitespace, so it costs no special case; an
 * abbreviation is, so it gets one.
 */
function splitSentences(content: string, base: number): Bounds[] {
  const bounds: Bounds[] = [];
  let start = 0;
  for (let i = 0; i < content.length; i += 1) {
    if (!/[.!?]/.test(content[i]!)) continue;
    let end = i;
    while (end + 1 < content.length && /[.!?]/.test(content[end + 1]!)) end += 1;
    const next = content[end + 1];
    if (next !== undefined && !/\s/.test(next)) continue;
    if (ABBREVIATION.test(content.slice(start, i))) continue;
    bounds.push({ start: base + start, end: base + end + 1 });
    start = end + 1;
    i = end;
  }
  if (start < content.length) bounds.push({ start: base + start, end: base + content.length });
  return bounds;
}

/** Drop surrounding whitespace and markdown emphasis so `span.text` is quotable as-is. */
function trimSpan(text: string, bounds: Bounds): Bounds | null {
  let { start, end } = bounds;
  while (start < end && /[\s*_]/.test(text[start]!)) start += 1;
  while (end > start && /[\s*_]/.test(text[end - 1]!)) end -= 1;
  return end > start ? { start, end } : null;
}

/* ============================================================================================== */
/* POLARITY                                                                                        */
/* ============================================================================================== */

/**
 * Clause boundaries, used only to scope negation.
 *
 * "not the lightest, but the cushioning is excellent" has to split at the comma and at "but", or
 * the negation swallows the praise. Clause-level scoping is deliberately cruder than a dependency
 * parse and is enough precisely because assistants punctuate their contrasts; what it cannot do is
 * "the battery is fine, it's the noise cancelling that isn't", where the negation and its target
 * are in different clauses. That under-reads (fit-noise stays positive) rather than over-reads.
 */
const CLAUSE_BREAK = /[,;:]|\s[—–-]\s|\b(?:but|however|though|although|whereas|while|yet)\b/g;

const NEGATION =
  /\b(?:not|isn'?t|aren'?t|wasn'?t|doesn'?t|don'?t|won'?t|can'?t|cannot|lacks?|lacking|missing|without|never|hardly|barely|fails? to|falls? short|struggles?)\b|\bno\s+\w/;

function splitClauses(segment: Segment): Bounds[] {
  const bounds: Bounds[] = [];
  let start = 0;
  CLAUSE_BREAK.lastIndex = 0;
  for (const match of segment.lower.matchAll(CLAUSE_BREAK)) {
    const at = match.index;
    if (at > start) bounds.push({ start: segment.start + start, end: segment.start + at });
    start = at + match[0].length;
  }
  bounds.push({ start: segment.start + start, end: segment.end });
  return bounds;
}

function clauseAt(clauses: readonly Bounds[], position: number): Bounds {
  for (const clause of clauses) if (position >= clause.start && position < clause.end) return clause;
  return clauses[clauses.length - 1]!;
}

const flip = (polarity: ReasonPolarity): ReasonPolarity => (polarity === "for" ? "against" : "for");

/* ============================================================================================== */
/* THE `other` BUCKET                                                                              */
/* ============================================================================================== */

/** A stated reason-giving move. The strongest signal that a sentence is a justification. */
const CONNECTIVE =
  /\b(?:because|since|thanks to|due to|owing to|given (?:that|your|you)|which means|that means|meaning that|so you|making it|makes it|ideal for|great for|best for|perfect for|well[- ]suited|suited to|suits your|the reason|reasons? (?:is|being)|lets you|allows you)\b/;

/** Evaluative language: a claim of merit, whether or not it says what the merit is. */
const EVALUATIVE =
  /\b(?:best|better|great|good|excellent|outstanding|superb|solid|strong|impressive|standout|favou?rite|winner|ideal|perfect|reliable|worth|shines|excels|beats|edges out|poor|weak|mediocre|disappointing|lacking|worse|worst|sacrific(?:e|es|ing)|downside|drawback|trade[- ]?off|compromise)\b/;

/**
 * A decision statement, which is NOT a justification.
 *
 * "The Sirocco 4 is the best pick here" records a choice; §4 already stores the choice in its own
 * field. Counting it as an unmapped reason would inflate the `other` rate with the one sentence
 * every answer contains, and the rate has to stay readable as "justifications we failed to name".
 */
const DECISION_FRAME =
  /\b(?:i'?d\s+(?:recommend|suggest|go with|pick|choose)|i\s+recommend|my\s+(?:pick|choice|recommendation)|go with the|the winner is|is (?:the|your) (?:best|top) (?:pick|choice|option|bet)|(?:overall|top) pick|recommendation:|verdict:|bottom line:)/;

function isJustification(segment: Segment): boolean {
  // A bullet under a declared Pros/Cons heading is a justification by declaration — that is what
  // the writer said the list was.
  if (segment.section !== null && segment.bullet) return true;
  if (CONNECTIVE.test(segment.lower)) return true;
  return EVALUATIVE.test(segment.lower);
}

/* ============================================================================================== */
/* CLASSIFICATION                                                                                  */
/* ============================================================================================== */

type Hit = { readonly rule: CueRule; readonly start: number; readonly end: number };

function matchSegment(segment: Segment, cues: readonly CueRule[]): Hit[] {
  const hits: Hit[] = [];
  for (const rule of cues) {
    for (const match of segment.lower.matchAll(rule.pattern)) {
      hits.push({
        rule,
        start: segment.start + match.index,
        end: segment.start + match.index + match[0].length,
      });
    }
  }
  return dropContained(hits).sort((a, b) => a.start - b.start || a.end - b.end);
}

/**
 * Within one code, a match swallowed by a longer match of the same code is the same evidence read
 * twice: "low-latency" contains "latency", and the longer one carries the right polarity.
 */
function dropContained(hits: readonly Hit[]): Hit[] {
  return hits.filter((hit, index) =>
    !hits.some((other, otherIndex) => {
      if (index === otherIndex || other.rule.code !== hit.rule.code) return false;
      if (other.start > hit.start || other.end < hit.end) return false;
      const lengthDelta = other.end - other.start - (hit.end - hit.start);
      return lengthDelta > 0 || (lengthDelta === 0 && otherIndex < index);
    }),
  );
}

const span = (text: string, bounds: Bounds, offset: number): TextSpan => ({
  start: bounds.start + offset,
  end: bounds.end + offset,
  text: text.slice(bounds.start, bounds.end),
});

/** Canonical output order, so two runs and two machines agree on the array, not just the set. */
function codeIndex(categoryId: CategoryId, code: ExtractedReasonCode): number {
  if (code === "other") return Number.MAX_SAFE_INTEGER;
  return CATEGORY_REASON_CODES[categoryId].indexOf(code);
}

export function classifyReasons(text: string, options: ClassifyReasonsOptions): ReasonExtraction {
  const { categoryId } = options;
  const offset = options.offset ?? 0;
  const cues = cuesForCategory(categoryId);
  const lower = foldCase(text);
  const segments = splitSegments(text, lower);

  const assignments: ReasonAssignment[] = [];
  let codedSegments = 0;
  let otherSegments = 0;

  for (const segment of segments) {
    const hits = matchSegment(segment, cues);
    const clauses = splitClauses(segment);
    // One assignment per (code, polarity) per sentence: two cues for the same code in one sentence
    // are one reason stated twice, and counting both would let a verbose answer outweigh a terse
    // one in `winReasons`.
    const byKey = new Map<string, ReasonAssignment>();

    for (const hit of hits) {
      const clause = clauseAt(clauses, hit.start);
      const negated = NEGATION.test(lower.slice(clause.start, clause.end));
      const polarity = segment.section ?? (negated ? flip(hit.rule.polarity) : hit.rule.polarity);
      const key = `${hit.rule.code}|${polarity}`;
      if (byKey.has(key)) continue;
      byKey.set(key, {
        code: hit.rule.code,
        polarity,
        span: span(text, segment, offset),
        cue: span(text, hit, offset),
        cueId: hit.rule.id,
      });
    }

    if (byKey.size > 0) {
      codedSegments += 1;
      assignments.push(...byKey.values());
      continue;
    }

    if (isJustification(segment) && !DECISION_FRAME.test(segment.lower)) {
      otherSegments += 1;
      assignments.push({
        code: "other",
        polarity: segment.section ?? (NEGATION.test(segment.lower) ? "against" : "for"),
        span: span(text, segment, offset),
        cue: null,
        cueId: null,
      });
    }
  }

  assignments.sort(
    (a, b) =>
      a.span.start - b.span.start ||
      (a.cue?.start ?? a.span.start) - (b.cue?.start ?? b.span.start) ||
      codeIndex(categoryId, a.code) - codeIndex(categoryId, b.code),
  );

  const judged = codedSegments + otherSegments;
  return {
    categoryId,
    lexiconVersion: REASON_LEXICON_VERSION,
    assignments,
    quality: {
      segments: segments.length,
      codedSegments,
      otherSegments,
      otherRate: judged === 0 ? 0 : otherSegments / judged,
    },
  };
}

/* ============================================================================================== */
/* CONSUMING AN EXTRACTION                                                                         */
/* ============================================================================================== */

/**
 * The corpus-shaped list: controlled codes offered IN FAVOUR, unique, in the order the response
 * gave them. This is what goes in `Evaluation.reasons` and what `winReasons`/`lossReasons` in
 * `lib/metrics/shares.ts` tally, so it deliberately drops `other` and everything argued against —
 * a reason cited as a weakness is not a reason the product won on.
 */
export function positiveReasonCodes(extraction: ReasonExtraction): ReasonCode[] {
  const codes: ReasonCode[] = [];
  for (const assignment of extraction.assignments) {
    if (assignment.polarity !== "for" || assignment.code === "other") continue;
    if (!codes.includes(assignment.code)) codes.push(assignment.code);
  }
  return codes;
}

/** Same, for justifications offered against. Feeds "why you lose" from the loser's side. */
export function negativeReasonCodes(extraction: ReasonExtraction): ReasonCode[] {
  const codes: ReasonCode[] = [];
  for (const assignment of extraction.assignments) {
    if (assignment.polarity !== "against" || assignment.code === "other") continue;
    if (!codes.includes(assignment.code)) codes.push(assignment.code);
  }
  return codes;
}

/**
 * The QC figure for a wave (§8), pooled rather than averaged.
 *
 * A mean of per-response rates weights a one-sentence answer the same as a twelve-bullet one, and
 * the short answers are exactly where a single `other` reads as 100%. Pooling asks the question we
 * actually want answered: of every justification in the wave, what share could we not name?
 */
export function pooledOtherRate(extractions: readonly ReasonExtraction[]): number {
  let other = 0;
  let judged = 0;
  for (const extraction of extractions) {
    other += extraction.quality.otherSegments;
    judged += extraction.quality.codedSegments + extraction.quality.otherSegments;
  }
  return judged === 0 ? 0 : other / judged;
}
