import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Breadcrumb,
  Callout,
  ChartFrame,
  DeltaFlag,
  MetricCell,
  PageShell,
  PlatformChip,
  ProvenanceStamp,
  SectionHead,
  ShareBar,
} from "@/components";
import { RecordCard } from "@/components/ledger/RecordCard";
import { TextReveal } from "@/components/motion/TextReveal";
import { PRODUCT_NAMING_NOTE } from "@/lib/corpus/catalog";
import {
  PLATFORM_VAR,
  REASON_LABEL,
  REASON_OWNER,
  count,
  indexLabel,
  ordinal,
  pct,
  signedPts,
} from "@/lib/format";
import { getBenchmark, getLedger, getPlatformRecord, overlaps } from "@/lib/metrics";

/** The six terms a decision function weighs, with the plain-language gloss for each. */
const WEIGHTS = [
  ["fit", "Fit", "requirement match"],
  ["price", "Price", "budget fit"],
  ["evidence", "Evidence", "documented record"],
  ["availability", "Availability", "purchasable now"],
  ["style", "Style", "appearance"],
  ["brand", "Brand", "familiarity"],
] as const;

export function generateStaticParams() {
  return getBenchmark().platforms.map((record) => ({ slug: record.platform.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const record = getPlatformRecord(slug);
  if (!record) return { title: "AI assistant not found" };

  const { meta } = getBenchmark();
  const leader = record.shares[0]!;

  return {
    title: `How ${record.platform.name} decides`,
    description: `${record.platform.name} gives no answer in ${pct(record.noDecisionRate)} of ${meta.category.toLowerCase()} questions, breaks something the shopper asked for in ${pct(record.invalidRate)} of its picks, and gives the same answer again ${pct(record.stability, 0)} of the time. It picks ${leader.brand.name} most often. This is the assistant as a shopper meets it, not a score for a model. Example data, version ${meta.version}.`,
  };
}

export default async function PlatformPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const record = getPlatformRecord(slug);
  if (!record) notFound();

  const benchmark = getBenchmark();
  const { meta, brands, platforms, overall } = benchmark;
  const platform = record.platform;

  const benchmarkOf = new Map(brands.map((entry) => [entry.brand.id, entry]));
  const others = platforms.filter((entry) => entry.platform.id !== platform.id);

  // Over/under-index against the cross-platform ranking. The separability flag compares intervals
  // rather than asserting a test: the platform subset is nested inside the overall corpus, so the
  // two estimates are not independent and the comparison is descriptive by construction.
  const rows = record.shares.map((entry, index) => {
    const base = benchmarkOf.get(entry.brand.id)!;
    return {
      entry,
      base,
      rank: index + 1,
      delta: entry.share - base.choice.share,
      separable: !overlaps(entry.interval, base.choice.interval),
    };
  });
  const mostOver = rows.reduce((best, row) => (row.entry.index > best.entry.index ? row : best));
  const mostUnder = rows.reduce((worst, row) => (row.entry.index < worst.entry.index ? row : worst));
  const rankChanges = rows.filter((row) => row.rank !== row.base.rank).length;

  // Rank among the five surfaces on each failure mode, separately. Position on one says nothing
  // about position on the others, which is the entire point of reporting three.
  const hedgeRank =
    [...platforms].sort((a, b) => a.noDecisionRate - b.noDecisionRate)
      .findIndex((entry) => entry.platform.id === platform.id) + 1;
  const invalidRank =
    [...platforms].sort((a, b) => a.invalidRate - b.invalidRate)
      .findIndex((entry) => entry.platform.id === platform.id) + 1;
  const stabilityRank =
    [...platforms].sort((a, b) => b.stability - a.stability)
      .findIndex((entry) => entry.platform.id === platform.id) + 1;

  // Divergence from the five-surface average weight. The absolute weights say what a surface
  // presses on; the divergence says what makes it different from every other surface, which is the
  // sentence a journalist can actually use.
  const divergence = WEIGHTS.map(([key, label]) => ({
    label,
    diff:
      platform.weights[key] -
      platforms.reduce((sum, entry) => sum + entry.platform.weights[key], 0) / platforms.length,
  }));
  const leansOn = divergence.reduce((best, entry) => (entry.diff > best.diff ? entry : best));
  const leansOff = divergence.reduce((worst, entry) => (entry.diff < worst.diff ? entry : worst));

  const heaviest = WEIGHTS.reduce((best, entry) =>
    platform.weights[entry[0]] > platform.weights[best[0]] ? entry : best,
  );
  const lightest = WEIGHTS.reduce((worst, entry) =>
    platform.weights[entry[0]] < platform.weights[worst[0]] ? entry : worst,
  );

  const topReason = record.topReasons[0];

  // Three outcomes, deliberately. A page showing only clean wins would be a brochure for the
  // platform rather than a record of how it behaves.
  const decided = getLedger({ platform: platform.id, outcome: "decision" }, 1)[0];
  const hedged = getLedger({ platform: platform.id, outcome: "no-decision" }, 1)[0];
  const invalid = getLedger({ platform: platform.id, outcome: "invalid" }, 1)[0];
  const samples = [decided, hedged, invalid].filter(Boolean);

  return (
    <PageShell current="platforms">
      {/* --- Headline -------------------------------------------------------- */}
      <section className="band band--tight frame">
        <Breadcrumb
          trail={[
            { label: "AI assistants", href: "/platforms" },
            { label: meta.category, href: "/index" },
            { label: platform.name },
          ]}
        />

        <div
          className="split"
          style={{ "--split-a": "1.1fr", "--split-b": "0.9fr", marginBlockStart: "var(--space-6)" } as React.CSSProperties}
        >
          <div>
            <TextReveal className="display-1" lines={[{ text: platform.name }]} delay={0.08} />
            <p className="lead measure" style={{ marginBlockStart: "var(--space-5)" }}>
              {platform.temperament}
            </p>
          </div>

          <div className="stack" style={{ "--stack-gap": "var(--space-3)" } as React.CSSProperties}>
            <span className="metric__label">Decisions recorded</span>
            <span className="figure" style={{ fontSize: "var(--step-5)" }}>
              {count(record.decisionCount)}
            </span>
            <span className="mono" style={{ color: "var(--fg-subtle)" }}>
              {count(record.evaluationCount)} tests · sample size {count(record.effectiveN)}
            </span>
            <div className="chip-group">
              <PlatformChip id={platform.id} name={platform.name} note={platform.surface} />
              <span className="flag">version we saw {platform.modelSnapshot}</span>
            </div>
            <ProvenanceStamp />
          </div>
        </div>
      </section>

      {/* --- Three failure modes, three denominators ------------------------- */}
      <section className="frame">
        <div className="metrics">
          <MetricCell
            label="No answer"
            value={pct(record.noDecisionRate)}
            note="Answers without picking one"
            interval={`${ordinal(hedgeRank)} of ${meta.platformCount} assistants · lower is better`}
          />
          <MetricCell
            label="Bad picks"
            value={pct(record.invalidRate)}
            note="Picks what the shopper ruled out"
            interval={`${ordinal(invalidRank)} of ${meta.platformCount} assistants · lower is better`}
          />
          <MetricCell
            label="Consistency"
            value={pct(record.stability, 0)}
            note="Gives the same answer again"
            interval={`${ordinal(stabilityRank)} of ${meta.platformCount} assistants · higher is better`}
          />
          <MetricCell
            label="Valid picks"
            value={count(record.decisionCount)}
            note="Picked one, and it met the requirements"
            interval={`of ${count(record.evaluationCount)} tests`}
          />
        </div>
      </section>

      {/* --- The caveat that governs every figure above ---------------------- */}
      <section className="band band--tight frame">
        <Callout label="We name the assistant, not the model" tone="limit">
          Everything on this page describes <strong>{platform.name} as a shopper meets it</strong>:
          the {platform.surface.toLowerCase()}, over the window recorded in the strip at the top of
          the page. The label <span className="mono">{platform.modelSnapshot}</span> is our name for
          the version we saw. It is <strong>not</strong> a model version, and nothing here is a
          score for a model. We cannot see which model answered, whether different questions went to
          different models, what instructions or search layer sat in front of it, or what changed
          behind the scenes between runs. Passing any of that off as a model result is exactly what
          this benchmark is built to refuse. We name the assistant, and the assistant is all we
          claim.
        </Callout>
      </section>

      {/* --- Temperament ----------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>What {platform.name} <em>weighs</em></>}
          deck={`Read from what carried each decision, not from asking the assistant to explain itself. ${platform.name} puts ${pct(platform.weights[heaviest[0]], 0)} of the decision on ${heaviest[1].toLowerCase()} and ${pct(platform.weights[lightest[0]], 0)} on ${lightest[1].toLowerCase()}.`}
          note="These add up to 100% for one assistant. They describe what we saw; they are not a setting anyone published."
        />

        <div className="split" style={{ "--split-a": "0.85fr", "--split-b": "1.15fr" } as React.CSSProperties}>
          <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
            <p className="body">
              A weight is how much one thing counted across {count(record.decisionCount)} valid
              picks by this assistant. It answers &ldquo;what would have had to change for a
              different product to win here&rdquo;, which is something a brand team can act on,
              unlike an assistant&rsquo;s own account of itself.
            </p>

            <p className="body">
              Against the average of all five assistants, {platform.name} leans hardest on{" "}
              {leansOn.label.toLowerCase()} ({signedPts(leansOn.diff)} points of the decision) and
              least on {leansOff.label.toLowerCase()} ({signedPts(leansOff.diff)} points). That
              difference is the assistant, not the category.
            </p>

            <div className="checks">
              <div className="check">
                <span className="check__mark" aria-hidden="true">
                  DC
                </span>
                <span>Decisiveness: how readily it picks one</span>
                <span className="check__code">{platform.decisiveness.toFixed(2)}</span>
              </div>
              <div className="check">
                <span className="check__mark" aria-hidden="true">
                  RC
                </span>
                <span>Requirement care: how reliably it respects what the shopper asked for</span>
                <span className="check__code">{platform.constraintCare.toFixed(2)}</span>
              </div>
              <div className="check">
                <span className="check__mark" aria-hidden="true">
                  VL
                </span>
                <span>Volatility: how much the answer moves when you ask again</span>
                <span className="check__code">{platform.volatility.toFixed(2)}</span>
              </div>
            </div>

            <p className="body micro" style={{ textTransform: "none", letterSpacing: 0 }}>
              These three are descriptions on a 0–1 scale. We publish them because they line up with
              the measured rates, not because they replace them. The four numbers at the top of the
              page are the measured ones, and those are what to quote.
            </p>
          </div>

          <ChartFrame
            title={`${platform.name}: what counts toward the decision`}
            aside={<span className="flag flag--mark">weighs most: {heaviest[1]}</span>}
            caption={{
              n: record.effectiveN,
              interval:
                "no margin of error: a weight describes behaviour, not an estimated rate",
              method: meta.version,
              extra: [`${count(record.decisionCount)} valid decisions by this assistant`],
            }}
          >
            <ShareBar
              labelWidth="7.5rem"
              digits={0}
              rows={WEIGHTS.map(([key, label, gloss]) => ({
                key,
                label,
                value: platform.weights[key],
                mark: key === heaviest[0],
                note: gloss,
              }))}
            />
          </ChartFrame>
        </div>
      </section>

      {/* --- Ranking vs the cross-platform ranking --------------------------- */}
      <section className="band" data-surface="dark">
        <SectionHead
          title={<>The ranking {platform.name} produces</>}
          deck={`${rankChanges} of ${rows.length} brands sit in a different place here than in the overall index. ${mostOver.entry.brand.name} is picked ${mostOver.entry.index.toFixed(2)}× as often here as it is overall; ${mostUnder.entry.brand.name} ${mostUnder.entry.index.toFixed(2)}×.`}
          note="Index is the pick rate here divided by the brand’s overall pick rate. 1.00 means no difference."
        />

        <ChartFrame
          title={`Pick rate on ${platform.name} against the overall index`}
          caption={{
            n: record.effectiveN,
            interval: "margin of error on every pick rate, in both columns",
            method: meta.version,
            extra: [
              "a difference is only called when the two margins of error do not overlap",
              "the two samples overlap each other, so read any call here as descriptive",
            ],
          }}
        >
          <table role="table" className="dt">
            <caption className="visually-hidden">
              Pick rate on this AI assistant with its margin of error, the overall pick rate, the
              difference, and how much better or worse than usual each brand does here
            </caption>
            <thead>
              <tr>
                <th scope="col">Rank / brand</th>
                <th scope="col">On {platform.name}</th>
                <th scope="col">Overall</th>
                <th scope="col">Difference</th>
                <th scope="col">Index</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.entry.brand.id}>
                  <td>
                    <Link className="dt__link" href={`/brands/${row.entry.brand.slug}`}>
                      <span className="dt__rank">{String(row.rank).padStart(2, "0")}</span>
                      <strong>{row.entry.brand.name}</strong>
                    </Link>
                    {row.rank !== row.base.rank && (
                      <span className="dt__sub">
                        {row.rank < row.base.rank ? "↑" : "↓"} from rank{" "}
                        {String(row.base.rank).padStart(2, "0")} overall
                      </span>
                    )}
                  </td>
                  <td>
                    <span className="dt__share">{pct(row.entry.share)}</span>
                    <span className="dt__sub">
                      {pct(row.entry.interval.lo)}–{pct(row.entry.interval.hi)}
                    </span>
                  </td>
                  <td>
                    <span className="tnum">{pct(row.base.choice.share)}</span>
                    <span className="dt__sub">
                      {pct(row.base.choice.interval.lo)}–{pct(row.base.choice.interval.hi)}
                    </span>
                  </td>
                  <td>
                    <DeltaFlag
                      value={row.delta}
                      significant={row.separable}
                      halfWidth={row.entry.interval.halfWidth}
                      window="vs index"
                    />
                  </td>
                  <td>
                    <span className="dt__share">{row.entry.index.toFixed(2)}×</span>
                    <span className="dt__sub">{indexLabel(row.entry.index)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ChartFrame>

        <p className="body measure" style={{ marginBlockStart: "var(--space-6)" }}>
          A brand that looks steady in the overall index can be hiding a big gap underneath. This
          table is why the index is published with the split by assistant attached, rather than as
          a single number.
        </p>
      </section>

      {/* --- The three failure modes, framed --------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>Three ways it goes wrong. <em>No single score.</em></>}
          deck="Giving no answer, breaking a requirement and answering differently on a re-run are counted out of three different totals, and they go wrong for three different reasons. Rolling them into one score would hide the only findings worth publishing."
          note="Failed runs are reported separately again, and count toward none of these three."
        />

        <div className="split" style={{ "--split-a": "1fr", "--split-b": "1fr" } as React.CSSProperties}>
          <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
            <p className="body">
              <strong>No answer: {pct(record.noDecisionRate)}.</strong> That share of the tests that
              ran ends without a pick, which is {ordinal(hedgeRank)} of {meta.platformCount}{" "}
              assistants on that measure, where lower is better, and{" "}
              {signedPts(record.noDecisionRate - overall.noDecisionRate)} points against the figure
              for all five. Refusing to pick is not an error. We record it as its own outcome
              instead of turning it into a winner. Guessing one would invent picks the shopper never
              saw.
            </p>
            <p className="body">
              <strong>Bad picks: {pct(record.invalidRate)}.</strong> That share of this
              assistant&rsquo;s picks breaks a budget, width, surface or availability requirement
              the shopper stated. That is {ordinal(invalidRank)} of {meta.platformCount}, and lower
              is better. We count these against the assistant and never credit them to the brand
              named. A product picked against something the shopper asked for is not a win.
            </p>
            <p className="body">
              <strong>Consistency: {pct(record.stability, 0)}.</strong> Ask the same question again
              and the same winner comes back that often, {ordinal(stabilityRank)} of{" "}
              {meta.platformCount} and higher being better. Changing its mind is a fact about the
              assistant, not noise to average away, which is why every question runs{" "}
              {meta.repeatCount} times across {meta.variantCount} wordings before we publish
              anything.
            </p>
          </div>

          <ChartFrame
            title="The same three rates, all five assistants"
            caption={{
              n: meta.effectiveN,
              interval: "margin of error on each rate",
              method: meta.version,
              extra: [
                "three different totals: every test · every pick · every repeated cell",
              ],
            }}
          >
            <table role="table" className="dt">
              <caption className="visually-hidden">
                How often each AI assistant gives no answer, makes a bad pick and repeats itself
              </caption>
              <thead>
                <tr>
                  <th scope="col">AI assistant</th>
                  <th scope="col">No answer</th>
                  <th scope="col">Bad picks</th>
                  <th scope="col">Consistency</th>
                </tr>
              </thead>
              <tbody>
                {platforms.map((entry) => {
                  const isThis = entry.platform.id === platform.id;
                  return (
                    <tr key={entry.platform.id}>
                      <td>
                        {isThis ? (
                          <>
                            <strong>{entry.platform.name}</strong>{" "}
                            <span className="flag flag--mark">this assistant</span>
                          </>
                        ) : (
                          <Link className="link-quiet" href={`/platforms/${entry.platform.slug}`}>
                            {entry.platform.name}
                          </Link>
                        )}
                      </td>
                      <td className="tnum">{pct(entry.noDecisionRate)}</td>
                      <td className="tnum">{pct(entry.invalidRate)}</td>
                      <td className="tnum">{pct(entry.stability, 0)}</td>
                    </tr>
                  );
                })}
                <tr>
                  <td>
                    <span className="mono">All five</span>
                  </td>
                  <td className="tnum">{pct(overall.noDecisionRate)}</td>
                  <td className="tnum">{pct(overall.invalidRate)}</td>
                  <td className="tnum">{pct(overall.stability, 0)}</td>
                </tr>
              </tbody>
            </table>
          </ChartFrame>
        </div>
      </section>

      {/* --- Reason codes ---------------------------------------------------- */}
      <section className="band frame">
        <SectionHead
          title={<>The reasons {platform.name} gives</>}
          deck={
            topReason
              ? `Read from what carried each valid decision, never from free text. ${REASON_LABEL[topReason.code]} accounts for ${pct(topReason.share)} of the reasons given here, and the lever behind it belongs to ${REASON_OWNER[topReason.code]}.`
              : "Read from what carried each valid decision, never from free text."
          }
          note="Every reason travels with the team that can do something about it. If a finding only ever comes back as “publish more content”, this is an SEO tool."
        />

        <div className="split" style={{ "--split-a": "1.15fr", "--split-b": "0.85fr" } as React.CSSProperties}>
          <ChartFrame
            title={`What ${platform.name} cited, and how often`}
            caption={{
              n: record.effectiveN,
              interval: "no margin of error: this is a breakdown of the reasons given, not an estimated rate",
              method: meta.version,
              extra: [`${count(record.decisionCount)} valid decisions · a fixed list of reasons`],
            }}
          >
            <ShareBar
              labelWidth="10rem"
              valueWidth="6rem"
              rows={record.topReasons.map((reason, index) => ({
                key: reason.code,
                label: REASON_LABEL[reason.code],
                value: reason.share,
                mark: index === 0,
                note: REASON_OWNER[reason.code],
              }))}
            />
          </ChartFrame>

          <div className="stack" style={{ "--stack-gap": "var(--space-5)" } as React.CSSProperties}>
            <p className="body">
              Reasons come from a fixed list, applied to what actually moved each decision. Anything
              the assistant wrote in its own words is saved with the decision but never added up. An
              assistant&rsquo;s explanation of its own answer is evidence about the explanation, not
              about the decision.
            </p>
            <p className="body">
              Read this against the weights above. The weights say what this assistant leans on
              across every scenario; the reasons say what it cited in the picks it actually made.
              Where the two disagree, the shopping scenarios are doing the work.
            </p>
            <Link className="link" href="/methodology">
              How we assign reasons ↗
            </Link>
          </div>
        </div>
      </section>

      {/* --- Records --------------------------------------------------------- */}
      {samples.length > 0 && (
        <section className="band frame">
          <SectionHead
            title={<>One pick, one no answer, one bad pick</>}
            deck={`Every number on this page comes from records like these. We publish the no answer and the bad pick beside the clean one, because a page of clean picks would be a brochure for ${platform.name} rather than a record of how it behaves.`}
            note="Every record carries the question we asked, what the shopper needed, the shortlist and where the run came from."
          />
          <div className="stack" style={{ "--stack-gap": "var(--space-6)" } as React.CSSProperties}>
            {samples.map((evaluation) => (
              <div key={evaluation!.id}>
                <RecordCard evaluation={evaluation!} compact />
              </div>
            ))}
          </div>
          <div style={{ marginBlockStart: "var(--space-6)" }}>
            <Link className="link" href={`/decisions?platform=${platform.id}`}>
              Every decision from {platform.name} →
            </Link>
          </div>
        </section>
      )}

      {/* --- The other surfaces ---------------------------------------------- */}
      <section className="band" data-surface="dark">
        <SectionHead
          title={<>The other four assistants</>}
          deck="The same shopping scenarios, the same product facts, the same requirements, put to a different decision maker."
        />
        <div className="cards" style={{ "--cols": "4" } as React.CSSProperties}>
          {others.map((entry) => (
            <div key={entry.platform.id}>
              <Link
                className="card"
                href={`/platforms/${entry.platform.slug}`}
                style={{ blockSize: "100%" }}
              >
                <span
                  className="small__name"
                  style={{ "--chip-color": PLATFORM_VAR[entry.platform.id] } as React.CSSProperties}
                >
                  {entry.platform.name}
                </span>
                <span className="card__body">{entry.platform.temperament}</span>
                <span className="card__foot">
                  {pct(entry.noDecisionRate)} no answer · {pct(entry.invalidRate)} bad picks ·{" "}
                  {pct(entry.stability, 0)} consistent
                  <br />
                  picks {entry.shares[0]!.brand.name} most, {pct(entry.shares[0]!.share, 0)}
                </span>
              </Link>
            </div>
          ))}
        </div>
        <div style={{ marginBlockStart: "var(--space-6)" }}>
          <Link className="link" href="/platforms">
            All five side by side →
          </Link>
        </div>
      </section>

      {/* --- Provenance ------------------------------------------------------ */}
      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
        <p className="body" style={{ marginBlockStart: "var(--space-4)", fontSize: "var(--step--1)" }}>
          {PRODUCT_NAMING_NOTE} {platform.name} is the real product we measure. Every number on this
          page is example data, made up to show how this works. None of it reports how{" "}
          {platform.name} actually behaves, or how any model behind it behaves.
        </p>
      </section>
    </PageShell>
  );
}
