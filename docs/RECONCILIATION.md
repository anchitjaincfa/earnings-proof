---
status: implemented
evidence:
  - packages/domain/test/reconciliation.test.ts
  - packages/fixtures/test/reconciliation.test.ts
---

# Deterministic reconciliation

The engine implements **EP-MATCH-01**, **EP-VAR-01**, **EP-TOL-01**, and **EP-PROV-01** with integer-only money and rates.

- Exact form, year, category, and counterparty keys match.
- Identical amounts from independent synthetic sources are cross-confirming evidence, not additive revenue.
- Unequal duplicate candidates under a single-value rule are ambiguous.
- Sum rules aggregate every candidate.
- Basis or form-year conflicts remain explicitly not testable.
- Tolerances use the published rule-set rounding mode.
- Totals retain unmatched claims and unmatched evidence as named lines.
- The no-plug invariant throws rather than inventing a balancing amount.

These rules apply only to the built-in synthetic scenarios and are not tax, accounting, valuation, or lender guidance.
