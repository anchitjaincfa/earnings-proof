import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  FIXTURE_IDS,
  fixtures,
  getFixture,
  validateFixture,
} from "../src/index";

function clone(value: unknown): Record<string, unknown> {
  return JSON.parse(JSON.stringify(value)) as Record<string, unknown>;
}

function nestedRecord(
  owner: Record<string, unknown>,
  key: string,
): Record<string, unknown> {
  return owner[key] as Record<string, unknown>;
}

function firstRecord(
  owner: Record<string, unknown>,
  key: string,
): Record<string, unknown> {
  return (owner[key] as Record<string, unknown>[])[0]!;
}

describe("synthetic fixture corpus", () => {
  it("contains exactly six unique, complete fixtures", () => {
    assert.equal(Object.keys(fixtures).length, 6);
    assert.deepEqual(Object.keys(fixtures).sort(), [...FIXTURE_IDS].sort());
    assert.equal(new Set(FIXTURE_IDS).size, 6);
  });

  it("validates every imported fixture and all identifiers are globally unique", () => {
    for (const [index, id] of FIXTURE_IDS.entries()) {
      const fixture = getFixture(id);
      assert.doesNotThrow(() => validateFixture(fixture));
      assert.equal(fixture.synthetic, true);
      assert.equal(fixture.fixtureCode, `SYN-000${index + 1}`);
      assert.match(fixture.title, / \(Synthetic\)$/);
      const ids = [
        ...fixture.claims.map((claim) => claim.id),
        ...fixture.documents.flatMap((document) => [
          document.id,
          ...document.facts.map((fact) => fact.id),
        ]),
      ];
      assert.equal(new Set(ids).size, ids.length);
    }
  });

  it("covers every intended outcome", () => {
    assert.deepEqual(
      FIXTURE_IDS.map((id) => getFixture(id).expected.outcome),
      ["clean", "rounding", "offsetting", "ambiguous", "missing", "refused"],
    );
  });

  it("makes offsetting risk visible despite zero net variance", () => {
    const fixture = getFixture("offsetting-variances");
    assert.equal(fixture.expected.netVarianceCents, "0");
    assert.equal(fixture.expected.grossVarianceCents, "5000000");
  });

  it("refuses an unsupported form-year instead of supplying a fallback", () => {
    const fixture = getFixture("wrong-form-year");
    assert.equal(fixture.expected.outcome, "refused");
    assert.equal(fixture.expected.matchedCount, 0);
    assert.equal(fixture.expected.reason, "unsupported_form_year");
  });

  it("rejects malformed enums, out-of-range money, duplicate IDs, and non-synthetic data", () => {
    const base = getFixture("clean-match");

    const badMode = clone(base);
    nestedRecord(badMode, "ruleSet").rounding = "nearest";
    assert.throws(() => validateFixture(badMode), /rounding/);

    const badMoney = clone(base);
    firstRecord(badMoney, "claims").amountCents = "10000000000001";
    assert.throws(() => validateFixture(badMoney), /supported range/);

    const duplicate = clone(base);
    const duplicateDocuments = duplicate.documents as Record<string, unknown>[];
    duplicateDocuments[1]!.id = duplicateDocuments[0]!.id;
    assert.throws(() => validateFixture(duplicate), /duplicate id/);

    const real = clone(base);
    real.synthetic = false;
    assert.throws(() => validateFixture(real), /synthetic/);

    const badKind = clone(base);
    firstRecord(badKind, "documents").kind = "spreadsheet";
    assert.throws(() => validateFixture(badKind), /document kind/);
  });
});
