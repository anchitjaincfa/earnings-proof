import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  METHODOLOGY_RULES,
  ruleById,
  rulesForYear,
} from "../src/methodology/catalog";

describe("methodology catalog", () => {
  it("has unique stable IDs and complete public copy", () => {
    assert.equal(METHODOLOGY_RULES.length, 10);
    assert.equal(
      new Set(METHODOLOGY_RULES.map((rule) => rule.id)).size,
      METHODOLOGY_RULES.length,
    );
    for (const rule of METHODOLOGY_RULES) {
      assert.match(rule.id, /^EP-[A-Z]+-\d{2}$/);
      assert.equal(rule.title.length > 0, true);
      assert.equal(rule.formula.length > 0, true);
      assert.equal(rule.summary.length > 0, true);
    }
  });

  it("covers every published synthetic form-year page", () => {
    for (const year of [2023, 2024, 2025] as const) {
      const rules = rulesForYear(year);
      assert.equal(rules.length, METHODOLOGY_RULES.length);
      assert.equal(rules.every((rule) => rule.years.includes(year)), true);
    }
  });

  it("keeps implemented and planned claims explicit", () => {
    assert.deepEqual(
      METHODOLOGY_RULES.filter((rule) => rule.status === "implemented").map(
        (rule) => rule.id,
      ),
      [
        "EP-NUM-01",
        "EP-NUM-02",
        "EP-MODE-01",
        "EP-FIX-01",
        "EP-REPORT-01",
        "EP-MATCH-01",
        "EP-VAR-01",
        "EP-TOL-01",
        "EP-BRIDGE-01",
        "EP-PROV-01",
      ],
    );
    assert.equal(ruleById("EP-MATCH-01")?.status, "implemented");
    assert.equal(ruleById("unknown"), undefined);
  });

  it("is frozen at the public boundary", () => {
    assert.equal(Object.isFrozen(METHODOLOGY_RULES), true);
    assert.equal(Object.isFrozen(METHODOLOGY_RULES[0]), true);
    assert.equal(Object.isFrozen(METHODOLOGY_RULES[0]?.forms), true);
    assert.equal(Object.isFrozen(METHODOLOGY_RULES[0]?.years), true);
  });
});
