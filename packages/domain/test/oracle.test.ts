import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import type { RoundingMode } from "../src/contracts";
import { mulDiv } from "../src/money";

interface Vector {
  readonly id: string;
  readonly a: string;
  readonly b: string;
  readonly d: string;
  readonly mode: RoundingMode;
  readonly expected: string;
}

const vectorsPath = fileURLToPath(
  new URL("../../../tools/oracle/vectors.json", import.meta.url),
);
const vectors = JSON.parse(readFileSync(vectorsPath, "utf8")) as Vector[];

function differs(
  implementation: (a: bigint, b: bigint, d: bigint, mode: RoundingMode) => bigint,
): boolean {
  return vectors.some(
    ({ a, b, d, mode, expected }) =>
      implementation(BigInt(a), BigInt(b), BigInt(d), mode).toString() !==
      expected,
  );
}

describe("independent Python oracle grid", () => {
  it("is exhaustive across signs, zero, divisors, ties, and all modes", () => {
    assert.equal(vectors.length, 1_890);
    assert.equal(vectors.some(({ b }) => BigInt(b) < 0n), true);
    assert.equal(vectors.some(({ b }) => BigInt(b) === 0n), true);
    assert.deepEqual(
      new Set(vectors.map(({ mode }) => mode)),
      new Set(["away", "trunc", "floor", "ceil", "half_up", "half_even"]),
    );
    assert.equal(
      vectors.some(
        ({ a, b, d }) =>
          (BigInt(a) * BigInt(b) * 2n) % BigInt(d) === 0n &&
          (BigInt(a) * BigInt(b)) % BigInt(d) !== 0n,
      ),
      true,
    );
    assert.equal(
      vectors.some(
        ({ a, b, d }) => (BigInt(a) * BigInt(b)) % BigInt(d) !== 0n,
      ),
      true,
    );
  });

  it("matches every committed vector", () => {
    for (const { a, b, d, mode, expected } of vectors) {
      assert.equal(
        mulDiv(BigInt(a), BigInt(b), BigInt(d), mode).toString(),
        expected,
      );
    }
  });
});

describe("genuine seeded mutant canaries", () => {
  it("kills a half-even to half-up mode substitution", () => {
    assert.equal(
      differs((a, b, d, mode) =>
        mulDiv(a, b, d, mode === "half_even" ? "half_up" : mode),
      ),
      true,
    );
  });

  it("kills a floor/ceil direction swap", () => {
    assert.equal(
      differs((a, b, d, mode) =>
        mulDiv(
          a,
          b,
          d,
          mode === "floor" ? "ceil" : mode === "ceil" ? "floor" : mode,
        ),
      ),
      true,
    );
  });

  it("kills an away-rounding sign sourced from a instead of a times b", () => {
    assert.equal(
      differs((a, b, d, mode) => {
        if (mode !== "away") return mulDiv(a, b, d, mode);
        const numerator = a * b;
        const quotient = numerator / d;
        if (numerator % d === 0n) return quotient;
        return quotient + (a < 0n ? -1n : 1n);
      }),
      true,
    );
  });

  it("kills a residual plug that truncates every inexact result", () => {
    assert.equal(
      differs((a, b, d, mode) => {
        const numerator = a * b;
        return numerator % d === 0n
          ? mulDiv(a, b, d, mode)
          : numerator / d;
      }),
      true,
    );
  });
});
