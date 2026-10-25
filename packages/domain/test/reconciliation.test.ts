import assert from "node:assert/strict";
import test from "node:test";
import {
  assertNoPlug,
  canonicalize,
  cents,
  createRuleSet,
  mulDiv,
  reconcile,
  validateReconciliationOutput,
  type AccountingBasis,
  type Cents,
  type ClaimId,
  type ClaimLine,
  type DealId,
  type DealState,
  type DocumentId,
  type EvidenceDocument,
  type EvidenceFact,
  type FactId,
  type Ppm,
  type Provenance,
  type RoundingMode,
  type RuleSet,
} from "../src/index";

const key = {
  category: "revenue",
  counterpartyKey: "all",
  formKind: "1120_s" as const,
  formYear: 2024 as const,
};
const deal = {
  id: "deal" as DealId,
  name: "Synthetic",
  mode: "synthetic_evidence" as const,
  synthetic: true as const,
  fixtureId: "fixture",
  formKind: "1120_s" as const,
  formYear: 2024 as const,
  ruleSetId: "rules",
  schemaVersion: 1 as const,
};
const rule = (
  aggregation: "single" | "sum" = "single",
  rounding: RoundingMode = "half_even",
  abs = 100n,
  relative = 1_000n,
): RuleSet =>
  createRuleSet({
    id: "rules",
    version: "1",
    formKind: "1120_s",
    formYear: 2024,
    categories: ["revenue"],
    absTolCents: cents(abs),
    relTolPpm: relative as Ppm,
    rounding,
    aggregation: { revenue: aggregation },
  });

const claim = (
  id: string,
  amount: bigint,
  overrides: Partial<ClaimLine> = {},
): ClaimLine => ({
  id: id as ClaimId,
  key,
  label: "Revenue",
  amount: cents(amount),
  basis: "cash",
  provenance: "user_asserted",
  ...overrides,
});
const document = (
  id: string,
  group = id,
  basis: AccountingBasis = "cash",
): EvidenceDocument => ({
  id: id as DocumentId,
  kind: "tax_return",
  formKind: "1120_s",
  formYear: 2024,
  issuerKey: id,
  basis,
  synthetic: true,
  independenceGroup: group,
  state: "confirmed",
});
const fact = (
  id: string,
  documentId: string,
  amount: bigint,
  overrides: Partial<EvidenceFact> = {},
): EvidenceFact => ({
  id: id as FactId,
  documentId: documentId as DocumentId,
  key,
  label: "Evidence",
  amount: cents(amount),
  provenance: "document_stated_synthetic",
  locator: { locatorHash: "locator:" + id },
  ...overrides,
});
const state = (
  claims: readonly ClaimLine[],
  facts: readonly EvidenceFact[],
  documents?: readonly EvidenceDocument[],
): DealState => ({
  seq: 1,
  deal,
  fixtureId: "fixture",
  fixtureHash: "hash",
  claims,
  documents:
    documents ??
    [...new Set(facts.map((item) => item.documentId))].map((id) =>
      document(id),
    ),
  facts,
  results: [],
  appliedCommandIds: [],
});

const expectOutput = (input: DealState, rules: RuleSet) => {
  const output = reconcile(input, rules);
  assert(output.ok, output.ok ? "" : output.error.code + ":" + output.error.message);
  if (!output.ok) throw new Error("unreachable");
  assert(
    validateReconciliationOutput(
      input,
      rules,
      output.value.results,
      output.value.totals,
    ).ok,
  );
  assert.equal(output.value.results.length, input.claims.length + output.value.results.filter((result) => result.status === "unclaimed_evidence").length);
  return output.value;
};

