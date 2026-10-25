import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test } from "@playwright/test";

const policy = JSON.parse(
  readFileSync(
    resolve(process.cwd(), "tools/guards/expected-routes.json"),
    "utf8",
  ),
) as { exact: readonly string[] };

expect(policy.exact.length).toBeGreaterThan(0);
expect(policy.exact).toContain("/");
expect(policy.exact).toContain("/app/deal/report");

for (const route of policy.exact) {
  test("static route renders: " + route, async ({ page }) => {
    const response = await page.goto(route);
    expect(response, route).not.toBeNull();
    expect(response?.status(), route).toBe(200);
    await expect(page.locator("main")).toBeVisible();
    await expect(page.locator("h1, h2").first()).toBeVisible();
  });
}

for (const route of [
  "/api/",
  "/api/deals/",
  "/upload/",
  "/admin/",
  "/app/deal/export/",
]) {
  test("forbidden route is absent: " + route, async ({ page }) => {
    const response = await page.goto(route);
    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: /page is not in the evidence set/i })).toBeVisible();
  });
}

test("unknown fixture is a typed empty workspace, not fallback data", async ({
  page,
}) => {
  const response = await page.goto("/app/deal/claims/?id=not-a-fixture");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Scenario not found." })).toBeVisible();
  await expect(page.getByText("No fallback data was loaded.")).toBeVisible();
});


test("static server applies exact production security headers", async ({
  page,
}) => {
  const response = await page.goto("/");
  expect(response).not.toBeNull();
  expect(await response!.headerValue("x-content-type-options")).toBe("nosniff");
  expect(await response!.headerValue("referrer-policy")).toBe("no-referrer");
  expect(await response!.headerValue("permissions-policy")).toBe(
    "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
  );
  expect(await response!.headerValue("content-security-policy")).toBe(
    "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  );
});

test("explicit and missing 404 routes use the application 404 document", async ({
  page,
}) => {
  let response = await page.goto("/404.html");
  expect(response?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { name: /page is not in the evidence set/i }),
  ).toBeVisible();
  response = await page.goto("/definitely-not-exported/");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("heading", { name: /page is not in the evidence set/i }),
  ).toBeVisible();
});
