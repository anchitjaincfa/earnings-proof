import { spawnSync } from "node:child_process";
import { scan } from "./lib.mjs";
import { CLAIM_PATTERNS, SOURCE_BOUNDARY_PATTERNS } from "./policy.mjs";
const claims = await scan(["tools/guards/fixtures/claims"], CLAIM_PATTERNS);
const boundary = await scan(["tools/guards/fixtures/boundary"], SOURCE_BOUNDARY_PATTERNS);
if (claims.hits.length !== 1 || boundary.hits.length !== 1) throw new Error("Shared-policy tripwire failed");
const run = (args) => spawnSync(process.execPath, args, { encoding: "utf8" });
function bad(args, token) {
  const result = run(args);
  if (result.status !== 1) throw new Error(`Expected exit 1 for ${args[0]}, got ${result.status}`);
  if (!result.stderr.includes(token)) throw new Error(`Expected stderr token ${token} from ${args[0]}, got: ${result.stderr}`);
}
function good(args, token) {
  const result = run(args);
  if (result.status !== 0) throw new Error(`Known-good control failed for ${args[0]}: ${result.stderr}`);
  if (!result.stdout.includes(token)) throw new Error(`Known-good stdout missing ${token} for ${args[0]}`);
}
bad(["tools/guards/bundle-scan.mjs", "tools/guards/fixtures/bundle-bad"], "BUNDLE_FORBIDDEN_TOKEN");
good(["tools/guards/bundle-scan.mjs", "tools/guards/fixtures/bundle-good"], "bundle-scan");
bad(["tools/guards/route-manifest.mjs", "tools/guards/fixtures/routes-bad", "tools/guards/fixtures/routes-policy.json"], "ROUTE_POLICY_MISMATCH");
good(["tools/guards/route-manifest.mjs", "tools/guards/fixtures/routes-good", "tools/guards/fixtures/routes-policy.json"], "route-manifest");
bad(["tools/guards/workspace-guard.mjs", "tools/guards/fixtures/workspace-bad"], "WORKSPACE_PACKAGE_DRIFT");
good(["tools/guards/workspace-guard.mjs", "tools/guards/fixtures/workspace-good"], "workspace-guard");
bad(["tools/guards/csp-guard.mjs", "tools/guards/fixtures/bad-vercel.json"], "CSP_WEAK_DIRECTIVE");
bad(["tools/guards/csp-guard.mjs", "tools/guards/fixtures/bad-headers.json"], "HEADERS_SCOPE");
bad(["tools/guards/csp-guard.mjs", "tools/guards/fixtures/bad-header-value.json"], "HEADER_MISMATCH");
bad(["tools/guards/csp-guard.mjs", "tools/guards/fixtures/bad-header-duplicate.json"], "HEADER_DUPLICATE");
good(["tools/guards/csp-guard.mjs", "vercel.json"], "csp-guard");
const docsBase = ["tools/guards/docs-lint.mjs", "--docs-root", "tools/guards/fixtures/docs-good", "--catalog", "tools/guards/fixtures/docs-good/catalog.json"];
good([...docsBase, "--methodology", "tools/guards/fixtures/docs-good/METHODOLOGY.md"], "docs-lint:");
for (const [fixture, diagnostic] of [
  ["formula", "METHODOLOGY_FORMULA_DRIFT"],
  ["status", "METHODOLOGY_STATUS_DRIFT"],
  ["dropped", "METHODOLOGY_RULE_DROPPED"],
  ["unknown", "METHODOLOGY_RULE_UNKNOWN"],
]) {
  bad([...docsBase, "--methodology", `tools/guards/fixtures/docs-bad/${fixture}/METHODOLOGY.md`], diagnostic);
}
console.log("tripwires verified exit=1 plus diagnostics and exit=0 controls for every guard");