test("classification golden covers exact, tolerance boundary/+1, over, under, zero, and negative", () => {
  const cases = [
    [1_000n, 1_000n, "exact"],
    [1_100n, 1_000n, "within_tolerance"],
    [1_101n, 1_000n, "claim_over"],
    [899n, 1_000n, "claim_under"],
    [0n, 0n, "exact"],
    [-899n, -1_000n, "claim_over"],
  ] as const;
  for (const [claimed, evidenced, status] of cases) {
    const input = state(
      [claim("claim", claimed)],
      [fact("fact", "doc", evidenced)],
    );
    const output = expectOutput(input, rule());
    assert.equal(output.results.length, 1);
    assert.equal(output.results[0]?.status, status);
  }
});

test("relative tolerance dominates absolute floor and honors every rounding mode", () => {
  const expected: Readonly<Record<RoundingMode, bigint>> = {
    trunc: 2_502n,
    floor: 2_502n,
    away: 2_503n,
    ceil: 2_503n,
    half_up: 2_503n,
    half_even: 2_502n,
  };
  for (const mode of Object.keys(expected) as RoundingMode[]) {
    const threshold = expected[mode];
    const rules = rule("single", mode, 100n, 1_001n);
    for (const extra of [0n, 1n]) {
      const input = state(
        [claim("claim", 2_500_000n + threshold + extra)],
        [fact("fact", "doc", 2_500_000n)],
      );
      const output = expectOutput(input, rules);
      const result = output.results[0];
      assert(result && "tolerance" in result);
      if (!result || !("tolerance" in result)) continue;
      assert.equal(result.tolerance, threshold, mode);
      assert.equal(
        result.status,
        extra === 0n ? "within_tolerance" : "claim_over",
        mode,
      );
    }
  }
});

test("single matching distinguishes same-group ambiguity from two and three independent confirmations", () => {
  const sameGroup = state(
    [claim("claim", 1_000n)],
    [
      fact("a", "doc-a", 1_000n),
      fact("b", "doc-b", 1_000n),
      fact("c", "doc-c", 1_000n),
    ],
    [
      document("doc-a", "seller"),
      document("doc-b", "seller"),
      document("doc-c", "seller"),
    ],
  );
  const ambiguous = expectOutput(sameGroup, rule());
  assert.equal(ambiguous.results[0]?.status, "ambiguous");
  assert.equal(ambiguous.totals.unresolvedClaims, 1_000n);
  assert.equal(ambiguous.totals.unresolvedEvidence, 3_000n);

  for (const count of [2, 3]) {
    const facts = Array.from({ length: count }, (_, index) =>
      fact("fact-" + index, "doc-" + index, 1_000n),
    );
    const documents = Array.from({ length: count }, (_, index) =>
      document("doc-" + index, "independent-" + index),
    );
    const output = expectOutput(
      state([claim("claim", 1_000n)], facts, documents),
      rule(),
    );
    assert.equal(output.results[0]?.status, "exact");
    assert.equal(output.results[0]?.provenance, "user_asserted");
    assert.equal(output.totals.provenance, "user_asserted");
    assert.equal(output.totals.excludedEvidence, BigInt(count - 1) * 1_000n);
  }
});

test("sum aggregation consumes multiple facts without excluded evidence", () => {
  const input = state(
    [claim("claim", 1_000n)],
    [fact("a", "doc-a", 600n), fact("b", "doc-b", 400n)],
  );
  const output = expectOutput(input, rule("sum"));
  assert.deepEqual(
    output.results.map((result) => [result.status, result.factIds]),
    [["exact", ["a", "b"]]],
  );
  assert.equal(output.totals.excludedEvidence, 0n);
  assertNoPlug(input, output.results, output.totals);
});

test("year and basis mismatches remain visible and pass trusted validation", () => {
  const yearFact = fact("year", "doc", 900n, {
    key: { ...key, formYear: 2023 },
  });
  const yearOutput = expectOutput(
    state([claim("claim", 1_000n)], [yearFact]),
    rule(),
  );
  assert.deepEqual(
    yearOutput.results.map((result) => [
      result.status,
      "reason" in result ? result.reason : undefined,
    ]),
    [["year_mismatch", "unsupported_form_year"]],
  );
  assert.equal(yearOutput.totals.unresolvedClaims, 1_000n);
  assert.equal(yearOutput.totals.unresolvedEvidence, 900n);

  const basisInput = state(
    [claim("claim", 1_000n)],
    [fact("basis", "doc", 1_000n)],
    [document("doc", "doc", "accrual")],
  );
  const basisOutput = expectOutput(basisInput, rule());
  assert.equal(basisOutput.results[0]?.status, "not_testable");
  assert.equal(basisOutput.totals.unresolvedClaims, 1_000n);
  assert.equal(basisOutput.totals.unresolvedEvidence, 1_000n);
});

