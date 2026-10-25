import { ENGINE_VERSION, SCHEMA_VERSION, type DealState, type ReportSnapshot, type RuleSet, type SourceIndependence } from "../contracts";
import { attachFingerprint, fingerprintVerifier } from "../events/fingerprint";

export const buildReportSnapshot = async (state: DealState, ruleSet: RuleSet, sourceIndependence: readonly SourceIndependence[]): Promise<ReportSnapshot> => {
  if (!state.deal || state.deal.mode !== "synthetic_evidence") throw new Error("MODE_FORBIDDEN");
  if (!state.totals) throw new Error("RECONCILIATION_REQUIRED");
  if (state.deal.ruleSetId !== ruleSet.id) throw new Error("RULESET_MISMATCH");
  return attachFingerprint({
    schemaVersion: SCHEMA_VERSION, engineVersion: ENGINE_VERSION, deal: state.deal, ruleSet,
    documents: state.documents, sourceIndependence, eventSeq: state.seq, claims: state.claims,
    facts: state.facts, results: state.results, totals: state.totals,
  });
};
export const verifyReportSnapshot = (snapshot: ReportSnapshot): Promise<void> => fingerprintVerifier.assertMatches(snapshot);
