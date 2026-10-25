---
status: implemented
---

# ADR 0001: synthetic public boundary

## Decision

The public origin contains no file-reading or ingestion code. User-created
claim sheets cannot access evidence, reconciliation, or report commands. Full
evidence views use built-in synthetic fixtures.

## Consequences

The public demo can communicate product intent without accepting confidential
records. A private pilot requires a separate origin, project, threat review,
and data policy.
