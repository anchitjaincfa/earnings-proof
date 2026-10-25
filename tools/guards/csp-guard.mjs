import { readFile } from "node:fs/promises";

const file = process.argv[2];
if (!file) throw Error("Provide vercel config");
const config = JSON.parse(await readFile(file, "utf8"));
if (config.buildCommand !== "pnpm build") {
  console.error("CSP_BUILD_COMMAND: Vercel must run pnpm build so postbuild guards execute");
  process.exit(1);
}
if (
  !Array.isArray(config.headers) ||
  config.headers.length !== 1 ||
  config.headers[0]?.source !== "/(.*)"
) {
  console.error("HEADERS_SCOPE: security headers must cover every route exactly once");
  process.exit(1);
}
const headerList = config.headers[0].headers ?? [];
const headerNames = headerList.map((header) => header.key.toLowerCase());
if (new Set(headerNames).size !== headerNames.length) {
  console.error("HEADER_DUPLICATE: security headers must be unique");
  process.exit(1);
}
const headers = new Map(headerList.map((header) => [header.key, header.value]));
const required = new Map([
  ["X-Content-Type-Options", "nosniff"],
  ["Referrer-Policy", "no-referrer"],
  [
    "Permissions-Policy",
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  ],
]);
for (const [name, expected] of required) {
  if (headers.get(name) !== expected) {
    console.error("HEADER_MISMATCH:", name, "expected", expected, "got", headers.get(name));
    process.exit(1);
  }
}
const raw = headers.get("Content-Security-Policy");
if (!raw) {
  console.error("CSP_MISSING: Content-Security-Policy header absent");
  process.exit(1);
}
const directives = new Map(
  raw
    .split(";")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [name, ...values] = entry.split(/\s+/u);
      return [name, values];
    }),
);
const exact = new Map([
  ["default-src", ["'self'"]],
  ["connect-src", ["'self'"]],
  ["base-uri", ["'none'"]],
  ["frame-ancestors", ["'none'"]],
  ["form-action", ["'self'"]],
]);
for (const [name, expected] of exact) {
  const actual = directives.get(name);
  if (!actual || JSON.stringify(actual) !== JSON.stringify(expected)) {
    console.error("CSP_WEAK_DIRECTIVE:", name, "expected", expected, "got", actual);
    process.exit(1);
  }
}
for (const [name, tokens] of directives) {
  for (const token of tokens) {
    if (token === "*" || token.includes("unsafe-eval")) {
      console.error("CSP_FORBIDDEN_TOKEN:", name, token);
      process.exit(1);
    }
  }
}
console.log("csp-guard: global exact headers and boundary directives verified");
