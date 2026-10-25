---
status: implemented
---

# ADR 0002: exact numeric model

## Decision

Money uses bounded BigInt cents, rates use integer parts per million, and all
products and quotients use the named mulDiv rounding operation. JSON uses
canonical decimal strings.

## Consequences

A third decimal is rejected rather than rounded. Calculations are reproducible
across environments and comparable with the independent rational oracle.
