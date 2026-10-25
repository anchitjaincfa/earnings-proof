---
status: implemented
---

# ADR 0003: event log and immutable snapshots

## Decision

Domain state folds from append-only events. Commands are sequence-checked and
idempotent. A generated report is a snapshot whose content fingerprint is
recomputed before write and on read.

## Consequences

Edits produce new events and make old snapshots stale. The fingerprint is a
content identifier, not a signature or authenticity claim.
