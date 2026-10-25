import type {
  Cents,
  ClaimLine,
  DealState,
  DomainError,
  EvidenceFact,
  FactId,
  Provenance,
  ReconciliationResult,
  ReconciliationTotals,
  Result,
  ResultId,
  RuleSet,
} from "../contracts";
import { absoluteCents, addCents, cents, mulDiv } from "../money";
import { canonicalize } from "../events/canonical";
import {
  BRIDGE_RULE_ID,
  MATCH_RULE_ID,
  PROVENANCE_RULE_ID,
  TOLERANCE_RULE_ID,
  VARIANCE_RULE_ID,
  isSupportedFormYear,
} from "./rules";

const fail = (
  code: DomainError["code"],
  message: string,
): Result<never> => ({ ok: false, error: { code, message } });

const rank: readonly Provenance[] = [
  "user_asserted",
  "derived",
  "document_stated_synthetic",
  "cross_confirmed",
];

const weakest = (values: readonly Provenance[]): Provenance =>
  rank.find((value) => values.includes(value)) ?? "user_asserted";

const compareCodeUnit = (left: string, right: string): number =>
  left < right ? -1 : left > right ? 1 : 0;

const ordered = <T extends { readonly id: string }>(
  values: readonly T[],
): readonly T[] => [...values].sort((a, b) => compareCodeUnit(a.id, b.id));

const resultId = (kind: string, id: string): ResultId =>
  ("result:" + kind + ":" + id) as ResultId;

const factIds = (facts: readonly EvidenceFact[]): readonly FactId[] =>
  facts.map((fact) => fact.id);

const sameKey = (
  left: EvidenceFact["key"],
  right: EvidenceFact["key"],
): boolean => canonicalize(left) === canonicalize(right);

const nearYearKey = (
  fact: EvidenceFact,
  claim: ClaimLine,
): boolean =>
  fact.key.category === claim.key.category &&
  fact.key.counterpartyKey === claim.key.counterpartyKey &&
  fact.key.formKind === claim.key.formKind &&
  fact.key.formYear !== claim.key.formYear;

const independentDuplicate = (
  state: DealState,
  facts: readonly EvidenceFact[],
): boolean => {
  if (
    facts.length < 2 ||
    !facts.every((fact) => fact.amount === facts[0]?.amount)
  ) {
    return false;
  }
  const groups = facts.map(
    (fact) =>
      state.documents.find((document) => document.id === fact.documentId)
        ?.independenceGroup,
  );
  return groups.every(
    (group): group is string => typeof group === "string" && group.length > 0,
  ) && new Set(groups).size === facts.length;
};

const sumFacts = (facts: readonly EvidenceFact[]): Cents =>
  addCents(...facts.map((fact) => fact.amount));

const evidenceAmount = (
  state: DealState,
  facts: readonly EvidenceFact[],
  aggregation: "single" | "sum",
): Cents =>
  aggregation === "single" && independentDuplicate(state, facts)
    ? facts[0]!.amount
    : sumFacts(facts);

export const reconciliationEvidenceAmount = (
  state: DealState,
  result: ReconciliationResult,
  ruleSet: RuleSet,
): Cents => {
  const selected = result.factIds.map((id) => {
    const fact = state.facts.find((candidate) => candidate.id === id);
    if (!fact) throw new Error("UNKNOWN_RESULT_FACT");
    return fact;
  });
  if (!("claimId" in result) || !result.claimId || !["exact", "within_tolerance", "claim_over", "claim_under"].includes(result.status)) return sumFacts(selected);
  const claim = state.claims.find((candidate) => candidate.id === result.claimId);
  const rule = ruleSet.categories.find(
    (candidate) => candidate.category === claim?.key.category,
  );
  return evidenceAmount(state, selected, rule?.aggregation ?? "sum");
};

const tolerance = (
  amount: Cents,
  rule: RuleSet["categories"][number],
  rounding: RuleSet["rounding"],
): Cents => {
  const relative = cents(
    mulDiv(absoluteCents(amount), rule.relTolPpm, 1_000_000n, rounding),
  );
  return relative > rule.absTolCents ? relative : rule.absTolCents;
};

const matchedStatus = (
  variance: Cents,
  threshold: Cents,
): "exact" | "within_tolerance" | "claim_over" | "claim_under" =>
  variance === 0n
    ? "exact"
    : absoluteCents(variance) <= threshold
      ? "within_tolerance"
      : variance > 0n
        ? "claim_over"
        : "claim_under";

export interface ReconciliationOutput {
  readonly results: readonly ReconciliationResult[];
  readonly totals: ReconciliationTotals;
}

