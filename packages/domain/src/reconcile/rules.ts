import type {
  Aggregation,
  Cents,
  FormKind,
  FormYear,
  Ppm,
  RoundingMode,
  RuleSet,
} from "../contracts";
import { ruleById } from "../methodology/catalog";
import { cents, ppm } from "../money";

const implementedId = (
  id:
    | "EP-MATCH-01"
    | "EP-VAR-01"
    | "EP-TOL-01"
    | "EP-BRIDGE-01"
    | "EP-PROV-01",
): typeof id => {
  const rule = ruleById(id);
  if (!rule || rule.status !== "implemented") {
    throw new Error("METHODOLOGY_RULE_NOT_IMPLEMENTED:" + id);
  }
  return id;
};

export const MATCH_RULE_ID = implementedId("EP-MATCH-01");
export const VARIANCE_RULE_ID = implementedId("EP-VAR-01");
export const TOLERANCE_RULE_ID = implementedId("EP-TOL-01");
export const BRIDGE_RULE_ID = implementedId("EP-BRIDGE-01");
export const PROVENANCE_RULE_ID = implementedId("EP-PROV-01");

const supported: Readonly<Record<FormKind, readonly FormYear[]>> = {
  schedule_c: [2023, 2024],
  "1120_s": [2024, 2025],
};

export const isSupportedFormYear = (
  kind: FormKind,
  year: FormYear,
): boolean => supported[kind].includes(year);

export interface RuleOptions {
  readonly id: string;
  readonly version: string;
  readonly formKind: FormKind;
  readonly formYear: FormYear;
  readonly categories: readonly string[];
  readonly absTolCents: Cents;
  readonly relTolPpm: Ppm;
  readonly rounding: RoundingMode;
  readonly aggregation?: Readonly<Record<string, Aggregation>>;
}

export const createRuleSet = (options: RuleOptions): RuleSet => {
  if (!isSupportedFormYear(options.formKind, options.formYear)) {
    throw new Error("UNSUPPORTED_FORM_YEAR");
  }
  const categories = [...new Set(options.categories)]
    .sort(compareCodeUnit)
    .map((category) => ({
      id: TOLERANCE_RULE_ID,
      category,
      aggregation: options.aggregation?.[category] ?? "single",
      absTolCents: cents(options.absTolCents),
      relTolPpm: ppm(options.relTolPpm),
    }));
  return Object.freeze({
    id: options.id,
    version: options.version,
    formKind: options.formKind,
    formYear: options.formYear,
    rounding: options.rounding,
    categories,
    synthetic: true,
  });
};

const compareCodeUnit = (left: string, right: string): number =>
  left < right ? -1 : left > right ? 1 : 0;