test("no evidence and unclaimed evidence retain raw bridge amounts", () => {
  const doc = document("doc");
  const missing = expectOutput(
    state([claim("claim", 1_000n)], [], [doc]),
    rule(),
  );
  assert.equal(missing.results[0]?.status, "no_evidence");
  assert.equal(missing.totals.unmatchedClaims, 1_000n);

  const extra = expectOutput(
    state([], [fact("fact", "doc", 750n)], [doc]),
    rule(),
  );
  assert.equal(extra.results[0]?.status, "unclaimed_evidence");
  assert.equal(extra.totals.unmatchedEvidence, 750n);
});

test("raw no-plug identity detects mutation of every accounting bucket", () => {
  const scenarios = [
    expectOutput(
      state(
        [claim("claim", 1_000n)],
        [fact("a", "a", 500n), fact("b", "b", 300n)],
      ),
      rule(),
    ),
    expectOutput(
      state([claim("claim", 1_000n)], [], [document("doc")]),
      rule(),
    ),
    expectOutput(
      state([], [fact("fact", "doc", 500n)], [document("doc")]),
      rule(),
    ),
    expectOutput(
      state(
        [claim("claim", 1_000n)],
        [fact("a", "a", 1_000n), fact("b", "b", 1_000n)],
      ),
      rule(),
    ),
  ];
  const inputs = [
    state(
      [claim("claim", 1_000n)],
      [fact("a", "a", 500n), fact("b", "b", 300n)],
    ),
    state([claim("claim", 1_000n)], [], [document("doc")]),
    state([], [fact("fact", "doc", 500n)], [document("doc")]),
    state(
      [claim("claim", 1_000n)],
      [fact("a", "a", 1_000n), fact("b", "b", 1_000n)],
    ),
  ];
  const fields = [
    "netVariance",
    "grossVariance",
    "unmatchedClaims",
    "unmatchedEvidence",
    "unresolvedClaims",
    "unresolvedEvidence",
    "excludedEvidence",
  ] as const;
  for (let index = 0; index < scenarios.length; index += 1) {
    const output = scenarios[index]!;
    for (const field of fields) {
      assert.throws(
        () =>
          assertNoPlug(inputs[index]!, output.results, {
            ...output.totals,
            [field]: cents(output.totals[field] + 1n),
          }),
        /NO_PLUG/,
      );
    }
  }
});

test("duplicate claim keys are refused and facts cannot be double-used", () => {
  const input = state(
    [claim("a", 1_000n), claim("b", 1_000n)],
    [fact("fact", "doc", 1_000n)],
  );
  const output = reconcile(input, rule());
  assert(!output.ok);
  if (!output.ok) {
    assert.equal(output.error.code, "RECONCILIATION_OUTPUT_INVALID");
    assert.equal(output.error.message, "Duplicate claim match key");
  }
});

test("shuffling claims, documents, and facts cannot change output", () => {
  const claims = [
    claim("b", 2_000n, {
      key: { ...key, counterpartyKey: "b" },
    }),
    claim("a", 1_000n, {
      key: { ...key, counterpartyKey: "a" },
    }),
  ];
  const facts = [
    fact("z", "doc-z", 2_000n, {
      key: { ...key, counterpartyKey: "b" },
    }),
    fact("y", "doc-y", 1_000n, {
      key: { ...key, counterpartyKey: "a" },
    }),
  ];
  const documents = [document("doc-z"), document("doc-y")];
  const forward = expectOutput(state(claims, facts, documents), rule());
  const reverse = expectOutput(
    state(
      [...claims].reverse(),
      [...facts].reverse(),
      [...documents].reverse(),
    ),
    rule(),
  );
  assert.equal(canonicalize(forward), canonicalize(reverse));
});

