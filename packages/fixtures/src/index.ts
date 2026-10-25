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

const raw = [
  cleanMatch,
  roundingEdge,
  offsettingVariances,
  ambiguousMatch,
  missingEvidence,
  wrongFormYear,
] as unknown as readonly SyntheticFixture[];

function validateFixture(fixture: SyntheticFixture): void {
  if (fixture.synthetic !== true) throw new Error("Fixture must be synthetic");
  if (!fixture.fixtureCode.startsWith("SYN-")) {
    throw new Error("Fixture code must use the SYN namespace");
  }
  if (fixture.claims.length === 0 || fixture.documents.length === 0) {
    throw new Error("Fixture must exercise claims and evidence");
  }
  for (const claim of fixture.claims) BigInt(claim.amountCents);
  for (const document of fixture.documents) {
    if (document.facts.length === 0) throw new Error("Empty evidence document");
    for (const fact of document.facts) BigInt(fact.amountCents);
  }
}

for (const fixture of raw) validateFixture(fixture);

export const fixtures = Object.freeze(
  Object.fromEntries(raw.map((fixture) => [fixture.id, fixture])),
) as Readonly<Record<FixtureId, SyntheticFixture>>;

export function getFixture(id: FixtureId): SyntheticFixture {
  return fixtures[id];
}

export { FIXTURE_IDS };
