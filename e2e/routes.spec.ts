import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";

const policy = JSON.parse(
  readFileSync(
    fileURLToPath(new URL("../tools/guards/expected-routes.json", import.meta.url)),
    "utf8",
  ),
) as { exact: readonly string[] };

for (const route of policy.exact) {
  test("static route renders: " + route, async ({ page }) => {
    const response = await page.goto(route);
    expect(response, route).not.toBeNull();
    if (route === "/404") expect(response?.status()).toBe(404);
    else expect(response?.status(), route).toBe(200);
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
    await expect(page.getByText(/not found|could not be found/i)).toBeVisible();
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
