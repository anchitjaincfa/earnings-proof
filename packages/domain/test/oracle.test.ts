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

describe("independent Python oracle vectors", () => {
  it("has a meaningful corpus", () => assert.ok(vectors.length >= 10));

  for (const vector of vectors) {
    it(vector.id, () => {
      assert.equal(
        mulDiv(
          BigInt(vector.a),
          BigInt(vector.b),
          BigInt(vector.d),
          vector.mode,
        ).toString(),
        vector.expected,
      );
    });
  }
});

describe("seeded bug canaries", () => {
  it("the corpus detects half-up substituted for half-even", () => {
    const caught = vectors.some(
      (vector) =>
        vector.mode === "half_even" &&
        mulDiv(
          BigInt(vector.a),
          BigInt(vector.b),
          BigInt(vector.d),
          "half_up",
        ).toString() !== vector.expected,
    );
    assert.equal(caught, true);
  });

  it("the corpus detects a floor/ceil swap", () => {
    const caught = vectors.some(
      (vector) =>
        vector.mode === "floor" &&
        mulDiv(
          BigInt(vector.a),
          BigInt(vector.b),
          BigInt(vector.d),
          "ceil",
        ).toString() !== vector.expected,
    );
    assert.equal(caught, true);
  });

  it("the corpus detects a sign flip", () => {
    const caught = vectors.some(
      (vector) =>
        (
          -mulDiv(
            BigInt(vector.a),
            BigInt(vector.b),
            BigInt(vector.d),
            vector.mode,
          )
        ).toString() !== vector.expected,
    );
    assert.equal(caught, true);
  });
});
