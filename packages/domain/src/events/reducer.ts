import type { DealState, DomainEvent, EvidenceDocument, ReconciliationResult } from "../contracts";

export const initialDealState = (): DealState => Object.freeze({
  seq: 0, claims: [], documents: [], facts: [], results: [], appliedCommandIds: [],
});

const upsert = <T extends { readonly id: unknown }>(items: readonly T[], item: T): readonly T[] => {
  const found = items.some((candidate) => candidate.id === item.id);
  return found ? items.map((candidate) => candidate.id === item.id ? item : candidate) : [...items, item];
};

const stale = (state: DealState): DealState => {
  const copy = { ...state } as { report?: DealState["report"] } & DealState;
  delete copy.report;
  return copy;
};

export const reduceEvent = (previous: DealState, event: DomainEvent): DealState => {
  const base: DealState = { ...previous, seq: event.seq, appliedCommandIds: [...previous.appliedCommandIds, event.commandId] };
  switch (event.type) {
    case "DealCreated": return { ...base, deal: event.deal };
    case "ClaimAdded":
    case "ClaimAmended": return stale({ ...base, claims: upsert(previous.claims, event.claim) });
    case "ClaimRemoved": return stale({ ...base, claims: previous.claims.filter((claim) => claim.id !== event.claimId) });
    case "FixtureLoaded": return stale(base);
    case "EvidenceRecorded": return stale({
      ...base,
      documents: upsert(previous.documents, event.document),
      facts: event.facts.reduce((all, fact) => upsert(all, fact), previous.facts),
    });
    case "DocumentStateChanged":
      return stale({ ...base, documents: previous.documents.map((document): EvidenceDocument =>
        document.id === event.documentId ? { ...document, state: event.to } : document) });
    case "RuleSetSelected":
      return !previous.deal ? base : stale({ ...base, deal: { ...previous.deal, formKind: event.formKind, formYear: event.formYear, ruleSetId: event.ruleSetId } });
    case "ReconciliationRun": return stale({ ...base, results: event.results, totals: event.totals });
    case "VarianceAnnotated": return stale({ ...base, results: previous.results.map((result): ReconciliationResult =>
      result.id === event.resultId ? { ...result, annotation: { note: event.note, actor: "local_user", at: event.at } } : result) });
    case "ReportGenerated": return { ...base, report: event.snapshot };
    case "DealReset": return { ...initialDealState(), seq: event.seq, appliedCommandIds: [...previous.appliedCommandIds, event.commandId] };
  }
};

export const foldEvents = (events: readonly DomainEvent[]): DealState => events.reduce(reduceEvent, initialDealState());
