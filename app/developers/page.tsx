import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumb, Callout, PageShell, ProvenanceStamp, SectionHead } from "@/components";
import {
  API_BASE,
  API_VERSION,
  CACHE_CONTROL,
  DOCS_URL,
  OPENAPI_URL,
  brandPayload,
  brandSlugs,
  envelope,
  errorEnvelope,
  etagFor,
  indexPayload,
  intentsPayload,
  panelEffectiveN,
  platformsPayload,
} from "@/lib/api";
import { count, pct } from "@/lib/format";
import { getBenchmark } from "@/lib/metrics";

export const metadata: Metadata = {
  title: "Developers—the CHOSEN Data API",
  description:
    "The CHOSEN benchmark as data: the response envelope, every endpoint with a real example, the determinism property behind the ETag, the versioning policy, what the API deliberately does not expose, and its licensing status.",
};

/** Pretty JSON, so an example can be read rather than decoded. */
function json(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function Snippet({ label, children }: { label: string; children: string }) {
  return (
    <pre
      className="record__prompt"
      style={{ whiteSpace: "pre", overflowX: "auto" }}
      aria-label={label}
    >
      {children}
    </pre>
  );
}

const envelopeFields: Array<[string, string]> = [
  ["api_version", "The wire contract this body follows. Frozen: see the versioning policy below."],
  ["resource", "Which resource the body is, so a stored response is identifiable without its URL."],
  ["method_version", "The measurement standard that produced the figures. Changes the numbers, never the shape."],
  ["run_id", "The immutable benchmark run. Together with the method version it fixes the bytes."],
  ["window", "The capture window, read off the corpus rather than declared beside it."],
  ["effective_n", "Effective sample size for this response, after the scenario-clustering correction."],
  ["illustrative", "Always true while the benchmark runs on generated pilot data."],
  ["disclaimer", "The caveat, as a string, in the body."],
  ["coverage", "Sample composition: category, market, scenario count, surfaces, variants, repeats, counts."],
  ["links", "Self, documentation, OpenAPI, methodology."],
  ["data", "The payload. Null on an error, which also carries an `error` object."],
];

const notExposed: Array<[string, string]> = [
  [
    "Evaluation records in bulk",
    "There is no /evaluations endpoint. The Decisions pages at /decisions are a browsable audit surface: they exist so any published figure can be traced to the records underneath it, one at a time, by a person checking our work. A bulk export of the same records is a dataset, and a dataset is the licensed product. Shipping it before licensing terms exist would give away the asset and lose control of how it gets republished, in one step.",
  ],
  [
    "Rendered prompts and the scenario matrix",
    "Endpoints report scenario counts and stratum weights, never the prompt text. The matrix is the instrument, and part of it is a rotating holdout set used to detect overfitting. An API that hands out every prompt lets anyone optimise directly against the benchmark, which is the fastest available way to make it stop measuring anything.",
  ],
  [
    "Generator parameters",
    "Each surface has decision weights, brand priors, a decisiveness term and a volatility term. Those are how the pilot corpus was produced. They are not observations about a provider, and publishing them beside real measurements would dress simulation inputs up as findings.",
  ],
  [
    "Anything about purchases",
    "No conversion, no revenue, no attribution, no referral traffic. The funnel's `purchased` stage is present and permanently null, because closing it needs a calibration partner and inferring it would be the exact overreach the failure gates forbid.",
  ],
  [
    "Counterfactual experiment results",
    "The Choice Lab reports effects from preregistered interventions. Those belong to CHOSEN Intelligence, where the design, the exclusions and the multiple-comparison handling can be read alongside the estimate. An effect size served as a bare number over HTTP is an invitation to quote it without any of that.",
  ],
];

const breaking: Array<[string, string]> = [
  ["Renaming or removing any field", "breaking"],
  ["Changing a field's type, or its nullability in either direction", "breaking"],
  ["Adding a field to an existing object", "breaking"],
  ["Changing what a metric means while keeping its name", "breaking"],
  ["Adding a new endpoint under /v1", "additive"],
  ["New figures each run: new run_id, new values, same shape", "not a version change"],
  ["A new method_version, which starts a new series", "not a version change"],
];

export default function Developers() {
  const { meta, brands } = getBenchmark();

  const index = indexPayload();
  const platforms = platformsPayload();
  const intents = intentsPayload();
  const leadSlug = brandSlugs()[0]!;
  const brand = brandPayload(leadSlug)!;

  // The envelope, with the payload elided so the provenance fields are readable on their own.
  const envelopeExample = json({
    ...envelope("index", "/index", null, panelEffectiveN()),
    data: "<the resource payload—every endpoint below shows its own>",
  });

  // Real fragments, built by the same serialisation layer the endpoints use, so nothing on this
  // page can drift from what the API actually returns.
  const indexExample = json(index.brands[0]);
  const qualityExample = json(index.quality);
  const brandExample = json({
    rank: brand.rank,
    brand: brand.brand,
    choice_share: brand.choice_share,
    change: brand.change,
    funnel: brand.funnel,
    platform_split: [brand.platform_split[0]],
    substitution: { ...brand.substitution, to: brand.substitution.to.slice(0, 2) },
  });
  const platformExample = json({
    ...platforms.platforms[0],
    shares: platforms.platforms[0]!.shares.slice(0, 1),
    top_reasons: platforms.platforms[0]!.top_reasons.slice(0, 2),
  });
  const intentExample = json({
    ...intents.intents[0],
    shares: intents.intents[0]!.shares.slice(0, 2),
  });
  const errorExample = json(
    errorEnvelope("/brands/new-balance", {
      status: 404,
      code: "brand_not_found",
      message: `No measured record for "new-balance" in this benchmark. Measured brands: ${brandSlugs().join(", ")}. A brand absent from the index has not scored zero, it has not been measured.`,
    }),
  );

  const headers = [
    `$ curl -sSI ${API_BASE}/index`,
    "",
    "HTTP/2 200",
    "content-type: application/json; charset=utf-8",
    `cache-control: ${CACHE_CONTROL}`,
    `etag: ${etagFor("index")}`,
    `link: <${OPENAPI_URL}>; rel="service-desc", <${DOCS_URL}>; rel="describedby"`,
  ].join("\n");

  const endpoints: Array<{
    path: string;
    dark: boolean;
    title: string;
    deck: string;
    note: string;
    example: string;
    caption: string;
    extra?: { example: string; caption: string };
  }> = [
    {
      path: "/index",
      dark: false,
      title: "The ranked benchmark",
      deck:
        "One entry per measured brand: Choice Share with its interval, the four supporting metrics, the trailing change with the smallest change this panel could have called, and whether the brand is separable at 95% from the one below it.",
      note: `${brands.length} entries · panel effective n ${count(meta.effectiveN)}`,
      example: indexExample,
      caption: "data.brands[0], verbatim.",
      extra: {
        example: qualityExample,
        caption:
          "data.quality. Reported separately and never folded into a headline share.",
      },
    },
    {
      path: "/brands/{slug}",
      dark: true,
      title: "One brand's full record",
      deck:
        "Headline figures, the mention to choice funnel, splits by surface and by buyer situation, controlled reason codes on both sides of the decision, who takes the decisions this brand loses, twelve weeks of history, and the synthetic product specimens behind the scores.",
      note: `Slugs: ${brandSlugs().join(", ")}`,
      example: brandExample,
      caption: `A fragment of /brands/${leadSlug}: the splits, reasons, history and products are omitted here for length.`,
    },
    {
      path: "/platforms",
      dark: false,
      title: "How each surface decides",
      deck:
        "Per surface: how often it refuses to commit, how often the product it committed to breached a stated hard constraint, how repeatable its winner is, and the brand shares it produces with an index against the cross-surface baseline.",
      note: `${platforms.platforms.length} surfaces · a surface is not a model version`,
      example: platformExample,
      caption: "data.platforms[0], trimmed to one share and two reason codes.",
    },
    {
      path: "/intents",
      dark: true,
      title: "The benchmark by buyer situation",
      deck:
        "One record per intent cluster with its scenario count, stratum weight, quality rates and brand shares. This is the endpoint that turns a single headline number into something a brand can act on, because third overall and first in wide-fit is a different problem from third everywhere.",
      note: `${intents.intents.length} clusters · ${meta.scenarioCount} scenarios · prompt text is not exposed`,
      example: intentExample,
      caption: "data.intents[0], trimmed to two shares.",
    },
  ];

  return (
    <PageShell>
      {/* --- Hero ------------------------------------------------------------- */}
      <section className="band band--tight frame">
        <Breadcrumb trail={[{ label: "Developers" }]} />
        <div style={{ marginBlockStart: "var(--space-6)" }}>
          <div style={{ marginBlock: "var(--space-5)" }}>
            <h1 className="display-2">
              A number without
              <br />
              its interval
              <br />
              <em>is not a figure.</em>
            </h1>
          </div>
          <div className="hero__lower">
            <p className="lead measure">
              The benchmark as data, in the same shapes the public index renders and from the same
              computation. Read-only, unauthenticated, and deliberately opinionated about the one
              thing an API makes easiest to lose: a consumer puts a number straight into a chart,
              so every number here arrives as an object that carries its own uncertainty.
            </p>
            <div className="stack">
              <ProvenanceStamp variant="block" />
              <p className="mono" style={{ color: "var(--fg-subtle)" }}>
                {API_BASE} · method {meta.version} · run {meta.runId}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* --- Licensing gate ---------------------------------------------------- */}
      <section className="band band--tight frame">
        <Callout label="Not licensed. This is a demonstration of the interface." tone="warn">
          Every figure this API serves is generated pilot data built to exercise the instrument.
          It is not observed brand performance, there is no licence to use it, and there is no
          contract behind the uptime of these endpoints. Do not publish these numbers, do not
          quote them, and do not build a product on this URL. The{" "}
          <Link className="link" href="/methodology#gates">
            publication gates
          </Link>{" "}
          have not passed. Full status in{" "}
          <Link className="link" href="#licensing">
            licensing
          </Link>
          .
        </Callout>
      </section>

      {/* --- Envelope ---------------------------------------------------------- */}
      <section className="band" data-surface="dark" id="envelope">
        <SectionHead
          title={
            <>
              The caveat is a <em>field</em>, not a footnote
            </>
          }
          deck="Every response, success or error, arrives in the same envelope. Provenance travels in the body rather than in a header, because a header does not survive a proxy, a log line or a copy-paste, and the numbers here are exactly the kind that get pasted."
          note="Identical shape on 200 and on 404, so a consumer never parses two formats"
        />
        <div
          className="grid"
          style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}
        >
          <Snippet label="Response envelope">{envelopeExample}</Snippet>
          <div>
            <table className="dt">
              <caption className="visually-hidden">Envelope fields</caption>
              <thead>
                <tr>
                  <th scope="col">Field</th>
                  <th scope="col">Meaning</th>
                </tr>
              </thead>
              <tbody>
                {envelopeFields.map(([field, description]) => (
                  <tr key={field}>
                    <td>
                      <code className="mono">{field}</code>
                    </td>
                    <td style={{ textAlign: "left" }}>{description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* --- Figures ----------------------------------------------------------- */}
      <section className="band frame" id="figures">
        <SectionHead
          title={<>Every number is an object</>}
          deck="There is no code path in this API that emits a bare float. A figure carries its interval, the effective sample size behind it and the method version that produced it, so a value cannot be separated from the thing that qualifies it by a consumer reading one field."
          note={`95% intervals from a bootstrap that resamples scenario clusters, not individual evaluations`}
        />
        <div
          className="grid"
          style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}
        >
          <Snippet label="Figure shape">{json(index.brands[0]!.choice_share)}</Snippet>
          <div className="prose">
            <p>
              <code className="mono">value</code> is a fraction, never a percentage:{" "}
              {json(index.brands[0]!.choice_share.value)} is{" "}
              {pct(index.brands[0]!.choice_share.value, 2)}.
            </p>
            <p>
              <code className="mono">interval</code> is <strong>null on some figures</strong>, and
              that is a statement rather than an omission. Consideration share, mention share,
              choice conversion, choice stability, constraint accuracy and the cluster-level quality
              rates are not bootstrapped by the measurement layer, so this API does not invent an
              interval for them. Manufacturing one here would mean two implementations of the same
              named metric publishing two different numbers, which is the failure this codebase has
              already had once and pinned a cross-implementation test against.
            </p>
            <p>
              Read a null interval as <strong>unknown uncertainty, never zero uncertainty</strong>.
              Do not draw error bars from it and do not treat the point estimate as exact.
            </p>
            <p>
              <code className="mono">effective_n</code> is scoped to the figure: the whole panel for
              a cross-surface share, that surface&apos;s panel for a platform split, that cluster&apos;s panel
              for an intent split. It is always the clustered figure, which is smaller than the raw
              evaluation count and is the honest one.
            </p>
          </div>
        </div>
      </section>

      {/* --- Endpoints --------------------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties}>
        <SectionHead
          title={<>Five endpoints, GET only</>}
          deck="No authentication, no keys, no quota, no write surface. Any method other than GET returns 405 with an Allow header, because only GET is defined on these routes."
          note={`Base ${API_BASE}`}
        />
        <table className="dt">
          <caption className="visually-hidden">Endpoints</caption>
          <thead>
            <tr>
              <th scope="col">Endpoint</th>
              <th scope="col">Returns</th>
              <th scope="col">Records</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>
                <code className="mono">GET /index</code>
              </td>
              <td style={{ textAlign: "left" }}>The ranked benchmark and panel quality</td>
              <td className="tnum">{brands.length}</td>
            </tr>
            <tr>
              <td>
                <code className="mono">GET /brands/{"{slug}"}</code>
              </td>
              <td style={{ textAlign: "left" }}>One brand&apos;s full record</td>
              <td className="tnum">1</td>
            </tr>
            <tr>
              <td>
                <code className="mono">GET /platforms</code>
              </td>
              <td style={{ textAlign: "left" }}>How each surface decides</td>
              <td className="tnum">{platforms.platforms.length}</td>
            </tr>
            <tr>
              <td>
                <code className="mono">GET /intents</code>
              </td>
              <td style={{ textAlign: "left" }}>The benchmark by buyer situation</td>
              <td className="tnum">{intents.intents.length}</td>
            </tr>
            <tr>
              <td>
                <code className="mono">GET /openapi.json</code>
              </td>
              <td style={{ textAlign: "left" }}>
                The OpenAPI 3.1 document, generated from the running code
              </td>
              <td className="tnum">1</td>
            </tr>
          </tbody>
        </table>
        <p className="body measure" style={{ marginBlockStart: "var(--space-5)" }}>
          There are no <code className="mono">Access-Control-Allow-Origin</code> headers, and that
          is deliberate. These figures are illustrative and unlicensed; making them fetchable
          straight into a third-party page from a browser is precisely how illustrative data
          escapes into a public claim. Read the{" "}
          <a className="link" href={OPENAPI_URL}>
            OpenAPI document
          </a>{" "}
          if you want the contract in machine-readable form.
        </p>
      </section>

      {/* --- Endpoint detail --------------------------------------------------- */}
      {endpoints.map((endpoint) => (
        <section
          className={endpoint.dark ? "band" : "band frame"}
          data-surface={endpoint.dark ? "dark" : undefined}
          key={endpoint.path}
        >
          <SectionHead
            title={<>{endpoint.title}</>}
            deck={endpoint.deck}
            note={endpoint.note}
          />
          <Snippet label={`Example response for ${endpoint.path}`}>{endpoint.example}</Snippet>
          <p className="micro" style={{ marginBlockStart: "var(--space-3)" }}>
            {endpoint.caption}
          </p>
          {endpoint.extra && (
            <>
              <Snippet label={`Second example for ${endpoint.path}`}>
                {endpoint.extra.example}
              </Snippet>
              <p className="micro" style={{ marginBlockStart: "var(--space-3)" }}>
                {endpoint.extra.caption}
              </p>
            </>
          )}
        </section>
      ))}

      {/* --- Errors ------------------------------------------------------------ */}
      <section className="band frame" id="errors">
        <SectionHead
          title={<>A missing brand is a 404 with a body</>}
          deck="An unknown slug does not return an empty 200 and it does not return an empty array. Both of those read as a measured zero, and a brand we have not measured has not scored zero. The status line says it, a code you can branch on says it, and the message says it in words."
          note="405 on any method other than GET, with an Allow header · no 5xx path: the corpus is computed, not fetched"
        />
        <Snippet label="404 response">{errorExample}</Snippet>
      </section>

      {/* --- Determinism ------------------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties} id="determinism">
        <SectionHead
          title={
            <>
              The ETag is a real promise, <em>not a hash of the bytes</em>
            </>
          }
          deck="A benchmark run is immutable: the same run id under the same method version always produces the same figures. That makes the ETag derivable from provenance rather than from content, and it makes a conditional request a genuine way to ask whether the measurement has moved."
          note={`Strong validator over (api version, method version, run id, resource)`}
        />
        <div
          className="grid"
          style={{ "--cols": "2", "--grid-gap": "var(--space-7)" } as React.CSSProperties}
        >
          <Snippet label="Response headers">{headers}</Snippet>
          <div className="prose">
            <p>
              Each resource gets its own validator, so an unchanged{" "}
              <code className="mono">ETag</code> on <code className="mono">/index</code> means the
              ranked benchmark is byte-identical to the copy you hold. Polling on a schedule and
              comparing ETags is the intended way to watch for a new run.
            </p>
            <p>
              The property holds only because the wire format is frozen. If{" "}
              <code className="mono">{API_VERSION}</code> could change shape underneath you, a
              validator built from provenance would be a lie, since the same run could serialise two
              ways. A changed serialisation is a new version, which is why the freeze below is a
              precondition for this section rather than a separate policy.
            </p>
            <p>
              <code className="mono">Cache-Control</code> follows from the same fact. A published run
              does not change, and the figures are revised on a weekly cycle, so shared caches are
              told to hold for a day and to serve stale for a week while they revalidate.
            </p>
          </div>
        </div>
      </section>

      {/* --- Versioning -------------------------------------------------------- */}
      <section className="band frame" id="versioning">
        <SectionHead
          title={
            <>
              <code className="mono">/{API_VERSION}</code> is frozen
            </>
          }
          deck="A version is never edited in place. Anything that could break a consumer becomes /v2, served alongside, and the schemas in the OpenAPI document are closed with additionalProperties: false, which means even adding a field is a breaking change here. That is the cost of a strict contract and we would rather pay it than surprise someone."
          note="api_version changes the shape · method_version changes the numbers · run_id changes the values"
        />
        <div className="checks">
          {breaking.map(([change, verdict]) => (
            <div className={verdict === "breaking" ? "check" : "check check--pass"} key={change}>
              <span className="check__mark mono" aria-hidden="true">
                {verdict === "breaking" ? "v2" : verdict === "additive" ? "v1" : "—"}
              </span>
              <span>
                <strong>{change}.</strong>{" "}
                <span className="body">
                  {verdict === "breaking"
                    ? "Breaking. Becomes a new version path."
                    : verdict === "additive"
                      ? "Additive. Allowed inside this version."
                      : "Not a version change at all."}
                </span>
              </span>
              <span />
            </div>
          ))}
        </div>
        <p className="body measure" style={{ marginBlockStart: "var(--space-6)" }}>
          A new <code className="mono">method_version</code> starts a new series rather than
          rewriting the old one. That is visible in the data: each point in a brand&apos;s history
          carries the method version it ran under and flags the week the standard changed, so a
          consumer can see that a comparison crosses a boundary instead of silently making it.
        </p>
        <p className="body measure" style={{ marginBlockStart: "var(--space-4)" }}>
          There is no deprecation clock running, because nothing depends on this yet and promising
          a retirement window we are not contractually bound to would be theatre. Retirement terms
          arrive with licensing.
        </p>
      </section>

      {/* --- Not exposed ------------------------------------------------------- */}
      <section className="band" style={{ background: "var(--bg-sunken)" } as React.CSSProperties} id="not-exposed">
        <SectionHead
          title={
            <>
              What this API <em>will not</em> give you
            </>
          }
          deck="Each of these is a decision with a reason, not a gap in the roadmap. An API page that lists only what it serves is a brochure."
        />
        <div
          className="stack"
          style={{ "--stack-gap": "var(--space-4)" } as React.CSSProperties}
        >
          {notExposed.map(([label, body]) => (
            <div key={label}>
              <Callout label={label} tone="limit">
                {body}
              </Callout>
            </div>
          ))}
        </div>
        <p className="body measure" style={{ marginBlockStart: "var(--space-6)" }}>
          The decisions stay open at{" "}
          <Link className="link" href="/decisions">
            /decisions
          </Link>
          , including the tests where an assistant gave no answer and the ones where it made a bad
          pick. Anyone can check any published figure against the records under it. That is an
          audit trail, and an audit trail is a different artefact from a dataset dump.
        </p>
      </section>

      {/* --- Licensing --------------------------------------------------------- */}
      <section className="band" data-surface="mark" id="licensing">
        <SectionHead
          title={<>There is no licence yet</>}
          deck="CHOSEN Data is the layer that gets licensed once the benchmark has earned enough trust to be worth paying for. It has not. What exists today is the interface, built and served so the contract can be reviewed before there is anything real behind it."
          note={`${count(meta.evaluationCount)} evaluations · ${count(meta.validDecisionCount)} valid decisions · all illustrative`}
        />
        <div className="cards" style={{ "--cols": "3" } as React.CSSProperties}>
          <div className="card">
            <span className="card__title">Demonstration only</span>
            <span className="card__body">
              Generated pilot data, no licence, no key, no quota, no availability commitment. The
              numbers must not be published, cited, resold or acted on as a measurement of any real
              brand.
            </span>
          </div>
          <div className="card">
            <span className="card__title">Licensing waits on publication</span>
            <span className="card__body">
              Nothing here is licensed until the publication gates pass and observed runs replace
              the pilot corpus. Selling access to illustrative figures would sell the one asset this
              company has.
            </span>
          </div>
          <div className="card">
            <span className="card__title">A licence buys access, never a score</span>
            <span className="card__body">
              Paying customers cannot change public benchmark prompts, weights or inclusion, and
              cannot suppress a competitor. That rule predates this API and does not bend for it.
            </span>
          </div>
        </div>
        <p className="body measure" style={{ marginBlockStart: "var(--space-6)" }}>
          If you want to be told when this becomes real, write to{" "}
          <a className="link" href="mailto:research@chosen.ai?subject=CHOSEN%20Data%20API">
            research@chosen.ai
          </a>
          . If you want to check the instrument in the meantime, the{" "}
          <Link className="link" href="/methodology">
            methodology
          </Link>{" "}
          is the honest version of this page.
        </p>
      </section>

      <section className="band band--tight frame">
        <ProvenanceStamp variant="block" />
      </section>
    </PageShell>
  );
}
