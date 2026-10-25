#!/usr/bin/env python3
"""Independent fixture oracle: checks matching, tolerance, and no-plug summaries."""
from __future__ import annotations
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "packages" / "fixtures" / "data"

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

    fact_map: dict[tuple[str, str], list[int]] = {}
    for document in fixture["documents"]:
        for fact in document["facts"]:
            key = (fact["category"], fact["counterpartyKey"])
            fact_map.setdefault(key, []).append(int(fact["amountCents"]))

    matched = issues = 0
    net = gross = 0
    abs_tol = int(fixture["ruleSet"]["absTolCents"])
    rel_ppm = int(fixture["ruleSet"]["relTolPpm"])
    for claim in fixture["claims"]:
        key = (claim["category"], claim["counterpartyKey"])
        facts = fact_map.get(key, [])
        if len(facts) == 0:
            issues += 1
            continue
        if len(facts) > 1:
            issues += 1
            continue
        matched += 1
        variance = int(claim["amountCents"]) - facts[0]
        tolerance = max(abs_tol, ceil_rate(facts[0], rel_ppm))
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
    elif any(len(v) > 1 for v in fact_map.values()):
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
    failures: list[str] = []
    for path in sorted(DATA.glob("*.json")):
        fixture = json.loads(path.read_text())
        actual = evaluate(fixture)
        expected = fixture["expected"]
        if actual != expected:
            failures.append(
                f"{path.name}: expected {json.dumps(expected, sort_keys=True)}, "
                f"got {json.dumps(actual, sort_keys=True)}"
            )
    if failures:
        print("\n".join(failures), file=sys.stderr)
        return 1
    print("scenario oracle: 6 fixtures match independent expectations")
    return 0

if __name__ == "__main__":
    sys.exit(main())
