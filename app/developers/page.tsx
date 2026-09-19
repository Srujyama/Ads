import type { Metadata } from "next";
import Link from "next/link";
import { Callout, PageShell, SectionHead } from "@/components";
import { Disclosure } from "@/components/editorial/Disclosure";
import { Band, Grid, Stack } from "@/components/layout";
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
    "The CHOSEN benchmark as data: five GET endpoints, one worked example, the envelope that carries provenance in the body, the determinism behind the ETag, and the versioning freeze.",
};

/** Pretty JSON, so an example can be read rather than decoded. */
function json(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

/**
 * `margin: 0` is load-bearing. A `pre` keeps the browser's own 1em block margin, which used to
 * collapse into whatever sat above it; inside a Band it would instead *add* to the gap. The
 * container owns the rhythm, so the snippet states none of its own.
 */
function Snippet({
  label,
  wrap = false,
  children,
}: {
  label: string;
  /** For a body whose long string is the point: `disclaimer` clipped at the column edge is the
      exact failure this page argues against. Everything else keeps its columns and scrolls. */
  wrap?: boolean;
  children: string;
}) {
  return (
    <pre
      className="record__prompt"
      style={{
        whiteSpace: wrap ? "pre-wrap" : "pre",
        overflowX: "auto",
        overflowWrap: wrap ? "anywhere" : undefined,
        margin: 0,
      }}
      aria-label={label}
    >
      {children}
    </pre>
  );
}

const envelopeFields: Array<[string, string]> = [
  ["api_version", "The wire contract this body follows. Frozen: see the versioning promise below."],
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

const notExposed: Array<[string, string, string]> = [
  [
    "Evaluation records in bulk",
    "There is no /evaluations endpoint. A dataset is the licensed product.",
    "The Decisions pages are a browsable audit surface: they exist so any published figure can be traced to the records underneath it, one at a time, by a person checking our work. A bulk export of the same records is a dataset, and shipping it before licensing terms exist would give away the asset and lose control of how it gets republished, in one step.",
  ],
  [
    "Rendered prompts and the scenario matrix",
    "Scenario counts and stratum weights, never the prompt text.",
    "The matrix is the instrument, and part of it is a rotating holdout set used to detect overfitting. An API that hands out every prompt lets anyone optimise directly against the benchmark, which is the fastest available way to make it stop measuring anything.",
  ],
  [
    "Generator parameters",
    "The decision weights, brand priors and volatility terms behind the pilot corpus.",
    "Each surface has decision weights, brand priors, a decisiveness term and a volatility term. Those are how the pilot corpus was produced. They are not observations about a provider, and publishing them beside real measurements would dress simulation inputs up as findings.",
  ],
  [
    "Anything about purchases",
    "No conversion, no revenue, no attribution, no referral traffic.",
    "The funnel's `purchased` stage is present and permanently null, because closing it needs a calibration partner and inferring it would be the exact overreach the failure gates forbid.",
  ],
  [
    "Counterfactual experiment results",
    "Choice Lab effects are reported where their design can be read beside them.",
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
    data: "<the resource payload—/index returns the ranked brands and panel quality>",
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
    `$ curl -sS ${API_BASE}/index`,
    "",
    "HTTP/2 200",
    "content-type: application/json; charset=utf-8",
    `cache-control: ${CACHE_CONTROL}`,
    `etag: ${etagFor("index")}`,
    `link: <${OPENAPI_URL}>; rel="service-desc", <${DOCS_URL}>; rel="describedby"`,
  ].join("\n");

  /**
   * One row per endpoint, driving both the list and the disclosure under it.
   *
   * `returns` is deliberately short: below 62rem a `.dt` cell is `white-space: nowrap` inside a
   * horizontally scrolling table, so a paragraph in a cell becomes a paragraph you scroll sideways
   * through. The sentence that needs room is `detail`, which sits in the open disclosure instead.
   */
  const endpoints: Array<{
    path: string;
    returns: string;
    records: number;
    note: string;
    detail: string;
    examples: Array<{ example: string; caption: string }>;
  }> = [
    {
      path: "/index",
      returns: "The ranking, with panel quality beside it",
      records: brands.length,
      note: `${brands.length} brands · panel effective n ${count(meta.effectiveN)}`,
      detail:
        "One entry per measured brand: Choice Share with its interval, the four supporting metrics, the trailing change beside the smallest change this panel could have called, and whether the brand is separable at 95% from the one below it. Refusals, constraint breaches and repeatability ride alongside in data.quality, never folded into a headline share.",
      examples: [
        { example: indexExample, caption: "data.brands[0], verbatim." },
        { example: qualityExample, caption: "data.quality, verbatim." },
      ],
    },
    {
      path: "/brands/{slug}",
      returns: "One brand end to end",
      records: 1,
      note: `Slugs: ${brandSlugs().join(", ")}`,
      detail:
        "Headline figures, the mention-to-choice funnel, splits by surface and by buyer situation, controlled reason codes on both sides of the decision, who takes the decisions this brand loses, twelve weeks of history, and the synthetic product specimens behind the scores.",
      examples: [
        {
          example: brandExample,
          caption: `A fragment of /brands/${leadSlug}: the splits, reason codes, history and product specimens are omitted here for length.`,
        },
      ],
    },
    {
      path: "/platforms",
      returns: "How each surface decides",
      records: platforms.platforms.length,
      note: `${platforms.platforms.length} surfaces · a surface is not a model version`,
      detail:
        "Per surface: how often it refuses to commit, how often the product it committed to breached a stated hard constraint, how repeatable its winner is, and the brand shares it produces with an index against the cross-surface baseline.",
      examples: [
        {
          example: platformExample,
          caption: "data.platforms[0], trimmed to one share and two reason codes.",
        },
      ],
    },
    {
      path: "/intents",
      returns: "The benchmark by buyer situation",
      records: intents.intents.length,
      note: `${intents.intents.length} clusters · ${meta.scenarioCount} scenarios · prompt text is not exposed`,
      detail:
        "One record per intent cluster with its scenario count, stratum weight, quality rates and brand shares. This is the endpoint that turns a single headline number into something a brand can act on, because third overall and first in wide-fit is a different problem from third everywhere.",
      examples: [{ example: intentExample, caption: "data.intents[0], trimmed to two shares." }],
    },
  ];

  return (
    <PageShell>
      {/* --- Hero ------------------------------------------------------------- */}
      <Band pad="tight" gap={6}>
        <Stack gap={5}>
          <div>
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
              The benchmark as data: five GET endpoints, no key, no quota. Every number arrives as
              an object carrying its own interval and sample size, because an API makes nothing
              easier to lose than the uncertainty around a figure.
            </p>
            <Stack>
              {/* The base URL, and nothing else. The version and the run id that used to follow
                  it are in the footer of every page on the site. */}
              <p className="mono mono--quiet">{API_BASE}</p>
            </Stack>
          </div>
        </Stack>
        {/* The warning belongs in the first band: a stranger reading only the first screen has to
            leave with it. */}
        <Callout label="Not licensed. This is a demonstration of the interface." tone="warn">
          Every figure this API serves is generated pilot data built to exercise the instrument,
          not observed brand performance. Do not publish it, quote it, or build on this URL: there
          is no licence and no uptime commitment, and the{" "}
          <Link className="link" href="/methodology#gates">
            publication gates
          </Link>{" "}
          have not passed.
        </Callout>
      </Band>

      {/* --- Endpoints --------------------------------------------------------- */}
      <Band surface="sunken" width="bleed" id="endpoints">
        <SectionHead
          title={<>Five endpoints, GET only</>}
          deck="No authentication, no keys, no quota, no write surface. Any method other than GET returns 405 with an Allow header, because only GET is defined on these routes."
          note={`Base ${API_BASE}`}
        />
        <Stack gap={5}>
          {/* `role="table"` because below 62rem `.dt` switches to `display: block` to become its
              own scroll container, which drops the implicit table role in Chrome and WebKit and
              would take `scope` and the caption down with it. */}
          <table className="dt" role="table">
            <caption className="visually-hidden">Endpoints</caption>
            <thead>
              <tr>
                <th scope="col">Endpoint</th>
                <th scope="col" style={{ textAlign: "left" }}>
                  Returns
                </th>
                <th scope="col">Records</th>
              </tr>
            </thead>
            <tbody>
              {endpoints.map((endpoint) => (
                <tr key={endpoint.path}>
                  <td>
                    <code className="mono">GET {endpoint.path}</code>
                  </td>
                  <td style={{ textAlign: "left" }}>{endpoint.returns}</td>
                  <td className="tnum">{endpoint.records}</td>
                </tr>
              ))}
              <tr>
                <td>
                  <code className="mono">GET /openapi.json</code>
                </td>
                <td style={{ textAlign: "left" }}>
                  The contract, generated from the running code
                </td>
                <td className="tnum">1</td>
              </tr>
            </tbody>
          </table>
          <p className="body measure">
            There are no <code className="mono">Access-Control-Allow-Origin</code> headers, and
            that is deliberate: making illustrative, unlicensed figures fetchable straight into a
            third-party page from a browser is precisely how they escape into a public claim. The
            machine-readable contract is the{" "}
            <a className="link" href={OPENAPI_URL}>
              OpenAPI 3.1 document
            </a>
            .
          </p>
          <div>
            {endpoints.map((endpoint) => (
              <Disclosure
                key={endpoint.path}
                summary={
                  <>
                    <code className="mono">GET {endpoint.path}</code> — what it returns, with an
                    example
                  </>
                }
                note={endpoint.note}
              >
                <Stack gap={4}>
                  <p className="body measure">{endpoint.detail}</p>
                  {endpoint.examples.map((sample) => (
                    <Stack gap={3} key={sample.caption}>
                      <Snippet label={`Example response for ${endpoint.path}`}>
                        {sample.example}
                      </Snippet>
                      <p className="micro">{sample.caption}</p>
                    </Stack>
                  ))}
                </Stack>
              </Disclosure>
            ))}
          </div>
        </Stack>
      </Band>

      {/* --- The worked example ------------------------------------------------ */}
      <Band surface="dark" width="bleed" id="envelope">
        <SectionHead
          title={
            <>
              The caveat is a <em>field</em>, not a footnote
            </>
          }
          deck="Every response arrives in the same envelope, and every number inside it is an object. Provenance travels in the body rather than in a header, because a header does not survive a proxy, a log line or a copy-paste, and these are exactly the kind of numbers that get pasted."
          note="Identical shape on 200 and on 404, so a consumer never parses two formats"
        />
        <Grid cols={2} gap={7}>
          <Stack gap={3}>
            <Snippet label="Response envelope" wrap>
              {envelopeExample}
            </Snippet>
            <p className="micro">
              A real <code className="mono">GET /index</code> response with the payload elided. The
              disclaimer is a string in the body, not a line on this page.
            </p>
          </Stack>
          <Stack gap={5}>
            <Stack gap={3}>
              <Snippet label="Figure shape">{json(index.brands[0]!.choice_share)}</Snippet>
              <p className="micro">
                <code className="mono">data.brands[0].choice_share</code>. No code path in this API
                emits a bare float; every metric it serves has this shape.
              </p>
            </Stack>
            <div className="prose">
              <p>
                <code className="mono">value</code> is a fraction, never a percentage:{" "}
                {json(index.brands[0]!.choice_share.value)} is{" "}
                {pct(index.brands[0]!.choice_share.value, 2)}.{" "}
                <code className="mono">effective_n</code> is scoped to the figure — the whole panel
                for a cross-surface share, one surface&apos;s panel for a platform split — and is
                always the clustered count, which is smaller than the raw number of evaluations and
                is the honest one.
              </p>
              <p>
                <code className="mono">interval</code> is <strong>null on some figures</strong>,
                and that is a statement rather than an omission. Read it as{" "}
                <strong>unknown uncertainty, never zero uncertainty</strong>: do not draw error
                bars from it, and do not treat the point estimate as exact.
              </p>
            </div>
            <div>
              <Disclosure summary="All eleven envelope fields">
                <table className="dt" role="table">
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
              </Disclosure>
              <Disclosure
                summary="Which figures carry no interval"
                note="and why we do not invent one"
              >
                <p className="body">
                  Consideration share, mention share, choice conversion, choice stability,
                  constraint accuracy and the cluster-level quality rates are not bootstrapped by
                  the measurement layer, so this API does not manufacture an interval for them.
                  Doing so would mean two implementations of the same named metric publishing two
                  different numbers — the failure this codebase has already had once and now pins a
                  cross-implementation test against.
                </p>
              </Disclosure>
              <Disclosure
                summary="A missing brand: 404, same envelope"
                note="405 on any method other than GET"
              >
                <Stack gap={3}>
                  <Snippet label="404 response">{errorExample}</Snippet>
                  <p className="micro">
                    An unknown slug does not return an empty 200 or an empty array. Both read as a
                    measured zero, and a brand we have not measured has not scored zero. The status
                    line says it, a code you can branch on says it, and the message says it in
                    words. There is no 5xx path: the corpus is computed, not fetched.
                  </p>
                </Stack>
              </Disclosure>
            </div>
          </Stack>
        </Grid>
      </Band>

      {/* --- Determinism and versioning ---------------------------------------- */}
      <Band surface="sunken" width="bleed" id="determinism">
        <SectionHead
          title={
            <>
              The ETag is a real promise, and <em>/{API_VERSION} is frozen</em>
            </>
          }
          deck="A benchmark run is immutable: the same run id under the same method version always produces the same figures. That makes the ETag derivable from provenance rather than from content, which makes a conditional request a genuine way to ask whether the measurement has moved."
          note="api_version changes the shape · method_version changes the numbers · run_id changes the values"
        />
        <Grid cols={2} gap={7}>
          <Stack gap={3}>
            <Snippet label="Response headers">{headers}</Snippet>
            <p className="micro">
              Polling on a schedule and comparing ETags is the intended way to watch for a new run.
            </p>
          </Stack>
          <Stack gap={4}>
            <div className="prose">
              <p>
                Each resource gets its own strong validator over{" "}
                <em>(api version, method version, run id, resource)</em>, so an unchanged{" "}
                <code className="mono">ETag</code> on <code className="mono">/index</code> means
                the ranked benchmark is byte-identical to the copy you hold.{" "}
                <code className="mono">Cache-Control</code> follows from the same fact: a published
                run does not change, so shared caches hold for a day and serve stale for a week
                while they revalidate.
              </p>
              <p>
                The property holds only because the wire format is frozen. A version is never
                edited in place — anything that could break a consumer becomes{" "}
                <code className="mono">/v2</code>, served alongside — and the OpenAPI schemas are
                closed with <code className="mono">additionalProperties: false</code>, which makes
                even adding a field breaking. That is the cost of a strict contract, and we would
                rather pay it than surprise someone.
              </p>
            </div>
            <Disclosure summary="What counts as a breaking change">
              <Stack gap={4}>
                <div className="checks">
                  {breaking.map(([change, verdict]) => (
                    <div
                      className={verdict === "breaking" ? "check" : "check check--pass"}
                      key={change}
                    >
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
                <p className="body">
                  A new <code className="mono">method_version</code> starts a new series rather
                  than rewriting the old one, and that is visible in the data: each point in a
                  brand&apos;s history carries the method version it ran under and flags the week
                  the standard changed, so a consumer can see that a comparison crosses a boundary
                  instead of silently making it. No deprecation clock is running, because nothing
                  depends on this yet and promising a retirement window we are not contractually
                  bound to would be theatre. Retirement terms arrive with licensing.
                </p>
              </Stack>
            </Disclosure>
          </Stack>
        </Grid>
      </Band>

      {/* --- What is not served ------------------------------------------------- */}
      <Band id="not-exposed">
        <SectionHead
          title={
            <>
              What this API <em>will not</em> give you
            </>
          }
          deck="Each of these is a decision with a reason, not a gap in the roadmap. An API page that lists only what it serves is a brochure."
        />
        <div>
          {notExposed.map(([label, summary, reason]) => (
            <Disclosure key={label} summary={<strong>{label}</strong>} note={summary}>
              <p className="body measure">{reason}</p>
            </Disclosure>
          ))}
        </div>
        <p className="body measure">
          The decisions stay open at{" "}
          <Link className="link" href="/decisions">
            /decisions
          </Link>
          , including the tests where an assistant gave no answer and the ones where it made a bad
          pick. Anyone can check any published figure against the records under it. An audit trail
          is a different artefact from a dataset dump.
        </p>
      </Band>

      {/* --- Licensing ---------------------------------------------------------

        The closing statement of the page, and the one section on it that is commercial rather
        than technical. It was a filled blue band, which announced a licence the section exists to
        say does not exist; it is page content now, and the three panels keep their own step off
        the ground so the section still reads as a block. The note under the deck counted the
        corpus again and ended "all illustrative" — the footer carries that warning for every
        page, and the panels below say it in full.
      */}
      <Band id="licensing">
        <SectionHead
          title={<>There is no licence yet</>}
          deck="CHOSEN Data is the layer that gets licensed once the benchmark has earned enough trust to be worth paying for. It has not. What exists today is the interface, built and served so the contract can be reviewed before there is anything real behind it."
        />
        <Grid as="cards" cols={3}>
          <div className="card">
            <span className="card__title">Demonstration only</span>
            <span className="card__body">
              No licence, no key, no quota, no availability commitment. These numbers must not be
              published, cited, resold or acted on.
            </span>
          </div>
          <div className="card">
            <span className="card__title">Licensing waits on publication</span>
            <span className="card__body">
              Nothing is licensed until the gates pass and observed runs replace the pilot corpus.
              Selling illustrative figures would sell the only asset here.
            </span>
          </div>
          <div className="card">
            <span className="card__title">A licence buys access, never a score</span>
            <span className="card__body">
              Paying customers cannot change public benchmark prompts, weights or inclusion, and
              cannot suppress a competitor. That rule does not bend for this API.
            </span>
          </div>
        </Grid>
        <p className="body measure">
          To be told when this becomes real, write to{" "}
          <a className="link" href="mailto:research@chosen.ai?subject=CHOSEN%20Data%20API">
            research@chosen.ai
          </a>
          . To check the instrument in the meantime, read the{" "}
          <Link className="link" href="/methodology">
            methodology
          </Link>
          .
        </p>
      </Band>

    </PageShell>
  );
}
