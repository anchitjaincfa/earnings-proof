---
status: implemented
---

# Methodology

This table is checked against
packages/domain/src/methodology/catalog.json. Its identifiers, formulas, and
statuses must match the runtime catalog exactly.

| Rule ID      | Status      | Formula                                                                                                                       |
| ------------ | ----------- | ----------------------------------------------------------------------------------------------------------------------------- |
| EP-NUM-01    | implemented | money := integer cents; abs(money) <= 10^13                                                                                   |
| EP-NUM-02    | implemented | mulDiv(a,b,d,mode) := round_mode((a×b)/d), d > 0                                                                              |
| EP-MODE-01   | implemented | claim_sheet => no evidence, reconciliation, or report command                                                                 |
| EP-FIX-01    | implemented | full evidence flow => synthetic fixture only                                                                                  |
| EP-REPORT-01 | implemented | fingerprint := SHA-256("earnings-proof/report/v1\\n" + canonicalize_v2(snapshot without fingerprint))                         |
| EP-MATCH-01  | implemented | match key := category + counterparty + form + year                                                                            |
| EP-VAR-01    | implemented | variance := claim - evidence                                                                                                  |
| EP-TOL-01    | implemented | tolerance := max(absolute floor, round(abs(evidence) × ppm / 10^6))                                                           |
| EP-BRIDGE-01 | implemented | claims - evidence = net + unmatched claims - unmatched evidence + unresolved claims - unresolved evidence - excluded evidence |
| EP-PROV-01   | implemented | provenance(derived) := minimum(provenance(inputs))                                                                            |

## Interpretation

Implemented means code and tests exist in this repository. The reconciliation
rules are implemented by the merged deterministic engine and its golden,
property, bridge, ambiguity, refusal, and mutation tests. Catalog rendering is
implemented separately from website user-flow integration; the latter remains
gated on its own reviewed workstream.

Form-year pages are synthetic fixture-coverage views generated from the
catalog's explicit form-year pairs and the fixture package. Schedule C 2025 is
refused and is not in the supported-pair catalog. These pages are not real
tax-form mappings. Exact agreement between synthetic records means only that
their stated values agree; it does not establish authenticity.
