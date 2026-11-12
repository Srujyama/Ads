/**
 * NORMALISATION — the shape of a name before anything tries to match it.
 *
 * Everything here is pure and deterministic: same string in, same tokens out, on every machine and
 * every run. No clock, no randomness, no locale-sensitive collation (`toLowerCase()` without a
 * locale argument is intentional — a Turkish locale would fold "I" to "ı" and break `IE 200` on one
 * machine and not another).
 *
 * The pipeline, in order, because the order is load-bearing:
 *
 *   1. case fold and strip diacritics          "Vérity"      → "verity"
 *   2. delete apostrophes, split everything     "Bose's"      → "boses"
 *      else on non-alphanumerics                "Quietfield-900" → "quietfield 900"
 *   3. split letter/digit boundaries            "halcyon1000" → "halcyon 1000"
 *   4. expand model-number spellings            "Mark II"     → "2",  "mk2" → "2"
 *   5. singularise                              "Cliftons"    → "clifton"
 *   6. drop stopwords                           "running shoes" → ""
 *
 * Step 5 before step 6 is why the stopword list is written in the singular; step 3 before step 4 is
 * why "mkii" needs its own rule but "mk2" does not.
 */

import { MODEL_PREFIX_TOKENS, PROTECTED_PLURAL_TOKENS, ROMAN_NUMERALS, STOPWORDS } from "./alias-data";

export const DEFAULT_STOPWORDS: ReadonlySet<string> = new Set(STOPWORDS);
export const DEFAULT_PROTECTED: ReadonlySet<string> = new Set(PROTECTED_PLURAL_TOKENS);
const MODEL_PREFIXES: ReadonlySet<string> = new Set(MODEL_PREFIX_TOKENS);

export type CanonicalOptions = {
  stopwords?: ReadonlySet<string>;
  /** Tokens whose trailing "s" is part of the word. */
  protectedTokens?: ReadonlySet<string>;
  /** Off for alias generation, where a catalog name must survive intact. */
  dropStopwords?: boolean;
};

const COMBINING_MARKS = /[̀-ͯ]/g;
const APOSTROPHES = /[‘’ʼ'`´]/g;

/** NFD-decompose, delete combining marks, recompose. "Vérity" → "Verity". */
export function foldDiacritics(input: string): string {
  return input.normalize("NFD").replace(COMBINING_MARKS, "").normalize("NFC");
}

/**
 * Case-folded, de-punctuated, space-collapsed text. Not tokenised and not stop-worded — this is the
 * form used as a map key for alias lookup and as the `normalized` field on a result, so it stays
 * readable in an audit.
 */
export function normalizeText(raw: string): string {
  return foldDiacritics(raw.toLowerCase())
    .replace(APOSTROPHES, "")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/([a-z])(\d)/g, "$1 $2")
    .replace(/(\d)([a-z])/g, "$1 $2")
    .trim()
    .replace(/\s+/g, " ");
}

/**
 * Strip one trailing "s".
 *
 * Deliberately blunt — no morphology library, no "-es"/"-ies" rules. English pluralisation of
 * product names is almost entirely "+s" ("Cliftons", "Sirocco 4s", "buds"), and the words where a
 * naive rule does damage are brand names ending in "s". Those are enumerated in
 * `PROTECTED_PLURAL_TOKENS` and extended from the catalog at index-build time, which is a list we
 * can audit — unlike a stemmer's behaviour on a name nobody has seen yet.
 */
export function singularize(
  token: string,
  protectedTokens: ReadonlySet<string> = DEFAULT_PROTECTED,
): string {
  if (protectedTokens.has(token)) return token;
  // Three characters, not four: "the Ridgeline TRs" is a plural of a two-letter model suffix, and
  // no catalog or brand token of length three ends in "s".
  if (token.length < 3) return token;
  if (!token.endsWith("s") || token.endsWith("ss")) return token;
  // "-us" is a singular ending far more often than a plural one on product names: Pegasus, Cirrus,
  // Nimbus, Cumulus. One rule buys back the whole family and costs nothing we have seen.
  if (token.endsWith("us")) return token;
  return token.slice(0, -1);
}

/**
 * Rewrite one token into zero or more canonical tokens.
 *
 * Returns an array because a model-number spelling can vanish ("mark" before a digit) or change
 * kind ("mkii" → "2"). Everything else is the identity.
 */
