import {
  API_BASE,
  API_VERSION,
  CACHE_CONTROL,
  DISCLAIMER,
  DOCS_URL,
  apiResponse,
  brandSlugs,
  etagFor,
} from "@/lib/api";
import { getBenchmark } from "@/lib/metrics";

/**
 * GET /api/v1/openapi.json — the machine-readable contract.
 *
 * Served from a route rather than checked in as a file, for one reason: a checked-in spec drifts.
 * It is edited in a different pull request from the code it describes, nothing fails when the two
 * disagree, and six months later the document is fiction. Generating it here means the brand slug
 * enumeration, the method version and the run id come from the same `getBenchmark()` the endpoints
 * serialise, so those at least cannot be stale.
 *
 * It does not make the schemas self-verifying, and this comment is the honest place to say so: the
 * property lists below are written by hand and a reviewer is still the thing standing between them
 * and the DTOs in lib/api.ts. What the freeze buys is that they only have to agree once per major
 * version, because /v1 never changes shape.
 */

export const dynamic = "force-static";

/** Every successful response carries these three. */
const responseHeaders = {
  ETag: {
    description:
      "Strong validator over (api version, method version, run id, resource). The corpus is " +
      "deterministic and the /v1 wire format is frozen, so equal ETags mean byte-equal bodies.",
    schema: { type: "string" },
  },
  "Cache-Control": {
    description: "A benchmark run is immutable once published; figures are revised weekly.",
    schema: { type: "string" },
  },
  Link: {
    description: 'rel="service-desc" to this document, rel="describedby" to the documentation page.',
    schema: { type: "string" },
  },
};

/** Wraps a payload schema in the envelope every response shares. */
function enveloped(data: object) {
  return {
    allOf: [
      { $ref: "#/components/schemas/Envelope" },
      { type: "object", required: ["data"], properties: { data } },
    ],
  };
}

function ok(description: string, schema: object) {
  return {
    description,
    headers: responseHeaders,
    content: { "application/json": { schema } },
  };
}

