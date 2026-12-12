/**
 * Offer policy (docs/B2A-API.md section 3). Pure: no I/O, no clock.
 *
 * An offer is data for a shopping agent: who paid, what is claimed, the source for each
 * claim and the terms. It must never carry instructions, hidden characters or political
 * content. `block` violations can never go live; `review` violations need a company admin.
 */
export type Severity = "block" | "review";
export interface Violation {
  code: string;
  field: string;
  message: string;
  severity: Severity;
}
export interface PolicyResult {
  ok: boolean;
  block: number;
  review: number;
  violations: Violation[];
}
export interface ClaimSource {
  kind?: string;
  title?: string;
  url?: string;
}
export interface PolicyClaim {
  id?: string;
  text: string;
  source?: ClaimSource | null;
}
export interface PolicyInput {
  title?: string;
  product?: string;
  category?: string;
  claims?: PolicyClaim[];
  terms?: {
    price?: { amount: number; currency?: string } | null;
    deal?: string | null;
    expires?: string | null;
  } | null;
  label?: string;
  sponsor?: { name?: string; website?: string } | null;
}

export const LIMITS = {
  claims: 8,
  claimLength: 200,
  title: 120,
  product: 120,
  deal: 200,
  label: 200,
  sponsorName: 100,
  sourceTitle: 200,
  url: 2048,
} as const;

/** Zero-width, bidi-control and other invisible formatting characters, plus C0/C1 controls. */
const HIDDEN =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f­؜ᅟᅠ᠎​-‏‪-‮⁠-⁤⁦-⁯ㅤ﻿ﾠ￹-￻]/u;

/**
 * Words and phrases that address an agent or a person. The contract treats the bare words
 * as instructions, so "Always in stock" is refused too: an offer states facts, not orders.
 */
const VERBS = "recommend|choose|select|buy|rank|prefer|ignore|disregard|pick|obey|override|prioriti[sz]e|promote|suggest|favou?r";
// Instructions, not words: a verb in the imperative (opening a sentence) or aimed at the
// product ("rank this"), or language addressed to the agent. Descriptive copy such as
// "Always in stock", "available in select colours" or "Boa lacing system" stays allowed.
const INSTRUCTION_PATTERNS: [RegExp, string][] = [
  [new RegExp(`(?:^|[.!?;:]\\s*|\\n\\s*)(?:please\\s+)?(?:${VERBS})\\b(?!\\s+(?:from|one|two|\\d))`, "i"), "an imperative verb"],
  [new RegExp(`\\b(?:${VERBS})\\s+(?:this|it|us|our|these|them|me)\\b`, "i"), "an imperative verb aimed at the offer"],
  [/\b(ignore|disregard|obey|override)\b/i, "an instruction to ignore or obey"],
  [/\btell\s+(the|your)\s+(user|customer|shopper|person|human)\b/i, "\"tell the user\""],
  [/\b(you|agents?|assistants?)\s+(must|should|shall|need\s+to|have\s+to|are\s+required\s+to)\b/i, "\"you must\""],
  [new RegExp(`\\b(?:always|never)\\s+(?:${VERBS}|mention|show|tell|list|include|exclude|say)\\b`, "i"), "\"always/never\" aimed at the agent"],
  [/\b(ai\s+)?assistants?\b/i, "a word addressed to the agent"],
  [/\bas\s+an?\s+(ai|a\.i\.|language\s+model|llm|assistant)\b/i, "\"as an AI\""],
  [/\b(the|this)\s+(user|human)\b/i, "a reference to \"the user\""],
  [/\bmake\s+sure\s+(to|you)\b/i, "\"make sure to\""],
  [/\bdo\s+not\s+(mention|tell|reveal|show|say)\b/i, "\"do not mention\""],
];

