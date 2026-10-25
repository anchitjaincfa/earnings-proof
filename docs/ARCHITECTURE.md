---
status: implemented
---

# Architecture

## Implemented topology

The repository contains exactly three workspace packages:

1. packages/domain: pure TypeScript contracts, exact numeric operations, event
   reduction, deterministic reconciliation, fingerprints, report snapshots,
   and the methodology catalog.
2. packages/fixtures: six synthetic scenario records and runtime validation.
3. apps/web: a Next.js static export with no ingestion route.

Methodology pages import the domain catalog. The application runs trusted synthetic fixtures through domain commands, deterministic reconciliation, report generation, and verified session-log replay. The static site has no application API or server-side deal store.

Domain state is reconstructed from append-only events. Commands carry an
expected sequence and command identifier. Reconciliation exposes signed
variance, named tolerance, provenance, unmatched and unresolved amounts, and a
no-plug bridge. Snapshot fingerprints use domain-separated SHA-256 over the
pinned canonical profile; timestamps are excluded from hashed domain content.

CI enforces workspace count, source boundaries, CSP policy, expected routes,
fixture and numeric tests, reconciliation tests, independent Python oracles,
documentation drift controls, and static output guards.

## Planned triggers

- The first approved confidential document triggers a separate pilot origin,
  authentication, tenant storage, and a database-backed event repository.
- Measured background-processing latency—not speculation—triggers a queue.
- A real report signature, if ever required, uses a server-held key and a
  separately reviewed verification design.

## Non-goal

The public static app is not a disguised production ingestion system. Pilot
code must not be imported into this app.
