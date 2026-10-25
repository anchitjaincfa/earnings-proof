import { filesUnder } from "./lib.mjs";
import { readFile } from "node:fs/promises";

const files = (await filesUnder("docs")).filter((file) => file.endsWith(".md"));
if (!files.length) throw new Error("No docs found");

const required = new Set([
  "docs/PRODUCT.md",
  "docs/ARCHITECTURE.md",
  "docs/METHODOLOGY.md",
  "docs/SECURITY.md",
  "docs/PRIVACY.md",
  "docs/THREAT_MODEL.md",
  "docs/TESTING.md",
  "docs/ROADMAP.md",
]);
const seen = new Set(files);
for (const file of required) {
  if (!seen.has(file)) {
    console.error("Missing required document: " + file);
    process.exitCode = 1;
  }
}

for (const file of files) {
  const body = await readFile(file, "utf8");
  if (!/^---\nstatus: (implemented|planned|rejected)\n---/u.test(body)) {
    console.error("Missing status: " + file);
    process.exitCode = 1;
  }
}

const catalog = JSON.parse(
  await readFile("packages/domain/src/methodology/catalog.json", "utf8"),
);
if (!Array.isArray(catalog) || catalog.length === 0) {
  throw new Error("Methodology catalog is empty");
}
const methodology = await readFile("docs/METHODOLOGY.md", "utf8");
const rows = methodology
  .split("\n")
  .filter((line) => /^\| EP-[A-Z]+-\d{2}\s+\|/u.test(line))
  .map((line) => {
    const cells = line.split("|").map((cell) => cell.trim());
    return { id: cells[1], status: cells[2], formula: cells[3] };
  });

if (rows.length !== catalog.length) {
  console.error(
    "Methodology rule count drift: docs=" +
      rows.length +
      " catalog=" +
      catalog.length,
  );
  process.exitCode = 1;
}

const byId = new Map(rows.map((row) => [row.id, row]));
for (const rule of catalog) {
  const row = byId.get(rule.id);
  if (!row) {
    console.error("Methodology rule missing from docs: " + rule.id);
    process.exitCode = 1;
    continue;
  }
  if (row.status !== rule.status) {
    console.error("Methodology status drift: " + rule.id);
    process.exitCode = 1;
  }
  if (row.formula !== rule.formula) {
    console.error("Methodology formula drift: " + rule.id);
    process.exitCode = 1;
  }
}
for (const row of rows) {
  if (!catalog.some((rule) => rule.id === row.id)) {
    console.error("Unknown methodology rule in docs: " + row.id);
    process.exitCode = 1;
  }
}

if (process.exitCode === undefined) {
  console.log(
    "docs-lint: required docs and " +
      catalog.length +
      " methodology rules are in sync",
  );
}
