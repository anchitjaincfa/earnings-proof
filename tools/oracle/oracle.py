#!/usr/bin/env python3
"""Independent rational-arithmetic oracle for the TypeScript numeric engine."""
from __future__ import annotations
import json
from fractions import Fraction
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent

def trunc_fraction(value: Fraction) -> int:
    magnitude = abs(value.numerator) // value.denominator
    return -magnitude if value < 0 else magnitude

def round_fraction(value: Fraction, mode: str) -> int:
    quotient = trunc_fraction(value)
    if value == quotient:
        return quotient
    away = quotient + (1 if value > 0 else -1)
    if mode == "trunc":
        return quotient
    if mode == "away":
        return away
    if mode == "floor":
        return value.numerator // value.denominator
    if mode == "ceil":
        return -((-value.numerator) // value.denominator)
    delta = abs(value - quotient)
    if mode == "half_up":
        return away if delta >= Fraction(1, 2) else quotient
    if mode == "half_even":
        if delta > Fraction(1, 2):
            return away
        if delta < Fraction(1, 2):
            return quotient
        return quotient if quotient % 2 == 0 else away
    raise ValueError(f"unknown mode: {mode}")

def generate() -> list[dict[str, str]]:
    grid = json.loads((ROOT / "cases.json").read_text())
    vectors: list[dict[str, str]] = []
    for a in grid["a"]:
        for b in grid["b"]:
            for d in grid["d"]:
                for mode in grid["modes"]:
                    value = Fraction(int(a) * int(b), int(d))
                    vectors.append(
                        {
                            "id": f"a{a}-b{b}-d{d}-{mode}",
                            "a": a,
                            "b": b,
                            "d": d,
                            "mode": mode,
                            "expected": str(round_fraction(value, mode)),
                        }
                    )
    for case in grid["extras"]:
        value = Fraction(int(case["a"]) * int(case["b"]), int(case["d"]))
        vectors.append({**case, "expected": str(round_fraction(value, case["mode"]))})
    return vectors

if __name__ == "__main__":
    generated = generate()
    encoded = json.dumps(generated, indent=2, sort_keys=True) + "\n"
    if "--check" in sys.argv:
        current = (ROOT / "vectors.json").read_text()
        if current != encoded:
            print("oracle vectors are stale", file=sys.stderr)
            sys.exit(1)
        if len(generated) != 1894:
            print(f"numeric oracle unexpectedly has {len(generated)} vectors", file=sys.stderr)
            sys.exit(1)
        print("numeric oracle: 1894 exhaustive and boundary vectors match")
    else:
        print(encoded, end="")
