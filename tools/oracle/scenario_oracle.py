#!/usr/bin/env python3
"""Independent fixture oracle for matching, tolerance, and no-plug summaries."""
from __future__ import annotations
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "packages" / "fixtures" / "data"
EXPECTED_IDS = {
    "clean-match",
    "rounding-edge",
    "offsetting-variances",
    "ambiguous-match",
    "missing-evidence",
    "wrong-form-year",
}

def ceil_rate(amount: int, ppm: int) -> int:
    product = abs(amount) * ppm
    return (product + 999_999) // 1_000_000

def evaluate(fixture: dict) -> dict:
    if "unsupported" in fixture["ruleSet"]["id"]:
        return {
            "outcome": "refused",
            "matchedCount": 0,
            "issueCount": 1,
            "reason": "unsupported_form_year",
        }

    fact_map: dict[tuple[str, str], list[tuple[int, str]]] = {}
    for document in fixture["documents"]:
        for fact in document["facts"]:
            key = (fact["category"], fact["counterpartyKey"])
            fact_map.setdefault(key, []).append(
                (int(fact["amountCents"]), document["independenceGroup"])
            )

    matched = issues = net = gross = 0
    ambiguous_present = False
    abs_tol = int(fixture["ruleSet"]["absTolCents"])
    rel_ppm = int(fixture["ruleSet"]["relTolPpm"])
    for claim in fixture["claims"]:
        key = (claim["category"], claim["counterpartyKey"])
        candidates = fact_map.get(key, [])
        if not candidates:
            issues += 1
            continue
        distinct_amounts = {amount for amount, _ in candidates}
        distinct_groups = {group for _, group in candidates}
        independently_equal = (
            len(candidates) > 1
            and len(distinct_amounts) == 1
            and len(distinct_groups) == len(candidates)
        )
        if len(candidates) > 1 and not independently_equal:
            issues += 1
            ambiguous_present = True
            continue
        matched += 1
        evidence = candidates[0][0]
        variance = int(claim["amountCents"]) - evidence
        tolerance = max(abs_tol, ceil_rate(evidence, rel_ppm))
        net += variance
        gross += abs(variance)
        if abs(variance) > tolerance:
            issues += 1

    if issues == 0 and gross == 0:
        outcome = "clean"
    elif issues == 0:
        outcome = "rounding"
    elif net == 0 and gross > 0:
        outcome = "offsetting"
    elif ambiguous_present:
        outcome = "ambiguous"
    else:
        outcome = "missing"

    return {
        "outcome": outcome,
        "matchedCount": matched,
        "issueCount": issues,
        "netVarianceCents": str(net),
        "grossVarianceCents": str(gross),
    }

def main() -> int:
    paths = sorted(DATA.glob("*.json"))
    if len(paths) != 6:
        print(f"expected 6 fixture files, found {len(paths)}", file=sys.stderr)
        return 1
    ids: set[str] = set()
    failures: list[str] = []
    for path in paths:
        fixture = json.loads(path.read_text())
        ids.add(fixture["id"])
        actual = evaluate(fixture)
        expected = fixture["expected"]
        if actual != expected:
            failures.append(
                f"{path.name}: expected {json.dumps(expected, sort_keys=True)}, "
                f"got {json.dumps(actual, sort_keys=True)}"
            )
    if ids != EXPECTED_IDS:
        failures.append(f"fixture ids differ: {sorted(ids)}")
    if failures:
        print("\n".join(failures), file=sys.stderr)
        return 1
    print("scenario oracle: all 6 expected blocks independently reproduced")
    return 0

if __name__ == "__main__":
    sys.exit(main())
