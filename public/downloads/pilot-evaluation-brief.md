# Pilot evaluation brief

## Decision to test

Choose one operational decision, such as whether an inbound B2B inquiry should be sent to a sales representative. The goal is to learn whether separate presence, authorization and outcome evidence makes that decision more useful than the partner's current process.

A pilot begins with the current workflow and its costs. It does not begin with a promised bot-detection accuracy or a human-attention premium.

## Scope

The partner submits coarse observations with an opaque reference. Eyeball records a provisional actor category, its reasons and uncertainty. The partner later reports acceptance, conversion, rejection or chargeback as separate observations. Reviewers can request and resolve an appeal while retaining the original evidence history.

Use an initial shadow phase: store and compare signals without changing who receives service. A later controlled operational test needs its own authorization and a pre-agreed safety boundary.

| Dimension | Evaluation question | A downstream sale cannot establish |
| --- | --- | --- |
| Presence | What independent evidence supports that a human was involved in this interaction? | That a person viewed a page, typed an action or paid attention |
| Authority | What evidence supports an agent's mandate and the action permitted? | That the mandate existed, was current, or covered this transaction |
| Outcome | Did the partner accept the interaction or observe a useful result within the agreed window? | Authenticity, human presence or causal lift |

## Deliverables

1. A data-flow map, allowed-field list and retention decision approved by the partner.
2. A baseline description and a frozen success card before model/policy tuning.
3. A working observation and outcome integration with access controls and an appeal workflow.
4. A reproducible evaluation on a separate held-out cohort, including uncertainty and operational costs.
5. A joint decision to proceed, revise or stop, with the reason recorded. A negative result is a useful pilot result.

## Responsibilities

The partner names an operational buyer, engineering owner and label reviewer. They define the business outcome and provide permitted, independently labelled samples. Eyeball documents signal provenance, policy versions, known limitations and any manual review. Both teams review data quality and disputed cases; neither silently relabels a conversion as human truth.

## Proposed working sequence

- **Discovery:** observe the current decision, estimate its cost and identify what current tools miss.
- **Readiness:** agree fields, access, retention, label definitions and a cohort split.
- **Integration:** submit a small permitted sample, confirm joins and validate outcome latency.
- **Shadow evaluation:** freeze the policy for the held-out cohort and record errors, abstentions and missing outcomes.
- **Readout:** compare incremental decision value and operational cost; agree whether a paid continuation is justified.

Dates, sample sufficiency, fees and any service levels are negotiated for the actual partner. No generic duration or accuracy threshold is guaranteed.

## Current product boundary

The present product supports the evidence workflow. It has no connected external device-attestation provider, cryptographic human mandate verifier, validated detection model, accredited attention metric or production certification. Browser activity can be spoofed. Trusted-looking categories in the demonstration use explicitly synthetic evidence.
