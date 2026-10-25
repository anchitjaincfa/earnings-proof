import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  METHODOLOGY_RULES,
  SUPPORTED_FORM_YEARS,
  formsForYear,
  ruleById,
  rulesForYear,
  supportsFormYear,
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

  it("publishes an exact non-cartesian supported form-year matrix", () => {
    assert.deepEqual(SUPPORTED_FORM_YEARS, [
      { formKind: "schedule_c", formYear: 2023 },
      { formKind: "1120_s", formYear: 2024 },
      { formKind: "schedule_c", formYear: 2024 },
      { formKind: "1120_s", formYear: 2025 },
    ]);
    assert.equal(supportsFormYear("schedule_c", 2023), true);
    assert.equal(supportsFormYear("schedule_c", 2024), true);
    assert.equal(supportsFormYear("1120_s", 2024), true);
    assert.equal(supportsFormYear("1120_s", 2025), true);
    assert.equal(supportsFormYear("1120_s", 2023), false);
    assert.equal(supportsFormYear("schedule_c", 2025), false);
    assert.deepEqual(formsForYear(2023), ["schedule_c"]);
    assert.deepEqual(formsForYear(2024), ["1120_s", "schedule_c"]);
    assert.deepEqual(formsForYear(2025), ["1120_s"]);
  });

  it("drives year rules from exact applicable pairs", () => {
    for (const year of [2023, 2024, 2025] as const) {
      const rules = rulesForYear(year);
      assert.equal(rules.length, METHODOLOGY_RULES.length);
      assert.equal(
        rules.every((rule) =>
          rule.formYears.some((pair) => pair.formYear === year),
        ),
        true,
      );
    }
  });

  it("keeps implementation status explicit", () => {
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
    assert.equal(Object.isFrozen(METHODOLOGY_RULES[0]?.formYears), true);
    assert.equal(Object.isFrozen(METHODOLOGY_RULES[0]?.formYears[0]), true);
    assert.equal(Object.isFrozen(SUPPORTED_FORM_YEARS), true);
  });
});