export const reconcile = (
  state: DealState,
  ruleSet: RuleSet,
): Result<ReconciliationOutput> => {
  try {
    if (!state.deal || state.deal.mode !== "synthetic_evidence") {
      return fail("MODE_FORBIDDEN", "Synthetic evidence deal required");
    }
    if (
      state.documents.length === 0 ||
      state.documents.some((document) => document.state !== "confirmed")
    ) {
      return fail("INVALID_STATE", "All evidence must be confirmed");
    }
    if (!isSupportedFormYear(ruleSet.formKind, ruleSet.formYear)) {
      return fail(
        "UNSUPPORTED_FORM_YEAR",
        "Unsupported form and year combination",
      );
    }
    if (
      state.deal.formKind !== ruleSet.formKind ||
      state.deal.formYear !== ruleSet.formYear ||
      state.deal.ruleSetId !== ruleSet.id
    ) {
      return fail("RULESET_MISMATCH", "Rule set does not match deal");
    }

    const claims = ordered(state.claims);
    const facts = ordered(state.facts);
    const claimKeys = new Set<string>();
    for (const claim of claims) {
      const key = canonicalize(claim.key);
      if (claimKeys.has(key)) {
        return fail(
          "RECONCILIATION_OUTPUT_INVALID",
          "Duplicate claim match key",
        );
      }
      claimKeys.add(key);
      if (
        claim.key.formKind !== state.deal.formKind ||
        claim.key.formYear !== state.deal.formYear
      ) {
        return fail(
          "RECONCILIATION_OUTPUT_INVALID",
          "Claim key does not match deal form and year",
        );
      }
    }

    const exactOwnedFacts = new Set(
      facts
        .filter((fact) => claims.some((claim) => sameKey(fact.key, claim.key)))
        .map((fact) => fact.id),
    );
    const results: ReconciliationResult[] = [];
    const used = new Set<FactId>();
    let net = cents(0n);
    let gross = cents(0n);
    let unmatchedClaims = cents(0n);
    let unmatchedEvidence = cents(0n);
    let unresolvedClaims = cents(0n);
    let unresolvedEvidence = cents(0n);
    let excludedEvidence = cents(0n);

    for (const claim of claims) {
      const rule = ruleSet.categories.find(
        (candidate) => candidate.category === claim.key.category,
      );
      if (!rule) {
        return fail(
          "RECONCILIATION_OUTPUT_INVALID",
          "No category rule for claim",
        );
      }
      const exact = facts.filter(
        (fact) => sameKey(fact.key, claim.key) && !used.has(fact.id),
      );
      const near = facts.filter(
        (fact) =>
          nearYearKey(fact, claim) &&
          !exactOwnedFacts.has(fact.id) &&
          !used.has(fact.id),
      );
      const provenance = (selected: readonly EvidenceFact[]) =>
        weakest([
          claim.provenance,
          ...selected.map((fact) => fact.provenance),
        ]);

      if (exact.length === 0 && near.length > 0) {
        for (const fact of near) used.add(fact.id);
        results.push({
          id: resultId("year", claim.id),
          status: "year_mismatch",
          claimId: claim.id,
          factIds: factIds(near) as [FactId, ...FactId[]],
          provenance: provenance(near),
          ruleId: rule.id,
          reason: "unsupported_form_year",
        });
        unresolvedClaims = addCents(unresolvedClaims, claim.amount);
        unresolvedEvidence = addCents(unresolvedEvidence, sumFacts(near));
        continue;
      }
      if (exact.length === 0) {
        results.push({
          id: resultId("missing", claim.id),
          status: "no_evidence",
          claimId: claim.id,
          factIds: [],
          provenance: claim.provenance,
          ruleId: rule.id,
        });
        unmatchedClaims = addCents(unmatchedClaims, claim.amount);
        continue;
      }

      for (const fact of exact) used.add(fact.id);
      if (
        rule.aggregation === "single" &&
        exact.length > 1 &&
        !independentDuplicate(state, exact)
      ) {
        results.push({
          id: resultId("ambiguous", claim.id),
          status: "ambiguous",
          claimId: claim.id,
          factIds: factIds(exact) as [FactId, FactId, ...FactId[]],
          provenance: provenance(exact),
          ruleId: rule.id,
        });
        unresolvedClaims = addCents(unresolvedClaims, claim.amount);
        unresolvedEvidence = addCents(unresolvedEvidence, sumFacts(exact));
        continue;
      }
      if (
        claim.basis !== "unknown" &&
        exact.some(
          (fact) =>
            state.documents.find(
              (document) => document.id === fact.documentId,
            )?.basis !== claim.basis,
        )
      ) {
        results.push({
          id: resultId("basis", claim.id),
          status: "not_testable",
          claimId: claim.id,
          factIds: factIds(exact),
          provenance: provenance(exact),
          ruleId: rule.id,
          reason: "basis_mismatch",
        });
        unresolvedClaims = addCents(unresolvedClaims, claim.amount);
        unresolvedEvidence = addCents(unresolvedEvidence, sumFacts(exact));
        continue;
      }

      const amount = evidenceAmount(state, exact, rule.aggregation);
      const rawEvidence = sumFacts(exact);
      const variance = cents(claim.amount - amount);
      const threshold = tolerance(amount, rule, ruleSet.rounding);
      const status = matchedStatus(variance, threshold);
      results.push({
        id: resultId("matched", claim.id),
        status,
        claimId: claim.id,
        factIds: factIds(exact),
        provenance: provenance(exact),
        ruleId: rule.id,
        variance,
        tolerance: threshold,
      });
      net = addCents(net, variance);
      gross = addCents(gross, absoluteCents(variance));
      excludedEvidence = addCents(
        excludedEvidence,
        cents(rawEvidence - amount),
      );
    }

    for (const fact of facts) {
      if (used.has(fact.id)) continue;
      results.push({
        id: resultId("unclaimed", fact.id),
        status: "unclaimed_evidence",
        factIds: [fact.id],
        provenance: fact.provenance,
      });
      unmatchedEvidence = addCents(unmatchedEvidence, fact.amount);
    }

    const totalProvenance = weakest(
      results.map((result) => result.provenance),
    );
    const totals: ReconciliationTotals = {
      netVariance: net,
      grossVariance: gross,
      unmatchedClaims,
      unmatchedEvidence,
      unresolvedClaims,
      unresolvedEvidence,
      excludedEvidence,
      offsetting: gross > absoluteCents(net),
      provenance: totalProvenance,
    };
    assertNoPlug(state, results, totals);
    return { ok: true, value: { results, totals } };
  } catch (error) {
    return fail(
      "RECONCILIATION_OUTPUT_INVALID",
      error instanceof Error ? error.message : "Reconciliation failed",
    );
  }
};

