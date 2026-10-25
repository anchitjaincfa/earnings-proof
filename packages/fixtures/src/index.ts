import { adaptFixtures } from "./domain-adapter";
import {
  parseCanonicalCents,
  parseCanonicalPpm,
  type AccountingBasis,
  type DocumentKind,
  type FormKind,
  type FormYear,
  type RoundingMode,
} from "@earnings-proof/domain";
import cleanMatch from "../data/clean-match.json";
import roundingEdge from "../data/rounding-edge.json";
import offsettingVariances from "../data/offsetting-variances.json";
import ambiguousMatch from "../data/ambiguous-match.json";
import missingEvidence from "../data/missing-evidence.json";
import wrongFormYear from "../data/wrong-form-year.json";
import {
  FIXTURE_IDS,
  type FixtureId,
  type SyntheticFixture,
} from "./types";

export * from "./types";

const FORM_KINDS = new Set<FormKind>(["schedule_c", "1120_s"]);
const FORM_YEARS = new Set<FormYear>([2023, 2024, 2025]);
const BASES = new Set<AccountingBasis>(["cash", "accrual", "unknown"]);
const DOCUMENT_KINDS = new Set<DocumentKind>([
  "profit_and_loss",
  "tax_return",
  "bank_statement",
  "invoice",
  "payroll",
  "other",
]);
const ROUNDING_MODES = new Set<RoundingMode>([
  "away",
  "trunc",
  "floor",
  "ceil",
  "half_up",
  "half_even",
]);
const OUTCOMES = new Set([
  "clean",
  "rounding",
  "offsetting",
  "ambiguous",
  "missing",
  "refused",
]);

function record(value: unknown, name: string): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new TypeError(`${name} must be an object`);
  }
  return value as Record<string, unknown>;
}

function text(value: unknown, name: string): string {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError(`${name} must be a non-empty string`);
  }
  return value;
}

function array(value: unknown, name: string): readonly unknown[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new TypeError(`${name} must be a non-empty array`);
  }
  return value;
}

function uniqueId(value: unknown, prefix: string, seen: Set<string>): void {
  const id = text(value, "id");
  if (!id.startsWith(prefix)) throw new TypeError(`id must start with ${prefix}`);
  if (seen.has(id)) throw new TypeError(`duplicate id: ${id}`);
  seen.add(id);
}

export function validateFixture(value: unknown): asserts value is SyntheticFixture {
  const fixture = record(value, "fixture");
  if (fixture.schemaVersion !== 1) throw new TypeError("unsupported schemaVersion");
  if (!FIXTURE_IDS.includes(fixture.id as FixtureId)) {
    throw new TypeError("unsupported fixture id");
  }
  if (fixture.synthetic !== true) throw new TypeError("fixture must be synthetic");
  if (!/^SYN-000[1-6]$/.test(text(fixture.fixtureCode, "fixtureCode"))) {
    throw new TypeError("invalid synthetic fixture code");
  }
  text(fixture.title, "title");
  if (!String(fixture.title).endsWith(" (Synthetic)")) {
    throw new TypeError("fixture title must visibly identify synthetic data");
  }
  text(fixture.subtitle, "subtitle");
  if (!FORM_KINDS.has(fixture.formKind as FormKind)) {
    throw new TypeError("unsupported formKind");
  }
  if (!FORM_YEARS.has(fixture.formYear as FormYear)) {
    throw new TypeError("unsupported formYear");
  }
  if (!BASES.has(fixture.accountingBasis as AccountingBasis)) {
    throw new TypeError("unsupported accountingBasis");
  }

  const rules = record(fixture.ruleSet, "ruleSet");
  text(rules.id, "ruleSet.id");
  text(rules.version, "ruleSet.version");
  parseCanonicalCents(text(rules.absTolCents, "absTolCents"));
  parseCanonicalPpm(text(rules.relTolPpm, "relTolPpm"));
  if (!ROUNDING_MODES.has(rules.rounding as RoundingMode)) {
    throw new TypeError("unsupported rounding mode");
  }

  const ids = new Set<string>();
  for (const rawClaim of array(fixture.claims, "claims")) {
    const claim = record(rawClaim, "claim");
    uniqueId(claim.id, "SYN-C-", ids);
    text(claim.category, "claim.category");
    text(claim.counterpartyKey, "claim.counterpartyKey");
    text(claim.label, "claim.label");
    parseCanonicalCents(text(claim.amountCents, "claim.amountCents"));
    if (!BASES.has(claim.basis as AccountingBasis)) {
      throw new TypeError("unsupported claim basis");
    }
  }

  for (const rawDocument of array(fixture.documents, "documents")) {
    const document = record(rawDocument, "document");
    uniqueId(document.id, "SYN-D-", ids);
    if (!DOCUMENT_KINDS.has(document.kind as DocumentKind)) {
      throw new TypeError("unsupported document kind");
    }
    text(document.issuerKey, "document.issuerKey");
    text(document.independenceGroup, "document.independenceGroup");
    if (!BASES.has(document.basis as AccountingBasis)) {
      throw new TypeError("unsupported document basis");
    }
    for (const rawFact of array(document.facts, "document.facts")) {
      const fact = record(rawFact, "fact");
      uniqueId(fact.id, "SYN-F-", ids);
      text(fact.category, "fact.category");
      text(fact.counterpartyKey, "fact.counterpartyKey");
      text(fact.label, "fact.label");
      parseCanonicalCents(text(fact.amountCents, "fact.amountCents"));
      text(fact.locator, "fact.locator");
    }
  }

  const expected = record(fixture.expected, "expected");
  if (!OUTCOMES.has(expected.outcome as string)) {
    throw new TypeError("unsupported expected outcome");
  }
  if (!Number.isSafeInteger(expected.matchedCount) || Number(expected.matchedCount) < 0) {
    throw new TypeError("invalid matchedCount");
  }
  if (!Number.isSafeInteger(expected.issueCount) || Number(expected.issueCount) < 0) {
    throw new TypeError("invalid issueCount");
  }
  for (const key of ["netVarianceCents", "grossVarianceCents"] as const) {
    if (expected[key] !== undefined) {
      parseCanonicalCents(text(expected[key], key));
    }
  }
  if (expected.reason !== undefined) text(expected.reason, "expected.reason");
}

const imported: readonly unknown[] = [
  cleanMatch,
  roundingEdge,
  offsettingVariances,
  ambiguousMatch,
  missingEvidence,
  wrongFormYear,
];

const corpus: SyntheticFixture[] = [];
const corpusIds = new Set<string>();
for (const candidate of imported) {
  validateFixture(candidate);
  if (corpusIds.has(candidate.id)) throw new TypeError("duplicate fixture id");
  corpusIds.add(candidate.id);
  corpus.push(candidate);
}
if (corpusIds.size !== FIXTURE_IDS.length) {
  throw new TypeError("fixture corpus is incomplete");
}
for (const id of FIXTURE_IDS) {
  if (!corpusIds.has(id)) throw new TypeError(`missing fixture: ${id}`);
}

export const fixtures: Readonly<Record<FixtureId, SyntheticFixture>> =
  Object.freeze(
    Object.fromEntries(corpus.map((fixture) => [fixture.id, fixture])),
  ) as Readonly<Record<FixtureId, SyntheticFixture>>;

export function getFixture(id: FixtureId): SyntheticFixture {
  const fixture = fixtures[id];
  if (fixture === undefined) throw new TypeError("unknown fixture id");
  return fixture;
}

export { FIXTURE_IDS };


export const { domainFixtures, fixtureRegistry, ruleSetRegistry } = adaptFixtures(fixtures);
export * from "./workflow";