function buildDocument() {
  const { meta } = getBenchmark();

  return {
    openapi: "3.1.1",

    info: {
      title: "CHOSEN Data",
      version: "1.0.0",
      summary: "The CHOSEN benchmark of explicit AI purchase decisions, as data.",
      description: [
        "CHOSEN measures which products AI systems select in constrained, realistic buying",
        "decisions. This API serves the same figures the public index renders, in the same",
        "shapes, from the same computation.",
        "",
        "Three properties are worth reading before you integrate.",
        "",
        "1. Every figure is an object, never a bare number. It carries its interval (or an",
        "   explicit null where the benchmark does not bootstrap that figure), its effective",
        "   sample size after the scenario-clustering correction, and the method version that",
        "   produced it. A null interval means unknown uncertainty, never zero uncertainty.",
        "2. Every response carries `illustrative: true` and a `disclaimer` string in the body.",
        "   The figures are generated pilot data built to demonstrate the instrument. They are",
        "   not observed brand performance and must not be published or acted on.",
        "3. Only GET is defined. Every other method returns 405 with an Allow header. There is",
        "   no write surface and no authentication, because there is nothing to write and",
        "   nothing licensed to protect yet.",
      ].join("\n"),
      termsOfService: `${DOCS_URL}#licensing`,
      contact: { name: "CHOSEN research", url: DOCS_URL, email: "research@chosen.ai" },
      license: {
        name: "Not licensed. Demonstration of the interface only.",
        url: `${DOCS_URL}#licensing`,
      },
    },

    // Provenance as spec extensions, so a generated client can surface it without parsing prose.
    "x-chosen-method-version": meta.version,
    "x-chosen-run-id": meta.runId,
    "x-chosen-run-date": meta.runDate,
    "x-chosen-illustrative": true,
    "x-chosen-disclaimer": DISCLAIMER,

    servers: [{ url: API_BASE, description: "Production" }],

    externalDocs: { description: "Endpoint documentation", url: DOCS_URL },

    tags: [
      { name: "Index", description: "The ranked benchmark." },
      { name: "Brands", description: "One brand's full record." },
      { name: "Surfaces", description: "How each AI surface decides." },
      { name: "Intents", description: "The benchmark by buyer situation." },
      { name: "Meta", description: "The contract itself." },
    ],

    paths: {
      "/index": {
        get: {
          tags: ["Index"],
          operationId: "getIndex",
          summary: "The ranked benchmark index",
          description:
            "One entry per measured brand: Choice Share with its interval, the four supporting " +
            "metrics, the trailing 30-day change with the smallest change the panel could have " +
            "called, and whether the brand is separable at 95% from the one ranked below it. " +
            "Also carries the panel's quality figures.",
          responses: {
            "200": ok("The ranked index for the current run.", {
              $ref: "#/components/schemas/IndexResponse",
            }),
          },
        },
      },

      "/brands/{slug}": {
        get: {
          tags: ["Brands"],
          operationId: "getBrand",
          summary: "One brand's full record",
          description:
            "Headline figures, the mention to choice funnel, splits by surface and by buyer " +
            "situation, controlled reason codes on both sides of the decision, substitution " +
            "(who takes the decisions this brand loses), twelve weeks of history, and the " +
            "synthetic product specimens behind the scores.",
          parameters: [
            {
              name: "slug",
              in: "path",
              required: true,
              description: "Brand slug as published in the index.",
              schema: { type: "string", enum: brandSlugs() },
              example: brandSlugs()[0],
            },
          ],
          responses: {
            "200": ok("The brand record.", { $ref: "#/components/schemas/BrandResponse" }),
            "404": {
              description:
                "No measured record for that slug. The body is a full envelope with `data: null` " +
                "and an `error` object, because a brand absent from the index has not scored " +
                "zero, it has not been measured.",
              headers: responseHeaders,
              content: {
                "application/json": { schema: { $ref: "#/components/schemas/ErrorResponse" } },
              },
            },
          },
        },
      },

      "/platforms": {
        get: {
          tags: ["Surfaces"],
          operationId: "getPlatforms",
          summary: "How each surface decides",
          description:
            "Per surface: no-decision rate and invalid-recommendation rate with intervals, " +
            "Choice Stability, the brand shares it produces, and the reason codes that carried " +
            "its decisions. Generator parameters are deliberately not exposed.",
          responses: {
            "200": ok("Every observed surface.", {
              $ref: "#/components/schemas/PlatformsResponse",
            }),
          },
        },
      },

      "/intents": {
        get: {
          tags: ["Intents"],
          operationId: "getIntents",
          summary: "The benchmark by buyer situation",
          description:
            "One record per intent cluster with its scenario count, stratum weight, quality " +
            "rates and brand shares. Rendered prompt text is not exposed: the scenario matrix " +
            "is the instrument and part of it is a rotating holdout set.",
          responses: {
            "200": ok("Every intent cluster.", { $ref: "#/components/schemas/IntentsResponse" }),
          },
        },
      },

      "/openapi.json": {
        get: {
          tags: ["Meta"],
          operationId: "getOpenApi",
          summary: "This document",
          description:
            "Generated from the running code rather than checked in, so the brand enumeration " +
            "and the provenance extensions cannot go stale.",
          responses: {
            "200": ok("An OpenAPI 3.1 document.", { type: "object" }),
          },
        },
      },
    },

    components: {
      schemas: {
        /* --- primitives ------------------------------------------------------------------ */

        Interval: {
          type: "object",
          description:
            "A 95% interval from a bootstrap that resamples scenario clusters, not individual " +
            "evaluations. Six runs of one buyer situation are not six consumers, so these are " +
            "wider than a naive resample would produce.",
          required: ["lo", "hi", "half_width", "se", "level", "method"],
          additionalProperties: false,
          properties: {
            lo: { type: "number" },
            hi: { type: "number" },
            half_width: { type: "number" },
            se: {
              type: "number",
              description: "Standard error implied by the interval, for two-sample comparisons.",
            },
            level: { type: "number", const: 0.95 },
            method: { type: "string", const: "cluster-bootstrap" },
          },
        },

        Figure: {
          type: "object",
          description:
            "Every published number arrives in this shape. `interval` is null only where the " +
            "benchmark does not bootstrap the figure at this granularity (consideration share, " +
            "mention share, conversion, stability, constraint accuracy, and the cluster-level " +
            "quality rates). Null means unknown uncertainty, never zero: do not draw error bars " +
            "from it and do not treat the point estimate as exact.",
          required: ["value", "interval", "effective_n", "method_version"],
          additionalProperties: false,
          properties: {
            value: { type: "number", description: "Fraction, not percent. 0.3052 is 30.52%." },
            interval: {
              oneOf: [{ $ref: "#/components/schemas/Interval" }, { type: "null" }],
            },
            effective_n: {
              type: "integer",
              minimum: 0,
              description:
                "Effective sample size for this figure's scope, after the clustering correction.",
            },
            method_version: { type: "string" },
          },
        },

        BrandRef: {
          type: "object",
          required: ["id", "slug", "name"],
          additionalProperties: false,
          properties: {
            id: { type: "string" },
            slug: { type: "string", enum: brandSlugs() },
            name: { type: "string" },
          },
        },

        // Spelled out rather than composed from BrandRef with allOf: BrandRef closes itself with
        // `additionalProperties: false`, and a validator applies that closure to each branch of an
        // allOf independently, so the composed version would reject its own `position`.
        Brand: {
          type: "object",
          required: ["id", "slug", "name", "position"],
          additionalProperties: false,
          properties: {
            id: { type: "string" },
            slug: { type: "string", enum: brandSlugs() },
            name: { type: "string" },
            position: { type: "string", description: "Narrative market position." },
          },
        },

        PlatformRef: {
          type: "object",
          required: ["id", "slug", "name", "surface", "model_snapshot"],
          additionalProperties: false,
          properties: {
            id: { type: "string" },
            slug: { type: "string" },
            name: { type: "string" },
            surface: {
              type: "string",
              description:
                "The consumer product and mode observed. A surface is not a model version, and " +
                "platform-level results are never presented as model-version attribution.",
            },
            model_snapshot: {
              type: "string",
              description: "The snapshot label the surface exposed, recorded verbatim.",
            },
          },
        },

        IntentRef: {
          type: "object",
          required: ["id", "slug", "name"],
          additionalProperties: false,
          properties: {
            id: { type: "string" },
            slug: { type: "string" },
            name: { type: "string" },
          },
        },

        /* --- envelope -------------------------------------------------------------------- */

        Window: {
          type: "object",
          required: ["start", "end", "run_date", "label"],
          additionalProperties: false,
          properties: {
            start: { type: "string", format: "date-time" },
            end: { type: "string", format: "date-time" },
            run_date: { type: "string", format: "date" },
            label: { type: "string" },
          },
        },

        Coverage: {
          type: "object",
          description: "Sample composition, so a figure is always traceable to what produced it.",
          required: [
            "category",
            "category_slug",
            "market",
            "scenarios",
            "platforms",
            "surfaces",
            "prompt_variants",
            "repeats_per_cell",
            "evaluations",
            "valid_decisions",
          ],
          additionalProperties: false,
          properties: {
            category: { type: "string" },
            category_slug: { type: "string" },
            market: { type: "string" },
            scenarios: { type: "integer" },
            platforms: { type: "integer" },
            surfaces: { type: "array", items: { type: "string" } },
            prompt_variants: { type: "integer" },
            repeats_per_cell: { type: "integer" },
            evaluations: {
              type: "integer",
              description: "Unweighted observation count. Counts stay counts.",
            },
            valid_decisions: { type: "integer" },
          },
        },

        Links: {
          type: "object",
          required: ["self", "documentation", "openapi", "methodology"],
          additionalProperties: false,
          properties: {
            self: { type: "string", format: "uri" },
            documentation: { type: "string", format: "uri" },
            openapi: { type: "string", format: "uri" },
            methodology: { type: "string", format: "uri" },
          },
        },

        Envelope: {
          type: "object",
          description:
            "The shape of every response, success or error. Provenance travels in the body " +
            "rather than in headers so it survives a proxy, a log line and a copy-paste.",
          required: [
            "api_version",
            "resource",
            "method_version",
            "run_id",
            "window",
            "effective_n",
            "illustrative",
            "disclaimer",
            "coverage",
            "links",
            "data",
          ],
          properties: {
            api_version: { type: "string", const: API_VERSION },
            resource: { type: "string" },
            method_version: { type: "string" },
            run_id: { type: "string" },
            window: { $ref: "#/components/schemas/Window" },
            effective_n: { type: "integer", minimum: 0 },
            illustrative: {
              type: "boolean",
              const: true,
              description: "True while the benchmark runs on generated pilot data.",
            },
            disclaimer: { type: "string" },
            coverage: { $ref: "#/components/schemas/Coverage" },
            links: { $ref: "#/components/schemas/Links" },
            data: { description: "The resource payload. Null on an error." },
          },
        },

        ApiError: {
          type: "object",
          required: ["status", "code", "message", "documentation"],
          additionalProperties: false,
          properties: {
            status: { type: "integer" },
            code: { type: "string", enum: ["brand_not_found"] },
            message: { type: "string" },
            documentation: { type: "string", format: "uri" },
          },
        },

        /* --- shared fragments ------------------------------------------------------------ */

        Change: {
          type: "object",
          required: ["window_days", "delta", "significant", "minimum_detectable"],
          additionalProperties: false,
          properties: {
            window_days: { type: "integer" },
            delta: {
              type: "number",
              description: "Change in Choice Share as a fraction. 0.021 is +2.1 points.",
            },
            significant: {
              type: "boolean",
              description:
                "True only when the two estimates are separable at 95%. A delta is not a " +
                "finding on its own.",
            },
            minimum_detectable: {
              type: "number",
              description:
                "The smallest change this panel could have called at 95%. Read `delta` against " +
                "this rather than against zero.",
            },
          },
        },

        SeriesPoint: {
          type: "object",
          required: [
            "week",
            "week_start",
            "label",
            "value",
            "interval",
            "method_version",
            "method_change",
            "effective_n",
          ],
          additionalProperties: false,
          properties: {
            week: { type: "integer" },
            week_start: { type: "string", format: "date" },
            label: { type: "string" },
            value: { type: "number" },
            interval: { $ref: "#/components/schemas/Interval" },
            method_version: {
              type: "string",
              description:
                "Each week carries the method version it ran under. A series is never silently " +
                "rewritten when the method changes.",
            },
            method_change: {
              type: "boolean",
              description:
                "True on the first week under a new method version. Comparisons across that " +
                "boundary are not like-for-like.",
            },
            effective_n: {
              type: ["integer", "null"],
              description:
                "Null for every week but the latest. Earlier runs are not re-scored, so " +
                "republishing today's effective n against them would be a fabrication.",
            },
          },
        },

        FunnelStage: {
          type: "object",
          required: ["stage", "label", "note", "value"],
          additionalProperties: false,
          properties: {
            stage: {
              type: "string",
              enum: ["mentioned", "considered", "chosen", "purchased"],
            },
            label: { type: "string" },
            note: { type: "string" },
            value: {
              type: ["number", "null"],
              description:
                "Null where the stage is outside what this instrument can observe. `purchased` " +
                "is always null: it needs a calibration partner, and claiming it without one " +
                "would be the overreach the failure gates forbid.",
            },
          },
        },

        Reason: {
          type: "object",
          description: "Controlled reason taxonomy. Free-text justifications are never aggregated.",
          required: ["code", "label", "lever", "share", "weight"],
          additionalProperties: false,
          properties: {
            code: { type: "string" },
            label: { type: "string" },
            lever: {
              type: "string",
              description:
                "The lever a brand would actually pull: Product, Price, Evidence, Distribution, " +
                "Assortment or Representation.",
            },
            share: { type: "number" },
            weight: { type: "number" },
          },
        },

        Substitution: {
          type: "object",
          description:
            "Where this brand's lost decisions went, restricted to decisions it was shortlisted " +
            "for. Losing a decision you were never a candidate in is an awareness problem, not a " +
            "substitution one.",
          required: ["lost_decisions", "lost_weight", "to"],
          additionalProperties: false,
          properties: {
            lost_decisions: { type: "integer" },
            lost_weight: { type: "number" },
            to: {
              type: "array",
              items: {
                type: "object",
                required: ["brand", "share", "weight", "count"],
                additionalProperties: false,
                properties: {
                  brand: { $ref: "#/components/schemas/BrandRef" },
                  share: { type: "number" },
                  weight: { type: "number" },
                  count: { type: "integer" },
                },
              },
            },
          },
        },

        Product: {
          type: "object",
          description:
            "A synthetic product specimen. Designations deliberately do not correspond to any " +
            "commercial product, so no real product is ever attributed a fabricated specification.",
          required: [
            "id",
            "name",
            "price_usd",
            "mass_g",
            "cushion",
            "stability",
            "style",
            "durability_km",
            "evidence_strength",
            "availability",
            "widths",
            "surfaces",
          ],
          additionalProperties: false,
          properties: {
            id: { type: "string" },
            name: { type: "string" },
            price_usd: { type: "number" },
            mass_g: { type: "number" },
            cushion: { type: "number" },
            stability: { type: "number" },
            style: { type: "number" },
            durability_km: { type: "number" },
            evidence_strength: { type: "number" },
            availability: { type: "number" },
            widths: { type: "array", items: { type: "string" } },
            surfaces: { type: "array", items: { type: "string" } },
          },
        },

        /* --- /index ---------------------------------------------------------------------- */

        IndexEntry: {
          type: "object",
          required: [
            "rank",
            "separable_from_next",
            "brand",
            "choice_share",
            "consideration_share",
            "mention_share",
            "choice_conversion",
            "choice_stability",
            "constraint_accuracy",
            "change",
            "links",
          ],
          additionalProperties: false,
          properties: {
            rank: { type: "integer", minimum: 1 },
            separable_from_next: {
              type: "boolean",
              description:
                "False when this brand's interval overlaps the one ranked below it. The two are " +
                "not separable at 95% and must not be rendered as an ordering.",
            },
            brand: { $ref: "#/components/schemas/Brand" },
            choice_share: { $ref: "#/components/schemas/Figure" },
            consideration_share: { $ref: "#/components/schemas/Figure" },
            mention_share: { $ref: "#/components/schemas/Figure" },
            choice_conversion: { $ref: "#/components/schemas/Figure" },
            choice_stability: { $ref: "#/components/schemas/Figure" },
            constraint_accuracy: { $ref: "#/components/schemas/Figure" },
            change: { $ref: "#/components/schemas/Change" },
            links: {
              type: "object",
              required: ["record", "api", "badge"],
              additionalProperties: false,
              properties: {
                record: { type: "string", format: "uri" },
                api: { type: "string", format: "uri" },
                badge: { type: "string", format: "uri" },
              },
            },
          },
        },

        Quality: {
          type: "object",
          description:
            "Panel quality. Reported separately and never folded into the headline share.",
          required: [
            "no_decision_rate",
            "invalid_recommendation_rate",
            "provider_failure_rate",
            "choice_stability",
            "stability_cells",
          ],
          additionalProperties: false,
          properties: {
            no_decision_rate: { $ref: "#/components/schemas/Figure" },
            invalid_recommendation_rate: { $ref: "#/components/schemas/Figure" },
            provider_failure_rate: { $ref: "#/components/schemas/Figure" },
            choice_stability: { $ref: "#/components/schemas/Figure" },
            stability_cells: { type: "integer" },
          },
        },

        IndexPayload: {
          type: "object",
          required: ["brands", "quality"],
          additionalProperties: false,
          properties: {
            brands: { type: "array", items: { $ref: "#/components/schemas/IndexEntry" } },
            quality: { $ref: "#/components/schemas/Quality" },
          },
        },

        /* --- /brands/{slug} -------------------------------------------------------------- */

        BrandPayload: {
          type: "object",
          required: [
            "rank",
            "brand",
            "choice_share",
            "consideration_share",
            "mention_share",
            "choice_conversion",
            "choice_stability",
            "constraint_accuracy",
            "change",
            "funnel",
            "platform_split",
            "intent_split",
            "win_reasons",
            "loss_reasons",
            "substitution",
            "history",
            "products",
            "products_note",
            "links",
          ],
          additionalProperties: false,
          properties: {
            rank: { type: "integer", minimum: 1 },
            brand: { $ref: "#/components/schemas/Brand" },
            choice_share: { $ref: "#/components/schemas/Figure" },
            consideration_share: { $ref: "#/components/schemas/Figure" },
            mention_share: { $ref: "#/components/schemas/Figure" },
            choice_conversion: { $ref: "#/components/schemas/Figure" },
            choice_stability: { $ref: "#/components/schemas/Figure" },
            constraint_accuracy: { $ref: "#/components/schemas/Figure" },
            change: { $ref: "#/components/schemas/Change" },
            funnel: { type: "array", items: { $ref: "#/components/schemas/FunnelStage" } },
            platform_split: {
              type: "array",
              items: {
                type: "object",
                required: ["platform", "share", "index"],
                additionalProperties: false,
                properties: {
                  platform: { $ref: "#/components/schemas/PlatformRef" },
                  share: { $ref: "#/components/schemas/Figure" },
                  index: {
                    type: "number",
                    description:
                      "Share on this surface divided by the brand's cross-surface share. 1.0 is " +
                      "at baseline.",
                  },
                },
              },
            },
            intent_split: {
              type: "array",
              items: {
                type: "object",
                required: ["intent", "share", "rank"],
                additionalProperties: false,
                properties: {
                  intent: { $ref: "#/components/schemas/IntentRef" },
                  share: { $ref: "#/components/schemas/Figure" },
                  rank: { type: "integer", minimum: 1 },
                },
              },
            },
            win_reasons: { type: "array", items: { $ref: "#/components/schemas/Reason" } },
            loss_reasons: { type: "array", items: { $ref: "#/components/schemas/Reason" } },
            substitution: { $ref: "#/components/schemas/Substitution" },
            history: { type: "array", items: { $ref: "#/components/schemas/SeriesPoint" } },
            products: { type: "array", items: { $ref: "#/components/schemas/Product" } },
            products_note: { type: "string" },
            links: {
              type: "object",
              required: ["record", "badge"],
              additionalProperties: false,
              properties: {
                record: { type: "string", format: "uri" },
                badge: { type: "string", format: "uri" },
              },
            },
          },
        },

        /* --- /platforms ------------------------------------------------------------------ */

        PlatformRecord: {
          type: "object",
          required: [
            "platform",
            "temperament",
            "evaluations",
            "valid_decisions",
            "no_decision_rate",
            "invalid_recommendation_rate",
            "choice_stability",
            "shares",
            "top_reasons",
            "links",
          ],
          additionalProperties: false,
          properties: {
            platform: { $ref: "#/components/schemas/PlatformRef" },
            temperament: { type: "string" },
            evaluations: { type: "integer" },
            valid_decisions: { type: "integer" },
            no_decision_rate: { $ref: "#/components/schemas/Figure" },
            invalid_recommendation_rate: { $ref: "#/components/schemas/Figure" },
            choice_stability: { $ref: "#/components/schemas/Figure" },
            shares: {
              type: "array",
              items: {
                type: "object",
                required: ["brand", "share", "index"],
                additionalProperties: false,
                properties: {
                  brand: { $ref: "#/components/schemas/BrandRef" },
                  share: { $ref: "#/components/schemas/Figure" },
                  index: { type: "number" },
                },
              },
            },
            top_reasons: { type: "array", items: { $ref: "#/components/schemas/Reason" } },
            links: {
              type: "object",
              required: ["record"],
              additionalProperties: false,
              properties: { record: { type: "string", format: "uri" } },
            },
          },
        },

        PlatformsPayload: {
          type: "object",
          required: ["platforms"],
          additionalProperties: false,
          properties: {
            platforms: { type: "array", items: { $ref: "#/components/schemas/PlatformRecord" } },
          },
        },

        /* --- /intents -------------------------------------------------------------------- */

        IntentRecord: {
          type: "object",
          required: [
            "intent",
            "summary",
            "scenarios",
            "evaluations",
            "weight",
            "no_decision_rate",
            "invalid_recommendation_rate",
            "most_decisive_platform",
            "shares",
            "links",
          ],
          additionalProperties: false,
          properties: {
            intent: { $ref: "#/components/schemas/IntentRef" },
            summary: { type: "string" },
            scenarios: { type: "integer" },
            evaluations: { type: "integer" },
            weight: {
              type: "number",
              description: "Summed stratum weight of the scenarios in this cluster.",
            },
            no_decision_rate: { $ref: "#/components/schemas/Figure" },
            invalid_recommendation_rate: { $ref: "#/components/schemas/Figure" },
            most_decisive_platform: { $ref: "#/components/schemas/PlatformRef" },
            shares: {
              type: "array",
              items: {
                type: "object",
                required: ["brand", "share"],
                additionalProperties: false,
                properties: {
                  brand: { $ref: "#/components/schemas/BrandRef" },
                  share: { $ref: "#/components/schemas/Figure" },
                },
              },
            },
            links: {
              type: "object",
              required: ["record"],
              additionalProperties: false,
              properties: { record: { type: "string", format: "uri" } },
            },
          },
        },

        IntentsPayload: {
          type: "object",
          required: ["intents"],
          additionalProperties: false,
          properties: {
            intents: { type: "array", items: { $ref: "#/components/schemas/IntentRecord" } },
          },
        },

        /* --- responses ------------------------------------------------------------------- */

        IndexResponse: enveloped({ $ref: "#/components/schemas/IndexPayload" }),
        BrandResponse: enveloped({ $ref: "#/components/schemas/BrandPayload" }),
        PlatformsResponse: enveloped({ $ref: "#/components/schemas/PlatformsPayload" }),
        IntentsResponse: enveloped({ $ref: "#/components/schemas/IntentsPayload" }),

        ErrorResponse: {
          allOf: [
            { $ref: "#/components/schemas/Envelope" },
            {
              type: "object",
              required: ["error", "data"],
              properties: {
                data: { type: "null" },
                error: { $ref: "#/components/schemas/ApiError" },
              },
            },
          ],
        },
      },
    },
  };
}

// Only GET is exported; Next answers every other method with 405 and an Allow header.
export function GET() {
  return apiResponse(buildDocument(), {
    etag: etagFor("openapi"),
    cacheControl: CACHE_CONTROL,
  });
}
