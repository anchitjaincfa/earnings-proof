import { canonicalize } from "./canonical";
import { fixtureContentHash, reconciliationInputHash } from "./fingerprint";
import { buildReportSnapshotSync } from "../report/snapshot";
import { reduceEvent } from "./reducer";
import { reconcile } from "../reconcile/engine";
import type {
  ClaimLine,
  DealState,
  DomainError,
  DomainEvent,
  EvidenceDocument,
  EvidenceFact,
  ReconciliationResult,
  ReconciliationTotals,
  Result,
  RuleSet,
  SyntheticEvidenceDeal,
} from "../contracts";

export interface FixtureDefinition {
  readonly id: string;
  readonly hash: string;
  readonly deal: SyntheticEvidenceDeal;
  readonly claims: readonly ClaimLine[];
  readonly documents: readonly EvidenceDocument[];
  readonly facts: readonly EvidenceFact[];
  readonly ruleSet: RuleSet;
}
export interface FixtureRegistry {
  resolve(id: string): FixtureDefinition | undefined;
}
export interface RuleSetRegistry {
  resolve(id: string): RuleSet | undefined;
}
export interface ReplayTrust {
  readonly fixtures: FixtureRegistry;
  readonly ruleSets: RuleSetRegistry;
}

const fail = (message: string): Result<never, DomainError> => ({
  ok: false,
  error: { code: "RECONCILIATION_OUTPUT_INVALID", message },
});

export const trustedFixture = (
  registry: FixtureRegistry | undefined,
  id: string,
): Result<FixtureDefinition> => {
  const found = registry?.resolve(id);
  if (!found) {
    return {
      ok: false,
      error: { code: "FIXTURE_REQUIRED", message: "Trusted fixture not found" },
    };
  }
  const { hash, ...content } = found;
  if (fixtureContentHash(content) !== hash) {
    return {
      ok: false,
      error: {
        code: "FIXTURE_MISMATCH",
        message: "Fixture content hash mismatch",
      },
    };
  }
  return { ok: true, value: found };
};

const normalizedDoc = (document: EvidenceDocument): EvidenceDocument => ({
  ...document,
  state: "uploaded",
});
const ordered = <T extends { readonly id: string }>(
  items: readonly T[],
): readonly T[] =>
  [...items].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));

export const fixtureComplete = (
  state: DealState,
  fixture: FixtureDefinition,
): boolean =>
  canonicalize(ordered(state.claims)) ===
    canonicalize(ordered(fixture.claims)) &&
  canonicalize(ordered(state.facts)) ===
    canonicalize(ordered(fixture.facts)) &&
  state.documents.length === fixture.documents.length &&
  fixture.documents.every((expected) => {
    const actual = state.documents.find(
      (document) => document.id === expected.id,
    );
    return (
      actual?.state === "confirmed" &&
      canonicalize(normalizedDoc(actual)) === canonicalize(expected)
    );
  });

export const validateReconciliationOutput = (
  state: DealState,
  ruleSet: RuleSet,
  results: readonly ReconciliationResult[],
  totals: ReconciliationTotals,
): Result<true> => {
  try {
    const expected = reconcile(state, ruleSet);
    if (!expected.ok) return fail(expected.error.message);
    if (
      canonicalize(expected.value.results) !== canonicalize(results) ||
      canonicalize(expected.value.totals) !== canonicalize(totals)
    ) {
      return fail("Output differs from deterministic reconciliation");
    }
    return { ok: true, value: true };
  } catch {
    return fail("Runtime-invalid reconciliation output");
  }
};

