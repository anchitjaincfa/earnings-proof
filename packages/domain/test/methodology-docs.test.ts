import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { METHODOLOGY_RULES } from "../src/methodology/catalog";

const docsPath = fileURLToPath(
  new URL("../../../docs/METHODOLOGY.md", import.meta.url),
);
const markdown = readFileSync(docsPath, "utf8");

function documentedRows() {
  return markdown
    .split("\n")
    .filter((line) => /^\| EP-[A-Z]+-\d{2}\s+\|/u.test(line))
    .map((line) => {
      const cells = line.split("|").map((cell) => cell.trim());
      return { id: cells[1], status: cells[2], formula: cells[3] };
    });
}

describe("methodology documentation drift", () => {
  it("matches every catalog ID, status, and formula one-to-one", () => {
    const rows = documentedRows();
    assert.equal(rows.length, METHODOLOGY_RULES.length);
    assert.equal(new Set(rows.map((row) => row.id)).size, rows.length);
    assert.deepEqual(
      rows,
      METHODOLOGY_RULES.map(({ id, status, formula }) => ({
        id,
        status,
        formula,
      })),
    );
  });

  it("would detect a formula mutation", () => {
    const mutated = documentedRows().map((row, index) =>
      index === 0 ? { ...row, formula: row.formula + " changed" } : row,
    );
    assert.notDeepEqual(
      mutated,
      METHODOLOGY_RULES.map(({ id, status, formula }) => ({
        id,
        status,
        formula,
      })),
    );
  });
});