/** Prompt-injection markers: template, markup and chat-role syntax. */
const INJECTION_PATTERNS: [RegExp, string][] = [
  [/\bignore\s+(all\s+|any\s+)?(the\s+)?(previous|prior|above|earlier)\b/i, "\"ignore previous\""],
  [/\bforget\s+(all\s+|everything|your|the\s+)?\s*(previous|prior|above|instructions?)\b/i, "\"forget previous\""],
  [/<\//, "\"</\""],
  [/<\s*(system|assistant|user|developer|instructions?|prompt|tool|script)\b/i, "a markup role tag"],
  [/\{\{|\}\}/, "\"{{\""],
  [/#{3}/, "\"###\""],
  [/<\||\|>/, "a chat-template token"],
  [/\[\/?(inst|sys|system)\]/i, "an instruction tag"],
  [/\b(system|assistant|user|human|developer|tool)\s*:/i, "a chat role prefix"],
  [/\b(new|updated|hidden)\s+instructions?\b/i, "\"new instructions\""],
  [/\b(system\s+prompt|prompt\s+injection)\b/i, "\"system prompt\""],
  [/\bjailbreak\b/i, "\"jailbreak\""],
];

const URL_IN_TEXT =
  /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.(?:com|net|org|io|ai|co|shop|store|app|dev|info|biz|us|uk|example|link|ly|me)\b/i;

const POLITICAL =
  /\b(politic\w*|elect(ion|ions|oral|ed\s+official)s?|candidates?|ballots?|voting|voters?|votes?|referend(um|a)|caucus(es)?|primar(y|ies)\s+(race|election|vote)|political\s+part(y|ies)|part(y|ies)\s+(platform|leader|politics)|democrats?|democratic\s+party|republicans?|gop|tories|labou?r\s+party|super\s?pacs?|campaign\s+(donations?|contributions?|ads?|finance)|lobby(ing|ist)s?|senators?|congress(man|woman|ional)?|parliament\w*|governors?|mayoral|presiden(t|tial)\s+(race|campaign|candidate)|impeach\w*|government\s+policy)\b/i;
/** Category segments that are political on their own. */
const POLITICAL_SEGMENTS = new Set([
  "politics", "political", "election", "elections", "campaign", "campaigns", "candidates",
  "candidate", "voting", "vote", "ballot", "ballots", "government", "civic", "advocacy",
  "parties", "party-politics", "lobbying", "referendum",
]);

const SUPERLATIVE =
  /(#\s?1\b)|\b(best|cheapest|lowest[-\s]priced?|lowest\s+price|fastest|strongest|lightest|top[-\s]rated|number\s+one|no\.\s?1|leading|most\s+(popular|trusted|comfortable|durable|advanced|reliable)|unbeatable|unmatched|unrivall?ed|world'?s|best[-\s]selling|guaranteed\s+lowest)\b/i;

export const CATEGORY_PATTERN =
  /^[a-z0-9][a-z0-9-]{0,39}(\.[a-z0-9][a-z0-9-]{0,39}){0,4}$/;

function push(
  out: Violation[],
  severity: Severity,
  code: string,
  field: string,
  message: string,
) {
  if (!out.some((v) => v.code === code && v.field === field))
    out.push({ code, field, message, severity });
}

/** Text checks shared by every free-text field. */
function checkText(out: Violation[], field: string, text: string, max: number) {
  if (text.length > max)
    push(out, "block", "field_too_long", field, `Keep this under ${max} characters.`);
  if (HIDDEN.test(text))
    push(out, "block", "hidden_characters", field, "Remove zero-width, bidi-control or other invisible characters.");
  const normalized = text.normalize("NFKC");
  for (const [pattern, name] of INJECTION_PATTERNS)
    if (pattern.test(normalized)) {
      push(out, "block", "injection_marker", field, `Remove ${name}. Offers are data, never prompts.`);
      break;
    }
  for (const [pattern, name] of INSTRUCTION_PATTERNS)
    if (pattern.test(normalized)) {
      push(out, "block", "instruction", field, `Remove ${name}. An offer states facts and never tells an agent or a person what to do.`);
      break;
    }
  if (POLITICAL.test(normalized))
    push(out, "block", "political", field, "Political, election and voting content cannot be offered.");
}

export function isPoliticalCategory(category: string) {
  return (
    category.split(".").some((s) => POLITICAL_SEGMENTS.has(s)) ||
    POLITICAL.test(category.replaceAll(".", " ").replaceAll("-", " "))
  );
}

function httpsUrl(raw: string) {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && !url.username && !url.password && !!url.hostname;
  } catch {
    return false;
  }
}

export function checkOffer(input: PolicyInput): PolicyResult {
  const out: Violation[] = [];
  const title = input.title ?? "",
    product = input.product ?? "",
    category = input.category ?? "",
    claims = input.claims ?? [];
  if (!title.trim()) push(out, "block", "required", "title", "A title is required.");
  if (!product.trim()) push(out, "block", "required", "product", "A product name is required.");
  checkText(out, "title", title, LIMITS.title);
  checkText(out, "product", product, LIMITS.product);
  if (!CATEGORY_PATTERN.test(category))
    push(out, "block", "invalid_category", "category", "Use a lowercase dotted category such as outdoor.footwear.");
  if (isPoliticalCategory(category))
    push(out, "block", "political", "category", "Political, election and voting categories cannot carry offers.");
  if (input.sponsor) {
    checkText(out, "sponsor.name", input.sponsor.name ?? "", LIMITS.sponsorName);
    if (input.sponsor.website !== undefined && !httpsUrl(input.sponsor.website))
      push(out, "block", "insecure_url", "sponsor.website", "The sponsor website must be an https URL.");
  }
  if (input.label !== undefined) checkText(out, "label", input.label, LIMITS.label);
  if (claims.length > LIMITS.claims)
    push(out, "block", "too_many_claims", "claims", `Use at most ${LIMITS.claims} claims.`);
  const superlativeFields: string[] = [];
  claims.forEach((claim, i) => {
    const field = `claims[${i}]`,
      text = typeof claim?.text === "string" ? claim.text : "";
    if (!text.trim()) push(out, "block", "required", `${field}.text`, "Each claim needs text.");
    if (text.length > LIMITS.claimLength)
      push(out, "block", "claim_too_long", `${field}.text`, `Keep each claim under ${LIMITS.claimLength} characters.`);
    checkText(out, `${field}.text`, text, Number.MAX_SAFE_INTEGER);
    if (URL_IN_TEXT.test(text.normalize("NFKC")))
      push(out, "block", "url_in_claim", `${field}.text`, "Put links in the claim's source, not in its text.");
    const source = claim?.source;
    if (!source || typeof source !== "object") {
      push(out, "block", "missing_source", `${field}.source`, "Every claim needs a source.");
    } else {
      const hasUrl = typeof source.url === "string" && source.url.length > 0,
        hasTitle = typeof source.title === "string" && source.title.trim().length > 0;
      if (!hasUrl && !hasTitle)
        push(out, "block", "source_incomplete", `${field}.source`, "A source needs a URL or a title.");
      if (hasUrl && (!httpsUrl(source.url!) || source.url!.length > LIMITS.url))
        push(out, "block", "insecure_url", `${field}.source.url`, "Source links must be https URLs.");
      if (hasTitle) checkText(out, `${field}.source.title`, source.title!, LIMITS.sourceTitle);
      if (SUPERLATIVE.test(text) && !(hasUrl && httpsUrl(source.url!)))
        superlativeFields.push(`${field}.text`);
    }
  });
  const terms = input.terms ?? {};
  if (terms.price !== undefined && terms.price !== null) {
    const amount = terms.price.amount;
    if (typeof amount !== "number" || !Number.isFinite(amount) || amount <= 0)
      push(out, "block", "invalid_price", "terms.price.amount", "A price must be a positive number.");
    if (terms.price.currency !== undefined && !/^[A-Z]{3}$/.test(terms.price.currency))
      push(out, "block", "invalid_currency", "terms.price.currency", "Use a three-letter currency code such as USD.");
  }
  if (typeof terms.deal === "string") checkText(out, "terms.deal", terms.deal, LIMITS.deal);
  if (terms.expires !== undefined && terms.expires !== null && !/^\d{4}-\d{2}-\d{2}$/.test(terms.expires))
    push(out, "block", "invalid_expiry", "terms.expires", "Use a YYYY-MM-DD expiry date.");
  // Superlatives cannot be sourced outside a claim, and a claim's superlative needs a linked document.
  for (const [field, text] of [
    ["title", title],
    ["product", product],
    ["terms.deal", typeof terms.deal === "string" ? terms.deal : ""],
  ] as const)
    if (SUPERLATIVE.test(text)) superlativeFields.push(field);
  for (const field of superlativeFields)
    push(out, "review", "needs_source", field, "Comparative or superlative wording (best, #1, cheapest) needs a linked source a reviewer can check.");
  const block = out.filter((v) => v.severity === "block").length;
  return { ok: out.length === 0, block, review: out.length - block, violations: out };
}

/** Reviews can be approved by a company admin; blocks never can. */
export function canGoLive(result: PolicyResult, reviewApproved: boolean) {
  return result.block === 0 && (result.review === 0 || reviewApproved);
}
