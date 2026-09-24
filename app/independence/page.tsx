import type { Metadata } from "next";
import { PageShell } from "@/components/chrome/PageShell";
import { Link } from "@/components/ui/Link";
import { cn } from "@/lib/cn";

/**
 * `/independence` — the promise a competitor cannot copy.
 *
 * Profound can ship a pick-rate metric in a quarter; the research put the measurement gap at one
 * to two quarters and the data gap at years, which is the wrong way round for a moat. What a
 * company selling `$180M to build your AI Marketer` cannot ship is a commitment never to sell the
 * lever it also scores, because that is not a feature, it is a constraint on its own roadmap.
 *
 * This is why the page is prose and rules rather than a figure: it is the one surface on the site
 * that measures nothing. It states obligations, and an obligation is worth exactly what it costs
 * the company that makes it.
 *
 * §8.6 applies — editorial route, no bezel anywhere, hairlines and air.
 */

export const metadata: Metadata = {
  title: "Independence",
  description:
    "CHOSEN sells no ranking manipulation or execution. Brands cannot pay to move a score, and the published index is released whether or not a brand is a customer.",
};

const WRAP = "mx-auto w-full max-w-(--container-shell) px-5";

/** The commitments, each with the thing it costs us — a promise with no cost is marketing. */
const COMMITMENTS: { claim: string; cost: string }[] = [
  {
    /*
     * "We do not sell optimisation" was too broad, and it cost the product without buying any more
     * integrity. The boundary is EXECUTION, not explanation. Telling a brand that it loses
     * max-cushioning decisions to a competitor, that price is not what moves them, and that the
     * loss concentrates among beginners is diagnosis — the brand decides what to do with it, and
     * that is the paid product. Selling the campaign that then moves the score is marking our own
     * homework, and it is the only part a competitor selling optimisation structurally cannot copy.
     */
    claim: "We do not sell ranking manipulation or execution.",
    cost:
      "No content service, no feed tuning, no retainer to move a score we publish. It is the largest revenue line in this category and it is closed to us permanently. We will tell you why you lose; we will never sell you the campaign that fixes it.",
  },
  {
    claim: "A brand cannot pay to move its score.",
    cost: "There is no rate card for rank, placement, inclusion in a cut, or removal from one.",
  },
  {
    claim: "Payment does not decide who is measured.",
    cost:
      "The roster of a category is set by what an assistant actually returns, before anyone is contacted.",
  },
  {
    claim: "The public index publishes either way.",
    cost:
      "A customer's bad quarter is published on the same day and in the same table as anyone else's.",
  },
  {
    claim: "Paying buys more analysis, never a different number.",
    cost:
      "Intelligence answers why a result happened and against whom. The result itself is the published one.",
  },
  {
    claim: "Method changes are versioned in public.",
    cost:
      "Every figure carries the method version that produced it, and a change that moves a number says so rather than quietly restating history.",
  },
  {
    claim: "Sponsored placement is measured apart from organic choice.",
    cost:
      "When an AI assistant carries paid placement, that is a separate series. Blending the two would destroy the only thing being measured.",
  },
];

export default function IndependencePage() {
  return (
    <PageShell>
      <div className="pb-20">
        <section className={cn(WRAP, "pt-14")}>
          <h1 className="max-w-[16ch] text-d2 text-balance text-fg">
            We sell measurement, and nothing that moves it.
          </h1>
          <p className="mt-6 max-w-[62ch] text-lg text-fg-secondary">
            A company that sells the lever cannot hold the scoreboard. Every commitment below is
            listed with what it costs us, because a promise with no cost is a marketing line.
          </p>
        </section>

        <section className={cn(WRAP, "pt-16")}>
          <dl className="border-t border-rule">
            {COMMITMENTS.map((item) => (
              <div
                key={item.claim}
                className="grid grid-cols-12 gap-x-8 gap-y-1 border-b border-rule-faint py-5"
              >
                <dt className="col-span-12 text-md font-medium text-fg lg:col-span-5">
                  {item.claim}
                </dt>
                <dd className="col-span-12 max-w-[58ch] text-sm text-fg-secondary lg:col-span-7">
                  {item.cost}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <section className={cn(WRAP, "pt-16")}>
          <h2 className="max-w-[24ch] text-d4 text-balance text-fg">
            Why this is a structural position and not a preference
          </h2>
          <p className="mt-5 max-w-[62ch] text-md text-fg-secondary">
            Independent measurement exists wherever the party being measured had an incentive to
            report on itself. It is why advertisers stopped accepting networks&rsquo; own audience
            numbers, and it is now written into European law: the Digital Services Act requires the
            largest online services to be audited annually at their own expense, and bars an
            auditor from supplying non-audit services to the same service in the twelve months
            either side.
          </p>
          <p className="mt-4 max-w-[62ch] text-md text-fg-secondary">
            You cannot audit what you also optimise. We would rather be the thing that can.
          </p>
          <p className="mt-6 text-sm text-fg-secondary">
            <Link href="/methodology" underline="hover">
              How the measurement works
            </Link>
            <span className="px-2 text-fg-faint">·</span>
            <Link href="/partners" underline="hover">
              What a brand can buy
            </Link>
          </p>
        </section>
      </div>
    </PageShell>
  );
}
