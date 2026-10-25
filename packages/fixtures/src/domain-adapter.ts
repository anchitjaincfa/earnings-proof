import {
  cents,
  createRuleSet,
  fixtureContentHash,
  ppm,
  type ClaimId,
  type ClaimLine,
  type DealId,
  type DocumentId,
  type EvidenceDocument,
  type EvidenceFact,
  type FactId,
  type FixtureDefinition,
  type FixtureRegistry,
  type RuleSet,
  type RuleSetRegistry,
  type SyntheticEvidenceDeal,
} from "@earnings-proof/domain";
import type { FixtureId, SyntheticFixture } from "./types";

const sameRuleMetadata = (
  left: SyntheticFixture,
  right: SyntheticFixture,
): boolean =>
  left.formKind === right.formKind &&
  left.formYear === right.formYear &&
  left.ruleSet.version === right.ruleSet.version &&
  left.ruleSet.absTolCents === right.ruleSet.absTolCents &&
  left.ruleSet.relTolPpm === right.ruleSet.relTolPpm &&
  left.ruleSet.rounding === right.ruleSet.rounding;

const buildRuleSets = (
  fixtures: Readonly<Record<FixtureId, SyntheticFixture>>,
): ReadonlyMap<string, RuleSet> => {
  const groups = new Map<string, SyntheticFixture[]>();
  for (const raw of Object.values(fixtures)) {
    if (raw.id === "wrong-form-year") continue;
    const group = groups.get(raw.ruleSet.id) ?? [];
    group.push(raw);
    groups.set(raw.ruleSet.id, group);
  }
  const built = new Map<string, RuleSet>();
  for (const [id, group] of groups) {
    const first = group[0]!;
    if (!group.every((fixture) => sameRuleMetadata(first, fixture))) {
      throw new TypeError("Conflicting shared rule set: " + id);
    }
    built.set(
      id,
      createRuleSet({
        id,
        version: first.ruleSet.version,
        formKind: first.formKind,
        formYear: first.formYear,
        categories: group.flatMap((fixture) =>
          fixture.claims.map((claim) => claim.category),
        ),
        absTolCents: cents(BigInt(first.ruleSet.absTolCents)),
        relTolPpm: ppm(BigInt(first.ruleSet.relTolPpm)),
        rounding: first.ruleSet.rounding,
      }),
    );
  }
  return built;
};

const domainOf = (
  raw: SyntheticFixture,
  ruleSet: RuleSet,
): FixtureDefinition => {
  const deal: SyntheticEvidenceDeal = {
    id: ("deal:" + raw.id) as DealId,
    name: raw.title,
    mode: "synthetic_evidence",
    synthetic: true,
    fixtureId: raw.id,
    formKind: raw.formKind,
    formYear: raw.formYear,
    ruleSetId: ruleSet.id,
    schemaVersion: 1,
  };
  const claims: ClaimLine[] = raw.claims.map((claim) => ({
    id: claim.id as ClaimId,
    key: {
      category: claim.category,
      counterpartyKey: claim.counterpartyKey,
      formKind: raw.formKind,
      formYear: raw.formYear,
    },
    label: claim.label,
    amount: cents(BigInt(claim.amountCents)),
    basis: claim.basis,
    provenance: "user_asserted",
  }));
  const documents: EvidenceDocument[] = raw.documents.map((document) => ({
    id: document.id as DocumentId,
    kind: document.kind,
    formKind: raw.formKind,
    formYear: raw.formYear,
    issuerKey: document.issuerKey,
    basis: document.basis,
    synthetic: true,
    independenceGroup: document.independenceGroup,
    state: "uploaded",
  }));
  const facts: EvidenceFact[] = raw.documents.flatMap((document) =>
    document.facts.map((fact) => ({
      id: fact.id as FactId,
      documentId: document.id as DocumentId,
      key: {
        category: fact.category,
        counterpartyKey: fact.counterpartyKey,
        formKind: raw.formKind,
        formYear: raw.formYear,
      },
      label: fact.label,
      amount: cents(BigInt(fact.amountCents)),
      provenance: "document_stated_synthetic" as const,
      locator: {
        cell: fact.locator,
        locatorHash: "synthetic:" + fact.id,
      },
    })),
  );
  const content = { id: raw.id, deal, claims, documents, facts, ruleSet };
  return { ...content, hash: fixtureContentHash(content) };
};

export const adaptFixtures = (
  fixtures: Readonly<Record<FixtureId, SyntheticFixture>>,
) => {
  const rules = buildRuleSets(fixtures);
  const built = new Map<FixtureId, FixtureDefinition>();
  for (const id of Object.keys(fixtures) as FixtureId[]) {
    const raw = fixtures[id];
    if (id === "wrong-form-year") continue;
    const ruleSet = rules.get(raw.ruleSet.id);
    if (!ruleSet) throw new TypeError("Missing rule set: " + raw.ruleSet.id);
    built.set(id, domainOf(raw, ruleSet));
  }
  const fixtureRegistry: FixtureRegistry = {
    resolve: (id) => built.get(id as FixtureId),
  };
  const ruleSetRegistry: RuleSetRegistry = {
    resolve: (id) => rules.get(id),
  };
  return {
    domainFixtures: built as ReadonlyMap<FixtureId, FixtureDefinition>,
    fixtureRegistry,
    ruleSetRegistry,
  };
};
