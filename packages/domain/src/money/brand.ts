import {
  MAX_ABS_CENTS,
  MAX_ABS_PPM,
  type Cents,
  type Ppm,
} from "../contracts";

export class NumericRangeError extends RangeError {
  readonly code = "NUMERIC_RANGE";

  constructor(kind: "cents" | "ppm", value: bigint) {
    super(`${kind} value ${value.toString()} exceeds the supported range`);
    this.name = "NumericRangeError";
  }
}

export function cents(value: bigint): Cents {
  if (value < -MAX_ABS_CENTS || value > MAX_ABS_CENTS) {
    throw new NumericRangeError("cents", value);
  }
  return value as Cents;
}

export function ppm(value: bigint): Ppm {
  if (value < -MAX_ABS_PPM || value > MAX_ABS_PPM) {
    throw new NumericRangeError("ppm", value);
  }
  return value as Ppm;
}

export const ZERO_CENTS = cents(0n);
export const ONE_MILLION_PPM = ppm(1_000_000n);
