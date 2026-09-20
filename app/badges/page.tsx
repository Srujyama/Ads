import type { Metadata } from "next";
import { PageShell } from "@/components/chrome/PageShell";
import { Link } from "@/components/ui/Link";
import { cn } from "@/lib/cn";
import { pct, shortDate } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";

/**
 * `/badges` — a readout, not a document (§14, T19).
 *
 * 531 words: a 45-word lede about how benchmarks travel, a warning callout, five rules written as
 * a sentence of title plus two of gloss, a deck over the badge grid, a deck over the embed snippet
 * and a closing section arguing about awards. The subject of the page is an image that states its
 * own terms — category, market, dates, version, expiry and the `EXAMPLE DATA` stamp are all drawn
 * INTO it — so a page that explains those in prose is printing them twice and asking the reader to
 * trust the copy over the artefact.
 *
 * The badge is therefore the hero, at the top, at size, and the five rules are five rows whose
 * right-hand column is the rule as a reading. Two statements survive as limits (§14.2): the stamp
 * ("no badge can be published yet", which is the whole reason the route exists today) and the
 * closing tie figure, which is an uncertainty statement — a trophy handed to the top of a list
 * whose top two cannot be separated is the fastest way to lose the right to publish the list.
 *
 * Zero bezels: the badge sits on the page ground, not on a `Surface`. The image already carries its
 * own frame, and a panel around it competed with the artefact it was framing.
 */

export const metadata: Metadata = {
  title: "Badges—what they claim, when they expire",
  description:
    "Rank badges that carry their own category, dates and version, expire at ninety days, and link to the record. None can be published while the gates read HOLD.",
};

const WRAP = "mx-auto w-full max-w-(--container-shell) px-5";

/** The five rules, each with the commitment as a reading. */
const RULES: Array<[rule: string, reading: string]> = [
  ["Every badge states what it covers", "CATEGORY · MARKET · DATES · VERSION"],
  ["Every badge expires", "90 DAYS, DRAWN IN"],
  ["Every badge links to its record", "REQUIRED"],
  ["Payment changes nothing", "NOT FOR SALE"],
  ["An expired badge draws itself expired", "SERVED AS EXPIRED"],
];

