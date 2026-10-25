export function parseMethodologyRows(markdown) {
  return markdown
    .split(/\r?\n/u)
    .filter((line) => /^\|\s*EP-[A-Z]+-\d{2}\s*\|/u.test(line))
    .map((line) => {
      const cells = line.split("|").map((cell) => cell.trim());
      return { id: cells[1] ?? "", status: cells[2] ?? "", formula: cells[3] ?? "" };
    });
}

export function validateMethodologyDocument(markdown, catalog) {
  const diagnostics = [];
  const rows = parseMethodologyRows(markdown);
  const catalogIds = new Set();
  const rowIds = new Set();
  for (const rule of catalog) {
    if (catalogIds.has(rule.id)) diagnostics.push(`CATALOG_RULE_DUPLICATE: ${rule.id}`);
    catalogIds.add(rule.id);
  }
  for (const row of rows) {
    if (rowIds.has(row.id)) diagnostics.push(`METHODOLOGY_RULE_DUPLICATE: ${row.id}`);
    rowIds.add(row.id);
  }
  const byId = new Map(rows.map((row) => [row.id, row]));
  for (const rule of catalog) {
    const row = byId.get(rule.id);
    if (!row) {
      diagnostics.push(`METHODOLOGY_RULE_DROPPED: ${rule.id}`);
      continue;
    }
    if (row.status !== rule.status) diagnostics.push(`METHODOLOGY_STATUS_DRIFT: ${rule.id} docs=${row.status} catalog=${rule.status}`);
    if (row.formula !== rule.formula) diagnostics.push(`METHODOLOGY_FORMULA_DRIFT: ${rule.id}`);
  }
  for (const row of rows) if (!catalogIds.has(row.id)) diagnostics.push(`METHODOLOGY_RULE_UNKNOWN: ${row.id}`);
  if (rows.length !== catalog.length) diagnostics.push(`METHODOLOGY_RULE_COUNT_DRIFT: docs=${rows.length} catalog=${catalog.length}`);
  return diagnostics;
}
