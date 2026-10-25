import { DOCUMENT_TRANSITIONS, type ClaimLine, type Clock, type DealState, type DomainCommand, type DomainError, type DomainEvent, type EvidenceDocument, type EvidenceFact, type EventId, type IdGenerator, type ReconciliationResult, type ReconciliationTotals, type Result, type RuleSet, type SyntheticEvidenceDeal } from "../contracts";
import { canonicalize } from "./canonical";
import { fixtureContentHash, reconciliationInputHash } from "./fingerprint";
import { buildReportSnapshot } from "../report/snapshot";

export interface FixtureDefinition{readonly id:string;readonly hash:string;readonly deal:SyntheticEvidenceDeal;readonly claims:readonly ClaimLine[];readonly documents:readonly EvidenceDocument[];readonly facts:readonly EvidenceFact[];readonly ruleSet:RuleSet;}
export interface FixtureRegistry{resolve(id:string):FixtureDefinition|undefined;}
export interface RuleSetRegistry{resolve(id:string):RuleSet|undefined;}
export interface ReconciliationService{run(state:DealState,inputHash:string,ruleSet:RuleSet):Promise<Result<{readonly results:readonly ReconciliationResult[];readonly totals:ReconciliationTotals}>>;}
export interface CommandContext{readonly clock:Clock;readonly ids:IdGenerator;readonly fixtures?:FixtureRegistry;readonly ruleSets?:RuleSetRegistry;readonly reconciliation?:ReconciliationService;}
const fail=(code:DomainError["code"],message:string):Result<never>=>({ok:false,error:{code,message}});
const gate=(state:DealState):Result<true>=>state.deal?.mode==="synthetic_evidence"?{ok:true,value:true}:fail("MODE_FORBIDDEN","Synthetic evidence deal required");
const definition=(context:CommandContext,id:string):Result<FixtureDefinition>=>{
  const found=context.fixtures?.resolve(id);if(!found)return fail("FIXTURE_REQUIRED","Trusted fixture not found");
  const {hash,...content}=found;if(fixtureContentHash(content)!==hash)return fail("FIXTURE_MISMATCH","Fixture content hash mismatch");
  return{ok:true,value:found};
};
const outputValid=(state:DealState,results:readonly ReconciliationResult[],totals:ReconciliationTotals):boolean=>{
  const ids=new Set<string>();let net=0n,gross=0n,unmatchedClaims=0n,unmatchedEvidence=0n;
  for(const result of results){if(ids.has(result.id))return false;ids.add(result.id);
    if("claimId"in result&&result.claimId&&!state.claims.some(c=>c.id===result.claimId))return false;
    if(result.factIds.some(id=>!state.facts.some(f=>f.id===id)))return false;
    if(result.status==="exact"||result.status==="within_tolerance"||result.status==="claim_over"||result.status==="claim_under"){net+=result.variance;gross+=result.variance<0n?-result.variance:result.variance;}
    if(result.status==="no_evidence"){const claim=state.claims.find(c=>c.id===result.claimId);if(!claim)return false;unmatchedClaims+=claim.amount;}
    if(result.status==="unclaimed_evidence")for(const id of result.factIds){const fact=state.facts.find(f=>f.id===id);if(!fact)return false;unmatchedEvidence+=fact.amount;}
  }
  return totals.netVariance===net&&totals.grossVariance===gross&&totals.unmatchedClaims===unmatchedClaims&&totals.unmatchedEvidence===unmatchedEvidence&&totals.offsetting===(gross>(net<0n?-net:net));
};
export const decide=async(state:DealState,command:DomainCommand,context:CommandContext):Promise<Result<readonly DomainEvent[]>>=>{
  if(state.appliedCommandIds.includes(command.id))return{ok:true,value:[]};
  if(command.expectedSeq!==state.seq)return fail("CONFLICT","Expected sequence mismatch");
  let sequence=state.seq;const meta=()=>({id:context.ids.next() as EventId,seq:++sequence,commandId:command.id,at:context.clock.now()});
  switch(command.type){
    case"CreateDeal":{
      if(state.deal)return fail("INVALID_STATE","Deal exists");
      if(command.payload.deal.mode==="synthetic_evidence"){const found=definition(context,command.payload.deal.fixtureId);if(!found.ok)return found;if(canonicalize(found.value.deal)!==canonicalize(command.payload.deal))return fail("FIXTURE_MISMATCH","Deal is not registry-bound");}
      return{ok:true,value:[{type:"DealCreated",deal:command.payload.deal,...meta()}]};}
    case"AddClaim":case"AmendClaim":{
      if(!state.deal)return fail("INVALID_STATE","Create deal first");
      if(state.deal.mode==="synthetic_evidence")return fail("MODE_FORBIDDEN","Fixture claims are immutable");
      const exists=state.claims.some(c=>c.id===command.payload.claim.id);
      if(command.type==="AddClaim"&&exists||command.type==="AmendClaim"&&!exists)return fail("INVALID_INPUT","Claim existence mismatch");
      return{ok:true,value:[{type:command.type==="AddClaim"?"ClaimAdded":"ClaimAmended",claim:command.payload.claim,...meta()}]};}
    case"RemoveClaim":if(state.deal?.mode==="synthetic_evidence")return fail("MODE_FORBIDDEN","Fixture claims are immutable");if(!state.claims.some(c=>c.id===command.payload.claimId))return fail("INVALID_INPUT","Claim missing");return{ok:true,value:[{type:"ClaimRemoved",claimId:command.payload.claimId,...meta()}]};
    case"LoadFixture":{
      const allowed=gate(state);if(!allowed.ok)return allowed;const found=definition(context,command.payload.fixtureId);if(!found.ok)return found;
      if(!state.deal||canonicalize(state.deal)!==canonicalize(found.value.deal))return fail("FIXTURE_MISMATCH","Deal differs from fixture");
      if(state.fixtureHash)return fail("INVALID_STATE","Fixture already loaded");
      const events:DomainEvent[]=[{type:"FixtureLoaded",fixtureId:found.value.id,fixtureHash:found.value.hash,synthetic:true,...meta()}];
      for(const claim of found.value.claims)events.push({type:"ClaimAdded",claim,...meta()});
      for(const document of found.value.documents){const facts=found.value.facts.filter(f=>f.documentId===document.id);events.push({type:"EvidenceRecorded",document,facts,...meta()});}
      events.push({type:"RuleSetSelected",formKind:found.value.ruleSet.formKind,formYear:found.value.ruleSet.formYear,ruleSetId:found.value.ruleSet.id,...meta()});
      return{ok:true,value:events};}
    case"RecordEvidence":{
      const allowed=gate(state);if(!allowed.ok)return allowed;if(!state.deal||state.deal.mode!=="synthetic_evidence")return fail("INVALID_STATE","Deal missing");
      const found=definition(context,state.deal.fixtureId);if(!found.ok)return found;
      const trustedDoc=found.value.documents.find(d=>d.id===command.payload.document.id);
      const trustedFacts=found.value.facts.filter(f=>f.documentId===command.payload.document.id);
      if(!trustedDoc||canonicalize(trustedDoc)!==canonicalize(command.payload.document)||canonicalize(trustedFacts)!==canonicalize(command.payload.facts))return fail("FIXTURE_MISMATCH","Evidence is not fixture-bound");
      if(command.payload.document.state!=="uploaded"||command.payload.facts.some(f=>f.documentId!==command.payload.document.id||!["derived","document_stated_synthetic","cross_confirmed"].includes(f.provenance)))return fail("INVALID_INPUT","Invalid evidence identity or provenance");
      return{ok:true,value:[{type:"EvidenceRecorded",document:command.payload.document,facts:command.payload.facts,...meta()}]};}
    case"AdvanceDocument":{
      const allowed=gate(state);if(!allowed.ok)return allowed;const doc=state.documents.find(d=>d.id===command.payload.documentId);if(!doc)return fail("INVALID_INPUT","Document missing");
      const transitions:readonly string[]=DOCUMENT_TRANSITIONS[doc.state];if(!transitions.includes(command.payload.to))return fail("DOCUMENT_TRANSITION","Illegal document transition");
      return{ok:true,value:[{type:"DocumentStateChanged",documentId:doc.id,from:doc.state,to:command.payload.to,...meta()}]};}
    case"SelectRuleSet":{
      const allowed=gate(state);if(!allowed.ok)return allowed;if(!state.deal||state.deal.mode!=="synthetic_evidence")return fail("INVALID_STATE","Deal missing");
      const rules=context.ruleSets?.resolve(command.payload.ruleSetId);if(!rules||rules.id!==state.deal.ruleSetId||rules.formKind!==state.deal.formKind||rules.formYear!==state.deal.formYear)return fail("RULESET_MISMATCH","Ruleset does not match deal");
      return{ok:true,value:[{type:"RuleSetSelected",formKind:rules.formKind,formYear:rules.formYear,ruleSetId:rules.id,...meta()}]};}
    case"RunReconciliation":{
      const allowed=gate(state);if(!allowed.ok)return allowed;if(!state.deal||state.deal.mode!=="synthetic_evidence")return fail("INVALID_STATE","Deal missing");
      const rules=context.ruleSets?.resolve(state.deal.ruleSetId);if(!rules||rules.formKind!==state.deal.formKind||rules.formYear!==state.deal.formYear)return fail("RULESET_MISMATCH","Ruleset mismatch");
      const expected=reconciliationInputHash(state,rules);if(command.payload.inputHash!==expected)return fail("RECONCILIATION_INPUT_MISMATCH","Input fingerprint mismatch");
      if(!context.reconciliation)return fail("INVALID_STATE","Reconciliation service missing");const run=await context.reconciliation.run(state,expected,rules);if(!run.ok)return run;
      if(!outputValid(state,run.value.results,run.value.totals))return fail("RECONCILIATION_OUTPUT_INVALID","Reconciliation output failed integrity checks");
      return{ok:true,value:[{type:"ReconciliationRun",inputHash:expected,results:run.value.results,totals:run.value.totals,...meta()}]};}
    case"AnnotateVariance":if(!state.results.some(r=>r.id===command.payload.resultId))return fail("INVALID_INPUT","Result missing");if(!command.payload.note.trim())return fail("INVALID_INPUT","Annotation empty");return{ok:true,value:[{type:"VarianceAnnotated",resultId:command.payload.resultId,note:command.payload.note.trim(),...meta()}]};
    case"GenerateReport":{
      const allowed=gate(state);if(!allowed.ok)return allowed;if(!state.totals)return fail("INVALID_STATE","Reconciliation required");if(!state.deal||state.deal.mode!=="synthetic_evidence")return fail("INVALID_STATE","Deal missing");
      const trusted=context.ruleSets?.resolve(state.deal.ruleSetId);if(!trusted||canonicalize(trusted)!==canonicalize(command.payload.ruleSet))return fail("RULESET_MISMATCH","Untrusted report ruleset");
      const snapshot=await buildReportSnapshot(state,trusted,command.payload.sourceIndependence);
      return{ok:true,value:[{type:"ReportGenerated",snapshot,...meta()}]};}
    case"ResetDeal":return{ok:true,value:[{type:"DealReset",...meta()}]};
  }
};
