export type WorkspaceArea="claims"|"evidence"|"reconcile"|"report"|"history";
export type Scenario={id:string;name:string;business:string;form:string;period:string;state:string;summary:string};
export const SCENARIOS:readonly Scenario[]=[
{id:"SYN-2401",name:"Clean match",business:"Northstar Bicycle Service",form:"1120-S",period:"FY2025",state:"Ready",summary:"A complete synthetic tie-out with no material variance."},
{id:"SYN-2402",name:"Rounding edge",business:"Juniper Home Repair",form:"Schedule C",period:"FY2025",state:"Review",summary:"Whole-dollar source lines meet a cent-level boundary."},
{id:"SYN-2403",name:"Offsetting variances",business:"Copperline Print Studio",form:"1120-S",period:"FY2024",state:"Risk",summary:"Net difference hides gross movement in opposite directions."},
{id:"SYN-2404",name:"Ambiguous match",business:"Fieldstone Garden Care",form:"Schedule C",period:"FY2025",state:"Review",summary:"Two possible evidence facts; the engine refuses to guess."},
{id:"SYN-2405",name:"Missing evidence",business:"Harborlight Pet Supply",form:"1120-S",period:"FY2024",state:"Risk",summary:"A seller adjustment has no matching synthetic source."},
{id:"SYN-2406",name:"Unsupported form year",business:"Summit Glass Works",form:"1120-S",period:"FY2022",state:"Locked",summary:"No synthetic ruleset exists, so reconciliation cannot start."},
]as const;
export const CLAIM_SHEET={id:"local",name:"Claim sheet",business:"Untitled screen",form:"Manual",period:"Current tab",state:"Claims only",summary:"Manual, non-confidential figures in this browser tab."}as const;
export function scenarioFor(id:string|null|undefined){return id==="local"?CLAIM_SHEET:SCENARIOS.find(x=>x.id===id)??SCENARIOS[0]}
export function isAreaLocked(id:string|null|undefined,area:WorkspaceArea){return id==="local"&&area!=="claims"}
