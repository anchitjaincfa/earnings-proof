---
status: implemented
---

# Architecture

## Implemented topology

The repository contains exactly three workspace packages:

1. packages/domain: pure TypeScript contracts, exact numeric operations, event
   reduction, fingerprints, report snapshots, and the methodology catalog.
2. packages/fixtures: six synthetic scenario records and runtime validation.
3. apps/web: a Next.js static export with no ingestion route.

This documentation branch imports the methodology catalog into methodology
pages. It does not claim that the rest of the website consumes domain events,
reconciliation, or report generation. That user-flow integration belongs to
the separately reviewed app-integration workstream and becomes implemented
only when that workstream is merged.

Domain state can be reconstructed from append-only events. Commands carry an
expected sequence and command identifier. Snapshot fingerprints use
domain-separated SHA-256 over the pinned canonical profile; timestamps are
excluded from hashed domain content.

CI enforces workspace count, source boundaries, CSP policy, expected routes,
fixture and numeric tests, independent Python oracles, and static output
guards.

## Planned triggers

- The first approved confidential document triggers a separate pilot origin,
  authentication, tenant storage, and a database-backed event repository.
- Measured background-processing latency—not speculation—triggers a queue.
- A real report signature, if ever required, uses a server-held key and a
  separately reviewed verification design.

## Non-goal

The public static app is not a disguised production ingestion system. Pilot
code must not be imported into this app.
