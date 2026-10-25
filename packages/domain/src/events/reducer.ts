import type { DealState, DomainEvent, EvidenceDocument, ReconciliationResult } from "../contracts";
import { assertFingerprintSync } from "./fingerprint";
export const initialDealState=():DealState=>Object.freeze({seq:0,claims:[],documents:[],facts:[],results:[],appliedCommandIds:[]});
const upsert=<T extends {readonly id:unknown}>(items:readonly T[],item:T):readonly T[]=>items.some(x=>x.id===item.id)?items.map(x=>x.id===item.id?item:x):[...items,item];
const invalidate=(state:DealState):DealState=>{const copy={...state,results:[]} as Record<string,unknown>;delete copy.totals;delete copy.report;return copy as unknown as DealState;};
export const reduceEvent=(previous:DealState,event:DomainEvent):DealState=>{
  if(event.seq!==previous.seq+1)throw new Error("EVENT_SEQUENCE_GAP");
  const applied=previous.appliedCommandIds.includes(event.commandId)?previous.appliedCommandIds:[...previous.appliedCommandIds,event.commandId];
  const base:DealState={...previous,seq:event.seq,appliedCommandIds:applied};
  switch(event.type){
    case"DealCreated":return{...base,deal:event.deal};
    case"ClaimAdded":case"ClaimAmended":return invalidate({...base,claims:upsert(previous.claims,event.claim)});
    case"ClaimRemoved":return invalidate({...base,claims:previous.claims.filter(x=>x.id!==event.claimId)});
    case"FixtureLoaded":return invalidate({...base,fixtureId:event.fixtureId,fixtureHash:event.fixtureHash});
    case"EvidenceRecorded":return invalidate({...base,documents:upsert(previous.documents,event.document),facts:event.facts.reduce((all,f)=>upsert(all,f),previous.facts)});
    case"DocumentStateChanged":return invalidate({...base,documents:previous.documents.map((doc):EvidenceDocument=>doc.id===event.documentId?{...doc,state:event.to}:doc)});
    case"RuleSetSelected":return !previous.deal?base:invalidate({...base,deal:{...previous.deal,formKind:event.formKind,formYear:event.formYear,ruleSetId:event.ruleSetId}});
    case"ReconciliationRun":{const next={...base,results:event.results,totals:event.totals} as Record<string,unknown>;delete next.report;return next as unknown as DealState;}
    case"VarianceAnnotated":{const changed={...base,results:previous.results.map((r):ReconciliationResult=>r.id===event.resultId?{...r,annotation:{note:event.note,actor:"local_user",at:event.at}}:r)};const copy={...changed} as Record<string,unknown>;delete copy.report;return copy as unknown as DealState;}
    case"ReportGenerated":assertFingerprintSync(event.snapshot);return{...base,report:event.snapshot};
    case"DealReset":return{...initialDealState(),seq:event.seq,appliedCommandIds:applied};
  }
};
export const foldEvents=(events:readonly DomainEvent[]):DealState=>events.reduce(reduceEvent,initialDealState());
