import type { Cents, Ppm } from "../contracts";
import { cents, ppm } from "./brand";

const DOLLARS = /^(-)?(?:(?:0|[1-9]\d*)|(?:[1-9]\d{0,2}(?:,\d{3})+))(?:\.(\d{1,2}))?$/;
const INTEGER = /^-?(?:0|[1-9]\d*)$/;

export class MoneyParseError extends TypeError {
  readonly code = "INVALID_MONEY";

  constructor(message: string) {
    super(message);
    this.name = "MoneyParseError";
  }
}

export function parseDollars(input: string): Cents {
  const trimmed = input.trim();
  const match = DOLLARS.exec(trimmed);
  if (!match) {
    throw new MoneyParseError(
      "Enter dollars with at most two decimals and valid comma grouping",
    );
  }
  const negative = match[1] === "-";
  const fraction = (match[2] ?? "").padEnd(2, "0");
  const unsigned = trimmed
    .replace(/^-/, "")
    .replaceAll(",", "")
    .split(".")[0];
  if (unsigned === undefined) throw new MoneyParseError("Missing dollar value");
  const magnitude = BigInt(unsigned) * 100n + BigInt(fraction || "0");
  return cents(negative && magnitude !== 0n ? -magnitude : magnitude);
}

export function parseCanonicalCents(input: string): Cents {
  if (!INTEGER.test(input) || input === "-0") {
    throw new MoneyParseError("Canonical cents must be a base-10 integer string");
  }
  return cents(BigInt(input));
}

export function parseCanonicalPpm(input: string): Ppm {
  if (!INTEGER.test(input) || input === "-0") {
    throw new MoneyParseError("Canonical ppm must be a base-10 integer string");
  }
  return ppm(BigInt(input));
}
