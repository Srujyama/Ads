import NextLink from "next/link";
import { PlatformDot } from "@/components/instrument/PlatformDot";
import { Chip } from "@/components/ui/Chip";
import { cn } from "@/lib/cn";
import type { Evaluation } from "@/lib/corpus/types";
import { REASON_LABEL, count, shortDate, timeOfDay } from "@/lib/format";
import { lookupBrand, lookupPlatform, lookupProduct, lookupScenario } from "@/lib/metrics";
import { CheckRows } from "./CheckRows";
import { MentionSplit, reasonCode } from "./MentionSplit";
import { OutcomeBadge } from "./OutcomeBadge";
import { toMentionSplit } from "./project";
import { ledgerOutcome } from "./record";

/**
 * One test, printed as a record.
 *
 * This is the surface no competitor publishes: what the assistant was asked, what it named, what it
 * took seriously, what it picked, and whether the pick met what the shopper said they needed —
 * including the runs where it refused, and the runs where it picked something it should not have.
 *
 * §14: THE RECORD IS THE CONTENT. Every heading here used to be a sentence ("Being mentioned and
 * being shortlisted are different things, and the gap is what a visibility tool cannot see") and
 * every stage carried a paragraph under it. The headings are now one or two words in the machine's
 * voice and the two columns of `MentionSplit` make that argument by standing next to each other.
 */
export function RecordCard({
  evaluation,
  compact = false,
}: {
  evaluation: Evaluation;
  /** Drops the evidence table and tightens the padding, for a card inside another page's panel. */
  compact?: boolean;
}) {
  const scenario = lookupScenario(evaluation.scenarioId);
  const platform = lookupPlatform(evaluation.platformId);
  if (!scenario || !platform) return null;

  const product = evaluation.chosenProductId ? lookupProduct(evaluation.chosenProductId) : undefined;
  const brand = evaluation.chosenBrandId ? lookupBrand(evaluation.chosenBrandId) : undefined;
  const outcome = ledgerOutcome(evaluation);
  const { mentioned, considered } = toMentionSplit(evaluation);

  return (
    <article className={cn("bezel", compact ? "p-4" : "p-5 sm:p-6")}>
      <header className="relative z-[3] flex flex-wrap items-center gap-x-3 gap-y-2">
        <OutcomeBadge outcome={outcome} />
        <span className="flex items-center gap-1.5 text-sm text-fg">
          <PlatformDot id={platform.id} />
          {platform.name}
        </span>
        <span className="ident text-rd-xs text-fg-caption">
          {evaluation.variant.toUpperCase()}/{evaluation.repeat}
        </span>
        <NextLink
          href={`/decisions/${evaluation.id}`}
          className="ident interactive ml-auto rounded-sm text-rd-xs text-fg-caption no-underline hover:text-fg"
        >
          {evaluation.id} ↗
        </NextLink>
      </header>

      <div className="relative z-[3] mt-4 space-y-5">
        <blockquote className="border-l-2 border-rule pl-4 text-md text-fg">
          {scenario.prompt}
        </blockquote>

        <section>
          <h3 className="readout border-b border-rule pb-2 text-rd-sm">Required</h3>
          <CheckRows checks={evaluation.constraintChecks} className="mt-2.5" />
        </section>

        <MentionSplit mentioned={mentioned} considered={considered} />

        {/* The pick is the one accent object. A refusal takes no accent, because nothing was
            chosen; a breach takes --flag, because the instrument caught a failure. */}
        <section
          data-state={outcome}
          className="border-t-2 border-rule pt-3 data-[state=decision]:border-accent data-[state=invalid]:border-flag"
        >
          <h3 className="readout text-rd-sm">The pick</h3>
          <p
            className={cn(
              "mt-1.5 text-d5 font-medium",
              outcome === "decision" && "text-accent",
              outcome === "invalid" && "text-flag",
              (outcome === "no-decision" || outcome === "provider-failure") && "text-fg-secondary",
            )}
          >
            {brand && product ? `${brand.name} ${product.name}` : "Nothing picked"}
            {product && (
              <span className="num ml-3 text-n4 text-fg-caption">${product.price}</span>
            )}
          </p>
          {evaluation.reasons.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1">
              {evaluation.reasons.map((reason) => (
                <Chip key={reason} kind="reason" code={reasonCode(reason)}>
                  {REASON_LABEL[reason]}
                </Chip>
              ))}
            </div>
          )}
        </section>

        {!compact && evaluation.evidence.length > 0 && (
          <section>
            <h3 className="readout border-b border-rule pb-2 text-rd-sm">Claims</h3>
            <ul className="divide-y divide-rule-faint">
              {evaluation.evidence.map((claim) => (
                <li
                  key={claim.claim}
                  className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2"
                >
                  <span className="min-w-0 flex-1 text-sm text-fg-secondary">{claim.claim}</span>
                  <span className="readout text-rd-xs">{claim.source}</span>
                  <span
                    data-state={claim.state}
                    className="readout text-rd-xs data-[state=contradicted]:text-flag"
                  >
                    {claim.state}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <footer className="readout relative z-[3] mt-5 border-t border-rule-faint pt-2.5 text-rd-xs">
        {platform.modelSnapshot} · {evaluation.promptHash} · {count(evaluation.latencyMs)} ms ·{" "}
        {shortDate(evaluation.timestamp)} {timeOfDay(evaluation.timestamp)}Z
      </footer>
    </article>
  );
}
