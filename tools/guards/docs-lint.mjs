import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { filesUnder } from "./lib.mjs";
import { validateMethodologyDocument } from "./methodology-docs-lib.mjs";

function parseArgs(argv) {
  const options = { docsRoot: "docs", catalog: "packages/domain/src/methodology/catalog.json", methodology: undefined };
  const keys = new Map([["--docs-root", "docsRoot"], ["--catalog", "catalog"], ["--methodology", "methodology"]]);
  for (let index = 0; index < argv.length; index += 2) {
    const key = keys.get(argv[index]);
    const value = argv[index + 1];
    if (!key || !value) throw new Error("DOCS_LINT_USAGE: --docs-root <dir> --catalog <json> --methodology <md>");
    options[key] = value;
  }
  options.methodology ??= join(options.docsRoot, "METHODOLOGY.md");
  return options;
}

const options = parseArgs(process.argv.slice(2));
const files = (await filesUnder(options.docsRoot)).filter((file) => file.endsWith(".md"));
if (!files.length) throw new Error("DOCS_EMPTY: " + options.docsRoot);
const required = [
  "PRODUCT.md", "ARCHITECTURE.md", "METHODOLOGY.md", "SECURITY.md",
  "PRIVACY.md", "THREAT_MODEL.md", "TESTING.md", "ROADMAP.md",
  "LIMITATIONS.md", "NUMERIC.md",
  "adrs/0001-synthetic-public-boundary.md",
  "adrs/0002-exact-numeric-model.md",
  "adrs/0003-event-log-and-snapshots.md",
  "adrs/0004-methodology-single-source.md",
];
const seen = new Set(files);
for (const relative of required) {
  const file = join(options.docsRoot, relative);
  if (!seen.has(file)) {
    console.error("DOC_REQUIRED_MISSING: " + file);
    process.exitCode = 1;
  }
}
for (const file of files) {
  const body = await readFile(file, "utf8");
  if (!/^---\r?\nstatus: (implemented|planned|rejected)\r?\n---/u.test(body)) {
    console.error("DOC_STATUS_MISSING: " + file);
    process.exitCode = 1;
  }
}
const catalog = JSON.parse(await readFile(options.catalog, "utf8"));
if (!Array.isArray(catalog) || catalog.length === 0) throw new Error("CATALOG_EMPTY: " + options.catalog);
const methodology = await readFile(options.methodology, "utf8");
for (const diagnostic of validateMethodologyDocument(methodology, catalog)) {
  console.error(diagnostic);
  process.exitCode = 1;
}
if (process.exitCode === undefined) console.log(`docs-lint: ${files.length} documents and ${catalog.length} methodology rules are in sync`);