test("unsupported form/year returns the exact typed error", () => {
  const unsupported: RuleSet = {
    id: "rules",
    version: "1",
    formKind: "schedule_c",
    formYear: 2025,
    rounding: "half_even",
    categories: [
      {
        id: "EP-TOL-01",
        category: "revenue",
        aggregation: "single",
        absTolCents: cents(0n),
        relTolPpm: 0n as Ppm,
      },
    ],
    synthetic: true,
  };
  const input: DealState = {
    ...state([claim("claim", 1n)], [fact("fact", "doc", 1n)]),
    deal: {
      ...deal,
      formKind: "schedule_c",
      formYear: 2025,
    },
    claims: [
      claim("claim", 1n, {
        key: { ...key, formKind: "schedule_c", formYear: 2025 },
      }),
    ],
    facts: [
      fact("fact", "doc", 1n, {
        key: { ...key, formKind: "schedule_c", formYear: 2025 },
      }),
    ],
  };
  const output = reconcile(input, unsupported);
  assert(!output.ok);
  if (!output.ok) {
    assert.equal(output.error.code, "UNSUPPORTED_FORM_YEAR");
    assert.equal(output.error.message, "Unsupported form and year combination");
  }
});

const oracleRound = (
  numerator: bigint,
  denominator: bigint,
  mode: RoundingMode,
): bigint => {
  const quotient = numerator / denominator;
  const remainder = numerator % denominator;
  if (remainder === 0n) return quotient;
  if (mode === "trunc" || mode === "floor") return quotient;
  if (mode === "away" || mode === "ceil") return quotient + 1n;
  const doubled = remainder * 2n;
  if (doubled < denominator) return quotient;
  if (doubled > denominator || mode === "half_up") return quotient + 1n;
  return quotient % 2n === 0n ? quotient : quotient + 1n;
};

test("seeded property oracle classifies signed integer cases for all rounding modes", () => {
  let seed = 17;
  const modes: readonly RoundingMode[] = [
    "away",
    "trunc",
    "floor",
    "ceil",
    "half_up",
    "half_even",
  ];
  for (let index = 0; index < 600; index += 1) {
    seed = (seed * 48_271) % 2_147_483_647;
    const magnitude = BigInt(seed % 10_000_000);
    const evidence = index % 2 === 0 ? magnitude : -magnitude;
    seed = (seed * 48_271) % 2_147_483_647;
    const delta = BigInt(seed % 20_001) - 10_000n;
    const mode = modes[index % modes.length]!;
    const rules = rule("single", mode, 37n, 1_337n);
    const output = expectOutput(
      state(
        [claim("claim", evidence + delta)],
        [fact("fact", "doc", evidence)],
      ),
      rules,
    );
    const result = output.results[0];
    assert(result && "variance" in result);
    if (!result || !("variance" in result)) continue;
    const relative = oracleRound(
      (evidence < 0n ? -evidence : evidence) * 1_337n,
      1_000_000n,
      mode,
    );
    const threshold = relative > 37n ? relative : 37n;
    const expected =
      delta === 0n
        ? "exact"
        : (delta < 0n ? -delta : delta) <= threshold
          ? "within_tolerance"
          : delta > 0n
            ? "claim_over"
            : "claim_under";
    assert.equal(result.variance, delta);
    assert.equal(result.tolerance, threshold);
    assert.equal(result.status, expected);
    assert.equal(typeof result.variance, "bigint");
    assert.equal(typeof result.tolerance, "bigint");
    assert.equal(
      mulDiv(
        evidence < 0n ? -evidence : evidence,
        1_337n,
        1_000_000n,
        mode,
      ),
      relative,
    );
  }
});
