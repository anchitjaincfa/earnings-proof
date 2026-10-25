import { CANONICALIZATION_PROFILE } from "../contracts";

export class CanonicalizationError extends Error { readonly name = "CanonicalizationError"; }
type JsonRecord = Readonly<Record<string, unknown>>;

const visit = (value: unknown, seen: Set<object>): string => {
  if (value === null) return "null";
  if (typeof value === "string" || typeof value === "boolean") return JSON.stringify(value);
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new CanonicalizationError("Non-finite number");
    return Object.is(value, -0) ? "0" : JSON.stringify(value);
  }
  if (typeof value === "bigint") return JSON.stringify(value === 0n ? "0" : value.toString());
  if (typeof value === "undefined" || typeof value === "function" || typeof value === "symbol")
    throw new CanonicalizationError("Unsupported canonical value");
  if (Array.isArray(value)) {
    if (seen.has(value)) throw new CanonicalizationError("Cycle");
    seen.add(value);
    const result = "[" + value.map((item) => visit(item, seen)).join(",") + "]";
    seen.delete(value);
    return result;
  }
  if (typeof value === "object") {
    const object = value as JsonRecord;
    if (seen.has(object)) throw new CanonicalizationError("Cycle");
    seen.add(object);
    const result = "{" + Object.keys(object)
      .filter((key) => key !== "at" && typeof object[key] !== "undefined")
      .sort()
      .map((key) => JSON.stringify(key) + ":" + visit(object[key], seen)).join(",") + "}";
    seen.delete(object);
    return result;
  }
  throw new CanonicalizationError("Unsupported canonical value");
};

export const canonicalize = (value: unknown): string => visit(value, new Set());
export const canonicalProfile = CANONICALIZATION_PROFILE;
