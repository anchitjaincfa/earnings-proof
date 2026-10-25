---
status: implemented
---

# Testing

## Blocking today

- Strict TypeScript and ESLint.
- Runtime contract and event tests.
- Exact BigInt numeric tests across signs, ties, bounds, and overflow.
- An independent Python rational oracle with 1,894 committed vectors.
- Seeded numeric mutants that must be detected.
- An independent fixture oracle that reproduces all six expected result blocks.
- Workspace, source-boundary, CSP, route, documentation, and output guards with
  positive and negative controls.
- Static production build.

## Cross-package integration

Integration tests execute every synthetic fixture through commands, reducer replay, reconciliation, and report generation. They verify scenario identity, statuses, totals, provenance, bridge completeness, fingerprints, refusal gates, session-log tamper handling, and public copy boundaries. The documentation guard also compares every methodology rule identifier, formula, and status with the canonical JSON catalog.

## Planned before a private pilot

Browser end-to-end tests, accessibility scans on every route, mutation scoring,
consented real-document extraction evaluation, expert comparison of financial
outputs, and an independent security assessment become blocking.
