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

export interface MethodologyRule {
  readonly id: `EP-${string}-${number}`;
  readonly title: string;
  readonly status: MethodStatus;
  readonly scope: MethodScope;
  readonly formula: string;
  readonly summary: string;
  readonly forms: readonly FormKind[];
  readonly years: readonly FormYear[];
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
    if (ids.has(rule.id)) throw new TypeError(`Duplicate rule id: ${rule.id}`);
    ids.add(rule.id);
    for (const key of ["title", "formula", "summary"] as const) {
      if (typeof rule[key] !== "string" || rule[key].length === 0) {
        throw new TypeError(`Rule ${rule.id} has invalid ${key}`);
      }
    }
    if (!STATUSES.has(rule.status as MethodStatus)) {
      throw new TypeError(`Rule ${rule.id} has invalid status`);
    }
    if (!SCOPES.has(rule.scope as MethodScope)) {
      throw new TypeError(`Rule ${rule.id} has invalid scope`);
    }
    if (
      !Array.isArray(rule.forms) ||
      rule.forms.length === 0 ||
      !rule.forms.every((form) => FORMS.has(form as FormKind))
    ) {
      throw new TypeError(`Rule ${rule.id} has invalid forms`);
    }
    if (
      !Array.isArray(rule.years) ||
      rule.years.length === 0 ||
      !rule.years.every((year) => YEARS.has(year as FormYear))
    ) {
      throw new TypeError(`Rule ${rule.id} has invalid years`);
    }
  }
}

validateCatalog(rawCatalog);

export const METHODOLOGY_RULES = Object.freeze(
  rawCatalog.map((rule) =>
    Object.freeze({
      ...rule,
      forms: Object.freeze([...rule.forms]),
      years: Object.freeze([...rule.years]),
    }),
  ),
) as readonly MethodologyRule[];

export function rulesForYear(year: FormYear): readonly MethodologyRule[] {
  return METHODOLOGY_RULES.filter((rule) => rule.years.includes(year));
}

export function ruleById(id: string): MethodologyRule | undefined {
  return METHODOLOGY_RULES.find((rule) => rule.id === id);
}
