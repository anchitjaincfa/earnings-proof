import { DOCUMENT_TRANSITIONS, type Clock, type DealState, type DomainCommand, type DomainError, type DomainEvent, type EventId, type IdGenerator, type ReconciliationResult, type ReconciliationTotals, type Result } from "../contracts";
import { fingerprintVerifier } from "./fingerprint";

export interface ReconciliationService {
  run(state: DealState, inputHash: string): Promise<Result<{ readonly results: readonly ReconciliationResult[]; readonly totals: ReconciliationTotals }>>;
}
export interface CommandContext { readonly clock: Clock; readonly ids: IdGenerator; readonly reconciliation?: ReconciliationService; }

const fail = (code: DomainError["code"], message: string): Result<never> => ({ ok: false, error: { code, message } });
const onlySynthetic = (state: DealState): Result<true> => state.deal?.mode === "synthetic_evidence"
  ? { ok: true, value: true } : fail("MODE_FORBIDDEN", "Available only for built-in synthetic evidence deals");

export const decide = async (state: DealState, command: DomainCommand, context: CommandContext): Promise<Result<readonly DomainEvent[]>> => {
  if (state.appliedCommandIds.includes(command.id)) return { ok: true, value: [] };
  if (command.expectedSeq !== state.seq) return fail("CONFLICT", "Expected sequence does not match current state");
  const meta = { id: context.ids.next() as EventId, seq: state.seq + 1, commandId: command.id, at: context.clock.now() };
  switch (command.type) {
    case "CreateDeal":
      return state.deal ? fail("INVALID_STATE", "A deal already exists")
        : { ok: true, value: [{ type: "DealCreated", deal: command.payload.deal, ...meta }] };
    case "AddClaim":
      if (!state.deal) return fail("INVALID_STATE", "Create a deal first");
      return state.claims.some((claim) => claim.id === command.payload.claim.id) ? fail("INVALID_INPUT", "Claim exists")
        : { ok: true, value: [{ type: "ClaimAdded", claim: command.payload.claim, ...meta }] };
    case "AmendClaim":
      return !state.claims.some((claim) => claim.id === command.payload.claim.id) ? fail("INVALID_INPUT", "Claim missing")
        : { ok: true, value: [{ type: "ClaimAmended", claim: command.payload.claim, ...meta }] };
    case "RemoveClaim":
      return !state.claims.some((claim) => claim.id === command.payload.claimId) ? fail("INVALID_INPUT", "Claim missing")
        : { ok: true, value: [{ type: "ClaimRemoved", claimId: command.payload.claimId, ...meta }] };
    case "LoadFixture": {
      const gate = onlySynthetic(state); if (!gate.ok) return gate;
      if (state.deal?.fixtureId !== command.payload.fixtureId) return fail("INVALID_INPUT", "Fixture mismatch");
      return { ok: true, value: [{ type: "FixtureLoaded", fixtureId: command.payload.fixtureId, fixtureHash: command.payload.fixtureId, synthetic: true, ...meta }] };
    }
    case "RecordEvidence": {
      const gate = onlySynthetic(state); if (!gate.ok) return gate;
      if (command.payload.facts.some((fact) => fact.documentId !== command.payload.document.id)) return fail("INVALID_INPUT", "Fact/document mismatch");
      return { ok: true, value: [{ type: "EvidenceRecorded", document: command.payload.document, facts: command.payload.facts, ...meta }] };
    }
    case "AdvanceDocument": {
      const gate = onlySynthetic(state); if (!gate.ok) return gate;
      const document = state.documents.find((candidate) => candidate.id === command.payload.documentId);
      if (!document) return fail("INVALID_INPUT", "Document missing");
      const allowed: readonly string[] = DOCUMENT_TRANSITIONS[document.state];
      if (!allowed.includes(command.payload.to)) return fail("INVALID_STATE", "Illegal document transition");
      return { ok: true, value: [{ type: "DocumentStateChanged", documentId: document.id, from: document.state, to: command.payload.to, ...meta }] };
    }
    case "SelectRuleSet": {
      const gate = onlySynthetic(state); if (!gate.ok) return gate;
      if (!state.deal || state.deal.mode !== "synthetic_evidence") return fail("INVALID_STATE", "Deal missing");
      return { ok: true, value: [{ type: "RuleSetSelected", formKind: state.deal.formKind, formYear: state.deal.formYear, ruleSetId: command.payload.ruleSetId, ...meta }] };
    }
    case "RunReconciliation": {
      const gate = onlySynthetic(state); if (!gate.ok) return gate;
      if (!context.reconciliation) return fail("INVALID_STATE", "Reconciliation service missing");
      const run = await context.reconciliation.run(state, command.payload.inputHash);
      return !run.ok ? run : { ok: true, value: [{ type: "ReconciliationRun", inputHash: command.payload.inputHash, results: run.value.results, totals: run.value.totals, ...meta }] };
    }
    case "AnnotateVariance":
      if (!state.results.some((result) => result.id === command.payload.resultId)) return fail("INVALID_INPUT", "Result missing");
      if (!command.payload.note.trim()) return fail("INVALID_INPUT", "Annotation empty");
      return { ok: true, value: [{ type: "VarianceAnnotated", resultId: command.payload.resultId, note: command.payload.note.trim(), ...meta }] };
    case "GenerateReport": {
      const gate = onlySynthetic(state); if (!gate.ok) return gate;
      if (!state.totals) return fail("INVALID_STATE", "Reconciliation required");
      if (command.payload.snapshot.eventSeq !== state.seq) return fail("CONFLICT", "Report snapshot is stale");
      try { await fingerprintVerifier.assertMatches(command.payload.snapshot); }
      catch { return fail("INVARIANT", "Report fingerprint mismatch"); }
      return { ok: true, value: [{ type: "ReportGenerated", snapshot: command.payload.snapshot, ...meta }] };
    }
    case "ResetDeal": return { ok: true, value: [{ type: "DealReset", ...meta }] };
  }
};
