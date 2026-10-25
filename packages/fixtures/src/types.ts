import type {
  AccountingBasis,
  DocumentKind,
  FormKind,
  FormYear,
  RoundingMode,
} from "@earnings-proof/domain";

export const FIXTURE_IDS = [
  "clean-match",
  "rounding-edge",
  "offsetting-variances",
  "ambiguous-match",
  "missing-evidence",
  "wrong-form-year",
] as const;

export type FixtureId = (typeof FIXTURE_IDS)[number];

export interface RawClaim {
  readonly id: string;
  readonly category: string;
  readonly counterpartyKey: string;
  readonly label: string;
  readonly amountCents: string;
  readonly basis: AccountingBasis;
}

export interface RawDocument {
  readonly id: string;
  readonly kind: DocumentKind;
  readonly issuerKey: string;
  readonly independenceGroup: string;
  readonly basis: AccountingBasis;
  readonly facts: readonly {
    readonly id: string;
    readonly category: string;
    readonly counterpartyKey: string;
    readonly label: string;
    readonly amountCents: string;
    readonly locator: string;
  }[];
}

export interface SyntheticFixture {
  readonly schemaVersion: 1;
  readonly id: FixtureId;
  readonly fixtureCode: `SYN-000${1 | 2 | 3 | 4 | 5 | 6}`;
  readonly synthetic: true;
  readonly title: string;
  readonly subtitle: string;
  readonly formKind: FormKind;
  readonly formYear: FormYear;
  readonly accountingBasis: AccountingBasis;
  readonly ruleSet: {
    readonly id: string;
    readonly version: string;
    readonly absTolCents: string;
    readonly relTolPpm: string;
    readonly rounding: RoundingMode;
  };
  readonly claims: readonly RawClaim[];
  readonly documents: readonly RawDocument[];
  readonly expected: {
    readonly outcome:
      | "clean"
      | "rounding"
      | "offsetting"
      | "ambiguous"
      | "missing"
      | "refused";
    readonly matchedCount: number;
    readonly issueCount: number;
    readonly netVarianceCents?: string;
    readonly grossVarianceCents?: string;
    readonly reason?: string;
  };
}
