---
status: implemented
---

# Threat model

## Public assets

Protected assets are the accuracy of synthetic outputs, the separation between
claim sheets and evidence workflows, and the user's expectation that no
confidential record is processed.

## Implemented controls

| Threat                               | Control                                                         |
| ------------------------------------ | --------------------------------------------------------------- |
| A real document enters the demo      | No file-reading code or ingestion route exists                  |
| User-entered data reaches a report   | Domain capability gate rejects the command                      |
| Synthetic output is mistaken as real | Persistent synthetic labels and snapshot provenance             |
| A fingerprint implies signing        | Copy states it is only a content identifier                     |
| A guard passes without checking work | Known-good and seeded-bad controls plus nonzero scan assertions |
| A future route weakens the boundary  | Exact static-route allowlist and post-build scan                |

Tab-local event logs are fixture-bound. Replay verification rejects and regenerates logs that are swapped, truncated, or edited.

## Planned pilot threats

Untrusted PDFs, parser escape, cross-tenant access, prompt injection,
over-retention, forged source documents, and accidental sharing require a new
threat review on the separate pilot system.

## Non-goals

Document authenticity, identity verification, regulatory determinations, and
third-party acceptance are outside the public build.
