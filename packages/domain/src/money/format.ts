import type { Cents, Ppm } from "../contracts";
import { splitCents } from "./math";

export function canonicalCents(value: Cents): string {
  return value === 0n ? "0" : value.toString();
}

export function canonicalPpm(value: Ppm): string {
  return value === 0n ? "0" : value.toString();
}

export function formatDollars(value: Cents): string {
  const { negative, whole, fraction } = splitCents(value);
  const grouped = whole
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}$${grouped}.${fraction.toString().padStart(2, "0")}`;
}
