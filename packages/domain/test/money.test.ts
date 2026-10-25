import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  MAX_ABS_CENTS,
  MAX_ABS_PPM,
  absoluteCents,
  addCents,
  applyRate,
  canonicalCents,
  canonicalPpm,
  cents,
  formatDollars,
  mulDiv,
  parseCanonicalCents,
  parseCanonicalPpm,
  parseDollars,
  ppm,
  ratioPpm,
  splitCents,
  subtractCents,
} from "../src/index";

describe("mulDiv", () => {
  const modes = ["away", "trunc", "floor", "ceil", "half_up", "half_even"] as const;

  it("requires bigint operands, a positive denominator, and a supported mode", () => {
    assert.throws(() => mulDiv(1n, 1n, 0n, "half_up"), /positive/);
    assert.throws(() => mulDiv(1n, 1n, -1n, "half_up"), /positive/);
    assert.throws(
      () => mulDiv(1 as unknown as bigint, 1n, 1n, "half_up"),
      /bigint/,
    );
    assert.throws(
      () => mulDiv(1n, 1n, 1n, "nearest" as unknown as "half_up"),
      /rounding mode/,
    );
  });

  it("rounds positive and negative ties exactly", () => {
    assert.equal(mulDiv(5n, 1n, 2n, "half_up"), 3n);
    assert.equal(mulDiv(-5n, 1n, 2n, "half_up"), -3n);
    assert.equal(mulDiv(5n, 1n, 2n, "half_even"), 2n);
    assert.equal(mulDiv(7n, 1n, 2n, "half_even"), 4n);
    assert.equal(mulDiv(-5n, 1n, 2n, "half_even"), -2n);
    assert.equal(mulDiv(-7n, 1n, 2n, "half_even"), -4n);
  });

  it("implements directional modes for both signs", () => {
    assert.deepEqual(
      modes.map((mode) => mulDiv(7n, 1n, 3n, mode)),
      [3n, 2n, 2n, 3n, 2n, 2n],
    );
    assert.deepEqual(
      modes.map((mode) => mulDiv(-7n, 1n, 3n, mode)),
      [-3n, -2n, -3n, -2n, -2n, -2n],
    );
  });

  it("returns exact quotients unchanged", () => {
    for (const mode of modes) assert.equal(mulDiv(-12n, 3n, 4n, mode), -9n);
  });
});

describe("money branding and arithmetic", () => {
  it("enforces supported bounds and derived overflow", () => {
    assert.equal(cents(MAX_ABS_CENTS), MAX_ABS_CENTS);
    assert.throws(() => cents(1 as unknown as bigint), /must be a bigint/);
    assert.throws(() => cents(Number.NaN as unknown as bigint), /must be a bigint/);
    assert.throws(() => cents(1.5 as unknown as bigint), /must be a bigint/);
    assert.throws(() => ppm(1 as unknown as bigint), /must be a bigint/);
    assert.equal(cents(-MAX_ABS_CENTS), -MAX_ABS_CENTS);
    assert.throws(() => cents(MAX_ABS_CENTS + 1n), /supported range/);
    assert.equal(ppm(MAX_ABS_PPM), MAX_ABS_PPM);
    assert.throws(() => ppm(-MAX_ABS_PPM - 1n), /supported range/);
    assert.throws(
      () => addCents(cents(MAX_ABS_CENTS), cents(1n)),
      /supported range/,
    );
    assert.throws(
      () => applyRate(cents(MAX_ABS_CENTS), ppm(2_000_000n)),
      /supported range/,
    );
  });

  it("adds, subtracts, absolutes and applies rates", () => {
    assert.equal(addCents(cents(100n), cents(-25n), cents(5n)), 80n);
    assert.equal(subtractCents(cents(100n), cents(125n)), -25n);
    assert.equal(absoluteCents(cents(-25n)), 25n);
    assert.equal(applyRate(cents(10_001n), ppm(125_000n)), 1_250n);
  });

  it("computes signed ratios and refuses zero or out-of-range results", () => {
    assert.equal(ratioPpm(cents(1n), cents(4n)), 250_000n);
    assert.equal(ratioPpm(cents(1n), cents(-4n)), -250_000n);
    assert.equal(ratioPpm(cents(-1n), cents(-4n)), 250_000n);
    assert.throws(() => ratioPpm(cents(1n), cents(0n)), /zero/);
    assert.throws(
      () => ratioPpm(cents(MAX_ABS_CENTS), cents(1n)),
      /supported range/,
    );
  });
});

describe("parsing and formatting", () => {
  it("parses strict dollar input without whitespace or silent rounding", () => {
    assert.equal(parseDollars("1,234.5"), 123_450n);
    assert.equal(parseDollars("-0.01"), -1n);
    assert.equal(parseDollars("-0"), 0n);
    assert.equal(parseDollars("100,000,000,000.00"), MAX_ABS_CENTS);
    assert.equal(parseDollars("-100,000,000,000.00"), -MAX_ABS_CENTS);
    assert.throws(() => parseDollars("100,000,000,000.01"), /supported range/);
    assert.throws(() => parseDollars("-100,000,000,000.01"), /supported range/);
    for (const invalid of [
      "01.00",
      "1,23.00",
      "1.234",
      "$1.00",
      "NaN",
      "",
      " 1.00",
      "1.00 ",
      "1".repeat(33),
    ]) {
      assert.throws(() => parseDollars(invalid), /Enter dollars|length/);
    }
  });

  it("round-trips canonical strings and rejects noncanonical values", () => {
    assert.equal(parseCanonicalCents("123"), 123n);
    assert.equal(parseCanonicalPpm("-125000"), -125_000n);
    assert.equal(parseCanonicalPpm(MAX_ABS_PPM.toString()), MAX_ABS_PPM);
    assert.equal(parseCanonicalPpm((-MAX_ABS_PPM).toString()), -MAX_ABS_PPM);
    assert.throws(() => parseCanonicalPpm("-0"), /base-10/);
    assert.throws(() => parseCanonicalPpm((MAX_ABS_PPM + 1n).toString()), /supported range/);
    for (const invalid of ["-0", "+1", "01", " 1", "1 ", "1.0"]) {
      assert.throws(() => parseCanonicalCents(invalid), /base-10/);
    }
    assert.throws(
      () => parseCanonicalCents("10000000000001"),
      /supported range/,
    );
    assert.equal(canonicalCents(cents(0n)), "0");
    assert.equal(canonicalPpm(ppm(-1n)), "-1");
  });

  it("formats boundary and signed dollar values exactly", () => {
    assert.equal(formatDollars(cents(123_456_789n)), "$1,234,567.89");
    assert.equal(formatDollars(cents(-1n)), "-$0.01");
    assert.equal(formatDollars(cents(MAX_ABS_CENTS)), "$100,000,000,000.00");
    assert.equal(formatDollars(cents(-MAX_ABS_CENTS)), "-$100,000,000,000.00");
    assert.deepEqual(splitCents(cents(-123n)), {
      negative: true,
      whole: 1n,
      fraction: 23n,
    });
  });
});