export const assertNoPlug = (
  state: DealState,
  results: readonly ReconciliationResult[],
  totals: ReconciliationTotals,
): void => {
  const claims = new Map(state.claims.map((claim) => [claim.id, claim]));
  const facts = new Map(state.facts.map((fact) => [fact.id, fact]));
  const usedClaims = new Set<string>();
  const usedFacts = new Set<string>();
  let net = cents(0n);
  let gross = cents(0n);
  let unmatchedClaims = cents(0n);
  let unmatchedEvidence = cents(0n);
  let unresolvedClaims = cents(0n);
  let unresolvedEvidence = cents(0n);
  let excludedEvidence = cents(0n);

  for (const result of results) {
    const selected = result.factIds.map((id) => {
      if (usedFacts.has(id)) throw new Error("NO_PLUG_FACT_REUSED");
      usedFacts.add(id);
      const fact = facts.get(id);
      if (!fact) throw new Error("NO_PLUG_UNKNOWN_FACT");
      return fact;
    });
    if ("claimId" in result && result.claimId) {
      if (usedClaims.has(result.claimId)) {
        throw new Error("NO_PLUG_CLAIM_REUSED");
      }
      usedClaims.add(result.claimId);
      const claim = claims.get(result.claimId);
      if (!claim) throw new Error("NO_PLUG_UNKNOWN_CLAIM");
      if (
        result.status === "exact" ||
        result.status === "within_tolerance" ||
        result.status === "claim_over" ||
        result.status === "claim_under"
      ) {
        net = addCents(net, result.variance);
        gross = addCents(gross, absoluteCents(result.variance));
        const economicEvidence = cents(claim.amount - result.variance);
        excludedEvidence = addCents(
          excludedEvidence,
          cents(sumFacts(selected) - economicEvidence),
        );
      } else if (result.status === "no_evidence") {
        unmatchedClaims = addCents(unmatchedClaims, claim.amount);
      } else {
        unresolvedClaims = addCents(unresolvedClaims, claim.amount);
        unresolvedEvidence = addCents(
          unresolvedEvidence,
          sumFacts(selected),
        );
      }
    } else {
      if (result.status !== "unclaimed_evidence") {
        throw new Error("NO_PLUG_RESULT_SHAPE");
      }
      unmatchedEvidence = addCents(
        unmatchedEvidence,
        sumFacts(selected),
      );
    }
  }

  if (
    usedClaims.size !== state.claims.length ||
    usedFacts.size !== state.facts.length
  ) {
    throw new Error("NO_PLUG_INCOMPLETE");
  }
  const expectedProvenance = weakest(
    results.map((result) => result.provenance),
  );
  const expected = {
    netVariance: net,
    grossVariance: gross,
    unmatchedClaims,
    unmatchedEvidence,
    unresolvedClaims,
    unresolvedEvidence,
    excludedEvidence,
    offsetting: gross > absoluteCents(net),
    provenance: expectedProvenance,
  };
  if (canonicalize(expected) !== canonicalize(totals)) {
    throw new Error("NO_PLUG_TOTALS");
  }

  const rawClaims = addCents(...state.claims.map((claim) => claim.amount));
  const rawEvidence = addCents(...state.facts.map((fact) => fact.amount));
  const rawDifference = cents(rawClaims - rawEvidence);
  const bridge = cents(
    totals.netVariance +
      totals.unmatchedClaims -
      totals.unmatchedEvidence +
      totals.unresolvedClaims -
      totals.unresolvedEvidence -
      totals.excludedEvidence,
  );
  if (rawDifference !== bridge) throw new Error("NO_PLUG_INVARIANT");
};

export const implementedRuleIds = Object.freeze([
  MATCH_RULE_ID,
  VARIANCE_RULE_ID,
  TOLERANCE_RULE_ID,
  BRIDGE_RULE_ID,
  PROVENANCE_RULE_ID,
]);
