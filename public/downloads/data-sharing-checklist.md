# Data-sharing discussion checklist

This is a working agenda for a partner's engineering, security and legal review. It is not a data-processing agreement, legal advice or a claim that avoiding names makes a deployment exempt from privacy rules.

## Purpose and permitted use

- Identify the decision being evaluated, the participating organizations and their roles.
- Agree whether data is used only for this pilot, to improve this partner's policy, or for cross-customer training. Obtain explicit agreement for each use; a feedback endpoint does not supply training permission.
- Identify which outputs may influence users, and keep shadow collection separate from operational gating.
- Specify whether any case study, logo use, reference call or aggregate publication is permitted. Default to no public identification until agreed.

## Data map and minimization

- Draw browser → partner backend → Eyeball → partner outcome path and each stored join.
- Approve an allowlist and units for every field. Reject review bodies, lead messages, names, emails, raw URLs, IP addresses and persistent person IDs from observation payloads unless separately justified and implemented.
- Review free-text source, note and appeal fields: they can accidentally contain personal or confidential information. Use controlled labels where possible.
- Assess whether opaque references can be joined back to individuals by either party. “No name” is not a complete identifiability assessment.
- Decide whether processing browser activity requires notice, consent or another applicable basis for this deployment. An SDK option is not a substitute for the partner's decision.

## Access and security

- Name workspace owners and authorized operators; verify user and API-key isolation before live data.
- Scope keys to the intended endpoints and tenant. Keep secrets on servers, rotate/revoke them, and decide who investigates a suspected disclosure.
- Confirm encryption, logging, hosting location, subprocessors, export permissions and any cross-border transfer requirements that actually apply. Do not assume a feature is present because it appears on this checklist.
- Agree incident reporting, support escalation and evidence preservation responsibilities.

## Retention and rights

- Choose a retention period for raw observations, outcomes, appeals, access logs, exports and backups.
- Confirm the product can execute the agreed deletion and export behavior before collecting data subject to it. If a required operation is not implemented, restrict the pilot or do not ingest that data yet.
- Identify how a correction, access request, deletion request or appeal reaches the right owner.
- Decide what remains after termination, including trained artifacts or aggregate reports, and how completion is confirmed.

## Evaluation integrity

- Document the independent truth-label source and any restrictions on held-out data.
- Record label reviewers, appeal handling and bias/accessibility review without collecting unnecessary sensitive traits.
- Keep policies, definitions and changes versioned. Agree the readout and stop conditions before tuning.
- Verify that the partner is permitted to share the data; access to a dataset is not permission to redistribute it or train on it.

## Sign-off record

Before a permitted dataset is transferred, record the engineering owner, security/privacy reviewer, business owner, approved schema/version, allowed uses, retention/deletion decision and evaluation protocol version. Use the actual signed agreement as authority; this checklist does not replace it.
