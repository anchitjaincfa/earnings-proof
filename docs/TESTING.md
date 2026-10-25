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

## Added by this workstream

The methodology catalog test enforces unique rule identifiers, valid
form-year coverage, explicit statuses, and a frozen public boundary. The
documentation guard compares every methodology rule identifier, formula, and
status with the canonical JSON catalog.

## Planned before a private pilot

Browser end-to-end tests, accessibility scans on every route, mutation scoring,
consented real-document extraction evaluation, expert comparison of financial
outputs, and an independent security assessment become blocking.
