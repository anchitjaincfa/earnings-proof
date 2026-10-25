import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FIXTURE_IDS, fixtures, getFixture } from "../src/index";

const sensitivePatterns = [
  /\b\d{3}-\d{2}-\d{4}\b/,
  /\b\d{2}-\d{7}\b/,
  /\b\d{9,17}\b/,
];

describe("synthetic fixture corpus", () => {
  it("contains exactly six stable scenarios", () => {
    assert.deepEqual(Object.keys(fixtures).sort(), [...FIXTURE_IDS].sort());
    assert.equal(FIXTURE_IDS.length, 6);
  });

  it("uses synthetic namespaces and contains no obvious sensitive identifiers", () => {
    for (const [index, id] of FIXTURE_IDS.entries()) {
      const fixture = getFixture(id);
      assert.equal(fixture.synthetic, true);
      assert.equal(fixture.fixtureCode, `SYN-000${index + 1}`);
      assert.match(JSON.stringify(fixture), /synthetic/i);
      for (const pattern of sensitivePatterns) {
        assert.doesNotMatch(JSON.stringify(fixture), pattern);
      }
      for (const claim of fixture.claims) {
        assert.match(claim.id, /^SYN-C-/);
        assert.doesNotThrow(() => BigInt(claim.amountCents));
      }
      for (const document of fixture.documents) {
        assert.match(document.id, /^SYN-D-/);
        assert.equal(document.facts.length > 0, true);
      }
    }
  });

  it("covers all intended result shapes", () => {
    assert.deepEqual(
      FIXTURE_IDS.map((id) => getFixture(id).expected.outcome),
      ["clean", "rounding", "offsetting", "ambiguous", "missing", "refused"],
    );
  });

  it("makes offsetting risk visible despite zero net variance", () => {
    const fixture = getFixture("offsetting-variances");
    assert.equal(fixture.expected.netVarianceCents, "0");
    assert.equal(fixture.expected.grossVarianceCents, "5000000");
    assert.equal(BigInt(fixture.expected.grossVarianceCents), 5_000_000n);
  });

  it("never supplies a fallback result for the unsupported form-year", () => {
    const fixture = getFixture("wrong-form-year");
    assert.equal(fixture.expected.outcome, "refused");
    assert.equal(fixture.expected.matchedCount, 0);
    assert.equal(fixture.expected.reason, "unsupported_form_year");
  });
});
