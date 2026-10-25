import assert from "node:assert/strict";
import test from "node:test";
import { attachFingerprint, buildReportSnapshot, canonicalize, decide, foldEvents, fingerprintContent, initialDealState, InMemoryDealRepository, reduceEvent, verifyReportSnapshot, type Cents, type Clock, type CommandId, type DealId, type DomainCommand, type DomainEvent, type EventId, type IdGenerator, type Ppm, type ReconciliationTotals, type ReportSnapshot, type ResultId, type RuleSet, type SyntheticEvidenceDeal } from "../src/index";

const cid = (value: string) => value as CommandId;
const clock: Clock = { now: () => "2026-10-25T00:00:00.000Z" };
const ids = (): IdGenerator => { let n = 0; return { next: () => "evt-" + (++n) }; };
const ctx = () => ({ clock, ids: ids() });
const deal: SyntheticEvidenceDeal = { id: "deal-syn" as DealId, name: "Synthetic Market", mode: "synthetic_evidence", synthetic: true, fixtureId: "SYN-0001", formKind: "1120_s", formYear: 2024, ruleSetId: "rules-2024", schemaVersion: 1 };
const claimDeal = { id: "deal-local" as DealId, name: "Claim sheet", mode: "claim_sheet" as const, synthetic: false as const, schemaVersion: 1 as const };
const totals: ReconciliationTotals = { netVariance: 0n as Cents, grossVariance: 0n as Cents, unmatchedClaims: 0n as Cents, unmatchedEvidence: 0n as Cents, offsetting: false, provenance: "derived" };
const rules: RuleSet = { id: "rules-2024", version: "1", formKind: "1120_s", formYear: 2024, rounding: "half_even", categories: [{ id: "r1", category: "revenue", aggregation: "sum", absTolCents: 100n as Cents, relTolPpm: 1000n as Ppm }], synthetic: true };
const command = <T extends DomainCommand["type"]>(type: T, payload: Extract<DomainCommand, {type:T}>["payload"], expectedSeq=0): Extract<DomainCommand,{type:T}> => ({ id: cid("cmd-"+type+"-"+expectedSeq), expectedSeq, type, payload } as Extract<DomainCommand,{type:T}>);

test("canonical form is deterministic, omits timestamps and rejects invalid values", () => {
  assert.equal(canonicalize({ z:-0, at:"ignored", a:12n, nested:{b:true,a:"x"} }), '{"a":"12","nested":{"a":"x","b":true},"z":0}');
  assert.throws(() => canonicalize({x:Number.NaN}));
  const cycle:{self?:unknown}={}; cycle.self=cycle; assert.throws(() => canonicalize(cycle));
});

test("fingerprints are stable and bind synthetic status and cents", async () => {
  const base = { schemaVersion:1 as const, engineVersion:"0.1.0" as const, deal, ruleSet:rules, documents:[], sourceIndependence:[], eventSeq:1, claims:[], facts:[], results:[], totals };
  const report = await attachFingerprint(base);
  await verifyReportSnapshot(report);
  assert.equal(report.fingerprint, await fingerprintContent(base));
  assert.notEqual(report.fingerprint, await fingerprintContent({...base, deal:{...deal,name:"Changed"}}));
  assert.notEqual(report.fingerprint, await fingerprintContent({...base, totals:{...totals,netVariance:1n as Cents}}));
  assert.notEqual(report.fingerprint, await fingerprintContent({...base, deal:{...deal,synthetic:false} as never}));
  await assert.rejects(() => verifyReportSnapshot({...report,eventSeq:2}));
  assert.equal(canonicalize({at:"one",x:1}), canonicalize({at:"two",x:1}));
});

test("claim sheets cannot use synthetic-only evidence, reconciliation or reports", async () => {
  const made=await decide(initialDealState(),command("CreateDeal",{deal:claimDeal}),ctx()); assert(made.ok); if(!made.ok)return;
  const state=foldEvents(made.value);
  for(const blocked of [
    command("RecordEvidence",{document:{} as never,facts:[]},state.seq),
    command("RunReconciliation",{inputHash:"x"},state.seq),
    command("GenerateReport",{snapshot:{} as ReportSnapshot},state.seq),
  ]) { const result=await decide(state,blocked,ctx()); assert(!result.ok); if(!result.ok)assert.equal(result.error.code,"MODE_FORBIDDEN"); }
});

test("decider is idempotent, conflicts on stale sequence and validates transitions", async () => {
  const create=command("CreateDeal",{deal}); const made=await decide(initialDealState(),create,ctx()); assert(made.ok); if(!made.ok)return;
  let state=foldEvents(made.value); assert.deepEqual(await decide(state,create,ctx()),{ok:true,value:[]});
  const stale=await decide(state,command("ResetDeal",{},0),ctx()); assert(!stale.ok);
  const doc={id:"doc-1",kind:"tax_return" as const,formKind:"1120_s" as const,formYear:2024 as const,issuerKey:"synthetic",basis:"cash" as const,synthetic:true as const,independenceGroup:"seller",state:"uploaded" as const};
  state=foldEvents([...made.value,{type:"EvidenceRecorded",document:doc as never,facts:[],id:"e2" as EventId,seq:2,commandId:cid("c2"),at:clock.now()}]);
  const skip=await decide(state,command("AdvanceDocument",{documentId:doc.id as never,to:"parsed"},2),ctx()); assert(!skip.ok);
  const next=await decide(state,command("AdvanceDocument",{documentId:doc.id as never,to:"scanned"},2),ctx()); assert(next.ok);
});

test("report snapshots replay exactly and edits make reports stale", async () => {
  const state={...initialDealState(),seq:2,deal,totals};
  const snapshot=await buildReportSnapshot(state,rules,[]);
  const events:DomainEvent[]=[
    {type:"DealCreated",deal,id:"e1" as EventId,seq:1,commandId:cid("c1"),at:"one"},
    {type:"ReconciliationRun",inputHash:"h",results:[],totals,id:"e2" as EventId,seq:2,commandId:cid("c2"),at:"two"},
    {type:"ReportGenerated",snapshot,id:"e3" as EventId,seq:3,commandId:cid("c3"),at:"three"},
  ];
  assert.deepEqual(foldEvents(events),foldEvents(events));
  const annotated=reduceEvent(foldEvents(events),{type:"VarianceAnnotated",resultId:"missing" as ResultId,note:"note",id:"e4" as EventId,seq:4,commandId:cid("c4"),at:"four"});
  assert.equal(annotated.report,undefined);
});

test("repository enforces optimistic concurrency and duplicate command ids", async () => {
  const repo=new InMemoryDealRepository(); const event:DomainEvent={type:"DealCreated",deal,id:"e1" as EventId,seq:1,commandId:cid("c1"),at:clock.now()};
  await repo.append(deal.id,0,[event]); assert.deepEqual(await repo.load(deal.id),[event]);
  await assert.rejects(()=>repo.append(deal.id,0,[]),/CONFLICT/);
  await assert.rejects(()=>repo.append(deal.id,1,[{type:"DealReset",id:"e2" as EventId,seq:2,commandId:cid("c1"),at:clock.now()}]),/DUPLICATE_COMMAND/);
});
