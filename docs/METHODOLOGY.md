---
status: implemented
---

# Methodology

This table is checked against
packages/domain/src/methodology/catalog.json. Its identifiers, formulas, and
statuses must match the runtime catalog exactly.

| Rule ID      | Status      | Formula                                                                                               |
| ------------ | ----------- | ----------------------------------------------------------------------------------------------------- |
| EP-NUM-01    | implemented | money := integer cents; abs(money) <= 10^13                                                           |
| EP-NUM-02    | implemented | mulDiv(a,b,d,mode) := round_mode((a×b)/d), d > 0                                                      |
| EP-MODE-01   | implemented | claim_sheet => no evidence, reconciliation, or report command                                         |
| EP-FIX-01    | implemented | full evidence flow => synthetic fixture only                                                          |
| EP-REPORT-01 | implemented | fingerprint := SHA-256("earnings-proof/report/v1\\n" + canonicalize_v2(snapshot without fingerprint)) |
| EP-MATCH-01  | planned     | match key := category + counterparty + form + year                                                    |
| EP-VAR-01    | planned     | variance := claim - evidence                                                                          |
| EP-TOL-01    | planned     | tolerance := max(absolute floor, round(abs(evidence) × ppm / 10^6))                                   |
| EP-BRIDGE-01 | planned     | claims - evidence = net + unmatched claims - unmatched evidence                                       |
| EP-PROV-01   | planned     | provenance(derived) := minimum(provenance(inputs))                                                    |

## Interpretation

Implemented means code and tests exist in this repository. Planned means the
public page may explain intended behavior, but no result may claim that
behavior has run. Reconciliation rules stay planned until the reconciliation
workstream is merged and its tests pass; page wiring stays separately gated.

Form-year pages are synthetic fixture-coverage views generated from this
catalog and the fixture package. A refused fixture is displayed as refused,
not silently treated as supported. These pages are not real tax-form mappings.
Exact agreement between two synthetic records means only that their stated
values agree; it does not establish authenticity.
