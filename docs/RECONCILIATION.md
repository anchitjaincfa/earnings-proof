---
status: implemented
---

# Deterministic reconciliation

The engine implements **EP-MATCH-01**, **EP-VAR-01**, **EP-TOL-01**, **EP-BRIDGE-01**, and **EP-PROV-01** with integer-only money and rates.

- Exact form, year, category, and counterparty keys match.
- Identical amounts from distinct independence groups are cross-confirming evidence, not additive revenue; their raw duplicate amount remains visible as excluded evidence.
- Same-group, unequal, or otherwise non-independent candidates under a single-value rule are ambiguous.
- Sum rules aggregate every candidate exactly once.
- Basis and form-year conflicts remain explicit unresolved results.
- Tolerances use the selected rule-set rounding mode and expose the threshold on every matched result.
- Totals retain unmatched, unresolved, and excluded evidence as named bridge lines.
- The no-plug invariant checks raw claim cents minus raw evidence cents against the complete bridge and throws on any residual.

Duplicate claim match keys are refused because a fact cannot be allocated safely between indistinguishable claims. Output is sorted by code-unit identifiers, so replay is independent of input array order.

These rules apply only to the built-in synthetic scenarios and are not tax, accounting, valuation, or lender guidance.