export function expandToken(token: string): string[] {
  if (MODEL_PREFIXES.has(token)) return [];
  const roman = ROMAN_NUMERALS[token];
  if (roman) return [roman];
  // "mkii"/"markiv" survive step 3 intact because there is no letter/digit boundary to split on.
  for (const prefix of MODEL_PREFIXES) {
    if (token.startsWith(prefix) && token.length > prefix.length) {
      const rest = ROMAN_NUMERALS[token.slice(prefix.length)];
      if (rest) return [rest];
    }
  }
  return [token];
}

/**
 * The token stream a match is made on: normalised, expanded, singularised, stop-worded.
 *
 * `dropStopwords: false` is for alias generation, where a catalog designation must survive whatever
 * the stopword list happens to contain — a product legitimately named "Current 9" must not become
 * "9" because some other category's vocabulary called "current" filler.
 */
export function canonicalTokens(raw: string, options: CanonicalOptions = {}): string[] {
  const stopwords = options.stopwords ?? DEFAULT_STOPWORDS;
  const protectedTokens = options.protectedTokens ?? DEFAULT_PROTECTED;
  const dropStopwords = options.dropStopwords ?? true;

  const out: string[] = [];
  for (const piece of normalizeText(raw).split(" ")) {
    if (!piece) continue;
    for (const expanded of expandToken(piece)) {
      const singular = singularize(expanded, protectedTokens);
      if (dropStopwords && stopwords.has(singular)) continue;
      out.push(singular);
    }
  }
  return out;
}

/** Canonical tokens joined — the key form used by the alias index. */
export function canonicalKey(raw: string, options: CanonicalOptions = {}): string {
  return canonicalTokens(raw, options).join(" ");
}

/** A run of the raw text, with the canonical tokens it produced. */
export type TokenSpan = {
  /** Byte-free character offsets into the string passed in, for the cited raw span §4 requires. */
  start: number;
  end: number;
  /** The raw substring, unmodified. */
  text: string;
  /** Zero tokens when the word was a stopword; two when a letter/digit boundary split it. */
  tokens: string[];
  /** True when the raw word starts with an upper-case letter — weak evidence of a proper noun. */
  capitalized: boolean;
};

const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu;

/**
 * Tokenise while keeping offsets into the original string.
 *
 * Span-preserving tokenisation is separate from `canonicalTokens` because the canonical pipeline
 * merges and deletes tokens, and a citation has to point back at text a human can find in the raw
 * artifact. Whole-word offsets are enough for that; sub-word offsets (the "1000" inside
 * "halcyon1000") are not worth the bookkeeping.
 */
export function tokenSpans(raw: string, options: CanonicalOptions = {}): TokenSpan[] {
  const spans: TokenSpan[] = [];
  WORD.lastIndex = 0;
  let match = WORD.exec(raw);
  while (match) {
    const text = match[0];
    spans.push({
      start: match.index,
      end: match.index + text.length,
      text,
      tokens: canonicalTokens(text, options),
      capitalized: /^[\p{Lu}]/u.test(text),
    });
    match = WORD.exec(raw);
  }
  return spans;
}

/**
 * Bounded Levenshtein distance. Returns `limit + 1` as soon as the true distance exceeds `limit`,
 * which keeps the common case (a wildly different word) from paying for a full matrix.
 */
export function editDistance(a: string, b: string, limit = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  const previous = new Array<number>(b.length + 1);
  const current = new Array<number>(b.length + 1);
  for (let j = 0; j <= b.length; j += 1) previous[j] = j;

  for (let i = 1; i <= a.length; i += 1) {
    current[0] = i;
    let rowMin = current[0]!;
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      const value = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + cost);
      current[j] = value;
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > limit) return limit + 1;
    for (let j = 0; j <= b.length; j += 1) previous[j] = current[j]!;
  }
  return previous[b.length]!;
}

/**
 * Similarity in [0, 1] between two canonical tokens.
 *
 * DIGITS ARE EXACT OR NOTHING. "Clifton 9" and "Clifton 10" are different shoes and no amount of
 * string similarity makes them the same one; treating a model number as fuzzy is the single
 * fastest way to attribute a choice to a product that was not chosen. Short words are exact-only
 * too, because at three characters an edit-distance of one is a different word ("bud"/"bad").
 */
export function tokenSimilarity(a: string, b: string, floor = 0.78): number {
  if (a === b) return 1;
  if (/\d/.test(a) || /\d/.test(b)) return 0;
  const longest = Math.max(a.length, b.length);
  if (longest < 5) return 0;
  const limit = Math.max(1, Math.floor(longest * (1 - floor)));
  const distance = editDistance(a, b, limit);
  if (distance > limit) return 0;
  const similarity = 1 - distance / longest;
  return similarity >= floor ? similarity : 0;
}
