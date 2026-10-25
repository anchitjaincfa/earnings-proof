---
status: implemented
---

# Numeric contract

Amounts are branded BigInt cents bounded to ±10¹³ cents. Rates are branded
integer parts per million. JSON stores both as canonical base-10 strings and
forbids negative zero.

All multiplication and division go through the centralized numeric helper,
which defines away, trunc, floor, ceil, half-up, and half-even behavior for
positive and negative values. Dollar input is rejected rather than rounded
when it has more than two decimal places.

An independent Python fractions oracle generates the committed vectors. Tests
compare the TypeScript engine with those vectors and prove that seeded
half-even, direction, and sign defects are detected.
