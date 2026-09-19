import type { Metadata } from "next";
import Link from "next/link";
import {
  Breadcrumb,
  Callout,
  PageShell,
  ProvenanceStamp,
  SectionHead,
} from "@/components";
import { pct, shortDate } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";

export const metadata: Metadata = {
  title: "Badges—what they say, when they expire, how to check one",
  description:
    "How our rank badges work: what a badge may claim, when it expires, how to check one, and why none can be published yet.",
};

const rules: Array<[string, string]> = [
  [
    "Every badge says what it covers",
    "The category, the country, the dates and the version are part of the picture. A badge that says only “#1” is a marketing asset, not a measurement.",
  ],
  [
    "Every badge expires",
    "Ninety days after the week it describes. The expiry date is drawn into the image, so a screenshot cannot outlive the result behind it.",
  ],
  [
    "Every badge can be checked",
    "It links to the live public record behind it. If the record moves, the badge is wrong and the page says so.",
  ],
  [
    "Payment changes nothing",
    "Who gets a badge follows the measurement. A paying customer cannot buy one, improve one, or block a rival's. Taking part does not change a public score.",
  ],
  [
    "No badge lives forever",
    "We will ask you to take down an expired badge. And an expired badge served from us draws itself as expired rather than as a rank.",
  ],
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

  return (
    <PageShell context="BADGE RULES">
      <section className="band band--tight frame">
        <Breadcrumb trail={[{ label: "Methodology", href: "/methodology" }, { label: "Badges" }]} />
        <div style={{ marginBlockStart: "var(--space-6)" }}>
          <div style={{ marginBlock: "var(--space-5)" }}>
            <h1 className="display-2">
              A badge is a claim.
              <br />
              <em>It has to expire.</em>
            </h1>
          </div>
          <div className="hero__lower">
            <p className="lead measure">
              Rank badges are how a benchmark travels, and how one gets misused. Ours carry what
              they cover, when they expire, and a link to check them. The thing that goes wrong is
              not a brand lying. It is a true badge from 2026 still sitting on a homepage in 2029.
            </p>
            <div className="stack">
              <ProvenanceStamp variant="block" />
            </div>
          </div>
        </div>
      </section>

      {/* --- The gate ---------------------------------------------------------- */}
      <section className="band band--tight frame">
        <Callout label="No badge can be published yet" tone="warn">
          The checks in{" "}
          <Link className="link" href="/methodology#gates">
            how we measure
          </Link>{" "}
          have not passed, and every number on this site is example data made up to show how this
          works. So every badge below is stamped{" "}
          <strong>EXAMPLE DATA — NOT FOR PUBLICATION</strong>. That stamp is drawn into the image
          rather than laid over it, so we cannot quietly drop it.
          Badges become publishable when the measurement earns it, not when a customer asks.
        </Callout>
      </section>

      {/* --- Live badges -------------------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>Every badge, live</>}
          deck={`Each badge is an image drawn at /badge/[brand]. It is made from the current run, so it cannot drift away from the record it points at.`}
          note={`Run ${meta.runId} · version ${meta.version} · would expire ${shortDate(expiry.toISOString())}`}
        />

        <div
          className="grid"
          style={{ "--cols": "3", "--grid-gap": "var(--space-5)" } as React.CSSProperties}
        >
          {brands.map((record) => (
            <div key={record.brand.id}>
              <Link
                href={`/brands/${record.brand.slug}`}
                className="link-quiet"
                aria-label={`${record.brand.name} badge — rank ${record.rank}, ${pct(record.choice.share)} pick rate. Opens the public record.`}
              >
                {/* A plain img: this is our own SVG route, and next/image would rasterise a vector
                    badge that is 2 KB and must stay crisp at any embed size. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/badge/${record.brand.slug}`}
                  alt=""
                  width={340}
                  height={148}
                  style={{ inlineSize: "100%", blockSize: "auto", maxInlineSize: "340px" }}
                />
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* --- Rules -------------------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>What a badge may and may not do</>}
          deck="These are rules, not guidelines. Each one is here because of a specific way rank badges get abused elsewhere."
        />
        <div className="checks">
          {rules.map(([title, body], index) => (
            <div className="check" key={title}>
              <span className="check__mark mono">{String(index + 1).padStart(2, "0")}</span>
              <span>
                <strong>{title}.</strong> <span className="body">{body}</span>
              </span>
              <span />
            </div>
          ))}
        </div>
      </section>

      {/* --- Embed -------------------------------------------------------------- */}
      <section className="band" data-surface="dark">
        <SectionHead
          title={<>How to place one</>}
          deck="The badge has to link to the record. Showing the image without that link is not allowed, because it takes away the reader’s ability to check it."
          note="We also send a Link header pointing at the record. So there is still a way back to it even when the markup loses the link."
        />
        <pre
          className="record__prompt"
          style={{ whiteSpace: "pre", overflowX: "auto" }}
          aria-label="Badge embed code"
        >
          {embed}
        </pre>
      </section>

      {/* --- Awards ------------------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>Why there are no awards yet</>}
          deck="Category awards travel further than badges, and they are a bigger liability. They wait on the same checks, plus one more: four solid weeks we can compare to each other."
        />
        <p className="body measure">
        An award says a result is steady enough to be worth marking. Right now,{" "}
        <strong>
          {pct(
            brands.filter((record, index) => {
              const next = brands[index + 1];
              return next ? record.choice.interval.lo <= next.choice.interval.hi : false;
            }).length / Math.max(1, brands.length - 1),
          )}
        </strong>{" "}
        of neighbouring ranks are too close to call. Handing a trophy to the top of a list whose
          top two cannot be told apart is the fastest way there is to lose the right to publish
          the list at all.
        </p>
      </section>

      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
      </section>
    </PageShell>
  );
}
