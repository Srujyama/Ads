# Signal and outcome dictionary

Use one opaque event reference per observation. Do not send a name, email, review body, lead message, IP address, full URL, device fingerprint or cross-site person identifier in these fields. An opaque reference can still be linkable inside the partner's system; its handling belongs in the data-flow review.

## Observation input

The CSV format flattens the `signals` object in the JSON API. A CSV row and API observation describe the same units.

| CSV column / JSON path | Type and unit | Accepted values | Meaning and limitation |
| --- | --- | --- | --- |
| `reference` | string | 1–120 characters; letters, digits, `.`, `_`, `:`, `/`, `-` | Partner event reference. Not a person identifier, unique idempotency guarantee or evidence of authenticity. |
| `source` | string | 1–80 characters | A short workflow label such as `inbound-demo-form`; do not include individual details. |
| `type` | enum | `lead`, `review`, `pageview`, `purchase` | Type of observation. Does not establish that a review reflects a genuine experience or that a purchase was authorized. |
| `activeMs` / `signals.activeMs` | integer milliseconds | 0–86,400,000 | Reported active/focused time. A proxy that may be missing or forged; not cognitive attention. |
| `interactionCount` / `signals.interactionCount` | integer count | 0–100,000 | Coarse reported interactions. Never keystroke contents or pointer paths. |
| `visibility` / `signals.visibility` | number, fraction | 0–1 | Reported share of observation time during which the document was visible. `0.75` means 75%, not 0.75%. |
| `automationDeclared` / `signals.automationDeclared` | boolean | `true` or `false` | Caller says automation is involved. `false` does not prove a human. |
| `delegationClaimed` / `signals.delegationClaimed` | boolean | `true` or `false` | Caller claims to act for a principal. A claim is not verified authority. |

The current input requires numeric activity fields. Do not replace unknown measurement with an invented positive value. For a missing measure, submit zero as a conservative input only if the pilot agreement defines that convention; keep a separate missingness flag in the partner's evaluation ledger. Zero then means “no supported measurement,” not “the person did nothing.”

The current transport does not deduplicate retries by reference. Confirm the returned interaction ID before resubmitting. Record that generated ID in the partner join table.

## Server-generated output

| Field | Meaning |
| --- | --- |
| `id` | Generated interaction ID, used to join outcome and appeal requests. |
| `createdAt` | Server receipt time; not necessarily the original partner event time. |
| `classification.class` | Provisional `H1`, `H2`, `D1`, `D2`, `A1`, `A0` or `U`. |
| `classification.presence` | `supported`, `unverified` or `automation`. |
| `classification.authorization` | `verified`, `claimed` or `none`. |
| `classification.attention` | `engaged`, `passive` or `unmeasured`, within the provisional evidence policy. |
| `classification.reasons` | Human-readable reasons, including missing evidence and synthetic-fixture provenance. |
| `classification.policyVersion` | Version needed to reproduce the decision. |
| `synthetic` | Server-controlled fixture marker. A caller cannot upload trusted synthetic evidence or a certification through observation input. |

Do not import `classification`, `trustedEvidence`, identity assertions or `synthetic` through the public observation schema. The current real-ingestion path cannot grant H1, H2, D1 or A1 by client assertion.

## Outcome event

Post to the generated interaction ID. Allowed `status` values are `pending`, `accepted`, `converted`, `rejected`, `chargeback`; `note` is optional, at most 1,000 characters. Notes must contain no personal or confidential customer content.

A status is an observation supplied by the partner. Agree exact definitions before the pilot. Example definitions might be “accepted by sales under the existing rubric” and “purchase confirmed by the partner within the mature observation window.” They are not universal definitions baked into the classifier.

Outcomes append history. A later rejection does not erase an earlier acceptance. A conversion does not modify presence, authorization or actor class. Maintain a separate partner ledger for event time, reviewer, outcome eligibility, observation window and independent truth labels.

## Evaluation-only labels

These fields are for the agreed evaluation dataset; they are not accepted by the observation ingestion API:

- `presence_label`: independently supported human involvement, independently confirmed automation, or unknown; include evidence type and reviewer.
- `authority_label`: valid mandate, invalid/expired mandate, claimed only, no mandate applicable, or unknown.
- `experience_label`: relevant only to reviews; independently supported genuine experience, contradicted experience, or unknown.
- `commercial_outcome`: partner-defined result and maturity date.
- `split`: development or held-out validation, assigned before tuning.

Do not use an inferred actor category as its own ground truth. Do not turn an unobserved conversion into a negative outcome before the observation window matures.