export const verifyEventLog = (
  events: readonly DomainEvent[],
  trust: ReplayTrust,
): DealState => {
  let state: DealState = {
    seq: 0,
    claims: [],
    documents: [],
    facts: [],
    results: [],
    appliedCommandIds: [],
  };
  for (const event of events) {
    if (event.type === "DealCreated" && event.deal.mode === "synthetic_evidence") {
      const found = trustedFixture(trust.fixtures, event.deal.fixtureId);
      if (
        !found.ok ||
        canonicalize(found.value.deal) !== canonicalize(event.deal)
      ) {
        throw new Error("UNTRUSTED_DEAL");
      }
    }
    if (
      (event.type === "ClaimAmended" || event.type === "ClaimRemoved") &&
      state.deal?.mode === "synthetic_evidence"
    ) {
      throw new Error("UNTRUSTED_SYNTHETIC_EDIT");
    }
    if (event.type === "FixtureLoaded") {
      if (
        !state.deal ||
        state.deal.mode !== "synthetic_evidence" ||
        state.fixtureHash
      ) {
        throw new Error("UNTRUSTED_FIXTURE");
      }
      const found = trustedFixture(trust.fixtures, event.fixtureId);
      if (
        !found.ok ||
        found.value.hash !== event.fixtureHash ||
        canonicalize(found.value.deal) !== canonicalize(state.deal)
      ) {
        throw new Error("UNTRUSTED_FIXTURE");
      }
    }
    if (
      event.type === "ClaimAdded" &&
      state.deal?.mode === "synthetic_evidence"
    ) {
      const found = trustedFixture(trust.fixtures, state.deal.fixtureId);
      if (
        !state.fixtureHash ||
        !found.ok ||
        !found.value.claims.some(
          (claim) => canonicalize(claim) === canonicalize(event.claim),
        )
      ) {
        throw new Error("UNTRUSTED_CLAIM");
      }
    }
    if (event.type === "EvidenceRecorded") {
      if (
        !state.deal ||
        state.deal.mode !== "synthetic_evidence" ||
        !state.fixtureHash
      ) {
        throw new Error("UNTRUSTED_EVIDENCE");
      }
      const found = trustedFixture(trust.fixtures, state.deal.fixtureId);
      const document = found.ok
        ? found.value.documents.find(
            (candidate) => candidate.id === event.document.id,
          )
        : undefined;
      const facts = found.ok
        ? found.value.facts.filter(
            (fact) => fact.documentId === event.document.id,
          )
        : [];
      if (
        !document ||
        canonicalize(document) !== canonicalize(event.document) ||
        canonicalize(facts) !== canonicalize(event.facts)
      ) {
        throw new Error("UNTRUSTED_EVIDENCE");
      }
    }
    if (event.type === "RuleSetSelected") {
      if (
        !state.deal ||
        state.deal.mode !== "synthetic_evidence" ||
        !state.fixtureHash
      ) {
        throw new Error("UNTRUSTED_RULESET");
      }
      const found = trustedFixture(trust.fixtures, state.deal.fixtureId);
      const rules = trust.ruleSets.resolve(event.ruleSetId);
      if (
        !found.ok ||
        !rules ||
        rules.id !== event.ruleSetId ||
        canonicalize(rules) !== canonicalize(found.value.ruleSet) ||
        event.formKind !== rules.formKind ||
        event.formYear !== rules.formYear
      ) {
        throw new Error("UNTRUSTED_RULESET");
      }
    }
    if (event.type === "ReconciliationRun") {
      if (
        !state.deal ||
        state.deal.mode !== "synthetic_evidence" ||
        !state.fixtureHash
      ) {
        throw new Error("UNTRUSTED_RECONCILIATION");
      }
      const found = trustedFixture(trust.fixtures, state.deal.fixtureId);
      const rules = state.deal.ruleSetId
        ? trust.ruleSets.resolve(state.deal.ruleSetId)
        : undefined;
      if (
        !found.ok ||
        !rules ||
        canonicalize(rules) !== canonicalize(found.value.ruleSet) ||
        !fixtureComplete(state, found.value) ||
        event.inputHash !== reconciliationInputHash(state, rules) ||
        !validateReconciliationOutput(
          state,
          rules,
          event.results,
          event.totals,
        ).ok
      ) {
        throw new Error("UNTRUSTED_RECONCILIATION");
      }
    }
    if (event.type === "ReportGenerated") {
      if (
        !state.deal ||
        state.deal.mode !== "synthetic_evidence" ||
        !state.fixtureHash ||
        !state.reconciledInputHash
      ) {
        throw new Error("UNTRUSTED_REPORT");
      }
      const found = trustedFixture(trust.fixtures, state.deal.fixtureId);
      const rules = trust.ruleSets.resolve(state.deal.ruleSetId);
      if (!found.ok || !rules || !fixtureComplete(state, found.value)) {
        throw new Error("UNTRUSTED_REPORT");
      }
      const expected = buildReportSnapshotSync(state, rules);
      if (canonicalize(expected) !== canonicalize(event.snapshot)) {
        throw new Error("UNTRUSTED_REPORT");
      }
    }
    state = reduceEvent(state, event);
  }
  return state;
};