export default function BadgesPage() {
  const { meta, brands } = getBenchmark();

  const runDate = new Date(`${meta.runDate}T00:00:00Z`);
  const expiry = new Date(runDate);
  expiry.setUTCDate(expiry.getUTCDate() + 90);

  const leader = brands[0]!;

  const embed = `<a href="https://chosen.ai/brands/${leader.brand.slug}">
  <img src="https://chosen.ai/badge/${leader.brand.slug}"
       alt="${leader.brand.name} — rank ${leader.rank} on CHOSEN, ${meta.category}"
       width="340" height="148" />
</a>`;

  /* Neighbouring ranks whose intervals overlap: the reason there are no awards. */
  const tied = brands.filter((record, index) => {
    const next = brands[index + 1];
    return next ? record.choice.interval.lo <= next.choice.interval.hi : false;
  }).length;

  return (
    <PageShell>
      <div className="pb-20">
        {/*
          §01 — THE ARTEFACT

          §14.3 item 3: one dominant visual carries the page. Here it is the badge itself, served
          by the same `/badge/[brand]` route every badge below uses, so the thing being argued
          about is on screen while the claim is read. No caption restates what is drawn into it.
        */}
        <section className={cn(WRAP, "grid grid-cols-12 items-end gap-x-8 gap-y-10 pt-14")}>
          <div className="col-span-12 lg:col-span-6">
            <h1 className="max-w-[12ch] text-d2 text-balance text-fg">
              A badge must expire.
            </h1>
            {/* Two rows, not four. `EXPIRY 90 DAYS` is the Rules row "Every badge expires ·
                90 DAYS, DRAWN IN", four inches below it, and the dated row under it is the
                concrete version of the same fact. `STAMP EXAMPLE DATA — NOT FOR PUBLICATION` was
                the site's second example-data disclosure; POLISH §P1.5 keeps exactly one, in the
                footer. On a 119-word page that is two of four rows saying something twice. */}
            <dl className="readout mt-8 divide-y divide-rule-faint border-t border-rule text-rd-sm">
              {[
                ["THIS RUN WOULD EXPIRE", shortDate(expiry.toISOString())],
                ["PUBLISHABLE", "NO · GATES: HOLD"],
              ].map(([term, value]) => (
                <div className="flex items-baseline justify-between gap-4 py-2.5" key={term}>
                  <dt className="text-fg-caption">{term}</dt>
                  <dd className={cn("text-right", term === "PUBLISHABLE" && "text-flag")}>
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="col-span-12 sm:col-span-8 lg:col-span-5 lg:col-start-8">
            <Link
              href={`/brands/${leader.brand.slug}`}
              underline="none"
              aria-label={`${leader.brand.name}'s badge. Opens the public record behind it.`}
            >
              {/* Our own SVG route: `next/image` would rasterise a 2 KB vector that has to stay
                  crisp at whatever size a partner embeds it. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/badge/${leader.brand.slug}`}
                alt=""
                width={340}
                height={148}
                className="block h-auto w-full"
              />
            </Link>
          </div>
        </section>

        {/* §02 — THE RULES. Five rows; the right column is the rule as a reading. */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">Rules</h2>
          <dl className="mt-6 divide-y divide-rule-faint border-t border-rule">
            {RULES.map(([rule, reading]) => (
              <div
                className="grid grid-cols-1 items-baseline gap-1 py-3.5 sm:grid-cols-[1fr_auto] sm:gap-8"
                key={rule}
              >
                <dt className="text-md text-fg">{rule}</dt>
                <dd className="readout text-rd whitespace-nowrap text-fg-caption">{reading}</dd>
              </div>
            ))}
          </dl>
        </section>

        {/* §03 — EVERY BADGE, LIVE. Drawn from the current run, so none can drift from its record. */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">Every badge, live</h2>
          <ul className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {brands.map((record) => (
              <li key={record.brand.id}>
                <Link
                  href={`/brands/${record.brand.slug}`}
                  underline="none"
                  aria-label={`${record.brand.name} badge — rank ${record.rank}, ${pct(record.choice.share)} pick rate. Opens the public record.`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/badge/${record.brand.slug}`}
                    alt=""
                    width={340}
                    height={148}
                    className="block h-auto w-full max-w-[340px]"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>

        {/* §04 — THE EMBED. The link is not optional: it is what makes the badge checkable. */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">How to place one</h2>
          <pre
            aria-label="Badge embed code"
            className="scroll-aware-x m-0 mt-6 overflow-x-auto border border-rule-faint p-4 font-mono text-xs leading-[1.6] text-fg-caption"
          >
            {embed}
          </pre>
        </section>

        {/*
          §05 — AWARDS

          One line, and it is an uncertainty statement rather than a policy: with this many
          neighbouring ranks inside each other's intervals, an award would be a trophy for a
          difference the instrument cannot see.
        */}
        <section className={cn(WRAP, "pt-20")}>
          <h2 className="text-d4 font-medium text-fg">No awards yet</h2>
          <p className="mt-4 max-w-[52ch] text-md text-fg-secondary">
            {pct(tied / Math.max(1, brands.length - 1))} of neighbouring ranks are too close to
            call.
          </p>
        </section>

        <section className={cn(WRAP, "mt-20 border-t border-rule pt-4")}>
          {/* The status itself is in the hero readout, in the flag colour, above the fold. This
              is the way to the rule behind it, not a second reading of it. */}
          <Link
            href="/methodology#gates"
            className="readout flex items-baseline justify-between gap-4 text-rd text-fg-caption hover:text-fg"
          >
            <span>THE PUBLICATION GATES</span>
            <span aria-hidden>→</span>
          </Link>
        </section>
      </div>
    </PageShell>
  );
}
