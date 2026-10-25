import rawCatalog from "./catalog.json";
import type { FormKind, FormYear } from "../contracts";

export type MethodStatus = "implemented" | "planned";
export type MethodScope =
  | "numeric"
  | "authorization"
  | "fixtures"
  | "report"
  | "reconciliation"
  | "provenance";

export interface MethodologyFormYear {
  readonly formKind: FormKind;
  readonly formYear: FormYear;
}

export interface MethodologyRule {
  readonly id: string;
  readonly title: string;
  readonly status: MethodStatus;
  readonly scope: MethodScope;
  readonly formula: string;
  readonly summary: string;
  readonly formYears: readonly MethodologyFormYear[];
}

const RULE_ID = /^EP-[A-Z]+-\d{2}$/;
const STATUSES = new Set<MethodStatus>(["implemented", "planned"]);
const SCOPES = new Set<MethodScope>([
  "numeric",
  "authorization",
  "fixtures",
  "report",
  "reconciliation",
  "provenance",
]);
const FORMS = new Set<FormKind>(["schedule_c", "1120_s"]);
const YEARS = new Set<FormYear>([2023, 2024, 2025]);
const pairKey = (pair: MethodologyFormYear): string =>
  pair.formKind + ":" + pair.formYear;

function validateCatalog(value: unknown): asserts value is MethodologyRule[] {
  if (!Array.isArray(value) || value.length === 0) {
    throw new TypeError("Methodology catalog must be a non-empty array");
  }
  const ids = new Set<string>();
  for (const item of value) {
    if (typeof item !== "object" || item === null) {
      throw new TypeError("Methodology rule must be an object");
    }
    const rule = item as Record<string, unknown>;
    if (typeof rule.id !== "string" || !RULE_ID.test(rule.id)) {
      throw new TypeError("Invalid methodology rule id");
    }
    if (ids.has(rule.id)) throw new TypeError("Duplicate rule id: " + rule.id);
    ids.add(rule.id);
    for (const key of ["title", "formula", "summary"] as const) {
      if (typeof rule[key] !== "string" || rule[key].length === 0) {
        throw new TypeError("Rule " + rule.id + " has invalid " + key);
      }
    }
    if (!STATUSES.has(rule.status as MethodStatus)) {
      throw new TypeError("Rule " + rule.id + " has invalid status");
    }
    if (!SCOPES.has(rule.scope as MethodScope)) {
      throw new TypeError("Rule " + rule.id + " has invalid scope");
    }
    if (!Array.isArray(rule.formYears) || rule.formYears.length === 0) {
      throw new TypeError("Rule " + rule.id + " has invalid formYears");
    }
    const seen = new Set<string>();
    for (const item of rule.formYears) {
      if (typeof item !== "object" || item === null) {
        throw new TypeError("Rule " + rule.id + " has invalid form-year pair");
      }
      const pair = item as Record<string, unknown>;
      if (
        !FORMS.has(pair.formKind as FormKind) ||
        !YEARS.has(pair.formYear as FormYear)
      ) {
        throw new TypeError("Rule " + rule.id + " has invalid form-year pair");
      }
      const key = String(pair.formKind) + ":" + String(pair.formYear);
      if (seen.has(key)) {
        throw new TypeError("Rule " + rule.id + " has duplicate form-year pair");
      }
      seen.add(key);
    }
  }
}

validateCatalog(rawCatalog);

export const METHODOLOGY_RULES = Object.freeze(
  rawCatalog.map((rule) =>
    Object.freeze({
      ...rule,
      formYears: Object.freeze(
        rule.formYears.map((pair) => Object.freeze({ ...pair })),
      ),
    }),
  ),
) as readonly MethodologyRule[];

const supportedPairs = new Map<string, MethodologyFormYear>();
for (const rule of METHODOLOGY_RULES) {
  for (const pair of rule.formYears) supportedPairs.set(pairKey(pair), pair);
}

export const SUPPORTED_FORM_YEARS = Object.freeze(
  [...supportedPairs.values()].sort((left, right) =>
    left.formYear === right.formYear
      ? left.formKind < right.formKind
        ? -1
        : left.formKind > right.formKind
          ? 1
          : 0
      : left.formYear - right.formYear,
  ),
);

export function supportsFormYear(
  formKind: FormKind,
  formYear: FormYear,
): boolean {
  return SUPPORTED_FORM_YEARS.some(
    (pair) => pair.formKind === formKind && pair.formYear === formYear,
  );
}

export function formsForYear(year: FormYear): readonly FormKind[] {
  return Object.freeze(
    SUPPORTED_FORM_YEARS.filter((pair) => pair.formYear === year).map(
      (pair) => pair.formKind,
    ),
  );
}

export function rulesForYear(year: FormYear): readonly MethodologyRule[] {
  return METHODOLOGY_RULES.filter((rule) =>
    rule.formYears.some((pair) => pair.formYear === year),
  );
}

export function ruleById(id: string): MethodologyRule | undefined {
  return METHODOLOGY_RULES.find((rule) => rule.id === id);
}
