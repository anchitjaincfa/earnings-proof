import type { Cents, Ppm, RoundingMode } from "../contracts";
import { cents, ppm } from "./brand";

function sign(value: bigint): bigint {
  return value < 0n ? -1n : 1n;
}

function abs(value: bigint): bigint {
  return value < 0n ? -value : value;
}

/**
 * Multiplies a by b, divides by a positive denominator, then rounds exactly.
 * BigInt truncates toward zero, so negative floor/ceil are handled explicitly.
 */
export function mulDiv(
  a: bigint,
  b: bigint,
  denominator: bigint,
  mode: RoundingMode,
): bigint {
  if (denominator <= 0n) {
    throw new RangeError("denominator must be positive");
  }
  const numerator = a * b;
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  if (remainder === 0n) return quotient;

  const away = quotient + sign(numerator);
  switch (mode) {
    case "trunc":
      return quotient;
    case "away":
      return away;
    case "floor":
      return numerator < 0n ? quotient - 1n : quotient;
    case "ceil":
      return numerator > 0n ? quotient + 1n : quotient;
    case "half_up":
      return 2n * abs(remainder) >= denominator ? away : quotient;
    case "half_even": {
      const doubled = 2n * abs(remainder);
      if (doubled > denominator) return away;
      if (doubled < denominator) return quotient;
      return abs(quotient) % 2n === 0n ? quotient : away;
    }
  }
}

export function addCents(...values: readonly Cents[]): Cents {
  let total = 0n;
  for (const value of values) total += value;
  return cents(total);
}

export function subtractCents(left: Cents, right: Cents): Cents {
  return cents(left - right);
}

export function absoluteCents(value: Cents): Cents {
  return cents(abs(value));
}

export function applyRate(
  amount: Cents,
  rate: Ppm,
  mode: RoundingMode = "half_up",
): Cents {
  return cents(mulDiv(amount, rate, 1_000_000n, mode));
}

export function ratioPpm(
  numerator: Cents,
  denominator: Cents,
  mode: RoundingMode = "half_up",
): Ppm {
  if (denominator === 0n) throw new RangeError("ratio denominator is zero");
  const normalizedDenominator = denominator < 0n ? -denominator : denominator;
  const normalizedNumerator = denominator < 0n ? -numerator : numerator;
  return ppm(mulDiv(normalizedNumerator, 1_000_000n, normalizedDenominator, mode));
}

export function splitCents(value: Cents): {
  readonly negative: boolean;
  readonly whole: bigint;
  readonly fraction: bigint;
} {
  const magnitude = abs(value);
  return {
    negative: value < 0n,
    whole: magnitude / 100n,
    fraction: magnitude % 100n,
  };
}
