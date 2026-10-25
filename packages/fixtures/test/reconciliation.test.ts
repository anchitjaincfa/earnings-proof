import assert from "node:assert/strict";
import test from "node:test";
import {
  reconcile,
  validateReconciliationOutput,
  type DealState,
} from "@earnings-proof/domain";
import {
  domainFixtures,
  fixtures,
  ruleSetRegistry,
} from "../src/index";

const expectedStatuses: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "clean-match": {
    "SYN-C-1001": "exact",
    "SYN-C-1002": "exact",
    "SYN-C-1003": "exact",
    "SYN-C-1004": "exact",
  },
  "rounding-edge": {
    "SYN-C-2001": "exact",
    "SYN-C-2002": "within_tolerance",
    "SYN-C-2003": "within_tolerance",
  },
  "offsetting-variances": {
    "SYN-C-3001": "claim_over",
    "SYN-C-3002": "claim_under",
    "SYN-C-3003": "exact",
  },
  "ambiguous-match": {
    "SYN-C-4001": "ambiguous",
    "SYN-C-4002": "exact",
  },
  "missing-evidence": {
    "SYN-C-5001": "exact",
    "SYN-C-5002": "no_evidence",
    "SYN-C-5003": "exact",
  },
};

const confirmedState = (
  definition: (typeof domainFixtures extends ReadonlyMap<string, infer T>
    ? T
    : never),
): DealState => ({
  seq: 1,
  deal: definition.deal,
  fixtureId: definition.id,
  fixtureHash: definition.hash,
  claims: definition.claims,
  documents: definition.documents.map((document) => ({
    ...document,
    state: "confirmed",
  })),
  facts: definition.facts,
  results: [],
  appliedCommandIds: [],
});

test("supported fixtures match per-claim goldens and trusted validation", () => {
  for (const [id, definition] of domainFixtures) {
    const state = confirmedState(definition);
    const output = reconcile(state, definition.ruleSet);
    assert(output.ok, id);
    if (!output.ok) continue;
    assert(
      validateReconciliationOutput(
        state,
        definition.ruleSet,
        output.value.results,
        output.value.totals,
      ).ok,
      id + " integrity",
    );
    assert.equal(output.value.results.length, definition.claims.length, id);
    assert.deepEqual(
      Object.fromEntries(
        output.value.results.map((result) => [
          "claimId" in result ? result.claimId : "unclaimed",
          result.status,
        ]),
      ),
      expectedStatuses[id],
      id + " statuses",
    );
    const raw = fixtures[id];
    const matched = output.value.results.filter((result) =>
      ["exact", "within_tolerance", "claim_over", "claim_under"].includes(
        result.status,
      ),
    ).length;
    const issues = output.value.results.filter(
      (result) => !["exact", "within_tolerance"].includes(result.status),
    ).length;
    assert.equal(matched, raw.expected.matchedCount, id + " matched");
    assert.equal(issues, raw.expected.issueCount, id + " issues");
    if (raw.expected.netVarianceCents !== undefined) {
      assert.equal(
        output.value.totals.netVariance,
        BigInt(raw.expected.netVarianceCents),
        id + " net",
      );
    }
    if (raw.expected.grossVarianceCents !== undefined) {
      assert.equal(
        output.value.totals.grossVariance,
        BigInt(raw.expected.grossVarianceCents),
        id + " gross",
      );
    }
  }
});

test("shared registry ids resolve the exact union rule used by every fixture", () => {
  const clean = domainFixtures.get("clean-match");
  const ambiguous = domainFixtures.get("ambiguous-match");
  assert(clean);
  assert(ambiguous);
  assert.equal(clean.ruleSet, ambiguous.ruleSet);
  assert.equal(ruleSetRegistry.resolve(clean.ruleSet.id), clean.ruleSet);
  assert.deepEqual(
    clean.ruleSet.categories.map((category) => category.category),
    ["legal", "owner_comp", "rent", "revenue", "vehicle"],
  );
});

test("unsupported form-year fixture is refused before registry publication", () => {
  assert.equal(domainFixtures.has("wrong-form-year"), false);
  assert.equal(ruleSetRegistry.resolve("syn-unsupported-2025"), undefined);
});
